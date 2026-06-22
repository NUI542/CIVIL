import mongoose from 'mongoose';

const documentChunkSchema = new mongoose.Schema({
  processedDocumentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ProcessedDocument',
    required: true,
  },
  originalDocumentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Document',
    required: true,
  },
  chunkIndex: {
    type: Number,
    required: true,
  },
  content: {
    type: String,
    required: true,
  },
  embedding: {
    type: [Number],
    required: true,
  },
  metadata: {
    category: String,
    fileName: String,
    pageNumbers: [Number],
    headings: [String],
    wordCount: Number,
    charCount: Number,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
}, {
  timestamps: true,
});

// Index for vector similarity search
documentChunkSchema.index({ processedDocumentId: 1 });
documentChunkSchema.index({ originalDocumentId: 1 });
documentChunkSchema.index({ 'metadata.category': 1 });

// Compound index for efficient filtering
documentChunkSchema.index({ 
  processedDocumentId: 1, 
  chunkIndex: 1 
});

export default mongoose.model('DocumentChunk', documentChunkSchema);
