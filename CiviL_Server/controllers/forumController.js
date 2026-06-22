import Forum from '../models/Forum.js';
import aiService from '../services/aiService.js';

// Helper function to convert userVotes Map to object for JSON serialization
const convertUserVotesToObject = (opinions) => {
  return opinions.map(opinion => {
    const opinionObj = opinion.toObject ? opinion.toObject() : opinion;
    
    // Convert userVotes Map to plain object
    if (opinionObj.userVotes instanceof Map) {
      opinionObj.userVotes = Object.fromEntries(opinionObj.userVotes);
    }
    
    // Recursively convert replies
    if (opinionObj.replies && opinionObj.replies.length > 0) {
      opinionObj.replies = convertUserVotesToObject(opinionObj.replies);
    }
    
    return opinionObj;
  });
};

// Create a new forum
export const createForum = async (req, res) => {
  try {
    const { documentId, title, category, userId, initialOpinion, participationDeadline, concerned } = req.body;

    // Check if forum already exists for this document
    const existingForum = await Forum.findOne({ documentId });
    if (existingForum) {
      return res.json({
        success: false,
        message: 'Forum already exists for this document',
        data: existingForum
      });
    }

    // Create forum data
    const forumData = {
      documentId,
      title,
      category,
      createdBy: userId,
      opinions: [],
      participants: [],
      totalVotes: 0,
      participationDeadline: participationDeadline || null,
      concerned: concerned || null
    };

    // Add initial opinion only if provided
    if (initialOpinion && initialOpinion.trim()) {
      forumData.opinions.push({
        userId,
        content: initialOpinion,
        votes: 0
      });
      forumData.participants.push(userId);
    }

    const forum = new Forum(forumData);

    await forum.save();

    res.json({
      success: true,
      message: 'Forum created successfully',
      data: forum
    });
  } catch (error) {
    console.error('Error creating forum:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create forum',
      error: error.message
    });
  }
};

// Get forum by document ID
export const getForumByDocument = async (req, res) => {
  try {
    const { documentId } = req.params;

    const forum = await Forum.findOne({ documentId });

    if (!forum) {
      return res.json({
        success: false,
        message: 'Forum not found for this document'
      });
    }

    res.json({
      success: true,
      data: forum
    });
  } catch (error) {
    console.error('Error fetching forum:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch forum',
      error: error.message
    });
  }
};

// Get forum by ID
export const getForumById = async (req, res) => {
  try {
    const { forumId } = req.params;

    console.log('Fetching forum with ID:', forumId);

    // Validate forumId
    if (!forumId || forumId === 'undefined' || forumId === 'null') {
      console.log('Invalid forum ID detected:', forumId);
      return res.status(400).json({
        success: false,
        message: 'Invalid forum ID'
      });
    }

    const forum = await Forum.findById(forumId).populate('supportingDocuments', 'fileName');

    if (!forum) {
      return res.status(404).json({
        success: false,
        message: 'Forum not found'
      });
    }

    // Convert forum to object and process userVotes Maps
    const forumObj = forum.toObject();
    forumObj.opinions = convertUserVotesToObject(forumObj.opinions);

    res.json({
      success: true,
      data: forumObj
    });
  } catch (error) {
    console.error('Error fetching forum:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch forum',
      error: error.message
    });
  }
};

// Update forum details (participation deadline, concerned, supporting documents)
export const updateForumDetails = async (req, res) => {
  try {
    const { forumId } = req.params;
    const { participationDeadline, concerned, supportingDocuments } = req.body;

    const forum = await Forum.findById(forumId);

    if (!forum) {
      return res.status(404).json({
        success: false,
        message: 'Forum not found'
      });
    }

    // Update fields if provided
    if (participationDeadline !== undefined) {
      forum.participationDeadline = participationDeadline;
    }
    if (concerned !== undefined) {
      forum.concerned = concerned;
    }
    if (supportingDocuments !== undefined) {
      forum.supportingDocuments = supportingDocuments;
    }

    await forum.save();

    res.json({
      success: true,
      message: 'Forum details updated successfully',
      data: forum
    });
  } catch (error) {
    console.error('Error updating forum details:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update forum details',
      error: error.message
    });
  }
};

// Get all forums
// Helper function to recursively count all opinions including nested replies
const countTotalOpinions = (opinions) => {
  if (!opinions || !Array.isArray(opinions)) {
    return 0;
  }
  
  let count = opinions.length;
  opinions.forEach(opinion => {
    if (opinion.replies && Array.isArray(opinion.replies) && opinion.replies.length > 0) {
      count += countTotalOpinions(opinion.replies);
    }
  });
  return count;
};

export const getAllForums = async (req, res) => {
  try {
    const forums = await Forum.find()
      .sort({ updatedAt: -1 })
      .select('-opinions.content'); // Exclude full opinion content for list view

    const formattedForums = forums.map(forum => ({
      id: forum._id,
      title: forum.title,
      category: forum.category,
      participants: forum.participants ? forum.participants.length : 0,
      opinions: countTotalOpinions(forum.opinions),
      votes: forum.totalVotes || 0,
      hasReport: forum.hasReport || false,
      createdAt: forum.createdAt,
      updatedAt: forum.updatedAt,
      participationDeadline: forum.participationDeadline,
      concerned: forum.concerned,
      supportingDocuments: forum.supportingDocuments
    }));

    res.json({
      success: true,
      data: formattedForums
    });
  } catch (error) {
    console.error('Error fetching forums:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch forums',
      error: error.message
    });
  }
};

// Add opinion to forum
export const addOpinion = async (req, res) => {
  try {
    const { forumId } = req.params;
    const { userId, content, parentOpinionId } = req.body;

    const forum = await Forum.findById(forumId);

    if (!forum) {
      return res.status(404).json({
        success: false,
        message: 'Forum not found'
      });
    }

    // Create new opinion - Mongoose will automatically generate _id
    const newOpinion = {
      userId,
      content,
      votes: 0,
      upvotes: 0,
      downvotes: 0,
      replies: []
    };

    // If parentOpinionId is provided, add as a reply
    if (parentOpinionId) {
      const addReply = (opinions) => {
        for (const opinion of opinions) {
          if (opinion._id.toString() === parentOpinionId) {
            if (!opinion.replies) opinion.replies = [];
            opinion.replies.push(newOpinion);
            return true;
          }
          if (opinion.replies && opinion.replies.length > 0) {
            if (addReply(opinion.replies)) return true;
          }
        }
        return false;
      };

      const added = addReply(forum.opinions);
      if (!added) {
        return res.status(404).json({
          success: false,
          message: 'Parent opinion not found'
        });
      }

      forum.markModified('opinions');
    } else {
      // Add as top-level opinion
      forum.opinions.push(newOpinion);
    }

    // Add user to participants if not already there
    if (!forum.participants.includes(userId)) {
      forum.participants.push(userId);
    }

    await forum.save();

    console.log('Opinion/Reply added, full forum opinions:', JSON.stringify(forum.opinions, null, 2));

    res.json({
      success: true,
      message: parentOpinionId ? 'Reply added successfully' : 'Opinion added successfully',
      data: forum
    });
  } catch (error) {
    console.error('Error adding opinion:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add opinion',
      error: error.message
    });
  }
};

// Vote on opinion
export const voteOpinion = async (req, res) => {
  try {
    const { forumId, opinionId } = req.params;
    const { vote, userId } = req.body; // 1 for upvote, -1 for downvote, userId from frontend

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'userId is required'
      });
    }

    const forum = await Forum.findById(forumId);

    if (!forum) {
      return res.status(404).json({
        success: false,
        message: 'Forum not found'
      });
    }

    // Recursive function to find and vote on opinion (including nested replies)
    const findAndVoteOpinion = (opinions) => {
      for (const opinion of opinions) {
        // Check if opinion has _id and convert to string safely
        const opinionIdStr = opinion._id ? opinion._id.toString() : null;
        
        if (opinionIdStr === opinionId) {
          // Initialize userVotes if it doesn't exist
          if (!opinion.userVotes) {
            opinion.userVotes = new Map();
          }

          // Get the user's previous vote (if any)
          const previousVote = opinion.userVotes.get(userId);

          // If clicking the same vote button twice, remove the vote
          if (previousVote === vote) {
            opinion.userVotes.delete(userId);
            
            // Remove from upvotes or downvotes
            if (vote === 1) {
              opinion.upvotes = Math.max(0, (opinion.upvotes || 0) - 1);
            } else if (vote === -1) {
              opinion.downvotes = Math.max(0, (opinion.downvotes || 0) - 1);
            }
            
            // Update net votes
            opinion.votes = (opinion.votes || 0) - vote;
          } 
          // If switching votes (upvote to downvote or vice versa)
          else if (previousVote && previousVote !== vote) {
            opinion.userVotes.set(userId, vote);
            
            // Remove from previous vote type
            if (previousVote === 1) {
              opinion.upvotes = Math.max(0, (opinion.upvotes || 0) - 1);
            } else if (previousVote === -1) {
              opinion.downvotes = Math.max(0, (opinion.downvotes || 0) - 1);
            }
            
            // Add to new vote type
            if (vote === 1) {
              opinion.upvotes = (opinion.upvotes || 0) + 1;
            } else if (vote === -1) {
              opinion.downvotes = (opinion.downvotes || 0) + 1;
            }
            
            // Update net votes (remove previous, add new)
            opinion.votes = (opinion.votes || 0) - previousVote + vote;
          }
          // If voting for the first time
          else {
            opinion.userVotes.set(userId, vote);
            
            // Add to upvotes or downvotes
            if (vote === 1) {
              opinion.upvotes = (opinion.upvotes || 0) + 1;
            } else if (vote === -1) {
              opinion.downvotes = (opinion.downvotes || 0) + 1;
            }
            
            // Update net votes
            opinion.votes = (opinion.votes || 0) + vote;
          }

          return opinion;
        }

        // Check nested replies
        if (opinion.replies && opinion.replies.length > 0) {
          const found = findAndVoteOpinion(opinion.replies);
          if (found) return found;
        }
      }
      return null;
    };

    const votedOpinion = findAndVoteOpinion(forum.opinions);

    if (!votedOpinion) {
      return res.status(404).json({
        success: false,
        message: 'Opinion not found'
      });
    }

    // Mark the opinions array as modified so Mongoose saves the changes
    forum.markModified('opinions');

    await forum.save();

    console.log('Opinion after save:', {
      _id: votedOpinion._id,
      votes: votedOpinion.votes,
      upvotes: votedOpinion.upvotes,
      downvotes: votedOpinion.downvotes,
      userVote: votedOpinion.userVotes.get(userId)
    });

    res.json({
      success: true,
      message: 'Vote recorded successfully',
      data: { 
        votes: votedOpinion.votes, 
        upvotes: votedOpinion.upvotes,
        downvotes: votedOpinion.downvotes,
        userVote: votedOpinion.userVotes.get(userId) || null // null if vote was removed
      }
    });
  } catch (error) {
    console.error('Error voting:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to record vote',
      error: error.message
    });
  }
};

// Generate AI report for forum
export const generateReport = async (req, res) => {
  try {
    const { forumId } = req.params;

    console.log('Generating report for forum:', forumId);

    // Validate forumId
    if (!forumId || forumId === 'undefined' || forumId === 'null') {
      return res.status(400).json({
        success: false,
        message: 'Invalid forum ID'
      });
    }

    const forum = await Forum.findById(forumId);

    if (!forum) {
      return res.status(404).json({
        success: false,
        message: 'Forum not found'
      });
    }

    // Check if forum has opinions
    if (!forum.opinions || forum.opinions.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot generate report for forum with no opinions'
      });
    }

    console.log(`Generating report for "${forum.title}" with ${forum.opinions.length} opinions`);

    // Call AI service to generate report
    const result = await aiService.generateForumReport(forum.title, forum.opinions);

    if (!result.success) {
      throw new Error(result.error || 'Failed to generate report');
    }

    // Save report to forum
    forum.report = result.report;
    forum.hasReport = true;
    forum.reportGeneratedAt = new Date();
    await forum.save();

    console.log('Report generated and saved successfully');

    res.json({
      success: true,
      message: 'Report generated successfully',
      data: {
        report: result.report,
        generatedAt: forum.reportGeneratedAt
      }
    });
  } catch (error) {
    console.error('Error generating report:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate report',
      error: error.message
    });
  }
};

// Get forum report
export const getReport = async (req, res) => {
  try {
    const { forumId } = req.params;

    const forum = await Forum.findById(forumId).select('report hasReport reportGeneratedAt title');

    if (!forum) {
      return res.status(404).json({
        success: false,
        message: 'Forum not found'
      });
    }

    if (!forum.hasReport || !forum.report) {
      return res.status(404).json({
        success: false,
        message: 'No report available for this forum'
      });
    }

    res.json({
      success: true,
      data: {
        title: forum.title,
        report: forum.report,
        generatedAt: forum.reportGeneratedAt
      }
    });
  } catch (error) {
    console.error('Error fetching report:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch report',
      error: error.message
    });
  }
};
