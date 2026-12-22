import axios from 'axios';

const TOKEN_KEY = 'tableturn_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

const api = axios.create({ baseURL: '/api', timeout: 10000 });

// Runs before every request: attach the JWT if we have one.
api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Turns any failed request into one readable sentence for the UI.
export function errorMessage(error) {
  const apiError = error.response?.data?.error;
  if (!apiError) return 'Cannot reach the server. Is the backend running?';
  if (apiError.details?.length) return apiError.details.map((d) => d.message).join('. ');
  return apiError.message;
}

export default api;
