import { randomUUID } from 'node:crypto'
import type { PoolClient } from 'pg'
import { z } from 'zod'
import { apiError } from '../../utils/errors'
import { getPool } from '../../../database/db'
import type { DptCorrectionCandidate } from '../../../shared/types/voter'
import { recordAuditEvent } from '../audit/audit'
import { lockElection } from './state'

/**
 * Voting rights per SDD sections 3/5 (TASKLIST P4-06/P4-07/P4-08).
 * Default rights: four per student voters matching their department scope —
 * BEM pair, MPM pair, chair Hima, vice chair Hima. Grants/revokes are
 * targeted (never retargetable), audited with a reason, and rejected when
 * the election config_version changed since the admin loaded the page
 * (VERSION_STALE per T-08). Routine edits are limited to DRAFT/READY.
 */

export const rightsChangeSchema = z.object({
  electionId: z.string().min(1),
  expectConfigVersion: z.number().int().min(1),
  changes: z.array(z.object({
    voterId: z.string().min(1),
    contestId: z.string().min(1),
    grant: z.boolean(),
  })).min(1).max(5_000),
  reason: z.string().min(3).max(500),
})

export type RightsChange = z.infer<typeof rightsChangeSchema>

export const dptCorrectionSchema = z.object({
  voterId: z.string().min(1).max(64),
  departmentCode: z.string().min(1).max(32),
  dptReference: z.string().trim().min(3).max(120),
  reason: z.string().trim().min(3).max(500),
  verifiedOriginalDpt: z.literal(true),
})

export const dptCandidateSearchSchema = z.object({
  query: z.string().trim().min(1).max(120),
})

const OPENER_STATUSES = ['DRAFT', 'READY'] as const

async function grantScopedRights(client: PoolClient, electionId: string, rollEntryId: string | null) {
  const { rowCount } = await client.query(
    `INSERT INTO voting_rights (id, roll_entry_id, contest_id, election_id, source)
     SELECT r.id || ':' || c.id, r.id, c.id, $1,
            CASE WHEN $2::text IS NULL THEN 'DEFAULT' ELSE 'ADMIN' END
     FROM voter_roll_entries r
     JOIN voters v ON v.id = r.voter_id
     JOIN contests c ON c.election_id = r.election_id
        AND (c.scope_department_id IS NULL OR c.scope_department_id = r.department_id_snapshot)
     WHERE r.election_id = $1 AND v.active_status = TRUE AND ($2::text IS NULL OR r.id = $2)
     ON CONFLICT (roll_entry_id, contest_id) DO NOTHING`,
    [electionId, rollEntryId],
  )
  return rowCount ?? 0
}

/** Build the four default rights per voter from their department's contests. */
export async function buildDefaultRights(opts: { actorId: string; electionId: string }) {
  const pool = getPool()
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows: elections } = await client.query<{ status: string }>(
      'SELECT status FROM elections WHERE id = $1 FOR UPDATE', [opts.electionId],
    )
    const election = elections[0]
    if (!election) apiError('NOT_FOUND', 'Periode tidak ditemukan.')
    if (!OPENER_STATUSES.includes(election.status as typeof OPENER_STATUSES[number])) {
      apiError('STATE_INVALID', 'Hak dasar hanya dibentuk saat DRAFT/READY.')
    }

    // Roll: every active voter of a mapped department; lecturers with a
    // mapped department also receive Hima rights, while OTHER receives BEM/MPM.
    const { rowCount: rollCount } = await client.query(
      `INSERT INTO voter_roll_entries (id, election_id, voter_id, voter_type_snapshot, department_id_snapshot)
       SELECT $1 || v.id, $1, v.id, v.voter_type, v.department_id
       FROM voters v
       WHERE v.active_status = TRUE AND v.department_id IS NOT NULL
       ON CONFLICT (election_id, voter_id) DO NOTHING`,
      [opts.electionId],
    )

    const rightsCount = await grantScopedRights(client, opts.electionId, null)
    await recordAuditEvent(client, {
      actorId: opts.actorId,
      electionId: opts.electionId,
      action: 'ADMIN_BUILD_DEFAULT_RIGHTS',
      target: opts.electionId,
      changes: { rolled: rollCount ?? 0, rights: rightsCount },
    })
    await client.query('COMMIT')
    return { rolled: rollCount ?? 0, rights: rightsCount }
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}

export async function searchPausedDptCandidates(electionId: string, query: string): Promise<DptCorrectionCandidate[]> {
  const pool = getPool()
  const { rows: [election] } = await pool.query<{ status: string; expired: boolean }>(
    'SELECT status, COALESCE(ends_at <= clock_timestamp(), FALSE) AS expired FROM elections WHERE id = $1',
    [electionId],
  )
  if (!election) apiError('NOT_FOUND', 'Periode tidak ditemukan.')
  if (election.status !== 'PAUSED' || election.expired) {
    apiError('STATE_INVALID', 'Pencarian koreksi DPT tersedia saat voting dijeda dan jadwal masih berlangsung.')
  }

  const { rows } = await pool.query<DptCorrectionCandidate>(
    `SELECT v.id AS "voterId", v.name,
            CASE WHEN char_length(v.identifier_value) > 4 THEN '••••' || right(v.identifier_value, 4)
                 ELSE '••••' END AS "maskedNim",
            d.code AS "departmentCode", d.name AS "departmentName"
     FROM voters v
     JOIN users u ON u.voter_id = v.id
     JOIN departments d ON d.id = v.department_id
     WHERE v.identifier_type = 'NIM' AND v.voter_type = 'STUDENT'
       AND v.active_status AND u.active AND u.login_kind = 'STUDENT'
       AND NOT EXISTS (
         SELECT 1 FROM voter_roll_entries r WHERE r.election_id = $1 AND r.voter_id = v.id
       )
       AND (
         v.identifier_value = $2 OR lower(v.name) = lower($2)
         OR (char_length($2) >= 3 AND (
           starts_with(v.identifier_value, $2) OR strpos(lower(v.name), lower($2)) > 0
         ))
       )
     ORDER BY (v.identifier_value = $2) DESC, v.name, v.id
     LIMIT 8`,
    [electionId, query],
  )
  return rows
}

export async function correctPausedDpt(opts: {
  actorId: string
  electionId: string
  input: z.infer<typeof dptCorrectionSchema>
}) {
  const { actorId, electionId, input } = opts
  const client = await getPool().connect()
  try {
    await client.query('BEGIN')
    const election = await lockElection(client, electionId)
    if (election.status !== 'PAUSED') {
      apiError('STATE_INVALID', 'Koreksi DPT hanya bisa dilakukan saat voting dijeda.')
    }

    const { rows: [voter] } = await client.query<{
      id: string
      identifier_value: string
      department_id: string | null
      department_code: string | null
    }>(
      `SELECT v.id, v.identifier_value, v.department_id, d.code AS department_code
       FROM voters v JOIN users u ON u.voter_id = v.id
       LEFT JOIN departments d ON d.id = v.department_id
       WHERE v.id = $1 AND v.identifier_type = 'NIM' AND v.voter_type = 'STUDENT'
         AND v.active_status AND u.active AND u.login_kind = 'STUDENT'
       FOR UPDATE OF v, u`,
      [input.voterId],
    )
    if (!voter) apiError('NOT_FOUND', 'Akun mahasiswa aktif belum ditemukan. Periksa NIM di menu Pemilih.')
    if (!voter.department_id) apiError('VALIDATION_ERROR', 'Lengkapi jurusan mahasiswa sebelum melakukan koreksi.')
    if (voter.department_code !== input.departmentCode) {
      apiError('VERSION_STALE', 'Jurusan mahasiswa berubah. Cari ulang dan cocokkan datanya dengan DPT awal.')
    }

    const { rows: [clock] } = await client.query<{ now: Date }>('SELECT clock_timestamp() AS now')
    if (election.ends_at && (!clock || clock.now >= election.ends_at)) {
      apiError('STATE_INVALID', 'Jadwal voting sudah berakhir. Koreksi DPT tidak dapat disimpan.')
    }

    const rollEntryId = randomUUID()
    const { rowCount } = await client.query(
      `INSERT INTO voter_roll_entries (id, election_id, voter_id, voter_type_snapshot, department_id_snapshot)
       VALUES ($1, $2, $3, 'STUDENT', $4)
       ON CONFLICT (election_id, voter_id) DO NOTHING`,
      [rollEntryId, electionId, voter.id, voter.department_id],
    )
    if (!rowCount) {
      await client.query('COMMIT')
      return { status: 'ALREADY_REGISTERED' as const, rights: 0 }
    }

    const rights = await grantScopedRights(client, electionId, rollEntryId)
    if (!rights) apiError('STATE_INVALID', 'Periode ini belum memiliki kontes untuk mahasiswa tersebut.')

    await client.query('UPDATE elections SET config_version = config_version + 1 WHERE id = $1', [electionId])
    await recordAuditEvent(client, {
      actorId,
      electionId,
      action: 'ADMIN_DPT_CORRECTION',
      target: voter.id,
      changes: {
        dptReference: input.dptReference.replaceAll(voter.identifier_value, '[disamarkan]'),
        reason: input.reason.replaceAll(voter.identifier_value, '[disamarkan]'),
        verifiedOriginalDpt: input.verifiedOriginalDpt,
        rightsGranted: rights,
      },
    })
    await client.query('COMMIT')
    return { status: 'ADDED' as const, rights }
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

/** Compact per-contest rights dashboard for a period (P4-06). */
export async function rightsDashboard(electionId: string) {
  const pool = getPool()
  const { rows } = await pool.query<{ code: string; title: string; office: string; granted: string; rolled: string; refused: string }>(
    `SELECT c.code, c.title || ' (' || c.office || ')' AS title,
            count(vr.id)::text AS granted,
            (SELECT count(*) FROM voter_roll_entries x WHERE x.election_id = c.election_id)::text AS rolled,
            GREATEST(
              (SELECT count(*) FROM voter_roll_entries x WHERE x.election_id = c.election_id
                 AND (c.scope_department_id IS NULL OR x.department_id_snapshot = c.scope_department_id))
              - count(vr.id),
              0
            )::text AS refused
     FROM contests c
     LEFT JOIN voting_rights vr ON vr.contest_id = c.id
     WHERE c.election_id = $1
     GROUP BY c.id
     ORDER BY c.code`,
    [electionId],
  )
  return rows
}

/**
 * Grant/revoke batch (P4-07): targets fixed per item (contest+voter, never a
 * movable list reason), every change audited with the reason, VERSION_STALE
 * when expectConfigVersion does not match, DRAFT/READY-only.
 */
export async function applyRightsChanges(opts: { actorId: string; input: z.infer<typeof rightsChangeSchema> }) {
  const pool = getPool()
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows: elections } = await client.query<{ status: string; config_version: number }>(
      'SELECT status, config_version FROM elections WHERE id = $1 FOR UPDATE', [opts.input.electionId],
    )
    const election = elections[0]
    if (!election) apiError('NOT_FOUND', 'Periode tidak ditemukan.')
    if (!OPENER_STATUSES.includes(election.status as typeof OPENER_STATUSES[number])) {
      apiError('STATE_INVALID', 'Hak pilih dapat diubah hanya saat DRAFT/READY (DPT terkunci setelah OPEN).')
    }
    if (election.config_version !== opts.input.expectConfigVersion) {
      apiError('VERSION_STALE', 'Konfigurasi berubah sejak data dimuat; muat ulang sebelum menyimpan.')
    }

    const applied: string[] = []
    for (const ch of opts.input.changes) {
      let res: { rows: { id: string }[] }
      if (ch.grant) {
        // $1 generated id, $2 election, $3 contest, $4 voter
        res = await client.query<{ id: string }>(
          `WITH roll AS (
             SELECT id FROM voter_roll_entries WHERE election_id = $2 AND voter_id = $4
           )
           INSERT INTO voting_rights (id, roll_entry_id, contest_id, election_id, source)
           SELECT $1::text, roll.id, $3::text, $2::text, 'ADMIN' FROM roll
           ON CONFLICT (roll_entry_id, contest_id) DO NOTHING
           RETURNING id`,
          [randomUUID(), opts.input.electionId, ch.contestId, ch.voterId],
        )
      } else {
        // $1 voter, $2 election, $3 contest
        res = await client.query<{ id: string }>(
          `DELETE FROM voting_rights vr USING voter_roll_entries r
           WHERE vr.roll_entry_id = r.id AND r.voter_id = $1 AND vr.contest_id = $3
             AND r.election_id = $2
           RETURNING vr.id`,
          [ch.voterId, opts.input.electionId, ch.contestId],
        )
      }
      if (res.rows[0]) {
        applied.push(ch.voterId + ':' + ch.contestId)
        await recordAuditEvent(client, {
          actorId: opts.actorId,
          electionId: opts.input.electionId,
          action: ch.grant ? 'ADMIN_GRANT_RIGHT' : 'ADMIN_REVOKE_RIGHT',
          target: ch.voterId + '/' + ch.contestId,
          changes: { reason: opts.input.reason },
        })
      }
    }
    await client.query('COMMIT')
    return { applied: applied.length, reverted: opts.input.changes.length - applied.length }
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}
