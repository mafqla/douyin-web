import axios, { type AxiosRequestHeaders } from 'axios'
const request = axios.create({
  baseURL: import.meta.env.VITE_BASE_URL,
  timeout: import.meta.env.VITE_TIMEOUT,
  withCredentials: true
})

// 请求拦截器
request.interceptors.request.use(
  (config) => {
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
    console.log(err)
    return Promise.reject(err)
  }
)

export default request
