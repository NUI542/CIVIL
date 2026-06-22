import { API_ENDPOINTS } from '@/config/api';

// Authentication utility functions

export interface User {
  _id: string;
  name: string;
  email: string;
  nationalId?: string;
  authProvider: string;
  profileComplete?: boolean;
}

export const authUtils = {
  // Store only the token
  setAuth: (token: string) => {
    localStorage.setItem('token', token);
  },

  // Get stored token
  getToken: (): string | null => {
    return localStorage.getItem('token');
  },

  // Fetch user data from backend using token
  fetchUser: async (): Promise<User | null> => {
    const token = authUtils.getToken();
    if (!token) return null;

    try {
      const response = await fetch(API_ENDPOINTS.auth.getCurrentUser, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        return data.data.user;
      } else {
        // Token is invalid, clear it
        authUtils.clearAuth();
        return null;
      }
    } catch (error) {
      console.error('Error fetching user:', error);
      return null;
    }
  },

  // Check if user is authenticated
  isAuthenticated: (): boolean => {
    const token = localStorage.getItem('token');
    return !!token;
  },

  // Clear authentication data (logout)
  clearAuth: () => {
    localStorage.removeItem('token');
  },

  // Get authorization header
  getAuthHeader: (): { Authorization: string } | Record<string, never> => {
    const token = localStorage.getItem('token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  },
};

// Fetch wrapper with authentication
export const authenticatedFetch = async (
  url: string,
  options: RequestInit = {}
) => {
  const token = authUtils.getToken();
  
  const headers = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  return fetch(url, {
    ...options,
    headers,
  });
};
