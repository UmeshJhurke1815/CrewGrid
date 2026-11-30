import api from './api.js'

export const listPods = async () => (await api.get('/pods')).data
export const getPod = async (id) => (await api.get(`/pods/${id}`)).data
export const createPod = async (payload) => api.post('/pods', payload)
export const updatePod = async (id, payload) => api.patch(`/pods/${id}`, payload)
export const deactivatePod = async (id) => api.patch(`/pods/${id}/deactivate`)
