import api from './api.js'

export const listBrands = async () => (await api.get('/brands')).data
export const getBrand = async (id) => (await api.get(`/brands/${id}`)).data
export const createBrand = async (payload) => api.post('/brands', payload)
export const updateBrand = async (id, payload) => api.patch(`/brands/${id}`, payload)
export const deactivateBrand = async (id) => api.patch(`/brands/${id}/deactivate`)
