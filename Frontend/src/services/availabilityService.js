import api from './api.js'

// The backend derives and scopes employee identity from the authenticated session.
export const listMyAvailability = async () => (await api.get('/availability')).data
export const createAvailability = async (payload) => api.post('/availability', payload)
export const updateAvailability = async (id, payload) => api.patch(`/availability/${id}`, payload)
export const cancelAvailability = async (id) => api.patch(`/availability/${id}/cancel`)

// Admin and pod-lead decision endpoints. The backend records the authenticated
// approver and starts Engine 2 when an availability request is approved.
export const listAvailability = async () => (await api.get('/availability')).data
export const approveAvailability = async (id) => api.patch(`/availability/${id}/approve`)
export const rejectAvailability = async (id) => api.patch(`/availability/${id}/reject`)
