import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import passport from 'passport';
import session from 'express-session';
import connectDB from './config/db.js';
import configurePassport from './config/passport.js';
import authRoutes from './routes/authRoutes.js';
import documentRoutes from './routes/documents.js';
import adminAuthRoutes from './routes/adminAuthRoutes.js';
import presentationRoutes from './routes/presentationRoutes.js';
import chatRoutes from './routes/chat.js';
import forumRoutes from './routes/forumRoutes.js';
import categoryRoutes from './routes/categories.js';

// Load environment variables first
dotenv.config();

const app = express();

// Middleware
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:8080', 'http://localhost:8081', 'http://localhost:8082', 'http://localhost:3000'],
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session Configuration (for Passport)
app.use(session({
  secret: process.env.SESSION_SECRET || 'your-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

// Initialize Passport
app.use(passport.initialize());
app.use(passport.session());
configurePassport();

// MongoDB Connection
connectDB();

// Routes
app.get('/', (req, res) => {
  res.json({ message: 'Welcome to CiviL Server API' });
});

// Auth Routes
app.use('/api/auth', authRoutes);

// Admin Auth Routes
app.use('/api/admin/auth', adminAuthRoutes);

// Document Routes
app.use('/api/documents', documentRoutes);

// Presentation Routes
app.use('/api/documents', presentationRoutes);

// Chat Routes
app.use('/api/chat', chatRoutes);

// Forum Routes
app.use('/api/forums', forumRoutes);

// Category Routes
app.use('/api/categories', categoryRoutes);

// Start Server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
