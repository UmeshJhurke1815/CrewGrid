import api from './api.js'

export const listAssignments = async () => (await api.get('/assignments')).data
export const getAssignment = async (id) => (await api.get(`/assignments/${id}`)).data
export const createAssignment = async (payload) => api.post('/assignments', payload)
export const deactivateAssignment = async (id) => api.patch(`/assignments/${id}/deactivate`)
