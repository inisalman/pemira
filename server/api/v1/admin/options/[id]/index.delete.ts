import { requireAdmin, requireCsrf } from '#server/utils/session'
import { apiError, sendApiError } from '#server/utils/errors'
import { deleteCandidateOption } from '#server/services/elections/candidates'

/** DELETE /api/v1/admin/options/:id — remove a candidate option while DRAFT. */
export default defineEventHandler(async (event) => {
  try {
    const admin = await requireAdmin(event)
    requireCsrf(event)
    const id = getRouterParam(event, 'id')
    if (!id) apiError('VALIDATION_ERROR', 'ID opsi wajib ada.')
    return await deleteCandidateOption({ actorId: admin.userId, optionId: id })
  } catch (err) {
    return sendApiError(event, err)
  }
})
