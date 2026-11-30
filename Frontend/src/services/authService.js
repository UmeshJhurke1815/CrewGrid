import api from './api.js'
import { isSupportedRole } from '../utils/roles.js'

const ensureUser = (user) => {
  if (!user?._id || !user.name || !user.email || !isSupportedRole(user.role)) {
    throw new Error('The server returned an incomplete user session.')
  }
  return user
}

export async function loginRequest({ email, password }) {
  const response = await api.post('/auth/login', { email, password })
  const { token, user } = response?.data || {}
  if (!token) throw new Error('The server did not return an authentication token.')
  return { token, user: ensureUser(user) }
}

export async function getCurrentUser() {
  const response = await api.get('/users/me')
  return ensureUser(response?.data?.user)
}
