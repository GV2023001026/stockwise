import api from './api.js';

// Every service returns `response.data.data` (the payload) so components stay simple.
const unwrap = (res) => res.data.data;

export const register = (payload) => api.post('/auth/register', payload).then(unwrap);
export const login = (payload) => api.post('/auth/login', payload).then(unwrap);
export const getMe = () => api.get('/auth/me').then(unwrap);
export const changePassword = (payload) => api.put('/auth/change-password', payload).then(unwrap);
