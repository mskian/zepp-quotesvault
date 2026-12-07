import { BaseSideService } from '@zeppos/zml/base-side'
import {
  API_URL_KEY,
  validateApiUrl,
  parseQuoteApiResponse
} from '../utils/validator'

const REQUEST_TIMEOUT_MS = 10000

function getSavedApiUrl() {
  try {
    const raw = settings.settingsStorage.getItem(API_URL_KEY)
    if (!raw || typeof raw !== 'string') return ''
    const check = validateApiUrl(raw)
    return check.valid ? check.url : ''
  } catch (err) {
    console.log('[quote-side] storage error:', err)
    return ''
  }
}

function mapHttpError(status) {
  if (status === 400) return 'Bad request (400)'
  if (status === 401 || status === 403) return 'Access denied'
  if (status === 404) return 'Endpoint not found (404)'
  if (status === 429) return 'Rate limited - try later'
  if (status >= 500) return `Server error (${status})`
  return `HTTP error (${status})`
}

function fetchQuoteWithTimeout(url, timeoutMs) {
  let timer = null
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('TIMEOUT')), timeoutMs)
  })

  const fetchPromise = fetch({
    url,
    method: 'GET',
    headers: {
      Accept: 'application/json'
    }
  }).finally(() => {
    if (timer) clearTimeout(timer)
  })

  return Promise.race([fetchPromise, timeoutPromise])
}

AppSideService(
  BaseSideService({
    onInit() {
      console.log('[quote-side] initialized')
    },

    onSettingsChange({ key, newValue }) {
      if (key !== API_URL_KEY) return
      const check = validateApiUrl(newValue)
      console.log('[quote-side] URL updated, valid:', check.valid)

      Promise.resolve(
        this.call({
          method: 'CONFIG_UPDATED',
          params: { hasUrl: check.valid }
        })
      ).catch(() => {})
    },

    async onRequest(req, res) {
      if (!req || !req.method) {
        res(null, { ok: false, code: 'INVALID_REQ', message: 'Invalid request' })
        return
      }

      if (req.method === 'FETCH_QUOTE') {
        const apiUrl = getSavedApiUrl()
        console.log('[quote-side] FETCH_QUOTE hasUrl:', Boolean(apiUrl))

        if (!apiUrl) {
          res(null, {
            ok: false,
            code: 'NO_URL',
            message: 'Set API URL in Zepp App settings'
          })
          return
        }

        try {
          const response = await fetchQuoteWithTimeout(apiUrl, REQUEST_TIMEOUT_MS)
          const rawStatus = response && response.status
          const hasStatus =
            rawStatus !== undefined && rawStatus !== null && rawStatus !== ''
          const status = hasStatus ? Number(rawStatus) : 200

          console.log('[quote-side] HTTP status:', status)

          if (hasStatus && (Number.isNaN(status) || status < 200 || status >= 300)) {
            res(null, {
              ok: false,
              code: 'HTTP_ERROR',
              status: Number.isNaN(status) ? 0 : status,
              message: mapHttpError(status)
            })
            return
          }

          const body = response ? response.body : null
          const parsed = parseQuoteApiResponse(body)
          if (!parsed.valid) {
            console.log('[quote-side] parse failed:', parsed.error)
            res(null, {
              ok: false,
              code: 'BAD_DATA',
              status,
              message: parsed.error
            })
            return
          }

          res(null, {
            ok: true,
            status,
            data: parsed.data
          })
        } catch (err) {
          const isTimeout = err && err.message === 'TIMEOUT'
          console.log('[quote-side] fetch error:', err && err.message)
          res(null, {
            ok: false,
            code: isTimeout ? 'TIMEOUT' : 'NETWORK',
            message: isTimeout ? 'Request timed out' : 'Network unavailable'
          })
        }
        return
      }

      res(null, { ok: false, code: 'UNKNOWN', message: 'Unknown method' })
    },

    onRun() {},
    onDestroy() {}
  })
)