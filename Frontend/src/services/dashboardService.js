import api from './api.js'

export const getDashboardSummary = async () => (await api.get('/dashboard/summary')).data
