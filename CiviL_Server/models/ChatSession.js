import mongoose from 'mongoose';

const chatMessageSchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ['user', 'assistant'],
    required: true
  },
  content: {
    type: String,
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
});

const chatSessionSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true,
    index: true
  },
  documentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ProcessedDocument',
    required: true
  },
  documentTitle: {
    type: String,
    required: true
  },
  documentCategory: {
    type: String,
    required: true
  },
  messages: [chatMessageSchema],
  documentContext: {
    type: String,
    required: true
  },
  isPinned: {
    type: Boolean,
    default: false
  },
  lastMessageAt: {
    type: Date,
    default: Date.now
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Index for faster queries
chatSessionSchema.index({ userId: 1, lastMessageAt: -1 });
chatSessionSchema.index({ documentId: 1 });

const ChatSession = mongoose.model('ChatSession', chatSessionSchema);

export default ChatSession;
