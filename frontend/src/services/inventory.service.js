import { api } from './api';

export const inventoryService = {
  getCategories: () => api.get('/inventory/categories').then((r) => r.data.data),
  createCategory: (data) => api.post('/inventory/categories', data).then((r) => r.data.data),
  deleteCategory: (id) => api.delete(`/inventory/categories/${id}`).then((r) => r.data),

  getProducts: (params) => api.get('/products', { params }).then((r) => r.data.data),
  getProduct: (id) => api.get(`/products/${id}`).then((r) => r.data.data),
  createProduct: (formData) =>
    api
      .post('/products', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((r) => r.data.data),
  updateProduct: (id, formData) =>
    api
      .put(`/products/${id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((r) => r.data.data),
  deleteProduct: (id) => api.delete(`/products/${id}`).then((r) => r.data),

  adjustStock: (data) => api.post('/inventory/adjust', data).then((r) => r.data.data),
  getTransactions: (params) =>
    api.get('/inventory/transactions', { params }).then((r) => r.data.data),
  getValuation: () => api.get('/inventory/valuation').then((r) => r.data.data),
  exportCsv: () => api.get('/inventory/export', { responseType: 'blob' }).then((r) => r.data),
  importCsv: (formData) =>
    api
      .post('/inventory/import', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((r) => r.data.data),
};
