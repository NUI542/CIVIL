import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Forum from '../models/Forum.js';

dotenv.config();

const migrateForumVotes = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Get all forums
    const forums = await Forum.find({});
    console.log(`Found ${forums.length} forums`);

    let updatedOpinions = 0;

    for (const forum of forums) {
      let forumUpdated = false;

      for (const opinion of forum.opinions) {
        // Initialize upvotes and downvotes if they don't exist
        if (opinion.upvotes === undefined || opinion.downvotes === undefined) {
          opinion.upvotes = opinion.upvotes || 0;
          opinion.downvotes = opinion.downvotes || 0;
          
          // If there are existing votes, we can't determine how many were up vs down
          // So we'll just set them both to 0 and keep the net vote count
          forumUpdated = true;
          updatedOpinions++;
        }
      }

      if (forumUpdated) {
        await forum.save();
        console.log(`Updated forum: ${forum.title}`);
      }
    }

    console.log(`\nMigration complete!`);
    console.log(`Updated ${updatedOpinions} opinions with upvotes/downvotes fields`);
    
    await mongoose.connection.close();
    console.log('Database connection closed');
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
};

migrateForumVotes();
