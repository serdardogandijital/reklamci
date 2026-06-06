import axios from 'axios';

export const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('reklamci_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
