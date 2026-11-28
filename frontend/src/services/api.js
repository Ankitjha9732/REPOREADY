import axios from 'axios';

// Create an axios instance with base URL from environment variable
const api = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000',
  // Important: we need to send cookies with requests for the session to work
  withCredentials: true,
});

// Optional: add a request intercept to log requests (for debugging)
// api.interceptors.request.use(config => {
//   console.log('Making request to', config.url);
//   return config;
// });

export default api;