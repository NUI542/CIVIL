import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import Admin from './models/Admin.js';

// Load environment variables
dotenv.config();

const createAdmin = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB connected');

    // Check if admin already exists
    const existingAdmin = await Admin.findOne({ email: 'kelvinnguwa21@gmail.com' });
    
    if (existingAdmin) {
      console.log('Updating existing admin...');
      
      // Hash the password
      const hashedPassword = await bcrypt.hash('123456', 10);
      
      existingAdmin.password = hashedPassword;
      existingAdmin.name = 'Kelvin Nguwa';
      existingAdmin.role = 'super-admin';
      existingAdmin.isActive = true;
      
      await existingAdmin.save();
      
      console.log('✅ Admin updated successfully!');
      console.log('Email:', existingAdmin.email);
      console.log('Password: 123456');
      console.log('Role:', existingAdmin.role);
      console.log('ID:', existingAdmin._id);
      process.exit(0);
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash('123456', 10);

    // Create admin user
    const admin = new Admin({
      name: 'Kelvin Nguwa',
      email: 'kelvinnguwa21@gmail.com',
      password: hashedPassword,
      role: 'super-admin',
      isActive: true
    });

    await admin.save();

    console.log('✅ Admin created successfully!');
    console.log('Email:', admin.email);
    console.log('Password: 123456');
    console.log('Role:', admin.role);
    console.log('ID:', admin._id);
    console.log('\nYou can now log in to the Admin Dashboard with these credentials.');

    process.exit(0);
  } catch (error) {
    console.error('Error creating admin:', error);
    process.exit(1);
  }
};

createAdmin();
