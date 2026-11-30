import api from './api.js'

// The backend scopes this list to the authenticated employee.
export const listMyRosterEntries = async () => (await api.get('/roster-entries')).data
export const getMyRosterEntry = async (id) => (await api.get(`/roster-entries/${id}`)).data
