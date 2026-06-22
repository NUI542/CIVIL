import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const checkProcessing = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✓ Connected to MongoDB\n');

    const db = mongoose.connection.db;

    // Check ProcessedDocuments
    console.log('=== PROCESSED DOCUMENTS ===');
    const processedDocs = await db.collection('processeddocuments').find().sort({ processedAt: -1 }).limit(5).toArray();
    
    if (processedDocs.length === 0) {
      console.log('No processed documents found');
    } else {
      processedDocs.forEach(doc => {
        console.log(`\nDocument ID: ${doc._id}`);
        console.log(`Original ID: ${doc.originalDocumentId}`);
        console.log(`File: ${doc.fileName}`);
        console.log(`Category: ${doc.category}`);
        console.log(`Status: ${doc.status}`);
        console.log(`Markdown Path: ${doc.markdownFilePath}`);
        if (doc.errorMessage) {
          console.log(`Error: ${doc.errorMessage}`);
        }
        if (doc.processingMetadata) {
          console.log('Metadata:', JSON.stringify(doc.processingMetadata, null, 2));
        }
      });
    }

    // Check DocumentChunks
    console.log('\n\n=== DOCUMENT CHUNKS ===');
    const chunks = await db.collection('documentchunks').find().limit(5).toArray();
    
    if (chunks.length === 0) {
      console.log('❌ No chunks found!');
      console.log('\nThis means the embedding stage failed.');
      console.log('Check the server logs for errors related to:');
      console.log('  - OpenAI API key');
      console.log('  - OpenAI API calls');
      console.log('  - MongoDB connection');
    } else {
      console.log(`✓ Found ${chunks.length} chunks (showing first 5)`);
      chunks.forEach((chunk, idx) => {
        console.log(`\nChunk ${idx + 1}:`);
        console.log(`  ID: ${chunk._id}`);
        console.log(`  Processed Doc ID: ${chunk.processedDocumentId}`);
        console.log(`  Content length: ${chunk.content?.length || 0} chars`);
        console.log(`  Embedding dimensions: ${chunk.embedding?.length || 0}`);
        console.log(`  Preview: ${chunk.content?.substring(0, 100)}...`);
      });
    }

    // Count total chunks
    const totalChunks = await db.collection('documentchunks').countDocuments();
    console.log(`\n\nTotal chunks in database: ${totalChunks}`);

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await mongoose.connection.close();
  }
};

checkProcessing();
