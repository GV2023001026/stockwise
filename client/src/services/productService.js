import api from './api.js';

const unwrap = (res) => res.data.data;

export const list = (params) => api.get('/products', { params }).then(unwrap);
export const getCategories = () => api.get('/products/categories').then(unwrap);
export const getById = (id) => api.get(`/products/${id}`).then(unwrap);
export const create = (payload) => api.post('/products', payload).then(unwrap);
export const update = (id, payload) => api.put(`/products/${id}`, payload).then(unwrap);
export const remove = (id) => api.delete(`/products/${id}`).then(unwrap);
