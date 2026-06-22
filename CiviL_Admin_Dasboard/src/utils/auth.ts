// Authentication utility functions

interface User {
  id: string;
  name: string;
  email: string;
  nationalId?: string;
  authProvider: string;
  profileComplete?: boolean;
}

// Get stored token
export const getToken = (): string | null => {
  return localStorage.getItem('token');
};

// Store only the token
export const setAuth = (token: string) => {
  localStorage.setItem('token', token);
};

// Fetch user data from backend using token
export const fetchUser = async (): Promise<User | null> => {
  const token = getToken();
  if (!token) return null;

  try {
    const response = await fetch('http://localhost:5000/api/auth/me', {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });

    if (response.ok) {
      const data = await response.json();
      return data.data.user;
    } else {
      // Token is invalid, clear it
      clearAuth();
      return null;
    }
  } catch (error) {
    console.error('Error fetching user:', error);
    return null;
  }
};

// Check if user is authenticated
export const isAuthenticated = (): boolean => {
  return getToken() !== null;
};

// Clear authentication data
export const clearAuth = () => {
  localStorage.removeItem('token');
};

// Google OAuth
export const initiateGoogleAuth = () => {
  window.location.href = 'http://localhost:5000/api/auth/google';
};
