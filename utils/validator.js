export const API_URL_KEY = 'quote_api_url_v1'
export const MAX_URL_LEN = 512
export const MAX_QUOTE_LEN = 1000

const URL_CONTROL_RE = /[\x00-\x1F\x7F]/g
const QUOTE_CONTROL_RE = /[\x00-\x09\x0B-\x1F\x7F]/g
const HTTPS_URL_RE =
  /^https:\/\/([a-z0-9-]{1,63}\.)+[a-z]{2,63}(:\d{1,5})?([/?#][^\s]*)?$/i
const BLOCKED_HOST_RE =
  /^https:\/\/(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0|\[::1\])/i

export function cleanQuoteText(value, maxLen = MAX_QUOTE_LEN) {
  if (typeof value !== 'string') return ''
  return value
    .replace(/\r\n?/g, '\n')
    .replace(QUOTE_CONTROL_RE, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLen)
}

export function validateApiUrl(rawUrl) {
  const cleaned =
    typeof rawUrl === 'string'
      ? rawUrl
          .replace(URL_CONTROL_RE, '')
          .trim()
          .replace(/^https:\/\//i, 'https://')
      : ''

  if (!cleaned) {
    return { valid: false, error: 'Enter your QuotesVault API URL.' }
  }

  if (cleaned.length > MAX_URL_LEN) {
    return { valid: false, error: `URL must be under ${MAX_URL_LEN} characters.` }
  }

  if (/\s/.test(cleaned)) {
    return { valid: false, error: 'URL cannot contain spaces.' }
  }

  if (cleaned.includes('@')) {
    return { valid: false, error: 'URL cannot contain embedded credentials.' }
  }

  if (/^http:\/\//i.test(cleaned)) {
    return { valid: false, error: 'Only secure https:// URLs are allowed.' }
  }

  if (BLOCKED_HOST_RE.test(cleaned)) {
    return { valid: false, error: 'Local or private network URLs are blocked.' }
  }

  if (!HTTPS_URL_RE.test(cleaned)) {
    return { valid: false, error: 'Enter a valid public https:// API URL.' }
  }

  const portMatch = cleaned.match(/^https:\/\/[^/:?#]+:(\d+)/i)
  if (portMatch) {
    const port = Number(portMatch[1])
    if (port < 1 || port > 65535) {
      return { valid: false, error: 'Port number must be between 1 and 65535.' }
    }
  }

  return { valid: true, url: cleaned }
}

export function formatUrlPreview(url) {
  if (typeof url !== 'string' || !url) return ''
  const qIndex = url.indexOf('?')
  if (qIndex === -1) return url
  return `${url.slice(0, qIndex)}?***`
}

export function parseQuoteApiResponse(rawBody) {
  let payload = rawBody

  if (typeof rawBody === 'string') {
    const trimmed = rawBody.trim()
    if (!trimmed) {
      return { valid: false, error: 'Empty API response' }
    }
    try {
      payload = JSON.parse(trimmed)
    } catch {
      return { valid: false, error: 'Invalid JSON response' }
    }
  }

  if (!payload || typeof payload !== 'object') {
    return { valid: false, error: 'Unexpected response format' }
  }

  if (payload.ok !== true) {
    return { valid: false, error: 'API returned ok: false' }
  }

  const item = payload.data
  if (!item || typeof item !== 'object') {
    return { valid: false, error: 'Missing quote data object' }
  }

  const content = cleanQuoteText(String(item.content || ''), MAX_QUOTE_LEN)
  if (!content) {
    return { valid: false, error: 'Missing quote content in response' }
  }

  return {
    valid: true,
    data: {
      content
    }
  }
}