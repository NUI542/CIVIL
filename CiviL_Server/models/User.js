import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: function() {
      return this.authProvider === 'manual';
    }
  },
  nationalId: {
    type: String,
    unique: true,
    sparse: true,
    trim: true
  },
  authProvider: {
    type: String,
    enum: ['manual', 'google'],
    default: 'manual'
  },
  googleId: {
    type: String,
    sparse: true
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  profileComplete: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Index for login flexibility (email or nationalId)
userSchema.index({ email: 1 });
userSchema.index({ nationalId: 1 });

const User = mongoose.model('User', userSchema);

export default User;
