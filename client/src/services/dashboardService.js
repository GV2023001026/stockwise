import api from './api.js';

const unwrap = (res) => res.data.data;

export const getStats = () => api.get('/dashboard/stats').then(unwrap);
export const getCategoryDistribution = () => api.get('/dashboard/category-distribution').then(unwrap);
export const getLowStock = () => api.get('/dashboard/low-stock').then(unwrap);
export const getRecentActivity = (limit = 10) =>
  api.get('/dashboard/recent-activity', { params: { limit } }).then(unwrap);
export const getMostUpdated = (limit = 5) =>
  api.get('/dashboard/most-updated', { params: { limit } }).then(unwrap);
export const getMovementTrend = (days = 14) =>
  api
    .get('/dashboard/movement-trend', {
      params: { days, tz: Intl.DateTimeFormat().resolvedOptions().timeZone },
    })
    .then(unwrap);
