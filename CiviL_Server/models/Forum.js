import mongoose from 'mongoose';

// Define opinion schema with self-referencing replies
const opinionSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true
  },
  content: {
    type: String,
    required: true
  },
  votes: {
    type: Number,
    default: 0
  },
  upvotes: {
    type: Number,
    default: 0
  },
  downvotes: {
    type: Number,
    default: 0
  },
  userVotes: {
    type: Map,
    of: Number, // 1 for upvote, -1 for downvote
    default: new Map()
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Add replies as an array of the same schema (self-referencing)
opinionSchema.add({
  replies: [opinionSchema]
});

const forumSchema = new mongoose.Schema({
  documentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ProcessedDocument',
    required: true,
    unique: true
  },
  title: {
    type: String,
    required: true
  },
  category: {
    type: String,
    required: true
  },
  createdBy: {
    type: String,
    required: true
  },
  opinions: [opinionSchema],
  participants: [{
    type: String
  }],
  totalVotes: {
    type: Number,
    default: 0
  },
  hasReport: {
    type: Boolean,
    default: false
  },
  report: {
    type: String,
    default: null
  },
  reportGeneratedAt: {
    type: Date,
    default: null
  },
  participationDeadline: {
    type: Date,
    default: null
  },
  concerned: {
    type: String,
    default: null
  },
  supportingDocuments: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ProcessedDocument'
  }],
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update updatedAt on save
forumSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

const Forum = mongoose.model('Forum', forumSchema);

export default Forum;
