import api from './api.js'

export const listProcesses = async () => (await api.get('/processes')).data
export const getProcess = async (id) => (await api.get(`/processes/${id}`)).data
export const createProcess = async (payload) => api.post('/processes', payload)
export const updateProcess = async (id, payload) => api.patch(`/processes/${id}`, payload)
export const deactivateProcess = async (id) => api.patch(`/processes/${id}/deactivate`)
