import ChatSession from '../models/ChatSession.js';
import ProcessedDocument from '../models/ProcessedDocument.js';
import aiService from '../services/aiService.js';

// Create or get chat session
export const createChatSession = async (req, res) => {
  try {
    const { documentId } = req.body;
    const userId = req.user.userId; // Get userId from authenticated user (JWT contains userId)

    if (!documentId) {
      return res.status(400).json({
        success: false,
        message: 'documentId is required'
      });
    }

    // Fetch the document
    const document = await ProcessedDocument.findById(documentId);
    
    if (!document) {
      return res.status(404).json({
        success: false,
        message: 'Document not found'
      });
    }

    // Check if session already exists with actual messages
    let session = await ChatSession.findOne({
      userId,
      documentId,
      'messages.1': { $exists: true } // At least 2 messages (user + AI)
    }).sort({ createdAt: -1 });

    if (!session) {
      // Clean up document title: remove .pdf extension and document ID pattern
      let cleanTitle = document.fileName
        .replace(/\.pdf$/i, '') // Remove .pdf extension first
        .replace(/-\d{12,}-\d{8,}/g, '') // Remove patterns like -176241311576-586586913
        .replace(/-[a-f0-9]{24}/gi, '') // Remove MongoDB ObjectIDs (24 hex chars)
        .replace(/-+$/, '') // Remove trailing dashes
        .trim();
      
      // Create new session with document context
      session = new ChatSession({
        userId,
        documentId,
        documentTitle: cleanTitle,
        documentCategory: document.category,
        documentContext: document.markdownContent.substring(0, 15000), // First 15k chars for context
        messages: []
      });
      await session.save();
    }

    res.json({
      success: true,
      data: {
        sessionId: session._id,
        documentTitle: session.documentTitle,
        messages: session.messages
      }
    });
  } catch (error) {
    console.error('Error creating chat session:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating chat session',
      error: error.message
    });
  }
};

// Send message and get AI response
export const sendMessage = async (req, res) => {
  try {
    const { sessionId, message } = req.body;
    const userId = req.user.userId; // Get userId from authenticated user (JWT contains userId)

    if (!sessionId || !message) {
      return res.status(400).json({
        success: false,
        message: 'sessionId and message are required'
      });
    }

    const session = await ChatSession.findById(sessionId);
    
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Chat session not found'
      });
    }

    // Verify session ownership
    if (session.userId !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only send messages to your own chat sessions.'
      });
    }

    // Add user message to session
    session.messages.push({
      role: 'user',
      content: message,
      timestamp: new Date()
    });

    // Prepare messages for AI (only recent conversation to avoid token limits)
    const recentMessages = session.messages.slice(-10).map(msg => ({
      role: msg.role,
      content: msg.content
    }));

    // Get AI response with document context
    const aiResponse = await aiService.chat(
      recentMessages,
      session.documentContext
    );

    if (!aiResponse.success) {
      return res.status(500).json({
        success: false,
        message: 'Failed to get AI response',
        error: aiResponse.error
      });
    }

    // Add AI response to session
    session.messages.push({
      role: 'assistant',
      content: aiResponse.message,
      timestamp: new Date()
    });

    session.lastMessageAt = new Date();
    await session.save();

    res.json({
      success: true,
      data: {
        message: aiResponse.message,
        usage: aiResponse.usage
      }
    });
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({
      success: false,
      message: 'Error sending message',
      error: error.message
    });
  }
};

// Get user's chat sessions
export const getUserChatSessions = async (req, res) => {
  try {
    const userId = req.user.userId; // Get userId from authenticated user (JWT contains userId)

    // Only return sessions that have actual messages (at least 2: user message + AI response)
    const sessions = await ChatSession.find({ 
      userId,
      'messages.1': { $exists: true } // At least 2 messages exist
    })
      .sort({ lastMessageAt: -1 })
      .select('_id documentId documentTitle documentCategory lastMessageAt createdAt messages')
      .limit(50);

    // Format sessions with last message preview
    const formattedSessions = sessions.map(session => {
      let preview = 'No messages yet';
      if (session.messages.length > 0) {
        const lastMessage = session.messages[session.messages.length - 1].content;
        // Strip HTML tags for preview
        preview = lastMessage
          .replace(/<br\s*\/?>/gi, ' ')  // Replace <br> with space
          .replace(/<[^>]+>/g, '')        // Remove all other HTML tags
          .substring(0, 100) + '...';
      }
      
      return {
        _id: session._id,
        documentId: session.documentId,
        documentTitle: session.documentTitle,
        documentCategory: session.documentCategory,
        lastMessageAt: session.lastMessageAt,
        createdAt: session.createdAt,
        messageCount: session.messages.length,
        lastMessagePreview: preview
      };
    });

    res.json({
      success: true,
      data: formattedSessions
    });
  } catch (error) {
    console.error('Error getting chat sessions:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting chat sessions',
      error: error.message
    });
  }
};

// Get single chat session with all messages
export const getChatSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.userId; // Get userId from authenticated user (JWT contains userId)

    const session = await ChatSession.findById(sessionId);
    
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Chat session not found'
      });
    }

    // Verify session ownership
    if (session.userId !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view your own chat sessions.'
      });
    }

    res.json({
      success: true,
      data: session
    });
  } catch (error) {
    console.error('Error getting chat session:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting chat session',
      error: error.message
    });
  }
};

// Delete chat session
export const deleteChatSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.userId; // Get userId from authenticated user (JWT contains userId)

    const session = await ChatSession.findById(sessionId);
    
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Chat session not found'
      });
    }

    // Verify session ownership
    if (session.userId !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only delete your own chat sessions.'
      });
    }

    await ChatSession.findByIdAndDelete(sessionId);

    res.json({
      success: true,
      message: 'Chat session deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting chat session:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting chat session',
      error: error.message
    });
  }
};

// Pin/Unpin chat session
export const togglePinChatSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.userId; // Get userId from authenticated user (JWT contains userId)

    const session = await ChatSession.findById(sessionId);
    
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Chat session not found'
      });
    }

    // Verify session ownership
    if (session.userId !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only modify your own chat sessions.'
      });
    }

    // Toggle the pin status
    session.isPinned = !session.isPinned;
    await session.save();

    res.json({
      success: true,
      data: {
        isPinned: session.isPinned,
        sessionId: session._id
      },
      message: session.isPinned ? 'Chat pinned successfully' : 'Chat unpinned successfully'
    });
  } catch (error) {
    console.error('Error toggling pin status:', error);
    res.status(500).json({
      success: false,
      message: 'Error toggling pin status',
      error: error.message
    });
  }
};
