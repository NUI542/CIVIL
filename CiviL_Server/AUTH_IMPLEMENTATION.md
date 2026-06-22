# CiviL Authentication Implementation

## Overview

Complete Google OAuth and manual authentication system for the CiviL platform.

## Features

- ✅ Manual signup with email, password, and National ID
- ✅ Manual login with email OR National ID
- ✅ Google OAuth authentication
- ✅ Complete profile flow for Google users
- ✅ JWT-based authentication
- ✅ Protected routes with middleware

## Backend Setup

### 1. Install Dependencies

```bash
cd CiviL_Server
npm install
```

### 2. Configure Environment Variables

Update `.env` with the following:

```env
PORT=5000
MONGODB_URI=your-mongodb-connection-string
NODE_ENV=development

# JWT Configuration (Generate strong random strings)
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
SESSION_SECRET=your-super-secret-session-key-change-this-in-production

# Google OAuth Configuration
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback

# Frontend URL
CLIENT_URL=http://localhost:5173
```

### 3. Set Up Google OAuth

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing
3. Enable Google+ API
4. Go to "Credentials" → "Create Credentials" → "OAuth 2.0 Client ID"
5. Configure OAuth consent screen
6. Add authorized redirect URI: `http://localhost:5000/api/auth/google/callback`
7. Copy Client ID and Client Secret to `.env`

### 4. Start the Server

```bash
npm run dev
```

## Frontend Setup

### 1. Install Dependencies

```bash
cd CiviL_Frontend
npm install
```

### 2. Configure Environment Variables

The `.env` file has been created with:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

### 3. Start the Frontend

```bash
npm run dev
```

## API Endpoints

### Authentication Routes

#### Manual Signup

```http
POST /api/auth/signup
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "securePassword123",
  "nationalId": "12345678"
}
```

**Response:**

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "token": "jwt-token",
    "user": {
      "id": "user-id",
      "name": "John Doe",
      "email": "john@example.com",
      "nationalId": "12345678",
      "authProvider": "manual"
    }
  }
}
```

#### Manual Login

```http
POST /api/auth/login
Content-Type: application/json

{
  "identifier": "john@example.com",  // Can be email or nationalId
  "password": "securePassword123"
}
```

**Response:**

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "jwt-token",
    "user": {
      "id": "user-id",
      "name": "John Doe",
      "email": "john@example.com",
      "nationalId": "12345678",
      "profileComplete": true
    }
  }
}
```

#### Google OAuth Login

```http
GET /api/auth/google
```

Redirects to Google OAuth consent screen.

#### Complete Profile (For Google Users)

```http
POST /api/auth/complete-profile
Authorization: Bearer <token>
Content-Type: application/json

{
  "password": "securePassword123",
  "nationalId": "12345678"
}
```

#### Get Current User

```http
GET /api/auth/me
Authorization: Bearer <token>
```

## Authentication Flow

### Manual Signup/Login Flow

1. User fills out signup/login form
2. Frontend sends credentials to backend
3. Backend validates and returns JWT token
4. Token stored in localStorage
5. User redirected to dashboard

### Google OAuth Flow

1. User clicks "Continue with Google"
2. Redirected to Google OAuth consent screen
3. After approval, Google redirects to callback URL
4. Backend creates/updates user and generates JWT
5. If profile incomplete (no password/nationalId):
   - Redirects to `/complete-profile` with token
   - User sets password and National ID
   - Profile marked as complete
6. User redirected to dashboard

## Frontend Components

### Pages Created

- `src/pages/auth/Login.tsx` - Login page with Google OAuth button
- `src/pages/auth/Signup.tsx` - Signup page with Google OAuth button
- `src/pages/auth/CompleteProfile.tsx` - Profile completion for Google users

### Configuration

- `src/config/api.ts` - API endpoints configuration
- `.env` - Environment variables for API base URL

## Security Features

- Passwords hashed with bcrypt
- JWT tokens for authentication
- Protected routes with middleware
- Session management with express-session
- CORS configured for frontend origin
- National ID uniqueness validation
- Email uniqueness validation

## Storage

User data and token are stored in localStorage:

```javascript
localStorage.getItem("token"); // JWT token
localStorage.getItem("user"); // User object (JSON string)
```

## Protected Routes Example

```javascript
// Add to headers for authenticated requests
headers: {
  'Authorization': `Bearer ${localStorage.getItem('token')}`
}
```

## Next Steps

1. Add email verification
2. Implement password reset functionality
3. Add refresh token mechanism
4. Implement role-based access control (RBAC)
5. Add rate limiting
6. Add input validation middleware
7. Implement logout functionality
8. Add user profile management
