import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/User.js';

// Load environment variables
dotenv.config();

const updateAdminPassword = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB connected');

    // Find the admin user
    const admin = await User.findOne({ email: 'kelvinnguwa21@gmail.com' });
    
    if (!admin) {
      console.log('❌ Admin user not found');
      process.exit(1);
    }

    console.log('Admin found:', admin.email);
    console.log('Current password exists:', admin.password ? 'Yes' : 'No');

    // Hash the new password
    const hashedPassword = await bcrypt.hash('123456', 10);

    // Update the password
    admin.password = hashedPassword;
    admin.authProvider = 'manual';
    admin.profileComplete = true;
    await admin.save();

    console.log('✅ Admin password updated successfully!');
    console.log('Email:', admin.email);
    console.log('Password: 123456');
    console.log('National ID:', admin.nationalId);
    console.log('\nYou can now log in with these credentials.');

    process.exit(0);
  } catch (error) {
    console.error('Error updating admin password:', error);
    process.exit(1);
  }
};

updateAdminPassword();
