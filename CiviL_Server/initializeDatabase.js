import mongoose from 'mongoose';
import ProcessedDocument from './models/ProcessedDocument.js';
import DocumentChunk from './models/DocumentChunk.js';
import dotenv from 'dotenv';

dotenv.config();

const initializeCollections = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✓ Connected to MongoDB');

    // Get database
    const db = mongoose.connection.db;

    // Check existing collections
    const collections = await db.listCollections().toArray();
    const collectionNames = collections.map(c => c.name);
    
    console.log('\nExisting collections:');
    collectionNames.forEach(name => console.log(`  - ${name}`));

    // Create ProcessedDocument collection if not exists
    if (!collectionNames.includes('processeddocuments')) {
      await db.createCollection('processeddocuments');
      console.log('\n✓ Created processeddocuments collection');
      
      // Create indexes
      await ProcessedDocument.createIndexes();
      console.log('✓ Created indexes for processeddocuments');
    } else {
      console.log('\n✓ processeddocuments collection already exists');
    }

    // Create DocumentChunk collection if not exists
    if (!collectionNames.includes('documentchunks')) {
      await db.createCollection('documentchunks');
      console.log('✓ Created documentchunks collection');
      
      // Create indexes
      await DocumentChunk.createIndexes();
      console.log('✓ Created indexes for documentchunks');
    } else {
      console.log('✓ documentchunks collection already exists');
    }

    console.log('\n✅ Database initialization complete!');
    
    // List all collections again
    const updatedCollections = await db.listCollections().toArray();
    console.log('\nAll collections:');
    updatedCollections.forEach(c => console.log(`  - ${c.name}`));

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await mongoose.connection.close();
    console.log('\n✓ Disconnected from MongoDB');
  }
};

initializeCollections();
