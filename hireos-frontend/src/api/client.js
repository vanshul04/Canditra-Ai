import axios from 'axios'

const BASE = import.meta.env.VITE_API_URL || '/api/v1'

const api = axios.create({
  baseURL: BASE,
  headers: { 'Content-Type': 'application/json' },
  timeout: 60000,
})

// Attach JWT from localStorage on every request
// Priority: explicit Authorization header → portal candidate token (if on /portal) → admin token
api.interceptors.request.use(config => {
  if (!config.headers.Authorization) {
    const isPortalPath = typeof window !== 'undefined' && window.location.pathname.startsWith('/portal')
    const candidateToken = localStorage.getItem('canditra_candidate_token') || localStorage.getItem('hireos_candidate_token')
    const adminToken = localStorage.getItem('canditra_token') || localStorage.getItem('hireos_token')
    const token = isPortalPath ? (candidateToken || adminToken) : (adminToken || candidateToken)
    if (token) config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// On 401, redirect to appropriate login page
api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      const isPortalPath = window.location.pathname.startsWith('/portal')
      if (isPortalPath) {
        localStorage.removeItem('canditra_candidate_token')
        localStorage.removeItem('canditra_candidate_data')
        localStorage.removeItem('hireos_candidate_token')
        localStorage.removeItem('hireos_candidate_data')
        window.location.href = '/portal/login'
      } else {
        localStorage.removeItem('canditra_token')
        localStorage.removeItem('canditra_role')
        localStorage.removeItem('hireos_token')
        localStorage.removeItem('hireos_role')
        window.location.href = '/login'
      }
    }
    const msg = err.response?.data?.detail || err.message || 'Request failed'
    return Promise.reject(new Error(msg))
  }
)

export default api
