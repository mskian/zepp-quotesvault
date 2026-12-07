import { align, text_style, getTextLayout } from '@zos/ui'
import { getDeviceInfo, SCREEN_SHAPE_SQUARE } from '@zos/device'

let DEVICE_WIDTH = 466
let DEVICE_HEIGHT = 466
let IS_ROUND = true

try {
  const info = getDeviceInfo()
  if (info && Number(info.width) > 0) DEVICE_WIDTH = Number(info.width)
  if (info && Number(info.height) > 0) DEVICE_HEIGHT = Number(info.height)
  if (info && typeof info.screenShape === 'number') {
    IS_ROUND = info.screenShape !== SCREEN_SHAPE_SQUARE
  }
} catch {}

const SCALE = Math.min(DEVICE_WIDTH, DEVICE_HEIGHT) / 466
export const sc = (val) => Math.max(1, Math.round(val * SCALE))

const CX = Math.floor(DEVICE_WIDTH / 2)
const CARD_W = Math.round(DEVICE_WIDTH * (IS_ROUND ? 0.80 : 0.90))
const CARD_X = Math.floor((DEVICE_WIDTH - CARD_W) / 2)

const LOGO_SIZE = sc(46)
const LOGO_Y = IS_ROUND ? sc(22) : sc(14)
const CONTENT_TOP_Y = LOGO_Y + LOGO_SIZE + sc(18)

const ACCENT_W = sc(4)
const ACCENT_X = CARD_X + sc(14)
const CARD_PAD_Y = sc(20)
const TEXT_X = ACCENT_X + ACCENT_W + sc(14)
const TEXT_W = Math.max(140, CARD_X + CARD_W - sc(20) - TEXT_X)
const MIN_QUOTE_CARD_H = sc(124)

const NEXT_BTN_SIZE = sc(74)
const NEXT_BTN_X = CX - Math.floor(NEXT_BTN_SIZE / 2)
const NEXT_ICON_SIZE = sc(40)
const NEXT_ICON_X = CX - Math.floor(NEXT_ICON_SIZE / 2)
const LABEL_W = sc(180)
const LABEL_H = sc(28)
const LABEL_X = CX - Math.floor(LABEL_W / 2)

export const THEME = {
  quoteBg: 0x131826,
  quoteAccent: 0x818cf8,
  quoteText: 0xf8fafc,
  statusBg: 0x151924,
  statusText: 0xcbd5e1,
  nextIdle: 0x1e293b,
  nextIdlePress: 0x334155,
  nextLoading: 0x172030,
  nextLabel: 0x94a3b8,
  nextLabelLoading: 0xa5b4fc
}

export const HEADER_LOGO_STYLE = {
  x: CX - Math.floor(LOGO_SIZE / 2),
  y: LOGO_Y,
  w: LOGO_SIZE,
  h: LOGO_SIZE,
  src: 'icon.png',
  auto_scale: true
}

export const QUOTE_CARD = {
  x: CARD_X,
  y: CONTENT_TOP_Y,
  w: CARD_W,
  radius: sc(26),
  accentX: ACCENT_X,
  accentW: ACCENT_W,
  textX: TEXT_X,
  textW: TEXT_W,
  padY: CARD_PAD_Y
}

export const NEXT_CONTROL = {
  btnX: NEXT_BTN_X,
  btnSize: NEXT_BTN_SIZE,
  btnRadius: Math.floor(NEXT_BTN_SIZE / 2),
  iconX: NEXT_ICON_X,
  iconSize: NEXT_ICON_SIZE,
  labelX: LABEL_X,
  labelW: LABEL_W,
  labelH: LABEL_H,
  labelSize: sc(20),
  labelGap: sc(8)
}

export const QUOTE_TEXT_BASE = {
  align_h: align.LEFT,
  align_v: align.CENTER_V,
  text_style: text_style.WRAP
}

export const STATUS_CARD_STYLE = {
  x: CARD_X,
  y: CONTENT_TOP_Y + sc(6),
  w: CARD_W,
  h: sc(150),
  radius: sc(26),
  color: THEME.statusBg
}

export const STATUS_TEXT_STYLE = {
  x: CARD_X + sc(20),
  y: CONTENT_TOP_Y + sc(20),
  w: CARD_W - sc(40),
  h: sc(122),
  color: THEME.statusText,
  text_size: sc(24),
  align_h: align.CENTER_H,
  align_v: align.CENTER_V,
  text_style: text_style.WRAP,
  text: 'Fetching quote...'
}

export function measureMultilineHeight(text, textSize, textWidth) {
  const safeText = typeof text === 'string' && text ? text : ' '
  try {
    const layout = getTextLayout(safeText, {
      text_size: textSize,
      text_width: textWidth,
      wrapped: 1
    })
    if (layout && Number(layout.height) > 0) {
      return Math.ceil(Number(layout.height)) + sc(18)
    }
  } catch {}

  const charsPerLine = Math.max(8, Math.floor(textWidth / (textSize * 0.56)))
  const paragraphs = safeText.split('\n')
  let totalLines = 0
  for (let i = 0; i < paragraphs.length; i++) {
    totalLines += Math.max(1, Math.ceil(paragraphs[i].length / charsPerLine))
  }
  return totalLines * Math.ceil(textSize * 1.42) + sc(18)
}

export function computeQuoteLayout(content) {
  const textSize = content.length > 160 ? sc(22) : sc(25)
  const measuredH = measureMultilineHeight(content, textSize, TEXT_W)
  const cardH = Math.max(MIN_QUOTE_CARD_H, measuredH + CARD_PAD_Y * 2)
  const textH = cardH - CARD_PAD_Y * 2

  const cardY = CONTENT_TOP_Y
  const accentPad = sc(18)
  const accentH = Math.max(sc(24), cardH - accentPad * 2)

  const buttonY = cardY + cardH + sc(24)
  const buttonIconY = buttonY + Math.floor((NEXT_BTN_SIZE - NEXT_ICON_SIZE) / 2)
  const labelY = buttonY + NEXT_BTN_SIZE + NEXT_CONTROL.labelGap
  const spacerY = labelY + LABEL_H
  const spacerH = IS_ROUND ? sc(66) : sc(24)

  return {
    cardY,
    cardH,
    accentY: cardY + accentPad,
    accentH,
    textY: cardY + CARD_PAD_Y,
    textH,
    textSize,
    buttonY,
    buttonIconY,
    labelY,
    spacerY,
    spacerH
  }
}

export function computeStatusLayout() {
  const buttonY = STATUS_CARD_STYLE.y + STATUS_CARD_STYLE.h + sc(24)
  const buttonIconY = buttonY + Math.floor((NEXT_BTN_SIZE - NEXT_ICON_SIZE) / 2)
  const labelY = buttonY + NEXT_BTN_SIZE + NEXT_CONTROL.labelGap
  return {
    buttonY,
    buttonIconY,
    labelY,
    spacerY: labelY + LABEL_H,
    spacerH: IS_ROUND ? sc(54) : sc(20)
  }
}