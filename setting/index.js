import {
  API_URL_KEY,
  validateApiUrl,
  formatUrlPreview
} from '../utils/validator'

const UI_STATE_KEY = '_quote_ui_v1'
const NOTICE_DURATION_MS = 3000

const COLORS = {
  pageBg: '#F1F5F9',
  headerBg: '#0F172A',
  headerAccent: '#A5B4FC',
  headerSub: '#94A3B8',
  headerPillBg: '#1E293B',
  cardBg: '#FFFFFF',
  cardBorder: '#E2E8F0',
  activeBorder: '#10B981',
  fieldBg: '#F8FAFC',
  fieldBorder: '#CBD5E1',
  fieldFilledBorder: '#6366F1',
  urlBoxBg: '#F8FAFC',
  urlBoxBorder: '#E2E8F0',
  divider: '#EEF2F6',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  primaryBtn: '#4F46E5',
  neutralBtnBg: '#E2E8F0',
  neutralBtnText: '#334155',
  softEditBg: '#EEF2FF',
  softEditText: '#4338CA',
  softDelBg: '#FEF2F2',
  softDelText: '#DC2626',
  dangerSolid: '#DC2626',
  getBadgeBg: '#ECFDF5',
  getBadgeText: '#047857',
  statusActiveBg: '#DCFCE7',
  statusActiveText: '#15803D',
  notice: {
    success: {
      bg: '#ECFDF5',
      border: '#6EE7B7',
      tagBg: '#059669',
      text: '#065F46',
      label: 'SAVED'
    },
    error: {
      bg: '#FEF2F2',
      border: '#FCA5A5',
      tagBg: '#DC2626',
      text: '#991B1B',
      label: 'ERROR'
    },
    warning: {
      bg: '#FFFBEB',
      border: '#FCD34D',
      tagBg: '#D97706',
      text: '#92400E',
      label: 'WARNING'
    },
    info: {
      bg: '#EFF6FF',
      border: '#93C5FD',
      tagBg: '#2563EB',
      text: '#1E40AF',
      label: 'INFO'
    }
  }
}

function cleanChildren(list) {
  return list.filter(Boolean)
}

function defaultUiState() {
  return {
    draftUrl: '',
    confirmClear: false,
    showGuide: false,
    notice: null
  }
}

function readSavedUrl(store) {
  try {
    const raw = store.getItem(API_URL_KEY)
    if (!raw || typeof raw !== 'string') return ''
    const check = validateApiUrl(raw)
    return check.valid ? check.url : ''
  } catch {
    return ''
  }
}

function readUiState(store) {
  try {
    const raw = store.getItem(UI_STATE_KEY)
    if (!raw) return defaultUiState()
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return defaultUiState()

    const rawNotice =
      parsed.notice && typeof parsed.notice === 'object' ? parsed.notice : null

    return {
      draftUrl: typeof parsed.draftUrl === 'string' ? parsed.draftUrl : '',
      confirmClear: Boolean(parsed.confirmClear),
      showGuide: Boolean(parsed.showGuide),
      notice:
        rawNotice &&
        typeof rawNotice.text === 'string' &&
        typeof rawNotice.expiresAt === 'number'
          ? {
              id: String(rawNotice.id || ''),
              type: rawNotice.type || 'info',
              text: rawNotice.text,
              expiresAt: rawNotice.expiresAt
            }
          : null
    }
  } catch {
    return defaultUiState()
  }
}

function writeUiState(store, nextState) {
  try {
    store.setItem(UI_STATE_KEY, JSON.stringify(nextState))
  } catch {}
}

function makeNotice(text, type = 'info') {
  const now = Date.now()
  return {
    id: `${now}_${Math.floor(Math.random() * 10000)}`,
    type,
    text,
    expiresAt: now + NOTICE_DURATION_MS
  }
}

AppSettingsPage({
  state: {
    savedUrl: '',
    draftUrl: '',
    confirmClear: false,
    showGuide: false,
    notice: null
  },

  _noticeTimer: null,
  _armedNoticeId: '',

  clearNoticeTimer() {
    if (this._noticeTimer) {
      clearTimeout(this._noticeTimer)
      this._noticeTimer = null
    }
    this._armedNoticeId = ''
  },

  armNoticeTimer(store, noticeId, delayMs) {
    if (!noticeId) return
    if (this._armedNoticeId === noticeId && this._noticeTimer) return

    this.clearNoticeTimer()
    this._armedNoticeId = noticeId

    const wait = Math.max(100, Math.min(NOTICE_DURATION_MS, delayMs))
    this._noticeTimer = setTimeout(() => {
      this._noticeTimer = null
      this._armedNoticeId = ''

      const latest = readUiState(store)
      if (latest.notice && latest.notice.id === noticeId) {
        latest.notice = null
        writeUiState(store, latest)
      }
    }, wait)
  },

  loadState(props) {
    const store = props.settingsStorage
    this.state.savedUrl = readSavedUrl(store)

    const ui = readUiState(store)
    this.state.draftUrl = ui.draftUrl
    this.state.confirmClear = ui.confirmClear
    this.state.showGuide = ui.showGuide

    const now = Date.now()
    if (ui.notice && ui.notice.expiresAt > now) {
      this.state.notice = ui.notice
      this.armNoticeTimer(store, ui.notice.id, ui.notice.expiresAt - now)
    } else {
      this.state.notice = null
      this.clearNoticeTimer()
    }
  },

  commitUi(store, mutateFn, noticeText = '', noticeType = 'info') {
    const next = readUiState(store)
    if (mutateFn) mutateFn(next)

    if (noticeText) {
      next.notice = makeNotice(noticeText, noticeType)
      writeUiState(store, next)
      this.armNoticeTimer(store, next.notice.id, NOTICE_DURATION_MS)
    } else {
      if (next.notice && next.notice.expiresAt <= Date.now()) {
        next.notice = null
      }
      writeUiState(store, next)
    }
  },

  handleUrlInput(store, rawVal) {
    const nextVal = typeof rawVal === 'string' ? rawVal : ''
    const current = readUiState(store)
    if (current.draftUrl === nextVal) return

    current.draftUrl = nextVal
    current.confirmClear = false
    if (current.notice && current.notice.expiresAt <= Date.now()) {
      current.notice = null
    }
    writeUiState(store, current)
  },

  saveApiUrl(store) {
    const ui = readUiState(store)
    const check = validateApiUrl(ui.draftUrl)

    if (!check.valid) {
      this.commitUi(store, null, check.error, 'error')
      return
    }

    const existing = readSavedUrl(store)
    if (existing && existing === check.url) {
      this.commitUi(
        store,
        (next) => {
          next.draftUrl = ''
          next.confirmClear = false
        },
        'This API URL is already saved.',
        'info'
      )
      return
    }

    try {
      store.setItem(API_URL_KEY, check.url)
    } catch {
      this.commitUi(store, null, 'Storage error. Could not save URL.', 'error')
      return
    }

    this.commitUi(
      store,
      (next) => {
        next.draftUrl = ''
        next.confirmClear = false
      },
      existing
        ? 'API URL updated and synced.'
        : 'API URL saved. Open QuotesVault on your watch.',
      'success'
    )
  },

  loadIntoEditor(store) {
    const saved = readSavedUrl(store)
    if (!saved) return
    this.commitUi(
      store,
      (next) => {
        next.draftUrl = saved
        next.confirmClear = false
      },
      'Loaded saved URL into editor.',
      'info'
    )
  },

  clearDraft(store) {
    this.commitUi(
      store,
      (next) => {
        next.draftUrl = ''
        next.confirmClear = false
      },
      'Input cleared.',
      'info'
    )
  },

  requestRemove(store) {
    this.commitUi(
      store,
      (next) => {
        next.confirmClear = true
      },
      'Tap Confirm to remove the saved API URL.',
      'warning'
    )
  },

  cancelRemove(store) {
    this.commitUi(
      store,
      (next) => {
        next.confirmClear = false
      },
      'Remove canceled.',
      'info'
    )
  },

  confirmRemove(store) {
    try {
      store.setItem(API_URL_KEY, '')
    } catch {
      this.commitUi(store, null, 'Could not remove URL.', 'error')
      return
    }

    this.commitUi(
      store,
      (next) => {
        next.draftUrl = ''
        next.confirmClear = false
      },
      'Saved API URL removed.',
      'warning'
    )
  },

  buildHeader(store) {
    return View(
      {
        style: {
          backgroundColor: COLORS.headerBg,
          borderRadius: '16px',
          padding: '16px',
          marginBottom: '14px'
        }
      },
      cleanChildren([
        View(
          {
            style: {
              display: 'flex',
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '6px'
            }
          },
          [
            Text(
              {
                style: {
                  fontSize: '18px',
                  fontWeight: '700',
                  color: '#FFFFFF'
                }
              },
              'QuotesVault'
            ),
            Button({
              label: this.state.showGuide ? 'Hide Info' : 'API Format',
              style: {
                fontSize: '11px',
                fontWeight: '600',
                padding: '5px 12px',
                borderRadius: '20px',
                backgroundColor: COLORS.headerPillBg,
                color: COLORS.headerAccent
              },
              onClick: () =>
                this.commitUi(store, (next) => {
                  next.showGuide = !next.showGuide
                })
            })
          ]
        ),
        Text(
          {
            style: {
              fontSize: '12px',
              color: COLORS.headerSub,
              lineHeight: '17px'
            }
          },
          'Configure your HTTPS JSON endpoint. Tap Next on your watch to load a fresh quote.'
        ),
        this.state.showGuide
          ? View(
              {
                style: {
                  marginTop: '12px',
                  paddingTop: '10px',
                  borderTop: '1px solid #1E293B'
                }
              },
              [
                Text(
                  {
                    style: {
                      fontSize: '11px',
                      color: '#CBD5E1',
                      lineHeight: '17px'
                    }
                  },
                  'Expected JSON:\n{ "ok": true, "data": { "id": 2027, "content": "...", "category": "goals" } }'
                )
              ]
            )
          : null
      ])
    )
  },

  buildNoticeBanner() {
    if (!this.state.notice) return null
    const palette =
      COLORS.notice[this.state.notice.type] || COLORS.notice.info

    return View(
      {
        style: {
          backgroundColor: palette.bg,
          border: `1.5px solid ${palette.border}`,
          borderRadius: '12px',
          padding: '10px 14px',
          marginBottom: '14px',
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center'
        }
      },
      [
        Text(
          {
            style: {
              fontSize: '10px',
              fontWeight: '700',
              color: '#FFFFFF',
              backgroundColor: palette.tagBg,
              padding: '3px 7px',
              borderRadius: '6px',
              marginRight: '10px'
            }
          },
          palette.label
        ),
        Text(
          {
            style: {
              fontSize: '13px',
              fontWeight: '600',
              color: palette.text,
              lineHeight: '18px',
              flex: '1'
            }
          },
          this.state.notice.text
        )
      ]
    )
  },

  buildFormCard(store) {
    const hasDraft = Boolean(this.state.draftUrl && this.state.draftUrl.trim())
    const hasSaved = Boolean(this.state.savedUrl)

    return View(
      {
        style: {
          backgroundColor: COLORS.cardBg,
          border: `1.5px solid ${COLORS.cardBorder}`,
          borderRadius: '16px',
          padding: '16px',
          marginBottom: '16px'
        }
      },
      cleanChildren([
        Text(
          {
            style: {
              fontSize: '16px',
              fontWeight: '700',
              color: COLORS.textPrimary,
              marginBottom: '4px'
            }
          },
          hasSaved ? 'Update API URL' : 'Set Quotes API URL'
        ),
        Text(
          {
            style: {
              fontSize: '12px',
              color: COLORS.textMuted,
              marginBottom: '12px',
              lineHeight: '17px'
            }
          },
          'Tap the input box below to paste your HTTPS GET endpoint.'
        ),
        View(
          {
            style: {
              backgroundColor: COLORS.fieldBg,
              border: `1.5px solid ${
                hasDraft ? COLORS.fieldFilledBorder : COLORS.fieldBorder
              }`,
              borderRadius: '12px',
              overflow: 'hidden',
              marginBottom: '6px'
            }
          },
          [
            TextInput({
              label: 'HTTPS API URL *',
              placeholder: 'Tap to paste https://api.example.com/quote',
              value: this.state.draftUrl,
              multiline: true,
              rows: 3,
              bold: true,
              labelStyle: {
                display: 'block',
                width: '100%',
                fontSize: '12px',
                fontWeight: '700',
                color: hasDraft ? COLORS.primaryBtn : COLORS.textSecondary,
                padding: '10px 14px 3px 14px',
                boxSizing: 'border-box'
              },
              subStyle: {
                display: 'block',
                width: '100%',
                minHeight: '24px',
                fontSize: '14px',
                lineHeight: '20px',
                color: hasDraft ? COLORS.textPrimary : COLORS.textMuted,
                padding: '2px 14px 10px 14px',
                boxSizing: 'border-box',
                wordBreak: 'break-all'
              },
              onChange: (val) => this.handleUrlInput(store, val)
            })
          ]
        ),
        Text(
          {
            style: {
              fontSize: '11px',
              color: COLORS.textMuted,
              paddingLeft: '4px',
              marginBottom: '14px'
            }
          },
          'Must return JSON via public HTTPS GET.'
        ),
        View(
          {
            style: {
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center'
            }
          },
          cleanChildren([
            View({ style: { marginRight: hasDraft ? '10px' : '0px', flex: '1' } }, [
              Button({
                label: hasSaved ? 'Save Changes' : 'Save API URL',
                style: {
                  width: '100%',
                  fontSize: '14px',
                  fontWeight: '700',
                  padding: '11px 16px',
                  borderRadius: '10px',
                  backgroundColor: COLORS.primaryBtn,
                  color: '#FFFFFF'
                },
                onClick: () => this.saveApiUrl(store)
              })
            ]),
            hasDraft
              ? Button({
                  label: 'Clear',
                  style: {
                    fontSize: '14px',
                    fontWeight: '600',
                    padding: '11px 16px',
                    borderRadius: '10px',
                    backgroundColor: COLORS.neutralBtnBg,
                    color: COLORS.neutralBtnText
                  },
                  onClick: () => this.clearDraft(store)
                })
              : null
          ])
        )
      ])
    )
  },

  buildSavedEndpointCard(store) {
    if (!this.state.savedUrl) {
      return View(
        {
          style: {
            backgroundColor: COLORS.cardBg,
            border: `1.5px dashed ${COLORS.fieldBorder}`,
            borderRadius: '14px',
            padding: '18px 16px'
          }
        },
        [
          Text(
            {
              style: {
                fontSize: '14px',
                fontWeight: '700',
                color: COLORS.textPrimary,
                marginBottom: '4px'
              }
            },
            'No API URL configured'
          ),
          Text(
            {
              style: {
                fontSize: '12px',
                color: COLORS.textMuted,
                lineHeight: '18px'
              }
            },
            'Save an HTTPS JSON endpoint above. Once saved, open QuotesVault on your Active 2.'
          )
        ]
      )
    }

    return View(
      {
        style: {
          backgroundColor: COLORS.cardBg,
          border: `1.5px solid ${
            this.state.confirmClear ? COLORS.dangerSolid : COLORS.activeBorder
          }`,
          borderRadius: '16px',
          padding: '15px 16px'
        }
      },
      [
        View(
          {
            style: {
              display: 'flex',
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '10px'
            }
          },
          [
            Text(
              {
                style: {
                  fontSize: '14px',
                  fontWeight: '700',
                  color: COLORS.textPrimary
                }
              },
              'Active Endpoint'
            ),
            View(
              {
                style: {
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center'
                }
              },
              [
                Text(
                  {
                    style: {
                      fontSize: '10px',
                      fontWeight: '700',
                      color: COLORS.getBadgeText,
                      backgroundColor: COLORS.getBadgeBg,
                      padding: '3px 8px',
                      borderRadius: '6px',
                      marginRight: '6px'
                    }
                  },
                  'GET'
                ),
                Text(
                  {
                    style: {
                      fontSize: '10px',
                      fontWeight: '700',
                      color: COLORS.statusActiveText,
                      backgroundColor: COLORS.statusActiveBg,
                      padding: '3px 8px',
                      borderRadius: '6px'
                    }
                  },
                  'ACTIVE'
                )
              ]
            )
          ]
        ),
        View(
          {
            style: {
              backgroundColor: COLORS.urlBoxBg,
              border: `1px solid ${COLORS.urlBoxBorder}`,
              borderRadius: '10px',
              padding: '9px 11px'
            }
          },
          [
            Text(
              {
                style: {
                  fontSize: '12px',
                  color: COLORS.textSecondary,
                  lineHeight: '18px',
                  wordBreak: 'break-all'
                }
              },
              formatUrlPreview(this.state.savedUrl)
            )
          ]
        ),
        View(
          {
            style: {
              height: '1px',
              backgroundColor: COLORS.divider,
              marginTop: '12px',
              marginBottom: '12px'
            }
          },
          []
        ),
        this.state.confirmClear
          ? View(
              {
                style: {
                  display: 'flex',
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }
              },
              [
                Text(
                  {
                    style: {
                      fontSize: '12px',
                      fontWeight: '600',
                      color: COLORS.dangerSolid
                    }
                  },
                  'Remove saved URL?'
                ),
                View(
                  {
                    style: {
                      display: 'flex',
                      flexDirection: 'row',
                      alignItems: 'center'
                    }
                  },
                  [
                    View({ style: { marginRight: '8px' } }, [
                      Button({
                        label: 'Keep',
                        style: {
                          fontSize: '12px',
                          fontWeight: '600',
                          padding: '7px 14px',
                          borderRadius: '8px',
                          backgroundColor: COLORS.neutralBtnBg,
                          color: COLORS.neutralBtnText
                        },
                        onClick: () => this.cancelRemove(store)
                      })
                    ]),
                    Button({
                      label: 'Confirm',
                      style: {
                        fontSize: '12px',
                        fontWeight: '700',
                        padding: '7px 14px',
                        borderRadius: '8px',
                        backgroundColor: COLORS.dangerSolid,
                        color: '#FFFFFF'
                      },
                      onClick: () => this.confirmRemove(store)
                    })
                  ]
                )
              ]
            )
          : View(
              {
                style: {
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center'
                }
              },
              [
                View({ style: { marginRight: '10px' } }, [
                  Button({
                    label: 'Edit URL',
                    style: {
                      fontSize: '12px',
                      fontWeight: '700',
                      padding: '8px 16px',
                      borderRadius: '8px',
                      backgroundColor: COLORS.softEditBg,
                      color: COLORS.softEditText
                    },
                    onClick: () => this.loadIntoEditor(store)
                  })
                ]),
                Button({
                  label: 'Remove',
                  style: {
                    fontSize: '12px',
                    fontWeight: '700',
                    padding: '8px 16px',
                    borderRadius: '8px',
                    backgroundColor: COLORS.softDelBg,
                    color: COLORS.softDelText
                  },
                  onClick: () => this.requestRemove(store)
                })
              ]
            )
      ]
    )
  },

  build(props) {
    this.loadState(props)
    const store = props.settingsStorage

    return Section(
      {
        style: {
          backgroundColor: COLORS.pageBg,
          padding: '14px',
          minHeight: '100%'
        }
      },
      cleanChildren([
        this.buildHeader(store),
        this.buildNoticeBanner(),
        this.buildFormCard(store),
        this.buildSavedEndpointCard(store)
      ])
    )
  }
})