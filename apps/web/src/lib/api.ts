import axios from 'axios';
import { loginPath, SESSION_EXPIRED_MESSAGE, SESSION_TOKEN_KEY } from './session';

export const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem(SESSION_TOKEN_KEY);
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(undefined, (error: unknown) => {
  if (
    typeof window !== 'undefined' &&
    axios.isAxiosError(error) &&
    error.response?.status === 401 &&
    error.config?.url !== '/auth/login' &&
    error.config?.url !== '/auth/signup' &&
    !/^\/(login|signup)\/?$/.test(window.location.pathname)
  ) {
    const currentToken = localStorage.getItem(SESSION_TOKEN_KEY);
    if (currentToken && error.config?.headers.get('Authorization') === `Bearer ${currentToken}`) {
      localStorage.removeItem(SESSION_TOKEN_KEY);
      window.location.replace(loginPath(window.location, true));
    }
  }
  return Promise.reject(error);
});

export async function connectInstagramAccount() {
  try {
    const { data } = await api.get<{ mock: boolean; oauthUrl?: string }>('/instagram/connect');
    if (data.oauthUrl) {
      window.location.assign(data.oauthUrl);
    } else if (data.mock) {
      await api.post('/instagram/dev/connect');
    } else {
      throw new Error();
    }
  } catch (error) {
    const response = axios.isAxiosError<{ message?: string }>(error) ? error.response : undefined;
    if (response?.status === 401) throw new Error(SESSION_EXPIRED_MESSAGE);
    const message = response?.data?.message;
    throw new Error(typeof message === 'string' ? message : 'Instagram bağlantısı başlatılamadı.');
  }
}

/** Kimlikli GET ile dosya indirir (Excel/CSV). */
export async function downloadFile(path: string, filename: string, params?: Record<string, unknown>) {
  const res = await api.get(path, { params, responseType: 'blob' });
  const url = URL.createObjectURL(res.data as Blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
