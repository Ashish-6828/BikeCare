import { api } from './api';

export const businessService = {
  // Dashboard
  getDashboard: () => api.get('/dashboard').then((r) => r.data.data),

  // Suppliers
  getSuppliers: (params) => api.get('/suppliers', { params }).then((r) => r.data.data),
  getSupplier: (id) => api.get(`/suppliers/${id}`).then((r) => r.data.data),
  createSupplier: (data) => api.post('/suppliers', data).then((r) => r.data.data),
  updateSupplier: (id, data) => api.put(`/suppliers/${id}`, data).then((r) => r.data.data),
  deleteSupplier: (id) => api.delete(`/suppliers/${id}`).then((r) => r.data),
  paySupplier: (id, data) => api.post(`/suppliers/${id}/payments`, data).then((r) => r.data.data),

  // Purchases
  getPurchases: (params) => api.get('/purchases', { params }).then((r) => r.data.data),
  getPurchase: (id) => api.get(`/purchases/${id}`).then((r) => r.data.data),
  createPurchase: (data) => api.post('/purchases', data).then((r) => r.data.data),
  updatePurchaseStatus: (id, status) =>
    api.patch(`/purchases/${id}/status`, { status }).then((r) => r.data.data),
  receivePurchase: (id, data) =>
    api.post(`/purchases/${id}/receive`, data).then((r) => r.data.data),

  // Customers
  getCustomers: (params) => api.get('/customers', { params }).then((r) => r.data.data),
  getCustomer: (id) => api.get(`/customers/${id}`).then((r) => r.data.data),
  createCustomer: (data) => api.post('/customers', data).then((r) => r.data.data),
  updateCustomer: (id, data) => api.put(`/customers/${id}`, data).then((r) => r.data.data),
  deleteCustomer: (id) => api.delete(`/customers/${id}`).then((r) => r.data),
  addBike: (customerId, data) =>
    api.post(`/customers/${customerId}/bikes`, data).then((r) => r.data.data),

  // Sales & Invoices
  getInvoices: (params) => api.get('/sales', { params }).then((r) => r.data.data),
  getInvoice: (id) => api.get(`/sales/${id}`).then((r) => r.data.data),
  createInvoice: (data) => api.post('/sales', data).then((r) => r.data.data),
  cancelInvoice: (id) => api.post(`/sales/${id}/cancel`).then((r) => r.data.data),

  // Payments & Expenses
  getReceivables: () => api.get('/payments').then((r) => r.data.data),
  collectPayment: (data) => api.post('/payments/collect', data).then((r) => r.data.data),
  getPaymentReceipt: (id) => api.get(`/payments/${id}/receipt`).then((r) => r.data.data),
  getExpenses: (params) => api.get('/payments/expenses', { params }).then((r) => r.data.data),
  createExpense: (data) => api.post('/payments/expenses', data).then((r) => r.data.data),
  deleteExpense: (id) => api.delete(`/payments/expenses/${id}`).then((r) => r.data),

  // Bike Services
  getServices: (params) => api.get('/services', { params }).then((r) => r.data.data),
  getService: (id) => api.get(`/services/${id}`).then((r) => r.data.data),
  createService: (data) => api.post('/services', data).then((r) => r.data.data),
  updateService: (id, data) => api.put(`/services/${id}`, data).then((r) => r.data.data),

  // Reports
  getReport: (params) => api.get('/reports', { params }).then((r) => r.data.data),

  // Settings & Notifications
  getSettings: () => api.get('/settings').then((r) => r.data.data),
  updateSettings: (data) => api.put('/settings', data).then((r) => r.data.data),
  uploadLogo: (formData) =>
    api
      .post('/settings/logo', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((r) => r.data.data),
  getNotifications: () => api.get('/settings/notifications').then((r) => r.data.data),
  markNotificationRead: (id) =>
    api.patch(`/settings/notifications/${id}/read`).then((r) => r.data),
  markAllNotificationsRead: () =>
    api.post('/settings/notifications/read-all').then((r) => r.data),

  // AI Assistant
  askAi: (data) => api.post('/ai/ask', data).then((r) => r.data.data),
  getAiInsights: () => api.get('/ai/insights').then((r) => r.data.data),
};
