import { requireAdmin, requireCsrf } from '#server/utils/session'
import { apiError, parseBody, sendApiError } from '#server/utils/errors'
import { correctPausedDpt, dptCorrectionSchema } from '#server/services/elections/rights'

export default defineEventHandler(async (event) => {
  try {
    const admin = await requireAdmin(event)
    requireCsrf(event)
    const electionId = getRouterParam(event, 'id')
    if (!electionId) apiError('VALIDATION_ERROR', 'ID periode wajib ada.')
    const input = await parseBody(event, dptCorrectionSchema)
    return await correctPausedDpt({ actorId: admin.userId, electionId, input })
  } catch (error) {
    return sendApiError(event, error)
  }
})
