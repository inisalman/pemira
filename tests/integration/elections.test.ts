import { describe, expect, it, beforeAll, afterAll } from 'vitest'
import { execSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { Pool } from 'pg'
import { closePool } from '../../database/db'
import { createElection, updateElectionSchedule } from '../../server/services/elections/elections'
import { canTransition } from '../../server/services/elections/state'
import { createContest, createCandidateOption, updateCandidateOption, deleteCandidateOption } from '../../server/services/elections/candidates'
import { checkReadiness, setReady } from '../../server/services/elections/readiness'
import { proposeAction, approveAction, emergencyPause } from '../../server/services/elections/approvals'
import { ApiError } from '../../server/utils/errors'

/**
 * PH-3 integration tests (TASKLIST P3-07): incomplete candidates, duplicate
 * numbers, PAIR/SINGLE member rules, post-freeze edits, self-approval,
 * stale config version.
 */

const ADMIN_DB = process.env.TEST_ADMIN_DB_URL ?? 'postgres://salman@localhost:5432/postgres'
const TEST_DB = `pemira_el_${randomUUID().slice(0, 8)}`
const DB_URL = `${ADMIN_DB.replace(/\/postgres$/, '')}/${TEST_DB}`

let pool: Pool

function expectApiError(fn: () => Promise<unknown>, code: string): Promise<void> {
  return fn().then(
    () => { throw new Error(`Expected ApiError ${code}`) },
    (err) => {
      const e = err as ApiError
      // Match by code, not instanceof: module may be duplicated via alias imports.
      expect(e?.code ?? (e instanceof Error ? `plain: ${e.message}` : String(e))).toBe(code)
    },
  )
}

beforeAll(async () => {
  // services bind getPool() lazily from env — must point at the same DB as `pool`
  process.env.DATABASE_URL = DB_URL
  process.env.NUXT_DATABASE_URL = DB_URL
  execSync(`psql "${ADMIN_DB}" -c "CREATE DATABASE ${TEST_DB}"`, { stdio: 'pipe' })
  execSync('npx tsx database/migrate.ts', { env: { ...process.env, DATABASE_URL: DB_URL }, stdio: 'pipe' })
  pool = new Pool({ connectionString: DB_URL })
  // actor FK: create test admin users so audit_events.actor_id resolves
  for (const actor of ['a', 'pauser', 'proposer1', 'approver1', 'p1']) {
    await pool.query(
      "INSERT INTO users (id, login_kind, login_identifier, password_hash) VALUES ($1, 'ADMIN', $2, 'x') ON CONFLICT DO NOTHING",
      [actor, actor],
    )
  }
})

afterAll(async () => {
  await pool?.end()
  await closePool() // services hold pooled connections that block DROP
  // best effort: parallel suites may still hold connections past closePool
  try { execSync(`psql "${ADMIN_DB}" -c "DROP DATABASE ${TEST_DB}"`, { stdio: 'pipe' }) } catch { /* lagging pool */ }
})

describe('state machine', () => {
  it('rejects illegal transitions', () => {
    expect(canTransition('DRAFT', 'OPEN')).toBe(false)
    expect(canTransition('OPEN', 'READY')).toBe(false)
    expect(canTransition('PAUSED', 'READY')).toBe(false)
    expect(canTransition('DRAFT', 'READY')).toBe(true)
    expect(canTransition('READY', 'OPEN')).toBe(true)
    expect(canTransition('OPEN', 'PAUSED')).toBe(true)
    expect(canTransition('CLOSED', 'PUBLISHED')).toBe(true)
  })

  it('draft schedule ordering validated', async () => {
    const admin = randomUUID()
    await expectApiError(
      () => createElection({ actorId: admin, name: 'Bad Schedule', startsAt: new Date('2026-10-02T00:00:00Z'), endsAt: new Date('2026-10-01T00:00:00Z') }),
      'VALIDATION_ERROR',
    )
  })

  it('config change only in DRAFT', async () => {
    const { id: electionId } = await createElection({ actorId: 'a', name: 'Freeze Test' })
    await pool.query("UPDATE elections SET status='OPEN' WHERE id=$1", [electionId])
    await expectApiError(
      () => updateElectionSchedule({ actorId: 'a', electionId, name: 'New Name' }),
      'STATE_INVALID',
    )
  })
})

describe('candidate validation', () => {
  let electionId: string
  let bemContest: string
  let chairContest: string

  beforeAll(async () => {
    const { id } = await createElection({ actorId: 'a', name: 'Candidates Test', skipDefaultContests: true })
    electionId = id
    const bem = await createContest({ actorId: 'a', electionId, code: 'BEM', title: 'BEM', office: 'PAIR', optionType: 'PAIR' })
    bemContest = bem.id
    const chair = await createContest({ actorId: 'a', electionId, code: 'HIMA_KEP_CHAIR', title: 'Ketua Hima', office: 'CHAIR', optionType: 'SINGLE' })
    chairContest = chair.id
  })

  it('rejects PAIR office with wrong optionType', async () => {
    await expectApiError(
      () => createContest({ actorId: 'a', electionId, code: 'BAD', title: 'Bad', office: 'PAIR', optionType: 'SINGLE' }),
      'VALIDATION_ERROR',
    )
  })

  it('PAIR option requires exactly chair+vice, chair+vice positions', async () => {
    await expectApiError(
      () => createCandidateOption({ actorId: 'a', contestId: bemContest, number: 1, members: [{ name: 'A', position: 'CHAIR' }] }),
      'VALIDATION_ERROR',
    )
    await expectApiError(
      () => createCandidateOption({ actorId: 'a', contestId: bemContest, number: 1, members: [{ name: 'A', position: 'VICE_CHAIR' }, { name: 'B', position: 'VICE_CHAIR' }] }),
      'VALIDATION_ERROR',
    )
    const ok = await createCandidateOption({
      actorId: 'a', contestId: bemContest, number: 1,
      members: [{ name: 'Ketua BEM', position: 'CHAIR' }, { name: 'Wakil BEM', position: 'VICE_CHAIR' }],
      motto: 'm', vision: 'v', mission: 'mi',
    })
    expect(ok.id).toBeTruthy()
  })

  it('duplicate number in same contest rejected', async () => {
    await expectApiError(
      () => createCandidateOption({
        actorId: 'a', contestId: bemContest, number: 1,
        members: [{ name: 'X', position: 'CHAIR' }, { name: 'Y', position: 'VICE_CHAIR' }],
      }),
      'VALIDATION_ERROR',
    )
  })

  it('SINGLE member position must match office', async () => {
    await expectApiError(
      () => createCandidateOption({ actorId: 'a', contestId: chairContest, number: 1, members: [{ name: 'Wrong', position: 'VICE_CHAIR' }] }),
      'VALIDATION_ERROR',
    )
    const ok = await createCandidateOption({ actorId: 'a', contestId: chairContest, number: 1, members: [{ name: 'Ketua Hima', position: 'CHAIR' }] })
    expect(ok.id).toBeTruthy()
  })

  it('updates fail after freeze (READY)', async () => {
    await pool.query("UPDATE elections SET status='READY' WHERE id=$1", [electionId])
    const option = await pool.query<{ id: string }>('SELECT o.id FROM candidate_options o JOIN contests c ON c.id=o.contest_id WHERE c.election_id=$1 LIMIT 1', [electionId])
    await expectApiError(
      () => updateCandidateOption({ actorId: 'a', optionId: option.rows[0].id, motto: 'changed after freeze' }),
      'STATE_INVALID',
    )
    await expectApiError(
      () => deleteCandidateOption({ actorId: 'a', optionId: option.rows[0].id }),
      'STATE_INVALID',
    )
  })

  it('update rejects duplicate number and delete removes option in DRAFT', async () => {
    const { id: eId } = await createElection({ actorId: 'a', name: 'Delete Cand Test', skipDefaultContests: true })
    const c = await createContest({ actorId: 'a', electionId: eId, code: 'BEM', title: 'BEM', office: 'PAIR', optionType: 'PAIR' })
    const o1 = await createCandidateOption({ actorId: 'a', contestId: c.id, number: 1, members: [{ name: 'A1', position: 'CHAIR' }, { name: 'B1', position: 'VICE_CHAIR' }] })
    const o2 = await createCandidateOption({ actorId: 'a', contestId: c.id, number: 2, members: [{ name: 'A2', position: 'CHAIR' }, { name: 'B2', position: 'VICE_CHAIR' }] })
    await expectApiError(
      () => updateCandidateOption({ actorId: 'a', optionId: o2.id, number: 1 }),
      'VALIDATION_ERROR',
    )
    await deleteCandidateOption({ actorId: 'a', optionId: o1.id })
    // Number 1 can now be reused cleanly
    const reused = await createCandidateOption({ actorId: 'a', contestId: c.id, number: 1, members: [{ name: 'A3', position: 'CHAIR' }, { name: 'B3', position: 'VICE_CHAIR' }] })
    expect(reused.id).toBeTruthy()
  })
})

describe('readiness and approvals', () => {
  beforeAll(async () => {
    for (const actor of ['p1', 'proposer1', 'approver1', 'pauser', 'a']) {
      await pool.query(
        "INSERT INTO users (id, login_kind, login_identifier, password_hash) VALUES ($1, 'ADMIN', $2, 'x') ON CONFLICT DO NOTHING",
        [actor, actor],
      )
    }
  })

  it('empty contests or incomplete candidates block READY; < 10 complete contests allowed', async () => {
    const { id: emptyId } = await createElection({ actorId: 'a', name: 'Empty Test', startsAt: new Date('2026-11-01T00:00:00Z'), endsAt: new Date('2026-11-02T00:00:00Z'), skipDefaultContests: true })
    const emptyCheck = await checkReadiness(emptyId)
    expect(emptyCheck.ready).toBe(false)
    expect(emptyCheck.problems.join(' ')).toContain('Belum ada kontes')

    const { id: partialId } = await createElection({ actorId: 'a', name: 'Partial Test', startsAt: new Date('2026-11-01T00:00:00Z'), endsAt: new Date('2026-11-02T00:00:00Z'), skipDefaultContests: true })
    const bem = await createContest({ actorId: 'a', electionId: partialId, code: 'BEM', title: 'BEM', office: 'PAIR', optionType: 'PAIR' })
    const opt = await createCandidateOption({
      actorId: 'a', contestId: bem.id, number: 1,
      members: [{ name: 'Ketua', position: 'CHAIR' }, { name: 'Wakil', position: 'VICE_CHAIR' }],
      motto: 'm', vision: 'v', mission: 'mi',
    })
    // Photo missing still blocks READY
    expect((await checkReadiness(partialId)).ready).toBe(false)
    await pool.query('UPDATE candidate_options SET photo_key = $1 WHERE id = $2', ['test-photo.webp', opt.id])
    // 1 complete contest + valid schedule can be marked READY without requiring all 10
    const readyCheck = await checkReadiness(partialId)
    expect(readyCheck.ready).toBe(true)
    expect(readyCheck.problems).toEqual([])
  })

  it('CLOSE_EARLY is allowed from PAUSED and executes atomically on approval', async () => {
    const { id: electionId } = await createElection({ actorId: 'a', name: 'Pause Close Test' })
    await pool.query("UPDATE elections SET status='OPEN' WHERE id=$1", [electionId])
    await emergencyPause({ actorId: 'pauser', electionId, reason: 'insiden jaringan' })
    const closeProposal = await proposeAction({ actorId: 'proposer1', electionId, kind: 'CLOSE_EARLY' })
    expect(closeProposal.requiresApproval).toBe(true)
    await approveAction({ approverId: 'approver1', actionId: closeProposal.id })
    const { rows } = await pool.query<{ status: string }>('SELECT status FROM elections WHERE id = $1', [electionId])
    expect(rows[0]?.status).toBe('CLOSED')
  })

  it('self-approval rejected; stale version rejected', async () => {
    const { id: electionId } = await createElection({ actorId: 'a', name: 'Approve Test' })
    await pool.query("UPDATE elections SET status='READY' WHERE id=$1", [electionId])
    // OPEN action executes immediately (single-officer open per D-10 flow shaping)
    const proposal = await proposeAction({ actorId: 'p1', electionId, kind: 'OPEN' })
    expect(proposal.requiresApproval).toBe(false)

    await emergencyPause({ actorId: 'pauser', electionId, reason: 'uji jeda' })
    const recover = await proposeAction({ actorId: 'proposer1', electionId, kind: 'RECOVER' })
    expect(recover.requiresApproval).toBe(true)

    await expectApiError(
      () => approveAction({ approverId: 'proposer1', actionId: recover.id }),
      'FORBIDDEN',
    )

    // bump config_version to make the proposal stale
    await pool.query('UPDATE elections SET config_version = config_version + 1 WHERE id = $1', [electionId])
    await expectApiError(
      () => approveAction({ approverId: 'approver1', actionId: recover.id }),
      'VERSION_STALE',
    )
  })
})
