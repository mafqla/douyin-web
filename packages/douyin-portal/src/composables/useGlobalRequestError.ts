import { reactive, readonly } from 'vue'

export type FatalRequestType = 'network' | 'server'
export type GlobalRequestStatus = 'idle' | 'pending' | 'error'

const ERROR_DELAY = 5000

const state = reactive<{
  status: GlobalRequestStatus
  type: FatalRequestType
}>({
  status: 'idle',
  type: 'server'
})

let errorTimer: ReturnType<typeof setTimeout> | null = null
let errorDeadline = 0

function clearTimer() {
  if (errorTimer) {
    clearTimeout(errorTimer)
    errorTimer = null
  }
}

function resetGlobalRequestError() {
  clearTimer()
  errorDeadline = 0
  state.status = 'idle'
  state.type = 'server'
}

function scheduleErrorPage() {
  clearTimer()
  const remain = Math.max(0, errorDeadline - Date.now())
  if (remain <= 0) {
    state.status = 'error'
    return
  }
  errorTimer = setTimeout(() => {
    errorTimer = null
    state.status = 'error'
  }, remain)
}

/**
 * 判断请求失败是否属于后端不可用（网络中断、超时、网关/代理 5xx）。
 * 业务接口返回的 JSON 5xx 仍交给页面局部错误处理，不触发全局错误页。
 */
export function getFatalRequestError(
  error: any
): { fatal: boolean; type: FatalRequestType } {
  const code = String(error?.code || '')
  if (code === 'ERR_CANCELED') return { fatal: false, type: 'network' }

  const response = error?.response
  if (!response) {
    const message = String(error?.message || '')
    if (
      code === 'ECONNABORTED' ||
      code === 'ETIMEDOUT' ||
      code === 'ERR_NETWORK' ||
      /timeout|network|failed to fetch/i.test(message)
    ) {
      return { fatal: true, type: 'network' }
    }
    return { fatal: false, type: 'network' }
  }

  const status = Number(response.status || 0)
  if (status === 502 || status === 503 || status === 504) {
    return { fatal: true, type: 'server' }
  }

  if (status >= 500) {
    const data = response.data
    const contentType = String(response.headers?.['content-type'] || '')
    if (
      data === '' ||
      data === undefined ||
      data === null ||
      typeof data === 'string' ||
      contentType.includes('text/plain') ||
      contentType.includes('text/html')
    ) {
      return { fatal: true, type: 'server' }
    }
  }

  return { fatal: false, type: 'server' }
}

export function reportRequestSuccess() {
  if (state.status !== 'idle') {
    resetGlobalRequestError()
  }
}

export function reportFatalRequestError(
  error: any,
  startedAt: number = Date.now()
) {
  const result = getFatalRequestError(error)
  if (!result.fatal) return

  state.type = result.type
  if (state.status === 'error') return

  // 从请求开始计时：先保持 loading 约 5 秒，超时后再展示全局错误页
  const deadline = startedAt + ERROR_DELAY
  if (state.status === 'pending') {
    if (deadline < errorDeadline) {
      errorDeadline = deadline
      scheduleErrorPage()
    }
    return
  }

  state.status = 'pending'
  errorDeadline = deadline
  scheduleErrorPage()
}

export function useGlobalRequestError() {
  const retry = () => {
    resetGlobalRequestError()
    window.location.reload()
  }

  return {
    state: readonly(state),
    retry,
    reset: resetGlobalRequestError
  }
}
