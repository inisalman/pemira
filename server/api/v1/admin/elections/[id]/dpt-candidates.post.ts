import { requireAdmin, requireCsrf } from '#server/utils/session'
import { apiError, parseBody, sendApiError } from '#server/utils/errors'
import { dptCandidateSearchSchema, searchPausedDptCandidates } from '#server/services/elections/rights'

export default defineEventHandler(async (event) => {
  try {
    await requireAdmin(event)
    requireCsrf(event)
    const electionId = getRouterParam(event, 'id')
    if (!electionId) apiError('VALIDATION_ERROR', 'ID periode wajib ada.')
    const { query } = await parseBody(event, dptCandidateSearchSchema)
    setResponseHeader(event, 'cache-control', 'no-store')
    return { candidates: await searchPausedDptCandidates(electionId, query) }
  } catch (error) {
    return sendApiError(event, error)
  }
})
