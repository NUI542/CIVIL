// API Configuration
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
export const SERVER_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace('/api', '') || 'http://localhost:5000';

// API Endpoints
export const API_ENDPOINTS = {
  auth: {
    signup: `${API_BASE_URL}/auth/signup`,
    login: `${API_BASE_URL}/auth/login`,
    google: `${SERVER_BASE_URL}/api/auth/google`,
    googleCallback: `${SERVER_BASE_URL}/api/auth/google/callback`,
    completeProfile: `${API_BASE_URL}/auth/complete-profile`,
    getCurrentUser: `${API_BASE_URL}/auth/me`,
  }
};
