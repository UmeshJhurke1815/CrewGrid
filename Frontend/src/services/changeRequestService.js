import api from './api.js'

export const listChangeRequests = async () => (await api.get('/roster-changes')).data
export const getChangeRequest = async (id) => (await api.get(`/roster-changes/${id}`)).data
export const processChangeRequest = async (id) => api.post(`/roster-changes/${id}/process`)
export const listPlansForRequest = async (id) => (await api.get(`/roster-changes/${id}/plans`)).data
export const getReplacementPlan = async (id) => (await api.get(`/roster-changes/plans/${id}`)).data
export const approveReplacementPlan = async (id) => api.patch(`/roster-changes/plans/${id}/approve`)
export const applyReplacementPlan = async (id) => api.patch(`/roster-changes/plans/${id}/apply`)
