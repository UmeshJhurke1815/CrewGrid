import axios from 'axios'

export const sessionStorageKey = 'srms.session'
export const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || '/api'
const api = axios.create({ baseURL: apiBaseUrl, headers: { Accept: 'application/json' } })

api.interceptors.request.use((config) => {
  try {
    const session = JSON.parse(sessionStorage.getItem(sessionStorageKey) || 'null')
    if (session?.token) config.headers.Authorization = `Bearer ${session.token}`
  } catch { sessionStorage.removeItem(sessionStorageKey) }
  return config
})

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status = error.response?.status
    const payload = error.response?.data
    if (status === 401) {
      sessionStorage.removeItem(sessionStorageKey)
      window.dispatchEvent(new CustomEvent('srms:session-expired'))
    }
    const normalizedError = new Error(payload?.message || 'The request could not be completed.')
    normalizedError.status = status
    normalizedError.code = payload?.code
    normalizedError.details = payload?.details
    return Promise.reject(normalizedError)
  },
)

export default api
