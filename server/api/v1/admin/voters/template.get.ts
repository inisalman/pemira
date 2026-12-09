import type { H3Event } from 'h3'
import { requireAdmin } from '#server/utils/session'
import { sendApiError } from '#server/utils/errors'
import { buildVoterTemplateCsv, buildVoterTemplateXlsx } from '#server/services/identity/voter-import'

/** GET /api/v1/admin/voters/template — download the .xlsx or .csv import template (P4-02). */
export default defineEventHandler(async (event: H3Event) => {
  try {
    await requireAdmin(event)
    const format = String(getQuery(event).format ?? 'xlsx').toLowerCase()
    if (format === 'csv') {
      const csv = buildVoterTemplateCsv()
      setResponseHeader(event, 'content-type', 'text/csv; charset=utf-8')
      setResponseHeader(event, 'content-disposition', 'attachment; filename="templat-impor-pemilih.csv"')
      return csv
    }
    const buf = await buildVoterTemplateXlsx()
    setResponseHeader(event, 'content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    setResponseHeader(event, 'content-disposition', 'attachment; filename="templat-impor-pemilih.xlsx"')
    return buf
  } catch (err) {
    return sendApiError(event, err)
  }
})
