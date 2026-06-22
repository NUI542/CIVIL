# 🚀 Quick Start Guide - Google OAuth & Authentication

## Prerequisites

- Node.js installed
- MongoDB database (local or Atlas)
- Google Cloud Console account

## Setup Instructions

### 1️⃣ Backend Setup (5 minutes)

```bash
cd CiviL_Server
npm install
```

**Configure `.env`:**

```env
PORT=5000
MONGODB_URI=your-mongodb-uri
JWT_SECRET=generate-random-secret-key
SESSION_SECRET=generate-random-session-key
GOOGLE_CLIENT_ID=get-from-google-console
GOOGLE_CLIENT_SECRET=get-from-google-console
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback
CLIENT_URL=http://localhost:5173
```

**Start server:**

```bash
npm run dev
```

### 2️⃣ Frontend Setup (2 minutes)

```bash
cd CiviL_Frontend
npm install
```

**`.env` is already configured:**

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

**Start frontend:**

```bash
npm run dev
```

### 3️⃣ Google OAuth Setup (10 minutes)

1. Go to: https://console.cloud.google.com/
2. Create new project: "CiviL Auth"
3. Enable APIs:
   - Google+ API
   - Google OAuth2 API
4. Configure OAuth Consent Screen:
   - User Type: External
   - App name: "CiviL"
   - Add your email
   - Add test users (your email)
5. Create Credentials:
   - Click "Create Credentials" → "OAuth 2.0 Client ID"
   - Application type: Web application
   - Name: "CiviL Web Client"
   - Authorized redirect URIs: `http://localhost:5000/api/auth/google/callback`
   - Click "Create"
6. Copy Client ID and Client Secret to backend `.env`

### 4️⃣ Test the System

#### Manual Signup

1. Go to: http://localhost:5173/signup
2. Fill form:
   - Full Name: "John Doe"
   - Email: "john@example.com"
   - National ID: "12345678"
   - Password: "Test123!"
3. Click "Sign Up"
4. Should redirect to dashboard

#### Manual Login

1. Go to: http://localhost:5173/login
2. Enter either:
   - Email: "john@example.com" OR
   - National ID: "12345678"
3. Password: "Test123!"
4. Click "Log In"
5. Should redirect to dashboard

#### Google OAuth

1. Go to: http://localhost:5173/login
2. Click "Continue with Google"
3. Select Google account
4. Should redirect to complete profile
5. Set password and National ID
6. Should redirect to dashboard

## 🎯 API Endpoints Quick Reference

```
POST   /api/auth/signup           - Manual signup
POST   /api/auth/login            - Manual login (email or nationalId)
GET    /api/auth/google           - Initiate Google OAuth
GET    /api/auth/google/callback  - Google callback
POST   /api/auth/complete-profile - Complete Google user profile
GET    /api/auth/me               - Get current user (protected)
```

## 🔑 Generate Secrets

**For JWT_SECRET and SESSION_SECRET, use:**

Node.js:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Or online: https://randomkeygen.com/

## 📝 Environment Variables Checklist

Backend `.env`:

- [x] PORT
- [x] MONGODB_URI
- [ ] JWT_SECRET (generate new)
- [ ] SESSION_SECRET (generate new)
- [ ] GOOGLE_CLIENT_ID (from Google Console)
- [ ] GOOGLE_CLIENT_SECRET (from Google Console)
- [x] GOOGLE_CALLBACK_URL
- [x] CLIENT_URL

Frontend `.env`:

- [x] VITE_API_BASE_URL

## 🐛 Troubleshooting

### "Cannot connect to MongoDB"

- Check MONGODB_URI is correct
- Check MongoDB is running (if local)
- Check firewall/network access (if Atlas)

### "Google OAuth not working"

- Check GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET
- Check redirect URI matches exactly in Google Console
- Check domain is authorized in Google Console
- Clear browser cookies/cache

### "Token not found" errors

- Check backend is running
- Check CORS is configured correctly
- Check CLIENT_URL in backend .env matches frontend URL

### CORS errors

- Backend should allow origin: http://localhost:5173
- Check CORS configuration in server.js

## 📚 Documentation

- Backend: `CiviL_Server/AUTH_IMPLEMENTATION.md`
- Frontend: `CiviL_Frontend/FRONTEND_AUTH_SUMMARY.md`

## 🎉 You're Ready!

Both manual and Google OAuth authentication should now be working. Test both flows and check the browser's localStorage to see the stored token and user data.
