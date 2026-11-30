import axios from 'axios';

// Create an axios instance with base URL from environment variable
const api = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000',
  // Important: we need to send cookies with requests for the session to work
  withCredentials: true,
});

export default api;