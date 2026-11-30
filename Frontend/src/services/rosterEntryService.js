import api from './api.js'

export const listEntriesByRoster = async (rosterId) => (await api.get(`/roster-entries/roster/${rosterId}`)).data
export const getRosterEntry = async (id) => (await api.get(`/roster-entries/${id}`)).data
export const updateRosterEntry = async (id, payload) => api.patch(`/roster-entries/${id}`, payload)
export const cancelRosterEntry = async (id) => api.patch(`/roster-entries/${id}/cancel`)
