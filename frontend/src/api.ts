import axios from 'axios';
import type {
  User,
  Pet,
  MatingRequest,
  Consultation,
  ServiceOrder,
  Listing,
  Transaction,
  Reimbursement,
  InsurancePolicy,
  Notification,
} from './types';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authApi = {
  register: (data: any) => api.post<{ user: User; token: string }>('/auth/register', data),
  login: (data: any) => api.post<{ user: User; token: string }>('/auth/login', data),
  me: () => api.get<User>('/auth/me'),
};

export const petApi = {
  list: () => api.get<Pet[]>('/pets'),
  create: (data: any) => api.post<Pet>('/pets', data),
  get: (id: number) => api.get<Pet>(`/pets/${id}`),
  getHealthPlan: (id: number) => api.get<{ vaccines: any[]; checkups: any[] }>(`/pets/${id}/health-plan`),
  completeVaccination: (petId: number, vacId: number) =>
    api.put(`/pets/${petId}/vaccination/${vacId}`),
};

export const breedingApi = {
  getMatches: (petId: number) => api.get<any[]>(`/breeding/matches/${petId}`),
  createRequest: (data: any) => api.post<MatingRequest>('/breeding/request', data),
  getRequests: () => api.get<MatingRequest[]>('/breeding/requests'),
  confirmRequest: (id: number, confirmedDate?: string) =>
    api.put(`/breeding/requests/${id}/confirm`, { confirmedDate }),
  rejectRequest: (id: number) => api.put(`/breeding/requests/${id}/reject`),
};

export const consultationApi = {
  list: () => api.get<Consultation[]>('/consultations'),
  create: (data: any) => api.post<Consultation>('/consultations', data),
  get: (id: number) => api.get<Consultation>(`/consultations/${id}`),
  reply: (id: number, data: any) => api.post(`/consultations/${id}/reply`, data),
  sendMessage: (id: number, message: string) =>
    api.post(`/consultations/${id}/message`, { message }),
};

export const serviceApi = {
  getOrders: () => api.get<ServiceOrder[]>('/services/orders'),
  createOrder: (data: any) => api.post<ServiceOrder>('/services/orders', data),
  completeOrder: (id: number) => api.put(`/services/orders/${id}/complete`),
  getProviders: () => api.get<any[]>('/services/providers'),
};

export const transactionApi = {
  getListings: () => api.get<Listing[]>('/transactions/listings'),
  getMyListings: () => api.get<Listing[]>('/transactions/listings/mine'),
  createListing: (data: any) => api.post<Listing>('/transactions/listings', data),
  getListing: (id: number) => api.get<Listing>(`/transactions/listings/${id}`),
  buyListing: (id: number) => api.post(`/transactions/listings/${id}/buy`),
  getTransactions: () => api.get<Transaction[]>('/transactions/transactions'),
  approveTransaction: (id: number, note?: string) =>
    api.put(`/transactions/transactions/${id}/approve`, { note }),
  rejectTransaction: (id: number, note?: string) =>
    api.put(`/transactions/transactions/${id}/reject`, { note }),
  completeTransaction: (id: number) => api.put(`/transactions/transactions/${id}/complete`),
};

export const insuranceApi = {
  getPolicies: () => api.get<InsurancePolicy[]>('/insurance/policies'),
  getReimbursements: () => api.get<Reimbursement[]>('/insurance/reimbursements'),
  createReimbursement: (data: any) => api.post<Reimbursement>('/insurance/reimbursements', data),
  getPendingReimbursements: () => api.get<Reimbursement[]>('/insurance/reimbursements/pending'),
  reviewReimbursement: (id: number, approved: boolean, note?: string) =>
    api.put(`/insurance/reimbursements/${id}/review`, { approved, note }),
};

export const notificationApi = {
  list: () => api.get<Notification[]>('/notifications'),
  unreadCount: () => api.get<{ count: number }>('/notifications/unread-count'),
  markRead: (id: number) => api.put(`/notifications/${id}/read`),
  markAllRead: () => api.put('/notifications/read-all'),
};

export const adminApi = {
  getOverview: () => api.get<any>('/admin/stats/overview'),
  getBreedingStats: () => api.get<any[]>('/admin/stats/breeding-by-breed'),
  getTransactionTrend: () => api.get<any[]>('/admin/stats/transactions-trend'),
  getMortalityStats: () => api.get<any[]>('/admin/stats/mortality'),
  getRegionalStats: () => api.get<any[]>('/admin/stats/regional'),
  getPendingTransactions: () => api.get<Transaction[]>('/admin/transactions/pending'),
  getUsers: () => api.get<User[]>('/admin/users'),
  getReports: () => api.get<any[]>('/admin/reports/monthly'),
  generateReport: () => api.post('/admin/reports/generate'),
};

export default api;
