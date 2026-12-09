import type { H3Event } from 'h3'
import { ApiError, apiError, sendApiError } from '#server/utils/errors'
import { quickCountPayload } from '#server/services/results/results'

/**
 * GET /api/v1/public/quick-count/:electionId — public quick count (P6-02).
 * No session. Per-election cache, 5 s TTL. Both cold misses and stale refreshes
 * use single-flight deduplication so spectator bursts never stampede PostgreSQL.
 * Stale entries are evicted when an election is no longer publicly viewable
 * (e.g. ARCHIVED / NOT_FOUND).
 */

const TTL_MS = 5_000
type Entry = { payload: unknown; expires: number; refreshing?: Promise<unknown> }
const cache = new Map<string, Entry>()
const coldInFlight = new Map<string, Promise<unknown>>()

export default defineEventHandler(async (event: H3Event) => {
  try {
    const electionId = getRouterParam(event, 'electionId')
    if (!electionId) apiError('VALIDATION_ERROR', 'ID periode wajib ada.')

    const now = Date.now()
    const entry = cache.get(electionId)
    if (entry && entry.expires > now) {
      setResponseHeader(event, 'cache-control', 'public, max-age=5')
      setResponseHeader(event, 'x-cache', 'HIT')
      return entry.payload
    }
    if (entry?.refreshing) {
      setResponseHeader(event, 'cache-control', 'public, max-age=5')
      setResponseHeader(event, 'x-cache', 'STALE')
      return entry.payload
    }
    if (!entry) {
      // Cold miss: share one in-flight DB query across concurrent spectators.
      let pending = coldInFlight.get(electionId)
      if (!pending) {
        pending = quickCountPayload(electionId)
          .then((payload) => {
            cache.set(electionId, { payload, expires: Date.now() + TTL_MS })
            return payload
          })
          .finally(() => { coldInFlight.delete(electionId) })
        coldInFlight.set(electionId, pending)
      }
      const payload = await pending
      setResponseHeader(event, 'cache-control', 'public, max-age=5')
      setResponseHeader(event, 'x-cache', 'MISS')
      return payload
    }
    // Stale entry: start a single-flight refresh, serve stale payload now.
    const refreshing = quickCountPayload(electionId)
    entry.refreshing = refreshing
    setResponseHeader(event, 'cache-control', 'public, max-age=5')
    setResponseHeader(event, 'x-cache', 'STALE')
    void refreshing
      .then((payload) => cache.set(electionId, { payload, expires: Date.now() + TTL_MS }))
      .catch((err) => {
        if (err instanceof ApiError && (err.code === 'STATE_INVALID' || err.code === 'NOT_FOUND')) {
          cache.delete(electionId)
        }
      })
      .finally(() => {
        const e = cache.get(electionId)
        if (e) e.refreshing = undefined
      })
    return entry.payload
  } catch (err) {
    return sendApiError(event, err)
  }
})
