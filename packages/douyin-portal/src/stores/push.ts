import { defineStore } from 'pinia'
import { noticeStore } from './notice'

export interface PushConversationSummary {
  conversation_id: string
  conversation_short_id?: number | string
  conversation_type?: number
  peer_uid: string
  peer_sec_uid: string
  last_message: string
  last_sender_uid: string
  last_time: number
}

interface PushState {
  connected: boolean
  noticeVersion: number
  messageVersion: number
  messageHasUpdate: boolean
  lastMessage: PushConversationSummary | null
}

let socket: WebSocket | null = null
let reconnectTimer: ReturnType<typeof setTimeout> | null = null
let heartbeatTimer: ReturnType<typeof setInterval> | null = null
let reconnectAttempt = 0
let manualClose = false

const clearTimers = () => {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer)
    heartbeatTimer = null
  }
}

const buildPushUrl = () => {
  const explicit = import.meta.env.VITE_WS_URL as string | undefined
  if (explicit) return explicit

  const base = (import.meta.env.VITE_BASE_URL || '').trim()
  if (/^https?:\/\//i.test(base)) {
    const url = new URL(base)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    url.pathname = '/ws/push'
    url.search = ''
    url.hash = ''
    return url.toString()
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.host}/ws/push`
}

export const pushStore = defineStore('push', {
  state: (): PushState => ({
    connected: false,
    noticeVersion: 0,
    messageVersion: 0,
    messageHasUpdate: false,
    lastMessage: null
  }),

  actions: {
    connect() {
      if (typeof window === 'undefined' || typeof WebSocket === 'undefined') return
      if (
        socket &&
        (socket.readyState === WebSocket.OPEN ||
          socket.readyState === WebSocket.CONNECTING)
      ) {
        return
      }
      manualClose = false
      clearTimers()

      const url = buildPushUrl()
      let ws: WebSocket
      try {
        ws = new WebSocket(url)
      } catch (error) {
        console.error('创建 WebSocket 连接失败:', error)
        this.scheduleReconnect()
        return
      }
      socket = ws

      ws.onopen = () => {
        if (socket !== ws) return
        this.connected = true
        reconnectAttempt = 0
        if (heartbeatTimer) clearInterval(heartbeatTimer)
        heartbeatTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }))
          }
        }, 20000)
      }

      ws.onmessage = (event) => {
        if (socket !== ws) return
        this.handleMessage(event.data)
      }

      ws.onclose = () => {
        if (socket !== ws) return
        this.connected = false
        socket = null
        if (heartbeatTimer) {
          clearInterval(heartbeatTimer)
          heartbeatTimer = null
        }
        if (!manualClose) this.scheduleReconnect()
      }

      ws.onerror = () => {
        // 错误后浏览器会触发 onclose，由 onclose 统一重连。
      }
    },

    scheduleReconnect() {
      if (manualClose || reconnectTimer || !navigator.onLine) return
      const delay = Math.min(30000, 1000 * 2 ** Math.min(reconnectAttempt, 5))
      reconnectAttempt += 1
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null
        this.connect()
      }, delay)
    },

    disconnect() {
      manualClose = true
      clearTimers()
      reconnectAttempt = 0
      this.connected = false
      if (socket) {
        const ws = socket
        socket = null
        try {
          ws.close(1000, 'logout')
        } catch {
          // ignore close errors
        }
      }
      this.messageHasUpdate = false
      this.lastMessage = null
    },

    clearMessageUpdate() {
      this.messageHasUpdate = false
    },

    handleMessage(raw: unknown) {
      if (typeof raw !== 'string') return
      let event: any
      try {
        event = JSON.parse(raw)
      } catch {
        return
      }
      if (!event || typeof event !== 'object') return

      if (event.type === 'notice_count') {
        if (Array.isArray(event.notice_count)) {
          noticeStore().applyCounts(event.notice_count)
        }
        if (event.has_new) {
          this.noticeVersion += 1
        }
        return
      }

      if (event.type === 'message' && event.has_new) {
        this.messageVersion += 1
        this.messageHasUpdate = true
        const latest = Array.isArray(event.conversations)
          ? event.conversations[0]
          : null
        if (latest) this.lastMessage = latest as PushConversationSummary
      }
    }
  }
})