import { describe, expect, it } from 'vitest'
import { readFile } from 'node:fs/promises'
import {
  buildVoterTemplateCsv,
  buildVoterTemplateXlsx,
  parseVoterCsv,
  parseVoterWorkbook,
} from '../../server/services/identity/voter-import'

const VALID_DEPARTMENTS = new Set(['KEP', 'KEB', 'KG', 'OP', 'OTHER'])

describe('voter import CSV & XLSX parser', () => {
  it('round-trips generated CSV template skipping CONTOH rows', () => {
    const csv = buildVoterTemplateCsv()
    const { rows, errors } = parseVoterCsv(Buffer.from(csv, 'utf8'), { validDepartments: VALID_DEPARTMENTS })
    expect(rows).toHaveLength(0)
    expect(errors).toHaveLength(0)
  })

  it('parses UTF-8 CSV with comma or semicolon delimiter and preserves leading zeros', () => {
    const commaCsv = [
      'VOTER_TYPE,IDENTIFIER_TYPE,IDENTIFIER_VALUE,NAME,DEPARTMENT_CODE,PASSWORD',
      'STUDENT,NIM,001234567890,"Siti Aminah, A.Md",KEP,rahasia123',
      'LECTURER,NIP_LOCAL,019800101001,Dr. Budi Santoso,OTHER,dosen456',
    ].join('\n')
    const comma = parseVoterCsv(Buffer.from(`\uFEFF${commaCsv}`, 'utf8'), { validDepartments: VALID_DEPARTMENTS })
    expect(comma.errors).toEqual([])
    expect(comma.rows).toHaveLength(2)
    expect(comma.rows[0]?.input.identifierValue).toBe('001234567890')
    expect(comma.rows[0]?.input.name).toBe('Siti Aminah, A.Md')
    expect(comma.rows[1]?.input.departmentCode).toBe('OTHER')

    const semiCsv = [
      'VOTER_TYPE;IDENTIFIER_TYPE;IDENTIFIER_VALUE;NAME;DEPARTMENT_CODE;PASSWORD',
      'STUDENT;NIM;009876543210;Rina Putri;KEB;sandi789',
    ].join('\r\n')
    const semi = parseVoterCsv(Buffer.from(semiCsv, 'utf8'), { validDepartments: VALID_DEPARTMENTS })
    expect(semi.errors).toEqual([])
    expect(semi.rows).toHaveLength(1)
    expect(semi.rows[0]?.input.identifierValue).toBe('009876543210')
  })

  it('rejects type/identifier mismatch, unknown department, duplicates, and formula rows', () => {
    const badCsv = [
      'VOTER_TYPE,IDENTIFIER_TYPE,IDENTIFIER_VALUE,NAME,DEPARTMENT_CODE,PASSWORD',
      'STUDENT,NIP_LOCAL,21100001,Salah Pasangan,KEP,sandi123',
      'STUDENT,NIM,21100002,Jurusan Typo,KEPERAWATAN,sandi123',
      'STUDENT,NIM,21100003,Duplikat Pertama,KEP,sandi123',
      'STUDENT,NIM,21100003,Duplikat Kedua,KEP,sandi456',
      'STUDENT,NIM,21100004,=1+1,KEP,sandi123',
    ].join('\n')
    const { rows, errors } = parseVoterCsv(Buffer.from(badCsv, 'utf8'), { validDepartments: VALID_DEPARTMENTS })
    expect(rows).toHaveLength(1)
    expect(rows[0]?.input.identifierValue).toBe('21100003')
    expect(errors.map((e) => e.code)).toEqual([
      'VALIDATION_ERROR',
      'VALIDATION_ERROR',
      'DUPLICATE_IN_FILE',
      'FORMULA_FORBIDDEN',
    ])
  })

  it('rejects corrupted xlsx and macro-enabled packages cleanly with VALIDATION_ERROR', async () => {
    await expect(parseVoterWorkbook(Buffer.from('not a zip file', 'utf8')))
      .rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    await expect(parseVoterWorkbook(Buffer.from('PK\x03\x04...vbaProject.bin...', 'binary')))
      .rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })

  it('ready-to-share committee template files parse cleanly', async () => {
    const xlsxBuf = await readFile('docs/templates/templat-impor-pemilih.xlsx')
    const csvBuf = await readFile('docs/templates/templat-impor-pemilih.csv')
    const x = await parseVoterWorkbook(xlsxBuf, { validDepartments: VALID_DEPARTMENTS })
    const c = parseVoterCsv(csvBuf, { validDepartments: VALID_DEPARTMENTS })
    expect(x.errors).toEqual([])
    expect(c.errors).toEqual([])
    // Also verify dynamic template generator matches cleanly
    const dyn = await parseVoterWorkbook(await buildVoterTemplateXlsx(), { validDepartments: VALID_DEPARTMENTS })
    expect(dyn.errors).toEqual([])
  })
})
