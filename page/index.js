import { BasePage } from '@zeppos/zml/base-page'
import { createWidget, widget, prop, event, align } from '@zos/ui'
import { scrollTo } from '@zos/page'
import { showToast } from '@zos/interaction'
import { LocalStorage } from '@zos/storage'
import {
  THEME,
  HEADER_LOGO_STYLE,
  QUOTE_CARD,
  NEXT_CONTROL,
  QUOTE_TEXT_BASE,
  STATUS_CARD_STYLE,
  STATUS_TEXT_STYLE,
  computeQuoteLayout,
  computeStatusLayout
} from './index.r.layout'

const CACHE_KEY = 'cached_quote_v1'
const MAX_QUOTE_LEN = 1000
const BLE_TIMEOUT_MS = 8000
const TAP_DEBOUNCE_MS = 350

const ICONS = {
  next: 'ic_next.png',
  loading: 'ic_loading.png'
}

const QUOTE_CONTROL_RE = /[\x00-\x09\x0B-\x1F\x7F]/g
const storage = new LocalStorage()

function cleanQuote(value) {
  if (typeof value !== 'string') return ''
  return value
    .replace(/\r\n?/g, '\n')
    .replace(QUOTE_CONTROL_RE, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_QUOTE_LEN)
}

function sanitizeQuoteData(raw) {
  if (!raw || typeof raw !== 'object') return null
  const content = cleanQuote(String(raw.content || ''))
  if (!content) return null
  return { content }
}

Page(
  BasePage({
    state: {
      quoteData: null,
      loading: false,
      destroyed: false,
      lastTapAt: 0,
      hasError: false,
      buttonY: 280,
      buttonIconY: 297,
      labelY: 362,
      statusMessage: 'Fetching...',
      timers: null,
      ui: null
    },

    onInit() {
      this.state.destroyed = false
      this.state.timers = new Set()
      this.loadCachedQuote()
    },

    build() {
      const logo = createWidget(widget.IMG, HEADER_LOGO_STYLE)
      logo.addEventListener(event.CLICK_UP, () => this.handleNextTap())

      const quoteBg = createWidget(widget.FILL_RECT, {
        x: QUOTE_CARD.x,
        y: QUOTE_CARD.y,
        w: QUOTE_CARD.w,
        h: 124,
        radius: QUOTE_CARD.radius,
        color: THEME.quoteBg
      })

      const quoteAccent = createWidget(widget.FILL_RECT, {
        x: QUOTE_CARD.accentX,
        y: QUOTE_CARD.y + 18,
        w: QUOTE_CARD.accentW,
        h: 88,
        radius: 2,
        color: THEME.quoteAccent
      })

      const quoteText = createWidget(widget.TEXT, {
        ...QUOTE_TEXT_BASE,
        x: QUOTE_CARD.textX,
        y: QUOTE_CARD.y + QUOTE_CARD.padY,
        w: QUOTE_CARD.textW,
        h: 84,
        color: THEME.quoteText,
        text_size: 25,
        text: ''
      })

      const statusBg = createWidget(widget.FILL_RECT, STATUS_CARD_STYLE)
      const statusText = createWidget(widget.TEXT, STATUS_TEXT_STYLE)

      const initStatus = computeStatusLayout()
      this.state.buttonY = initStatus.buttonY
      this.state.buttonIconY = initStatus.buttonIconY
      this.state.labelY = initStatus.labelY

      const nextBtn = createWidget(widget.BUTTON, {
        x: NEXT_CONTROL.btnX,
        y: initStatus.buttonY,
        w: NEXT_CONTROL.btnSize,
        h: NEXT_CONTROL.btnSize,
        radius: NEXT_CONTROL.btnRadius,
        normal_color: THEME.nextIdle,
        press_color: THEME.nextIdlePress,
        text: '',
        click_func: () => this.handleNextTap()
      })

      const nextIcon = createWidget(widget.IMG, {
        x: NEXT_CONTROL.iconX,
        y: initStatus.buttonIconY,
        w: NEXT_CONTROL.iconSize,
        h: NEXT_CONTROL.iconSize,
        src: ICONS.next,
        auto_scale: true
      })
      nextIcon.addEventListener(event.CLICK_UP, () => this.handleNextTap())

      const nextLabel = createWidget(widget.TEXT, {
        x: NEXT_CONTROL.labelX,
        y: initStatus.labelY,
        w: NEXT_CONTROL.labelW,
        h: NEXT_CONTROL.labelH,
        color: THEME.nextLabel,
        text_size: NEXT_CONTROL.labelSize,
        align_h: align.CENTER_H,
        align_v: align.CENTER_V,
        text: 'Next'
      })

      const spacer = createWidget(widget.FILL_RECT, {
        x: 0,
        y: initStatus.spacerY,
        w: 2,
        h: initStatus.spacerH,
        color: 0x000000
      })

      this.state.ui = {
        quoteBg,
        quoteAccent,
        quoteText,
        statusBg,
        statusText,
        nextBtn,
        nextIcon,
        nextLabel,
        spacer
      }

      if (this.state.quoteData) {
        this.renderQuoteView(this.state.quoteData)
      } else {
        this.renderStatusView(this.state.statusMessage)
        this.scheduleTimer(() => this.fetchQuote(false, 0), 300)
      }
    },

    loadCachedQuote() {
      try {
        const raw = storage.getItem(CACHE_KEY, '')
        if (!raw) return
        this.state.quoteData = sanitizeQuoteData(JSON.parse(raw))
      } catch {
        this.state.quoteData = null
      }
    },

    saveCachedQuote(data) {
      try {
        storage.setItem(CACHE_KEY, JSON.stringify(data))
      } catch {}
    },

    allowTap() {
      const now = Date.now()
      if (now - this.state.lastTapAt < TAP_DEBOUNCE_MS) return false
      this.state.lastTapAt = now
      return true
    },

    safeToast(content) {
      if (this.state.destroyed) return
      try {
        showToast({ content })
      } catch {}
    },

    scrollToTop() {
      try {
        scrollTo({ y: 0 })
      } catch {}
    },

    scheduleTimer(fn, delay) {
      const id = setTimeout(() => {
        this.state.timers.delete(id)
        if (!this.state.destroyed) fn()
      }, delay)
      this.state.timers.add(id)
      return id
    },

    cancelTimer(id) {
      if (!id) return
      clearTimeout(id)
      this.state.timers.delete(id)
    },

    requestWithGuard(payload, timeoutMs) {
      let timer = null
      const timeoutPromise = new Promise((_, reject) => {
        timer = this.scheduleTimer(
          () => reject(new Error('BLE_TIMEOUT')),
          timeoutMs
        )
      })

      return Promise.race([this.request(payload), timeoutPromise]).finally(() => {
        this.cancelTimer(timer)
      })
    },

    syncNextControl() {
      if (this.state.destroyed || !this.state.ui) return
      const { nextBtn, nextIcon, nextLabel } = this.state.ui
      const isLoading = this.state.loading
      const caption = isLoading
        ? 'Loading...'
        : !this.state.quoteData && this.state.hasError
        ? 'Retry'
        : 'Next'

      nextBtn.setProperty(prop.MORE, {
        x: NEXT_CONTROL.btnX,
        y: this.state.buttonY,
        w: NEXT_CONTROL.btnSize,
        h: NEXT_CONTROL.btnSize,
        radius: NEXT_CONTROL.btnRadius,
        normal_color: isLoading ? THEME.nextLoading : THEME.nextIdle,
        press_color: isLoading ? THEME.nextLoading : THEME.nextIdlePress,
        text: ''
      })

      nextIcon.setProperty(prop.MORE, {
        x: NEXT_CONTROL.iconX,
        y: this.state.buttonIconY,
        w: NEXT_CONTROL.iconSize,
        h: NEXT_CONTROL.iconSize,
        src: isLoading ? ICONS.loading : ICONS.next,
        auto_scale: true
      })

      nextLabel.setProperty(prop.MORE, {
        x: NEXT_CONTROL.labelX,
        y: this.state.labelY,
        w: NEXT_CONTROL.labelW,
        h: NEXT_CONTROL.labelH,
        color: isLoading ? THEME.nextLabelLoading : THEME.nextLabel,
        text_size: NEXT_CONTROL.labelSize,
        align_h: align.CENTER_H,
        align_v: align.CENTER_V,
        text: caption
      })
    },

    positionNextAndSpacer(layout) {
      this.state.buttonY = layout.buttonY
      this.state.buttonIconY = layout.buttonIconY
      this.state.labelY = layout.labelY

      this.syncNextControl()

      this.state.ui.spacer.setProperty(prop.MORE, {
        x: 0,
        y: layout.spacerY,
        w: 2,
        h: layout.spacerH,
        color: 0x000000
      })
    },

    renderQuoteView(data) {
      if (this.state.destroyed || !this.state.ui) return
      const { quoteBg, quoteAccent, quoteText, statusBg, statusText } =
        this.state.ui
      const layout = computeQuoteLayout(data.content)

      statusBg.setProperty(prop.VISIBLE, false)
      statusText.setProperty(prop.VISIBLE, false)

      quoteBg.setProperty(prop.VISIBLE, true)
      quoteAccent.setProperty(prop.VISIBLE, true)
      quoteText.setProperty(prop.VISIBLE, true)

      quoteBg.setProperty(prop.MORE, {
        x: QUOTE_CARD.x,
        y: layout.cardY,
        w: QUOTE_CARD.w,
        h: layout.cardH,
        radius: QUOTE_CARD.radius,
        color: THEME.quoteBg
      })

      quoteAccent.setProperty(prop.MORE, {
        x: QUOTE_CARD.accentX,
        y: layout.accentY,
        w: QUOTE_CARD.accentW,
        h: layout.accentH,
        radius: 2,
        color: THEME.quoteAccent
      })

      quoteText.setProperty(prop.MORE, {
        ...QUOTE_TEXT_BASE,
        x: QUOTE_CARD.textX,
        y: layout.textY,
        w: QUOTE_CARD.textW,
        h: layout.textH,
        color: THEME.quoteText,
        text_size: layout.textSize,
        text: data.content
      })

      this.positionNextAndSpacer(layout)
    },

    renderStatusView(message) {
      if (this.state.destroyed || !this.state.ui) return
      const { quoteBg, quoteAccent, quoteText, statusBg, statusText } =
        this.state.ui
      const layout = computeStatusLayout()

      quoteBg.setProperty(prop.VISIBLE, false)
      quoteAccent.setProperty(prop.VISIBLE, false)
      quoteText.setProperty(prop.VISIBLE, false)

      statusBg.setProperty(prop.VISIBLE, true)
      statusText.setProperty(prop.VISIBLE, true)
      statusText.setProperty(prop.TEXT, message)

      this.positionNextAndSpacer(layout)
    },

    handleNextTap() {
      if (this.state.destroyed || !this.allowTap()) return
      if (this.state.loading) return
      this.fetchQuote(true, 0)
    },

    fetchQuote(userTriggered = false, attempt = 0) {
      if (this.state.destroyed || this.state.loading) return
      this.state.loading = true
      this.state.hasError = false
      this.syncNextControl()

      if (!this.state.quoteData) {
        this.renderStatusView(
          attempt > 0 ? 'Reconnecting to phone...' : 'Fetching quote...'
        )
      }

      this.requestWithGuard({ method: 'FETCH_QUOTE' }, BLE_TIMEOUT_MS)
        .then((res) => {
          this.state.loading = false
          if (this.state.destroyed) return

          const validQuote = res && res.ok ? sanitizeQuoteData(res.data) : null
          if (validQuote) {
            this.state.hasError = false
            this.state.quoteData = validQuote
            this.saveCachedQuote(validQuote)
            this.renderQuoteView(validQuote)
            this.scrollToTop()
            return
          }

          const errMsg =
            res && typeof res.message === 'string' && res.message
              ? res.message
              : 'Could not load quote'

          this.handleFetchError(errMsg, userTriggered, false, attempt)
        })
        .catch((err) => {
          this.state.loading = false
          if (this.state.destroyed) return

          const isTimeout = err && err.message === 'BLE_TIMEOUT'
          const errMsg = isTimeout
            ? 'Phone not responding.\nOpen Zepp App and tap Retry.'
            : 'Check Zepp phone connection.'
          this.handleFetchError(errMsg, userTriggered, true, attempt)
        })
    },

    handleFetchError(message, userTriggered, retryable, attempt) {
      if (retryable && !userTriggered && attempt < 1) {
        this.scheduleTimer(() => this.fetchQuote(false, attempt + 1), 1200)
        return
      }

      this.state.hasError = true

      if (this.state.quoteData) {
        this.syncNextControl()
        this.safeToast(message.replace('\n', ' '))
      } else {
        this.renderStatusView(message)
      }
    },

    onCall(req) {
      if (this.state.destroyed || !req) return
      if (req.method === 'CONFIG_UPDATED' && req.params) {
        if (req.params.hasUrl) {
          this.fetchQuote(false, 0)
        } else {
          this.state.quoteData = null
          this.state.hasError = false
          try {
            storage.setItem(CACHE_KEY, '')
          } catch {}
          this.renderStatusView('No API URL set.\nAdd it in Zepp App settings.')
        }
      }
    },

    onDestroy() {
      this.state.destroyed = true
      if (this.state.timers) {
        this.state.timers.forEach((id) => clearTimeout(id))
        this.state.timers.clear()
      }
    }
  })
)