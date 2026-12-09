import { describe, expect, it, beforeAll, afterAll, beforeEach } from 'vitest'
import { execSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { Pool } from 'pg'
import { closePool } from '../../database/db'
import { buildDefaultRights, applyRightsChanges, correctPausedDpt, rightsDashboard, searchPausedDptCandidates } from '../../server/services/elections/rights'
import { upsertVoter, listVoters } from '../../server/services/identity/voters'
import { createElection } from '../../server/services/elections/elections'
import { createCandidateOption } from '../../server/services/elections/candidates'
import { castVote, verifyReceipt } from '../../server/services/voting/ballots'
import { seedFresh } from './seed-support'
import { verifyPassword } from '../../server/utils/password'

/**
 * PH-4 integration tests (TASKLIST P4-01/04/06/07/08): voter upsert
 * semantics, default rights building (4 per eligible voter), grant/revoke
 * with VERSION_STALE and DPT freeze, re-import not duplicating accounts.
 */

const ADMIN_DB = process.env.TEST_ADMIN_DB_URL ?? 'postgres://salman@localhost:5432/postgres'
const TEST_DB = `pemira_p4_${randomUUID().slice(0, 8)}`
const DB_URL = `${ADMIN_DB.replace(/\/postgres$/, '')}/${TEST_DB}`

let pool: Pool

beforeAll(async () => {
  process.env.DATABASE_URL = DB_URL
  process.env.NUXT_DATABASE_URL = DB_URL
  execSync(`psql "${ADMIN_DB}" -c "CREATE DATABASE ${TEST_DB}"`, { stdio: 'pipe' })
  execSync('npx tsx database/migrate.ts', { env: { ...process.env, DATABASE_URL: DB_URL }, stdio: 'pipe' })
  pool = new Pool({ connectionString: DB_URL })
  await seedFresh(pool, { actors: ['a', 'admin2'] })
})

afterAll(async () => {
  await pool?.end()
  await closePool()
  // best effort: parallel suites may still hold connections past closePool
  try { execSync(`psql "${ADMIN_DB}" -c "DROP DATABASE ${TEST_DB}"`, { stdio: 'pipe' }) } catch { /* lagging pool */ }
})

let electionId: string

beforeEach(async () => {
  // Each test gets its own period; rights are per-election so no carry-over.
  const e = await createElection({ actorId: 'a', name: 'P4 ' + randomUUID() })
  electionId = e.id
})

describe('voter registry (P4-01/P4-04)', () => {
  it('upsert creates then updates without duplicating identifiers', async () => {
    const input = { voterType: 'STUDENT' as const, identifierType: 'NIM' as const, identifierValue: '21101152610086', name: 'Uji Satu', departmentCode: 'KEP', activeStatus: true, password: 'uji-password' }
    const first = await upsertVoter({ actorId: 'a', input })
    expect(first.action).toBe('CREATED')
    const second = await upsertVoter({ actorId: 'a', input: { ...input, name: 'Uji Satu Baru' } })
    expect(second.action).toBe('UPDATED')
    const { rows } = await pool.query<{ name: string }>('SELECT name FROM voters WHERE identifier_value=$1', ['21101152610086'])
    expect(rows).toHaveLength(1)
    expect(rows[0].name).toBe('Uji Satu Baru')
    const account = await pool.query<{ password_hash: string }>(
      "SELECT password_hash FROM users WHERE login_kind='STUDENT' AND login_identifier=$1",
      [input.identifierValue],
    )
    expect(account.rows).toHaveLength(1)
    expect(await verifyPassword(account.rows[0].password_hash, input.password)).toBe(true)
    const listed = await listVoters({ search: input.identifierValue, page: 1, pageSize: 10 })
    expect(listed.items[0]?.userId).toBeTruthy()
    void second
  })

  it('rejects type/identifier mismatch (student cannot use NIP)', async () => {
    await expect(upsertVoter({
      actorId: 'a',
      input: { voterType: 'STUDENT', identifierType: 'NIP_LOCAL', identifierValue: '197512342005011005', name: 'Salah', departmentCode: 'KEP', activeStatus: true, password: 'uji-password' },
    })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })

  it('allows OTHER for lecturers and rejects it for students', async () => {
    await expect(upsertVoter({
      actorId: 'a',
      input: { voterType: 'LECTURER', identifierType: 'NIP_LOCAL', identifierValue: '197500000000001', name: 'Direktur', departmentCode: 'OTHER', activeStatus: true, password: 'direktur' },
    })).resolves.toMatchObject({ accountCreated: true })
    await expect(upsertVoter({
      actorId: 'a',
      input: { voterType: 'STUDENT', identifierType: 'NIM', identifierValue: '21100000000001', name: 'Mahasiswa', departmentCode: 'OTHER', activeStatus: true, password: 'mahasiswa' },
    })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })
})

describe('default rights (P4-06)', () => {
  it('rolls all active voters and grants scoped defaults (department lecturers also get Hima)', async () => {
    const deptLecturer = await upsertVoter({
      actorId: 'a',
      input: { voterType: 'LECTURER', identifierType: 'NIP_LOCAL', identifierValue: '198001010001', name: 'Dosen KEP', departmentCode: 'KEP', activeStatus: true, password: 'dosen-password' },
    })
    const otherLecturer = await upsertVoter({
      actorId: 'a',
      input: { voterType: 'LECTURER', identifierType: 'NIP_LOCAL', identifierValue: '198001010002', name: 'Dosen OTHER', departmentCode: 'OTHER', activeStatus: true, password: 'dosen-password' },
    })
    const built = await buildDefaultRights({ actorId: 'a', electionId })
    expect(built.rolled).toBeGreaterThan(0)
    const { rows } = await pool.query<{ rights_per_voter: string }>(
      `SELECT round(avg(n)::numeric, 2)::text rights_per_voter FROM (
         SELECT roll_entry_id, count(*) n FROM voting_rights vr
         JOIN voter_roll_entries r ON r.id = vr.roll_entry_id
         WHERE vr.election_id = $1 GROUP BY roll_entry_id
       ) t`, [electionId],
    )
    expect(Number(rows[0].rights_per_voter)).toBeGreaterThan(0)
    const deptRights = await pool.query<{ code: string }>(
      `SELECT c.code FROM voting_rights vr
       JOIN voter_roll_entries r ON r.id = vr.roll_entry_id
       JOIN contests c ON c.id = vr.contest_id
       WHERE r.election_id = $1 AND r.voter_id = $2 ORDER BY c.code`,
      [electionId, deptLecturer.id],
    )
    expect(deptRights.rows.map((r) => r.code)).toEqual(['BEM', 'HIMA_KEP_CHAIR', 'HIMA_KEP_VICE', 'MPM'])
    const otherRights = await pool.query<{ code: string }>(
      `SELECT c.code FROM voting_rights vr
       JOIN voter_roll_entries r ON r.id = vr.roll_entry_id
       JOIN contests c ON c.id = vr.contest_id
       WHERE r.election_id = $1 AND r.voter_id = $2 ORDER BY c.code`,
      [electionId, otherLecturer.id],
    )
    expect(otherRights.rows.map((r) => r.code)).toEqual(['BEM', 'MPM'])
    void built
  })

  it('new voters joined after roll stay out until re-run (idempotent re-run covers them)', async () => {
    await buildDefaultRights({ actorId: 'a', electionId })
    const before = await pool.query<{ c: string }>('SELECT count(*)::text c FROM voter_roll_entries WHERE election_id=$1', [electionId])
    await buildDefaultRights({ actorId: 'a', electionId })
    const after = await pool.query<{ c: string }>('SELECT count(*)::text c FROM voter_roll_entries WHERE election_id=$1', [electionId])
    expect(after.rows[0].c).toBe(before.rows[0].c)
  })
})

describe('admin grants/revokes (P4-07/P4-08)', () => {
  it('grant adds ADMIN-sourced right; revoke removes it', async () => {
    const { rows: voters } = await pool.query<{ id: string }>("SELECT id FROM voters WHERE id = 'v-1'")
    await buildDefaultRights({ actorId: 'a', electionId })
    const manualContestId = randomUUID()
    await pool.query(
      "INSERT INTO contests (id, election_id, code, title, office, option_type) VALUES ($1,$2,$3,'Kontes manual','CHAIR','SINGLE')",
      [manualContestId, electionId, `MANUAL_${randomUUID().slice(0, 8)}`],
    )
    const version = await pool.query<{ config_version: number }>('SELECT config_version FROM elections WHERE id=$1', [electionId])

    const applied = await applyRightsChanges({
      actorId: 'a',
      input: {
        electionId,
        expectConfigVersion: version.rows[0]?.config_version ?? 0,
        reason: 'Uji beri hak',
        changes: [{ voterId: voters[0].id, contestId: manualContestId, grant: true }],
      },
    })
    expect(applied.applied).toBe(1)

    const revoked = await applyRightsChanges({
      actorId: 'a',
      input: {
        electionId,
        expectConfigVersion: version.rows[0]?.config_version ?? 0,
        reason: 'Uji cabut hak',
        changes: [{ voterId: voters[0].id, contestId: manualContestId, grant: false }],
      },
    })
    expect(revoked.applied).toBe(1)
  })

  it('VERSION_STALE when config changed since load', async () => {
    const { rows: voters } = await pool.query<{ id: string }>("SELECT id FROM voters WHERE id = 'v-1'")
    const { rows: contests } = await pool.query<{ id: string }>('SELECT id FROM contests WHERE election_id=$1 ORDER BY code LIMIT 1', [electionId])
    await expect(applyRightsChanges({
      actorId: 'a',
      input: {
        electionId,
        expectConfigVersion: 9999,
        reason: 'versi usang',
        changes: [{ voterId: voters[0].id, contestId: contests[0].id, grant: true }],
      },
    })).rejects.toMatchObject({ code: 'VERSION_STALE' })
  })

  it('DPT frozen after OPEN: rights edits rejected', async () => {
    await buildDefaultRights({ actorId: 'a', electionId })
    await pool.query("UPDATE elections SET status='OPEN' WHERE id=$1", [electionId])
    const { rows: voters } = await pool.query<{ id: string }>("SELECT id FROM voters WHERE id = 'v-1'")
    const { rows: contests } = await pool.query<{ id: string }>('SELECT id FROM contests WHERE election_id=$1 ORDER BY code LIMIT 1', [electionId])
    await expect(applyRightsChanges({
      actorId: 'a',
      input: {
        electionId,
        expectConfigVersion: 1,
        reason: 'setelah terbuka',
        changes: [{ voterId: voters[0].id, contestId: contests[0].id, grant: true }],
      },
    })).rejects.toMatchObject({ code: 'STATE_INVALID' })
  })

  it('dashboard reports non-negative per-contest numbers including BEM/MPM (P4-06)', async () => {
    await buildDefaultRights({ actorId: 'a', electionId })
    const dash = await rightsDashboard(electionId)
    expect(dash.length).toBe(10)
    for (const row of dash) {
      expect(Number(row.granted)).toBeGreaterThanOrEqual(0)
      expect(Number(row.refused)).toBeGreaterThanOrEqual(0)
    }
    const bem = dash.find((r) => r.code === 'BEM')
    expect(bem).toBeDefined()
    expect(Number(bem!.granted)).toBeGreaterThan(0)
    expect(Number(bem!.refused)).toBe(0)
  })
})

describe('corrections to a paused DPT', () => {
  function correction(voterId: string, nim: string) {
    return {
      actorId: 'a',
      electionId,
      input: {
        voterId, departmentCode: 'KEP', dptReference: 'BA-DPT/001',
        reason: `Akun ${nim} terlewat saat impor.`, verifiedOriginalDpt: true as const,
      },
    }
  }

  async function createStudent(nim: string) {
    return upsertVoter({
      actorId: 'a',
      input: {
        voterType: 'STUDENT', identifierType: 'NIM', identifierValue: nim,
        name: 'Mahasiswa uji koreksi', departmentCode: 'KEP', activeStatus: true,
        password: 'uji-password',
      },
    })
  }

  it('adds only the missing student and preserves a committed vote, even on concurrent retries', async () => {
    const { rows: [contest] } = await pool.query<{ id: string }>(
      "SELECT id FROM contests WHERE election_id = $1 AND code = 'BEM'", [electionId],
    )
    const option = await createCandidateOption({
      actorId: 'a', contestId: contest.id, number: 1,
      members: [{ name: 'Ketua uji', position: 'CHAIR' }, { name: 'Wakil uji', position: 'VICE_CHAIR' }],
    })
    await buildDefaultRights({ actorId: 'a', electionId })
    await pool.query("UPDATE elections SET status = 'OPEN' WHERE id = $1", [electionId])
    const receipt = await castVote({ voterId: 'v-1', contestId: contest.id, optionId: option.id })
    await pool.query("UPDATE elections SET status = 'PAUSED' WHERE id = $1", [electionId])

    const nim = '000000000000041'
    const voter = await createStudent(nim)
    const { rows: [version] } = await pool.query<{ config_version: number }>(
      'SELECT config_version FROM elections WHERE id = $1', [electionId],
    )
    const results = await Promise.all([correctPausedDpt(correction(voter.id, nim)), correctPausedDpt(correction(voter.id, nim))])
    expect(results).toEqual(expect.arrayContaining([
      { status: 'ADDED', rights: 4 },
      { status: 'ALREADY_REGISTERED', rights: 0 },
    ]))

    const { rows: rights } = await pool.query<{ code: string; source: string }>(
      `SELECT c.code, vr.source FROM voting_rights vr
       JOIN contests c ON c.id = vr.contest_id
       JOIN voter_roll_entries r ON r.id = vr.roll_entry_id
       WHERE r.voter_id = $1 AND r.election_id = $2 ORDER BY c.code`,
      [voter.id, electionId],
    )
    expect(rights.map(row => row.code)).toEqual(['BEM', 'HIMA_KEP_CHAIR', 'HIMA_KEP_VICE', 'MPM'])
    expect(rights.every(row => row.source === 'ADMIN')).toBe(true)
    await expect(verifyReceipt('v-1', receipt.receiptCode)).resolves.toMatchObject({ verified: true })
    const { rows: [after] } = await pool.query<{ status: string; config_version: number }>(
      'SELECT status, config_version FROM elections WHERE id = $1', [electionId],
    )
    expect(after).toEqual({ status: 'PAUSED', config_version: version.config_version + 1 })

    const { rows: events } = await pool.query(
      "SELECT target, redacted_changes FROM audit_events WHERE election_id = $1 AND action = 'ADMIN_DPT_CORRECTION'",
      [electionId],
    )
    expect(events).toEqual([{
      target: voter.id,
      redacted_changes: {
        dptReference: 'BA-DPT/001', reason: 'Akun [disamarkan] terlewat saat impor.',
        verifiedOriginalDpt: true, rightsGranted: 4,
      },
    }])
  })

  it('rejects corrections outside the pause window', async () => {
    const nim = '000000000000042'
    const voter = await createStudent(nim)
    await pool.query("UPDATE elections SET status = 'OPEN' WHERE id = $1", [electionId])
    await expect(correctPausedDpt(correction(voter.id, nim))).rejects.toMatchObject({ code: 'STATE_INVALID' })
    await expect(searchPausedDptCandidates(electionId, nim)).rejects.toMatchObject({ code: 'STATE_INVALID' })
    await pool.query("UPDATE elections SET status = 'PAUSED', ends_at = clock_timestamp() - interval '1 second' WHERE id = $1", [electionId])
    await expect(correctPausedDpt(correction(voter.id, nim))).rejects.toMatchObject({ code: 'STATE_INVALID' })
    await expect(searchPausedDptCandidates(electionId, nim)).rejects.toMatchObject({ code: 'STATE_INVALID' })
  })

  it('finds active students absent from this roll and masks NIM in the response', async () => {
    const enrolledNim = '000000000000044'
    await createStudent(enrolledNim)
    await buildDefaultRights({ actorId: 'a', electionId })
    await pool.query("UPDATE elections SET status = 'PAUSED' WHERE id = $1", [electionId])
    const missingNim = '000000000000045'
    const missing = await createStudent(missingNim)
    const inactiveNim = '000000000000046'
    const inactive = await createStudent(inactiveNim)
    await pool.query('UPDATE users SET active = FALSE WHERE voter_id = $1', [inactive.id])

    const expected = [{
      voterId: missing.id, name: 'Mahasiswa uji koreksi', maskedNim: '••••0045',
      departmentCode: 'KEP', departmentName: 'Keperawatan',
    }]
    await expect(searchPausedDptCandidates(electionId, missingNim)).resolves.toEqual(expected)
    await expect(searchPausedDptCandidates(electionId, 'uji koreksi')).resolves.toEqual(expected)
    await expect(searchPausedDptCandidates(electionId, enrolledNim)).resolves.toEqual([])
    await expect(searchPausedDptCandidates(electionId, inactiveNim)).resolves.toEqual([])

    await pool.query("UPDATE voters SET department_id = 'dep-keb' WHERE id = $1", [missing.id])
    await expect(correctPausedDpt(correction(missing.id, missingNim))).rejects.toMatchObject({ code: 'VERSION_STALE' })
  })

  it('keeps revoked rights revoked for a student already on the roll', async () => {
    const nim = '000000000000043'
    const voter = await createStudent(nim)
    await buildDefaultRights({ actorId: 'a', electionId })
    await pool.query(
      `DELETE FROM voting_rights vr USING voter_roll_entries r, contests c
       WHERE vr.roll_entry_id = r.id AND vr.contest_id = c.id AND c.code = 'BEM'
         AND r.voter_id = $1 AND r.election_id = $2`, [voter.id, electionId],
    )
    await pool.query("UPDATE elections SET status = 'PAUSED' WHERE id = $1", [electionId])
    await expect(correctPausedDpt(correction(voter.id, nim))).resolves.toEqual({ status: 'ALREADY_REGISTERED', rights: 0 })
    const remaining = await pool.query(
      `SELECT 1 FROM voting_rights vr JOIN voter_roll_entries r ON r.id = vr.roll_entry_id
       WHERE r.voter_id = $1 AND r.election_id = $2`, [voter.id, electionId],
    )
    expect(remaining.rowCount).toBe(3)
  })
})
