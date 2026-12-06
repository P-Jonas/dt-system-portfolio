// client/src/services/api.js
import axios from 'axios';

const API = axios.create({
  baseURL: process.env.REACT_APP_API_URL || '/api',
  timeout: 30000,
});

// Attach JWT token to every request
API.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally
API.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url || '';
    const isAuthRequest = ['/auth/login', '/auth/register', '/auth/track']
      .some((path) => requestUrl.includes(path));

    if (error.response?.status === 401 && !isAuthRequest) {
      let redirectPath = '/login';
      try {
        const storedUser = localStorage.getItem('user');
        if (storedUser && JSON.parse(storedUser).role === 'student') {
          redirectPath = '/track';
        }
      } catch {
        // Fall back to the staff login when stored session data is invalid.
      }
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = redirectPath;
    }
    return Promise.reject(error);
  }
);

// AUTH
export const authAPI = {
  register: (data) => API.post('/auth/register', data),
  track: (data) => API.post('/auth/track', data),
  login: (data) => API.post('/auth/login', data),
  getMe: () => API.get('/auth/me'),
};

// SLOTS
export const slotsAPI = {
  getAll: () => API.get('/slots'),
  getByDate: (date) => API.get(`/slots/${date}`),
  create: (data) => API.post('/slots/create', data),
  update: (id, data) => API.put(`/slots/${id}`, data),
  delete: (id) => API.delete(`/slots/schedule/${id}`),
  getAllAdmin: () => API.get('/slots/admin/all'),
};

// BOOKINGS
export const bookingsAPI = {
  book: (data) => API.post('/bookings/book', data),
  reschedule: (id, data) => API.put(`/bookings/reschedule/${id}`, data),
  getStudentBookings: (id) => API.get(`/bookings/student/${id}`),
  getMyBookings: () => API.get('/bookings/student/me'),
  getStatus: (id) => API.get(`/bookings/status/${id}`),
  getToday: () => API.get('/bookings/today'),
  getAll: (params) => API.get('/bookings/all', { params }),
  getBySlot: (slotId) => API.get(`/bookings/slot/${slotId}`),
};

// QUEUE
export const queueAPI = {
  start: (id) => API.put(`/queue/start/${id}`),
  complete: (id) => API.put(`/queue/complete/${id}`),
  pendingSample: (id, data = {}) => API.put(`/queue/pending-sample/${id}`, data),
  miss: (id) => API.put(`/queue/missed/${id}`),
  getStats: () => API.get('/queue/stats'),
};

// SIMULATION
export const simulationAPI = {
  run: (params) => API.post('/simulation/run', params),
  getResults: () => API.get('/simulation/results'),
  getLatest: () => API.get('/simulation/latest'),
};

// REPORTS
export const reportsAPI = {
  getAll: () => API.get('/reports'),
  generate: (data) => API.post('/reports/generate', data),
  getAnalytics: () => API.get('/reports/analytics'),
};

// USERS
export const usersAPI = {
  getAll: (params) => API.get('/users', { params }),
  getStudents: () => API.get('/users/students'),
  create: (data) => API.post('/users/create', data),
  update: (id, data) => API.put(`/users/${id}`, data),
  deactivate: (id) => API.delete(`/users/${id}`),
};

export default API;
