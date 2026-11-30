import api from './api.js'

export const listOperatingRules = async () => (await api.get('/operating-rules')).data
export const createOperatingRule = async (payload) => api.post('/operating-rules', payload)
export const deactivateOperatingRule = async (id) => api.patch(`/operating-rules/${id}/deactivate`)

export const listPublicHolidays = async () => (await api.get('/public-holidays')).data
export const createPublicHoliday = async (payload) => api.post('/public-holidays', payload)
export const deactivatePublicHoliday = async (id) => api.patch(`/public-holidays/${id}/deactivate`)

export const listRosterConflicts = async (rosterId) => (await api.get(rosterId ? `/roster-conflicts/roster/${rosterId}` : '/roster-conflicts')).data
