import { api } from './api';

export const authService = {
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data.data),
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data.data),
  changePassword: (payload) => api.post('/auth/change-password', payload).then((r) => r.data),
  listStaff: () => api.get('/auth/staff').then((r) => r.data.data),
  createStaff: (payload) => api.post('/auth/staff', payload).then((r) => r.data.data),
};
