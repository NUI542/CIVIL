import mongoose from 'mongoose';

const processedDocumentSchema = new mongoose.Schema({
  originalDocumentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Document',
    required: true,
  },
  fileName: {
    type: String,
    required: true,
  },
  category: {
    type: String,
    required: true,
    enum: ['acts', 'bills-tabled', 'bills-drafted', 'constitution'],
  },
  htmlContent: {
    type: String,
    required: true,
  },
  htmlFilePath: {
    type: String,
    required: true,
  },
  markdownContent: {
    type: String,
    required: true,
  },
  markdownFilePath: {
    type: String,
    required: true,
  },
  processingMetadata: {
    pdfType: {
      type: String,
      enum: ['text-based', 'image-based', 'mixed'],
    },
    totalPages: Number,
    ocrPagesCount: Number,
    textPagesCount: Number,
    processingDuration: Number, // in seconds
    detectedHeadings: Number,
    wordCount: Number,
  },
  status: {
    type: String,
    enum: ['processing', 'completed', 'failed'],
    default: 'processing',
  },
  errorMessage: String,
  processedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
  },
  processedAt: {
    type: Date,
    default: Date.now,
  },
}, {
  timestamps: true,
});

// Index for efficient querying
processedDocumentSchema.index({ originalDocumentId: 1 });
processedDocumentSchema.index({ category: 1, status: 1 });

export default mongoose.model('ProcessedDocument', processedDocumentSchema);
