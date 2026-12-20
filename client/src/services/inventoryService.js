import api from './api.js';

const unwrap = (res) => res.data.data;

export const stockIn = (payload) => api.post('/inventory/stock-in', payload).then(unwrap);
export const stockOut = (payload) => api.post('/inventory/stock-out', payload).then(unwrap);
export const getTransactions = (params) => api.get('/inventory/transactions', { params }).then(unwrap);
