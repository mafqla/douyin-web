import axios, { type AxiosRequestHeaders } from 'axios'
import {
  reportFatalRequestError,
  reportRequestSuccess
} from '@/composables/useGlobalRequestError'

const requestTimeout =
  Number(import.meta.env.VITE_TIMEOUT || import.meta.env.VITE_TIME_OUT) || 5000

const request = axios.create({
  baseURL: import.meta.env.VITE_BASE_URL,
  timeout: requestTimeout,
  withCredentials: true
})

// 请求拦截器
request.interceptors.request.use(
  (config) => {
    // 记录请求开始时间，供全局错误页按 5 秒阈值倒计时
    ;(config as any).__startedAt = Date.now()
    // const token = localStorage.getItem('token')
    config.headers = {
      // authorization: token || ''
    } as unknown as AxiosRequestHeaders

    // 等于 post 请求且请求参数为普通对象时，序列化为表单格式，避免声明了
    // application/x-www-form-urlencoded 却发送 JSON 字符串导致后端读不到参数
    if (
      config.method === 'post' &&
      config.data &&
      typeof config.data === 'object' &&
      !(config.data instanceof FormData) &&
      !(config.data instanceof URLSearchParams)
    ) {
      const formData = new URLSearchParams()
      Object.entries(config.data as Record<string, unknown>).forEach(
        ([key, value]) => {
          if (value === undefined || value === null) return
          formData.append(key, String(value))
        }
      )
      config.data = formData
      config.headers['Content-Type'] = 'application/x-www-form-urlencoded'
    }

    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// 响应拦截器
request.interceptors.response.use(
  (response) => {
    reportRequestSuccess()
    if (response.status === 200) {
      const data = response.data || {}
      // 确保列表字段有默认值，防止 undefined 导致的错误
      if (data.aweme_list === undefined) data.aweme_list = []
      if (data.data === undefined && Array.isArray(response.data))
        data.data = response.data
      return data
    }
    return response.data || {}
  },

  async (err) => {
    const startedAt = Number(err?.config?.__startedAt) || Date.now()
    reportFatalRequestError(err, startedAt)
    console.log(err)
    return Promise.reject(err)
  }
)

export default request
