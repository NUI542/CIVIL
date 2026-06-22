/**
 * Clear Documents Script
 * 
 * Deletes all documents from ProcessedDocument, Document, and DocumentChunk collections
 * while preserving the collection structures.
 * 
 * Usage: node scripts/clear-documents.js
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

// Get __dirname equivalent in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables from parent directory
dotenv.config({ path: join(__dirname, '..', '.env') });

// Import models
import ProcessedDocument from '../models/ProcessedDocument.js';
import Document from '../models/Document.js';
import DocumentChunk from '../models/DocumentChunk.js';

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error('✗ Error: MONGODB_URI not found in .env file');
  process.exit(1);
}

async function clearDocuments() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('✓ Connected to MongoDB\n');

    // Delete all documents from ProcessedDocument collection
    console.log('Clearing ProcessedDocument collection...');
    const processedResult = await ProcessedDocument.deleteMany({});
    console.log(`✓ Deleted ${processedResult.deletedCount} documents from ProcessedDocument\n`);

    // Delete all documents from Document collection
    console.log('Clearing Document collection...');
    const documentResult = await Document.deleteMany({});
    console.log(`✓ Deleted ${documentResult.deletedCount} documents from Document\n`);

    // Delete all documents from DocumentChunk collection
    console.log('Clearing DocumentChunk collection...');
    const chunkResult = await DocumentChunk.deleteMany({});
    console.log(`✓ Deleted ${chunkResult.deletedCount} documents from DocumentChunk\n`);

    // Summary
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('SUMMARY:');
    console.log(`  ProcessedDocument: ${processedResult.deletedCount} deleted`);
    console.log(`  Document:          ${documentResult.deletedCount} deleted`);
    console.log(`  DocumentChunk:     ${chunkResult.deletedCount} deleted`);
    console.log(`  Total:             ${processedResult.deletedCount + documentResult.deletedCount + chunkResult.deletedCount} deleted`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('\n✓ All collections cleared successfully!');
    console.log('  Collections and their structures remain intact.\n');

  } catch (error) {
    console.error('✗ Error clearing documents:', error);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('✓ MongoDB connection closed');
    process.exit(0);
  }
}

// Run the script
clearDocuments();
