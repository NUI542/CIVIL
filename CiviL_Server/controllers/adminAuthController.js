import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';

// Generate JWT Token
const generateToken = (adminId) => {
  return jwt.sign({ adminId, isAdmin: true }, process.env.JWT_SECRET, {
    expiresIn: '7d'
  });
};

// Admin Login
export const adminLogin = async (req, res) => {
  try {
    console.log('=== Admin Login Request ===');
    console.log('Body:', req.body);
    
    const { identifier, password } = req.body;

    if (!identifier || !password) {
      console.log('Missing identifier or password');
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }

    console.log('Looking for admin with email:', identifier);
    
    // Find admin by email
    const admin = await Admin.findOne({ email: identifier });

    console.log('Admin found:', admin ? `Yes (${admin.email})` : 'No');

    if (!admin) {
      console.log('Admin not found in database');
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    console.log('Admin is active:', admin.isActive);
    
    if (!admin.isActive) {
      console.log('Admin account is inactive');
      return res.status(401).json({
        success: false,
        message: 'Account is inactive'
      });
    }

    console.log('Comparing passwords...');
    const isPasswordValid = await bcrypt.compare(password, admin.password);
    console.log('Password valid:', isPasswordValid);

    if (!isPasswordValid) {
      console.log('Password comparison failed');
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Generate token
    console.log('Generating token for admin:', admin._id);
    const token = generateToken(admin._id);
    console.log('Token generated successfully');

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        admin: {
          id: admin._id,
          name: admin.name,
          email: admin.email,
          role: admin.role
        }
      }
    });
  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during login'
    });
  }
};

// Get Current Admin
export const getCurrentAdmin = async (req, res) => {
  try {
    const admin = await Admin.findById(req.admin.adminId).select('-password');

    if (!admin) {
      return res.status(404).json({
        success: false,
        message: 'Admin not found'
      });
    }

    res.json({
      success: true,
      data: {
        admin: {
          id: admin._id,
          name: admin.name,
          email: admin.email,
          role: admin.role,
          isActive: admin.isActive
        }
      }
    });
  } catch (error) {
    console.error('Get current admin error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};
