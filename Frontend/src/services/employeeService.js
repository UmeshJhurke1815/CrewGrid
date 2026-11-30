import api from './api.js'

export const listEmployees = async () => (await api.get('/employees')).data
export const getEmployee = async (id) => (await api.get(`/employees/${id}`)).data
export const createEmployee = async (payload) => api.post('/employees', payload)
export const updateEmployee = async (id, payload) => api.patch(`/employees/${id}`, payload)
export const deactivateEmployee = async (id) => api.patch(`/employees/${id}/deactivate`)
