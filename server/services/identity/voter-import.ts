import { createHash, randomUUID } from 'node:crypto'
import ExcelJS from 'exceljs'
import { z } from 'zod'
import type { H3Event } from 'h3'
import { apiError } from '../../utils/errors'
import { getPool } from '../../../database/db'
import { recordAuditEvent } from '../audit/audit'
import { voterUpsertSchema, type VoterUpsert } from './voters'
import { hashPassword } from '../../utils/password'

/**
 * Voter import pipeline per SDD section 5/8 and TASKLIST P4-02..P4-05.
 * Supports Excel (.xlsx) and UTF-8 CSV (.csv) templates: rows carry field
 * CODES, NIM/NIP read as text so leading zeros survive. Validation is bounded
 * (<= 2,000 rows, max 2 MB) and rejects formulas, macros, unknown departments,
 * type/identifier mismatches, and duplicate identifiers within the same file.
 * Preview stores only counts/errors in import_batches; commit locks the batch
 * FOR UPDATE, re-checks state/expiry/file hash, and upserts voters and login
 * accounts atomically without overwriting existing passwords or admin rights.
 */

const MAX_ROWS = 2_000
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024
const REQUIRED_COLUMNS = ['VOTER_TYPE', 'IDENTIFIER_TYPE', 'IDENTIFIER_VALUE', 'NAME', 'DEPARTMENT_CODE', 'PASSWORD'] as const
const voterImportRowSchema = voterUpsertSchema.extend({ password: z.string().min(1, 'Password wajib diisi.').max(256) })

type ParsedRow = { row: number; input: VoterUpsert & { password: string } }
type RowError = { row: number; code: string; message: string }
type UploadKind = 'xlsx' | 'csv'

export interface ParseOptions {
  validDepartments?: ReadonlySet<string>
}

/**
 * P4-02 Excel template generator: DATA sheet with header codes and two sample
 * rows (marked CONTOH — skipped automatically), plus PETUNJUK sheet.
 */
export async function buildVoterTemplateXlsx(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('DATA')
  ws.getColumn(3).numFmt = '@'
  ws.getColumn(6).numFmt = '@'
  ws.addRow(REQUIRED_COLUMNS as unknown as string[]).commit()
  ws.addRow(['STUDENT', 'NIM', '21101152610086', 'CONTOH - Nama Mahasiswa', 'KEP', 'contohPassword123']).commit()
  ws.addRow(['LECTURER', 'NIP_LOCAL', '197512342005011005', 'CONTOH - Nama Dosen', 'KEB', 'contohPassword456']).commit()
  const notes = wb.addWorksheet('PETUNJUK')
  notes.addRow(['Kolom', 'Aturan']).commit()
  notes.addRow(['VOTER_TYPE', 'STUDENT atau LECTURER']).commit()
  notes.addRow(['IDENTIFIER_TYPE', 'NIM (mahasiswa) atau NIP_LOCAL (dosen); harus cocok dengan VOTER_TYPE']).commit()
  notes.addRow(['IDENTIFIER_VALUE', 'NIM/NIP murni angka; sel WAJIB format Teks supaya nol awal tidak hilang (panjang bebas, maksimal 64 digit)']).commit()
  notes.addRow(['NAME', 'Nama lengkap, maksimal 120 karakter']).commit()
  notes.addRow(['DEPARTMENT_CODE', 'KEP, KEB, KG, OP, atau OTHER untuk dosen/pejabat non-jurusan']).commit()
  notes.addRow(['PASSWORD', 'Password awal pemilih wajib diisi; tidak ditampilkan kembali setelah impor']).commit()
  notes.addRow(['UMUM', 'Hapus dua baris CONTOH sebelum impor; maksimal 2.000 baris data; jangan menambah kolom/berformula']).commit()
  return Buffer.from(await wb.xlsx.writeBuffer())
}

/**
 * UTF-8 CSV template generator (with BOM so Microsoft Excel preserves UTF-8).
 */
export function buildVoterTemplateCsv(): string {
  const lines = [
    REQUIRED_COLUMNS.join(','),
    'STUDENT,NIM,21101152610086,CONTOH - Nama Mahasiswa,KEP,contohPassword123',
    'LECTURER,NIP_LOCAL,197512342005011005,CONTOH - Nama Dosen,KEB,contohPassword456',
  ]
  return `\uFEFF${lines.join('\r\n')}\r\n`
}

function validateRow(
  rowNumber: number,
  rawInput: {
    voterType: string
    identifierType: string
    identifierValue: string
    name: string
    departmentCode: string
    password: string
  },
  seenKeys: Map<string, number>,
  options?: ParseOptions,
): { parsed?: ParsedRow; error?: RowError } {
  const zod = voterImportRowSchema.safeParse(rawInput)
  if (!zod.success) {
    const msg = zod.error.issues[0]?.message ?? 'Data tidak valid.'
    return { error: { row: rowNumber, code: 'VALIDATION_ERROR', message: msg } }
  }
  const data = zod.data
  if (data.voterType === 'STUDENT' && data.identifierType !== 'NIM') {
    return { error: { row: rowNumber, code: 'VALIDATION_ERROR', message: 'Mahasiswa (STUDENT) wajib memakai IDENTIFIER_TYPE = NIM.' } }
  }
  if (data.voterType === 'LECTURER' && data.identifierType !== 'NIP_LOCAL') {
    return { error: { row: rowNumber, code: 'VALIDATION_ERROR', message: 'Dosen (LECTURER) wajib memakai IDENTIFIER_TYPE = NIP_LOCAL.' } }
  }
  if (data.voterType === 'STUDENT' && data.departmentCode === 'OTHER') {
    return { error: { row: rowNumber, code: 'VALIDATION_ERROR', message: 'Kode OTHER hanya dapat dipakai untuk dosen atau pejabat non-jurusan.' } }
  }
  if (options?.validDepartments && !options.validDepartments.has(data.departmentCode)) {
    return { error: { row: rowNumber, code: 'VALIDATION_ERROR', message: `Kode jurusan "${data.departmentCode}" tidak dikenal (gunakan KEP, KEB, KG, OP, atau OTHER).` } }
  }
  const dedupKey = `${data.identifierType}:${data.identifierValue}`
  const firstRow = seenKeys.get(dedupKey)
  if (firstRow !== undefined) {
    return { error: { row: rowNumber, code: 'DUPLICATE_IN_FILE', message: `Identitas duplikat dalam berkas (sudah muncul di baris ${firstRow}).` } }
  }
  seenKeys.set(dedupKey, rowNumber)
  return { parsed: { row: rowNumber, input: data } }
}

/**
 * Parse an uploaded .xlsx workbook into bounded, typed rows + per-row errors.
 * Rejects formulas, VBA macro projects, extra sheets/columns, wrong header codes,
 * and corrupted workbooks cleanly.
 */
export async function parseVoterWorkbook(file: Buffer, options?: ParseOptions): Promise<{ rows: ParsedRow[]; errors: RowError[] }> {
  // Reject macro-enabled OOXML packages even if renamed to .xlsx.
  if (file.includes(Buffer.from('vbaProject.bin', 'ascii'))) {
    apiError('VALIDATION_ERROR', 'Berkas mengandung macro/VBA yang tidak diizinkan; gunakan templat .xlsx resmi.')
  }

  const wb = new ExcelJS.Workbook()
  try {
    await wb.xlsx.load(file as unknown as ExcelJS.Buffer)
  } catch {
    apiError('VALIDATION_ERROR', 'Berkas Excel (.xlsx) tidak dapat dibaca atau rusak. Unduh ulang templat resmi.')
  }

  const dataSheet = wb.worksheets[0]
  if (!dataSheet) apiError('VALIDATION_ERROR', 'File kosong atau tidak berisi sheet.')
  if (wb.worksheets.length > 2) apiError('VALIDATION_ERROR', 'Sheet lebih dari dua; gunakan templat resmi.')

  const headerRow = dataSheet.getRow(1)
  for (let c = 0; c < REQUIRED_COLUMNS.length; c++) {
    const cell = headerRow.getCell(c + 1)
    if (String(cell.value ?? '').trim() !== REQUIRED_COLUMNS[c]) {
      apiError('VALIDATION_ERROR', `Kolom ${c + 1} harus berkode ${REQUIRED_COLUMNS[c]}; gunakan templat resmi.`)
    }
  }
  const extra = headerRow.getCell(REQUIRED_COLUMNS.length + 1)
  if (extra.value !== null && extra.value !== undefined && String(extra.value).trim() !== '') {
    apiError('VALIDATION_ERROR', 'Kolom berlebih; gunakan templat resmi.')
  }

  const parsed: ParsedRow[] = []
  const errors: RowError[] = []
  const seenKeys = new Map<string, number>()

  dataSheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return
    if (rowNumber - 1 > MAX_ROWS) {
      errors.push({ row: rowNumber, code: 'LIMIT_EXCEEDED', message: 'Melebihi 2.000 baris; baris lebih tidak dibaca.' })
      return
    }
    for (let c = 1; c <= REQUIRED_COLUMNS.length; c++) {
      const cell = row.getCell(c)
      if (cell.value && typeof cell.value === 'object' && 'formula' in cell.value) {
        errors.push({ row: rowNumber, code: 'FORMULA_FORBIDDEN', message: 'Formula tidak diizinkan di dalam berkas impor.' })
        return
      }
    }
    const nameCell = String(row.getCell(4).value ?? '').trim()
    if (nameCell.startsWith('CONTOH')) return // sample rows in the template
    const raw = (col: number) => {
      const v = row.getCell(col).value
      if (v === null || v === undefined) return ''
      if (typeof v === 'object' && 'result' in v) return String((v as { result: unknown }).result ?? '')
      if (typeof v === 'object' && 'text' in v) return String((v as { text: unknown }).text ?? '')
      return String(v)
    }
    const result = validateRow(
      rowNumber,
      {
        voterType: raw(1).trim().toUpperCase(),
        identifierType: raw(2).trim().toUpperCase(),
        identifierValue: raw(3).trim(),
        name: raw(4).trim(),
        departmentCode: raw(5).trim().toUpperCase(),
        password: raw(6),
      },
      seenKeys,
      options,
    )
    if (result.error) errors.push(result.error)
    else if (result.parsed) parsed.push(result.parsed)
  })
  return { rows: parsed, errors }
}

/** Parse RFC-4180 CSV lines supporting both comma (`,`) and semicolon (`;`) delimiters. */
function parseCsvRecords(text: string, delimiter: ',' | ';'): string[][] {
  const records: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
      continue
    }
    if (ch === '"') {
      inQuotes = true
    } else if (ch === delimiter) {
      row.push(field)
      field = ''
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      field = ''
      records.push(row)
      row = []
    } else {
      field += ch
    }
  }
  if (inQuotes) {
    apiError('VALIDATION_ERROR', 'Format CSV tidak valid (tanda kutip tidak ditutup).')
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field)
    records.push(row)
  }
  return records
}

/**
 * Parse an uploaded UTF-8 .csv file into bounded, typed rows + per-row errors.
 * Auto-detects comma vs semicolon delimiter (common in Indonesian Excel exports).
 */
export function parseVoterCsv(file: Buffer, options?: ParseOptions): { rows: ParsedRow[]; errors: RowError[] } {
  const text = file.toString('utf8').replace(/^\uFEFF/, '')
  if (!text.trim()) apiError('VALIDATION_ERROR', 'Berkas CSV kosong.')

  const firstLine = text.split(/\r?\n/, 1)[0] ?? ''
  const commaCount = (firstLine.match(/,/g) ?? []).length
  const semiCount = (firstLine.match(/;/g) ?? []).length
  const delimiter: ',' | ';' = semiCount > commaCount ? ';' : ','

  const records = parseCsvRecords(text, delimiter)
  const header = records[0]
  if (!header || header.length < REQUIRED_COLUMNS.length) {
    apiError('VALIDATION_ERROR', 'Header CSV tidak sesuai templat resmi (6 kolom wajib).')
  }
  for (let c = 0; c < REQUIRED_COLUMNS.length; c++) {
    if ((header[c] ?? '').trim() !== REQUIRED_COLUMNS[c]) {
      apiError('VALIDATION_ERROR', `Kolom ${c + 1} harus berkode ${REQUIRED_COLUMNS[c]}; gunakan templat resmi.`)
    }
  }
  if (header.slice(REQUIRED_COLUMNS.length).some((cell) => cell.trim() !== '')) {
    apiError('VALIDATION_ERROR', 'Kolom berlebih; gunakan templat resmi.')
  }

  const parsed: ParsedRow[] = []
  const errors: RowError[] = []
  const seenKeys = new Map<string, number>()

  for (let idx = 1; idx < records.length; idx++) {
    const rowNumber = idx + 1
    const cols = records[idx]!
    if (cols.every((c) => c.trim() === '')) continue
    if (idx > MAX_ROWS) {
      errors.push({ row: rowNumber, code: 'LIMIT_EXCEEDED', message: 'Melebihi 2.000 baris; baris lebih tidak dibaca.' })
      continue
    }
    if (cols.slice(REQUIRED_COLUMNS.length).some((c) => c.trim() !== '')) {
      errors.push({ row: rowNumber, code: 'VALIDATION_ERROR', message: 'Jumlah kolom melebihi templat resmi.' })
      continue
    }
    // Reject spreadsheet formula strings in non-password columns.
    const formulaCell = cols.slice(0, 5).find((c) => /^\s*=/.test(c))
    if (formulaCell !== undefined) {
      errors.push({ row: rowNumber, code: 'FORMULA_FORBIDDEN', message: 'Formula tidak diizinkan di dalam berkas impor.' })
      continue
    }
    const nameCell = (cols[3] ?? '').trim()
    if (nameCell.startsWith('CONTOH')) continue

    const result = validateRow(
      rowNumber,
      {
        voterType: (cols[0] ?? '').trim().toUpperCase(),
        identifierType: (cols[1] ?? '').trim().toUpperCase(),
        identifierValue: (cols[2] ?? '').trim(),
        name: nameCell,
        departmentCode: (cols[4] ?? '').trim().toUpperCase(),
        password: (cols[5] ?? '').trim(),
      },
      seenKeys,
      options,
    )
    if (result.error) errors.push(result.error)
    else if (result.parsed) parsed.push(result.parsed)
  }
  return { rows: parsed, errors }
}

async function loadValidDepartments(): Promise<Set<string>> {
  const { rows } = await getPool().query<{ code: string }>('SELECT code FROM departments')
  return new Set(rows.map((r) => r.code))
}

async function parseUploadedVoters(file: Buffer, kind: UploadKind, options?: ParseOptions) {
  return kind === 'csv' ? parseVoterCsv(file, options) : await parseVoterWorkbook(file, options)
}

/** Read a multipart form file field, enforcing size and .xlsx/.csv extension (P4-03). */
async function readUpload(event: H3Event, field: string): Promise<{ buffer: Buffer; kind: UploadKind }> {
  const form = await readMultipartFormData(event)
  const part = form?.find((f) => f.name === field)
  if (!part?.data?.length) apiError('VALIDATION_ERROR', 'Berkas tidak ditemukan di field ' + field + '.')
  if (part.data.length > MAX_UPLOAD_BYTES) apiError('VALIDATION_ERROR', 'Ukuran berkas melebihi 2 MB.')
  const name = part.filename?.trim()
  if (!name) apiError('VALIDATION_ERROR', 'Nama berkas wajib disertakan (.xlsx atau .csv).')
  if (/\.xlsx$/i.test(name)) return { buffer: Buffer.from(part.data), kind: 'xlsx' }
  if (/\.csv$/i.test(name)) return { buffer: Buffer.from(part.data), kind: 'csv' }
  apiError('VALIDATION_ERROR', 'Format harus .xlsx atau .csv (unduh templat resmi).')
}

/**
 * Validation step (default mode): parse, map columns, validate departments &
 * duplicates, stage in import_batches, return per-row report plus preview.
 * Passwords are validated with the row but never included in the preview
 * response or stored in the staging record.
 */
export async function importVotersPreview(actorId: string, event: H3Event) {
  const { buffer: file, kind } = await readUpload(event, 'file')
  const validDepartments = await loadValidDepartments()
  const { rows, errors } = await parseUploadedVoters(file, kind, { validDepartments })
  const fileHash = createHash('sha256').update(file).digest('hex')
  const id = randomUUID()
  const pool = getPool()
  await pool.query(
    `INSERT INTO import_batches (id, state, counts, errors, created_by, expires_at)
     VALUES ($1, $2, $3, $4, $5, clock_timestamp() + interval '2 hours')`,
    [id, rows.length > 0 && errors.length === 0 ? 'VALIDATED' : 'FAILED',
      JSON.stringify({ validRows: rows.length, errorRows: errors.length }), JSON.stringify({ fileHash, errors }), actorId],
  )
  await recordAuditEvent(pool, { actorId, action: 'ADMIN_IMPORT_VALIDATE', target: id, changes: { format: kind, rows: rows.length, errors: errors.length } })
  return {
    batchId: id,
    fileHash,
    totalRows: rows.length,
    errorRows: errors,
    preview: rows.slice(0, 25).map((r) => ({
      row: r.row,
      voterType: r.input.voterType,
      identifierType: r.input.identifierType,
      identifierValue: r.input.identifierValue,
      name: r.input.name,
      departmentCode: r.input.departmentCode,
    })),
  }
}

/**
 * Commit step (P4-04): locks the VALIDATED batch FOR UPDATE, checks expiry and
 * file hash, upserts voters and login accounts atomically without overwriting
 * existing passwords or admin-adjusted rights.
 */
export async function commitVoterImport(actorId: string, event: H3Event) {
  const q = getQuery(event)
  const batchId = String(q.batchId ?? '')
  if (!batchId) apiError('VALIDATION_ERROR', 'batchId wajib ada.')
  const { buffer: file, kind } = await readUpload(event, 'file')
  const fileHash = createHash('sha256').update(file).digest('hex')
  const pool = getPool()

  // Early read before Argon2id pre-hashing so invalid batches fail fast.
  const preCheck = await pool.query<{ id: string; state: string; expired: boolean; errors: { fileHash?: string } | null }>(
    'SELECT id, state, COALESCE(expires_at <= clock_timestamp(), FALSE) AS expired, errors FROM import_batches WHERE id = $1',
    [batchId],
  )
  const pre = preCheck.rows[0]
  if (!pre) apiError('NOT_FOUND', 'Batch impor tidak ditemukan.')
  if (pre.state !== 'VALIDATED') apiError('STATE_INVALID', 'Batch tidak dapat di-commit (harus VALIDATED).')
  if (pre.expired) apiError('STATE_INVALID', 'Batch impor sudah kedaluwarsa; ulangi validasi berkas.')
  if (pre.errors?.fileHash !== fileHash) apiError('CONFLICT', 'Berkas berubah sejak validasi; ulangi validasi.')

  const validDepartments = await loadValidDepartments()
  const { rows: parsed_, errors } = await parseUploadedVoters(file, kind, { validDepartments })
  if (errors.length > 0 || parsed_.length === 0) {
    apiError('VALIDATION_ERROR', 'Berkas berubah sejak validasi; ulangi validasi.')
  }

  // Pre-hash passwords for voters without an existing login account BEFORE
  // opening the DB transaction so long Argon2id work never holds a pooled
  // connection or locks rows during 600-voter imports.
  const { rows: existingUsers } = await pool.query<{ identifier_type: string; identifier_value: string }>(
    'SELECT v.identifier_type, v.identifier_value FROM users u JOIN voters v ON v.id = u.voter_id',
  )
  const existingKeys = new Set(existingUsers.map((r) => `${r.identifier_type}:${r.identifier_value}`))
  const toHash = new Map<string, string>()
  for (const pr of parsed_) {
    const key = `${pr.input.identifierType}:${pr.input.identifierValue}`
    if (!existingKeys.has(key) && !toHash.has(key)) {
      toHash.set(key, pr.input.password)
    }
  }
  const precomputedHashes = new Map<string, string>()
  await Promise.all(
    [...toHash.entries()].map(async ([key, password]) => {
      precomputedHashes.set(key, await hashPassword(password))
    }),
  )

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    // Lock the batch row to prevent concurrent double-commits on the same batchId.
    const batch = await client.query<{ state: string; expired: boolean; errors: { fileHash?: string } | null }>(
      'SELECT state, COALESCE(expires_at <= clock_timestamp(), FALSE) AS expired, errors FROM import_batches WHERE id = $1 FOR UPDATE',
      [batchId],
    )
    const b = batch.rows[0]
    if (!b) apiError('NOT_FOUND', 'Batch impor tidak ditemukan.')
    if (b.state !== 'VALIDATED') apiError('STATE_INVALID', 'Batch sudah di-commit atau tidak valid.')
    if (b.expired) apiError('STATE_INVALID', 'Batch impor sudah kedaluwarsa; ulangi validasi berkas.')
    if (b.errors?.fileHash !== fileHash) apiError('CONFLICT', 'Berkas berubah sejak validasi; ulangi validasi.')

    const counts = { added: 0, updated: 0, skipped: 0, accountsCreated: 0 }
    for (const pr of parsed_) {
      const res = await client.query<{ id: string; inserted: boolean }>(
        `INSERT INTO voters (id, voter_type, identifier_type, identifier_value, name, department_id, active_status)
         SELECT $1, $2, $3, $4, $5, d.id, TRUE FROM departments d WHERE d.code = $6
         ON CONFLICT (identifier_type, identifier_value) DO UPDATE
           SET name = EXCLUDED.name, department_id = EXCLUDED.department_id, active_status = TRUE
         WHERE voters.voter_type = EXCLUDED.voter_type
         RETURNING id, (xmax = 0) AS inserted`,
        [randomUUID(), pr.input.voterType, pr.input.identifierType, pr.input.identifierValue, pr.input.name, pr.input.departmentCode],
      )
      if (!res.rows[0]) {
        counts.skipped++ // type mismatch with existing voter
      } else {
        if (res.rows[0].inserted) counts.added++
        else counts.updated++
        const existingAccount = await client.query<{ id: string; active: boolean }>(
          'SELECT id, active FROM users WHERE voter_id = $1 FOR UPDATE',
          [res.rows[0].id],
        )
        if (!existingAccount.rows[0]) {
          const key = `${pr.input.identifierType}:${pr.input.identifierValue}`
          const passwordHash = precomputedHashes.get(key) ?? await hashPassword(pr.input.password)
          await client.query(
            `INSERT INTO users (id, login_kind, login_identifier, password_hash, voter_id)
             VALUES ($1, $2, $3, $4, $5)`,
            [randomUUID(), pr.input.voterType, pr.input.identifierValue, passwordHash, res.rows[0].id],
          )
          counts.accountsCreated++
        } else if (!existingAccount.rows[0].active) {
          // Keep login account active_status in sync with reactivated voter row.
          await client.query('UPDATE users SET active = TRUE WHERE id = $1', [existingAccount.rows[0].id])
        }
      }
    }
    await client.query(
      "UPDATE import_batches SET state = 'COMMITTED', counts = $2 WHERE id = $1",
      [batchId, JSON.stringify(counts)],
    )
    await recordAuditEvent(client, { actorId, action: 'ADMIN_IMPORT_COMMIT', target: batchId, changes: { format: kind, ...counts } })
    await client.query('COMMIT')
    return { batchId, ...counts }
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined)
    throw err
  } finally {
    client.release()
  }
}
