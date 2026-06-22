import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

// Generate JWT Token
const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: '7d'
  });
};

// Manual Signup
export const signup = async (req, res) => {
  try {
    const { name, email, password, nationalId } = req.body;

    // Validate required fields
    if (!name || !email || !password || !nationalId) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required'
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ email }, { nationalId }]
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: existingUser.email === email 
          ? 'Email already registered' 
          : 'National ID already registered'
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create new user
    const user = new User({
      name,
      email,
      password: hashedPassword,
      nationalId,
      authProvider: 'manual',
      profileComplete: true
    });

    await user.save();

    // Generate token
    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          nationalId: user.nationalId,
          authProvider: user.authProvider
        }
      }
    });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during signup'
    });
  }
};

// Manual Login (supports email or nationalId)
export const login = async (req, res) => {
  try {
    console.log('=== Login Request Received ===');
    console.log('Body:', req.body);
    
    const { identifier, password } = req.body; // identifier can be email or nationalId

    if (!identifier || !password) {
      console.log('Missing identifier or password');
      return res.status(400).json({
        success: false,
        message: 'Email/National ID and password are required'
      });
    }

    console.log('Looking for user with identifier:', identifier);
    
    // Find user by email or nationalId
    const user = await User.findOne({
      $or: [{ email: identifier }, { nationalId: identifier }]
    });

    console.log('User found:', user ? `Yes (${user.email})` : 'No');

    if (!user) {
      console.log('User not found in database');
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    console.log('User auth provider:', user.authProvider);
    console.log('User has password:', user.password ? 'Yes' : 'No');

    // Check if user registered with Google but hasn't set a password yet
    if (user.authProvider === 'google' && !user.password) {
      console.log('Google user without password');
      return res.status(400).json({
        success: false,
        message: 'Please login with Google'
      });
    }

    // Verify password (if user doesn't have password, this will fail with proper error)
    if (!user.password) {
      console.log('User has no password set');
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    console.log('Comparing passwords...');
    const isPasswordValid = await bcrypt.compare(password, user.password);
    console.log('Password valid:', isPasswordValid);

    if (!isPasswordValid) {
      console.log('Password comparison failed');
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Generate token
    console.log('Generating token for user:', user._id);
    const token = generateToken(user._id);
    console.log('Token generated successfully');

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          nationalId: user.nationalId,
          authProvider: user.authProvider,
          profileComplete: user.profileComplete
        }
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during login'
    });
  }
};

// Google OAuth Callback Handler
export const googleCallback = async (req, res) => {
  try {
    // User is attached to req.user by passport
    const user = req.user;

    // Generate token
    const token = generateToken(user._id);

    // Check if profile is complete
    if (!user.profileComplete) {
      // Redirect to complete profile page with token
      return res.redirect(
        `${process.env.CLIENT_URL}/auth/callback?token=${token}&tempUser=true`
      );
    }

    // Redirect to auth callback with token (which will fetch user details)
    res.redirect(`${process.env.CLIENT_URL}/auth/callback?token=${token}`);
  } catch (error) {
    console.error('Google callback error:', error);
    res.redirect(`${process.env.CLIENT_URL}/auth/callback?error=auth_failed`);
  }
};

// Complete Google User Profile
export const completeProfile = async (req, res) => {
  try {
    const { password, nationalId } = req.body;
    const userId = req.user.userId;

    if (!password || !nationalId) {
      return res.status(400).json({
        success: false,
        message: 'Password and National ID are required'
      });
    }

    // Check if nationalId is already taken
    const existingUser = await User.findOne({ nationalId });
    if (existingUser && existingUser._id.toString() !== userId) {
      return res.status(400).json({
        success: false,
        message: 'National ID already registered'
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Update user
    const user = await User.findByIdAndUpdate(
      userId,
      {
        password: hashedPassword,
        nationalId,
        profileComplete: true
      },
      { new: true }
    );

    res.json({
      success: true,
      message: 'Profile completed successfully',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          nationalId: user.nationalId,
          authProvider: user.authProvider,
          profileComplete: user.profileComplete
        }
      }
    });
  } catch (error) {
    console.error('Complete profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating profile'
    });
  }
};

// Get Current User
export const getCurrentUser = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: { user }
    });
  } catch (error) {
    console.error('Get current user error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching user'
    });
  }
};
