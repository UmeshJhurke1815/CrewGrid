import api from './api.js'

export const listRosters = async () => (await api.get('/rosters')).data
export const listRostersByMonth = async (month, year) => (await api.get(`/rosters/month/${month}/year/${year}`)).data
export const getRoster = async (id) => (await api.get(`/rosters/${id}`)).data
export const createRoster = async (payload) => api.post('/rosters', payload)
export const updateRoster = async (id, payload) => api.patch(`/rosters/${id}`, payload)
export const generateRoster = async (id) => api.post(`/rosters/${id}/generate`)
export const publishRoster = async (id) => api.patch(`/rosters/${id}/publish`)
export const archiveRoster = async (id) => api.patch(`/rosters/${id}/archive`)
