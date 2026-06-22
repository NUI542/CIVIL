import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/User.js';

// Load environment variables
dotenv.config();

const createAdminUser = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB connected');

    // Check if admin already exists
    const existingAdmin = await User.findOne({ email: 'kelvinnguwa21@gmail.com' });
    
    if (existingAdmin) {
      console.log('Admin user already exists');
      console.log('Email:', existingAdmin.email);
      console.log('ID:', existingAdmin._id);
      process.exit(0);
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash('123456', 10);

    // Create admin user
    const adminUser = new User({
      name: 'Admin User',
      email: 'kelvinnguwa21@gmail.com',
      password: hashedPassword,
      nationalId: 'ADMIN001',
      authProvider: 'manual',
      isVerified: true,
      profileComplete: true
    });

    await adminUser.save();

    console.log('✅ Admin user created successfully!');
    console.log('Email:', adminUser.email);
    console.log('Password: 123456');
    console.log('ID:', adminUser._id);
    console.log('\nYou can now log in with these credentials.');

    process.exit(0);
  } catch (error) {
    console.error('Error creating admin user:', error);
    process.exit(1);
  }
};

createAdminUser();
