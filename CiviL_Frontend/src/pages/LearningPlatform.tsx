import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageSquare, Send, Users, ArrowLeft, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Textarea } from "@/components/ui/textarea";
import { authUtils, type User } from "@/utils/auth";
import "../components/DocumentViewer.css";
import "../styles/document-styling.css";
import { marked } from 'marked';

interface Message {
  id: number;
  role: "user" | "assistant";
  content: string;
  timestamp?: Date;
}

interface ChatSession {
  _id: string;
  documentId: string;
  documentTitle: string;
  messageCount: number;
}

interface PresentationPackage {
  id: string;
  metadata: {
    title: string;
    category: string;
    word_count: number;
  };
  content: {
    html: string;
  };
}

const LearningPlatform = () => {
  const { docId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  
  const [messages, setMessages] = useState<Message[]>([{
    id: 1,
    role: "assistant",
    content: "Hello! I'm your legal tutor AI. Ask me any questions about this document and I'll help you understand it better."
  }]);
  const [inputMessage, setInputMessage] = useState("");
  const [presentationPackage, setPresentationPackage] = useState<PresentationPackage | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [chatSessionId, setChatSessionId] = useState<string | null>(null);
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [showForumModal, setShowForumModal] = useState(false);
  const [forumOpinion, setForumOpinion] = useState("");
  const [isCreatingForum, setIsCreatingForum] = useState(false);
  
  // Ref for auto-scrolling chat
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Get category from URL query params
  const queryParams = new URLSearchParams(location.search);
  const category = queryParams.get('category') || '';
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Fetch current user on mount
  useEffect(() => {
    const loadUser = async () => {
      const user = await authUtils.fetchUser();
      if (user) {
        setCurrentUser(user);
      } else {
        // If not authenticated, redirect to login
        toast({
          title: "Authentication Required",
          description: "Please log in to continue",
          variant: "destructive",
        });
        navigate('/login');
      }
    };
    loadUser();
  }, [navigate, toast]);

  // Helper function to clean filename by removing timestamp suffix
  const cleanFileName = (fileName: string): string => {
    // Remove timestamp pattern: -NUMBERS-NUMBERS before the extension
    return fileName.replace(/-\d+-\d+(\.\w+)?$/, '$1');
  };

  // Auto-scroll to bottom when messages change
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Fetch document and apply standard styling
  useEffect(() => {
    const fetchDocument = async () => {
      if (!docId) {
        setError("No document ID provided");
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        
        // Fetch markdown content from ProcessedDocument
        const documentUrl = `http://localhost:5000/api/documents/${docId}`;
        console.log('Fetching document from:', documentUrl);
        
        const documentResponse = await fetch(documentUrl);
        
        if (!documentResponse.ok) {
          throw new Error(`Failed to fetch document: ${documentResponse.status} ${documentResponse.statusText}`);
        }
        
        const docData = await documentResponse.json();
        console.log('Document data received:', docData);
        
        if (docData.success && docData.data) {
          const doc = docData.data;
          
          // Use HTML content directly if available, otherwise fall back to markdown
          let htmlContent;
          
          if (doc.htmlContent) {
            // Use the pre-processed HTML with preserved structure from server
            htmlContent = doc.htmlContent;
            console.log('Using HTML content from server');
          } else {
            // Fallback: Convert markdown to HTML (for old documents without HTML)
            console.log('Falling back to markdown conversion');
            marked.setOptions({
              breaks: true,
              gfm: true,
            });
            
            let processedMarkdown = doc.markdownContent || 'Content not available';
            processedMarkdown = processedMarkdown
              .replace(/\. ([A-Z])/g, '.\n\n$1')
              .replace(/(#{1,6} .+)(\n)([^#\n])/g, '$1\n\n$3')
              .replace(/\n\n\n+/g, '\n\n');
            
            htmlContent = await marked.parse(processedMarkdown);
          }
          
          console.log('HTML content length:', htmlContent?.length);
          console.log('HTML preview:', htmlContent.substring(0, 500));
          
          // HTML content already includes complete structure with header, content, and footer
          // from the backend's html_extractor.py - no need to wrap it again
          const styledPresentation = {
            id: doc._id,
            metadata: {
              title: cleanFileName(doc.fileName).replace(/\.pdf$/i, ''),
              category: doc.category,
              word_count: doc.metadata?.wordCount || 0
            },
            content: {
              html: htmlContent  // Use HTML as-is from backend
            }
          };
          
          setPresentationPackage(styledPresentation);
          setError(null);
          
          // Check if there's an existing chat session with messages for this document
          try {
            const existingSessionResponse = await fetch(`http://localhost:5000/api/chat/sessions`, {
              headers: authUtils.getAuthHeader()
            });
            const sessionsResult = await existingSessionResponse.json();
            
            if (sessionsResult.success && sessionsResult.data) {
              // Find a session for this specific document
              const existingSession = sessionsResult.data.find((session: ChatSession) => session.documentId === doc._id);
              
              if (existingSession) {
                // Load the existing chat session
                const sessionDetailResponse = await fetch(`http://localhost:5000/api/chat/sessions/${existingSession._id}`, {
                  headers: authUtils.getAuthHeader()
                });
                const sessionDetail = await sessionDetailResponse.json();
                
                if (sessionDetail.success && sessionDetail.data) {
                  setChatSessionId(existingSession._id);
                  
                  // Load existing messages
                  const formattedMessages = sessionDetail.data.messages.map((msg: { role: string; content: string; timestamp: string }, index: number) => ({
                    id: index + 1,
                    role: msg.role as "user" | "assistant",
                    content: msg.content,
                    timestamp: new Date(msg.timestamp)
                  }));
                  
                  setMessages(formattedMessages);
                  console.log('Loaded existing chat session with', formattedMessages.length, 'messages');
                }
              }
            }
          } catch (chatError) {
            console.log('No existing chat session found or error loading:', chatError);
            // Keep default welcome message
          }
        } else {
          throw new Error(docData.message || 'Invalid document data');
        }
      } catch (err) {
        console.error('Error fetching document:', err);
        const errorMessage = err instanceof Error ? err.message : 'Failed to load document';
        setError(errorMessage);
        toast({
          title: "Error",
          description: errorMessage,
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchDocument();
  }, [docId, category, toast, navigate]);

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || isSendingMessage || !docId || !currentUser) return;

    const userMessage: Message = {
      id: messages.length + 1,
      role: "user",
      content: inputMessage,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    
    // Add loading message
    const loadingMessage: Message = {
      id: messages.length + 2,
      role: "assistant",
      content: "Formulating a response<span class='loading-dots'><span>.</span><span>.</span><span>.</span></span>",
      timestamp: new Date()
    };
    setMessages(prev => [...prev, loadingMessage]);
    
    const currentInput = inputMessage;
    setInputMessage("");
    setIsSendingMessage(true);

    try {
      // If no session exists, create one first
      let sessionId = chatSessionId;
      
      if (!sessionId) {
        console.log('Creating new chat session...');
        const sessionResponse = await fetch('http://localhost:5000/api/chat/sessions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...authUtils.getAuthHeader()
          },
          body: JSON.stringify({
            documentId: docId
          })
        });

        const sessionResult = await sessionResponse.json();
        
        if (sessionResult.success) {
          sessionId = sessionResult.data.sessionId;
          setChatSessionId(sessionId);
          console.log('Chat session created:', sessionId);
        } else {
          throw new Error(sessionResult.message || 'Failed to create chat session');
        }
      }

      // Send message to AI
      const response = await fetch('http://localhost:5000/api/chat/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authUtils.getAuthHeader()
        },
        body: JSON.stringify({
          sessionId: sessionId,
          message: currentInput
        })
      });

      const result = await response.json();
      
      if (result.success) {
        // Remove loading message and add actual AI response
        setMessages(prev => {
          const withoutLoading = prev.slice(0, -1);
          return [...withoutLoading, {
            id: messages.length + 2,
            role: "assistant",
            content: result.data.message,
            timestamp: new Date()
          }];
        });
      } else {
        throw new Error(result.message || 'Failed to get AI response');
      }
    } catch (error) {
      console.error('Error sending message:', error);
      // Remove loading message and add error message
      setMessages(prev => {
        const withoutLoading = prev.slice(0, -1);
        return [...withoutLoading, {
          id: messages.length + 2,
          role: "assistant",
          content: "I apologize, but I'm having trouble responding right now. Please try again in a moment."
        }];
      });
      
      toast({
        title: "Error",
        description: "Failed to send message",
        variant: "destructive",
      });
    } finally {
      setIsSendingMessage(false);
    }
  };

  const handleJoinForum = async () => {
    if (!docId || !presentationPackage || !currentUser) return;

    try {
      // Check if forum exists for this document
      const response = await fetch(`http://localhost:5000/api/forums/document/${docId}`);
      const result = await response.json();

      if (result.success && result.data) {
        // Forum exists, navigate to it
        navigate(`/forum/${result.data._id}`);
      } else {
        // Forum doesn't exist, show creation modal
        setShowForumModal(true);
      }
    } catch (error) {
      console.error('Error checking forum:', error);
      // If error checking, assume forum doesn't exist
      setShowForumModal(true);
    }
  };

  const handleCreateForum = async () => {
    if (!forumOpinion.trim() || !docId || !presentationPackage || !currentUser) {
      toast({
        title: "Error",
        description: "Please write your opinion before creating the forum",
        variant: "destructive",
      });
      return;
    }

    setIsCreatingForum(true);

    try {
      // Create forum
      const forumResponse = await fetch('http://localhost:5000/api/forums', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          documentId: docId,
          title: presentationPackage.metadata.title,
          category: presentationPackage.metadata.category,
          userId: currentUser._id,
          initialOpinion: forumOpinion
        })
      });

      const forumResult = await forumResponse.json();

      if (forumResult.success) {
        toast({
          title: "Success",
          description: "Forum created successfully!",
        });
        
        // Close modal and navigate to the new forum
        setShowForumModal(false);
        setForumOpinion("");
        navigate(`/forum/${forumResult.data._id}`);
      } else {
        throw new Error(forumResult.message || 'Failed to create forum');
      }
    } catch (error) {
      console.error('Error creating forum:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create forum",
        variant: "destructive",
      });
    } finally {
      setIsCreatingForum(false);
    }
  };

  const handleCancelForumCreation = () => {
    setShowForumModal(false);
    setForumOpinion("");
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="flex h-[calc(100vh-4rem)]">
        {/* Document Viewer */}
        <main className="flex-1 border-r border-border overflow-hidden">
          <div className="h-full flex flex-col">
            <div className="border-b border-border bg-muted/30 p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Button onClick={() => navigate('/dashboard')} variant="ghost" size="icon">
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <h1 className="text-xl font-semibold">
                  {isLoading ? 'Loading...' : presentationPackage?.metadata?.title || 'Document'}
                </h1>
              </div>
              <Button onClick={handleJoinForum} variant="secondary">
                <Users className="mr-2 h-4 w-4" />
                Join Forum
              </Button>
            </div>
            <ScrollArea className="flex-1 p-6">
              {isLoading && (
                <div className="flex items-center justify-center h-full">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
                </div>
              )}
              
              {error && (
                <div className="flex items-center justify-center h-full">
                  <div className="text-center">
                    <p className="text-red-500 mb-4">{error}</p>
                    <Button onClick={() => navigate('/dashboard')} variant="outline">
                      Return to Dashboard
                    </Button>
                  </div>
                </div>
              )}
              
              {!isLoading && !error && presentationPackage && (
                <div 
                  className="legal-document-viewer"
                  dangerouslySetInnerHTML={{ __html: presentationPackage.content.html }}
                />
              )}
            </ScrollArea>
          </div>
        </main>

        {/* Chat Sidebar */}
        <aside className="w-96 bg-muted/30 flex flex-col">
          <div className="border-b border-border bg-background p-4">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <MessageSquare className="h-5 w-5 text-primary" />
              AI Assistant
            </h2>
            <p className="text-sm text-muted-foreground">Ask questions to understand better</p>
          </div>

          <ScrollArea className="flex-1 p-4">
            <div className="space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`rounded-lg p-3 ${
                    message.role === "user"
                      ? "bg-primary text-primary-foreground ml-4"
                      : "bg-card border border-border mr-4"
                  }`}
                >
                  <div 
                    className="text-sm" 
                    dangerouslySetInnerHTML={{ __html: message.content }}
                  />
                </div>
              ))}
              {/* Invisible element to scroll to */}
              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>

          <div className="border-t border-border bg-background p-4">
            <div className="flex gap-2">
              <Input
                placeholder="Ask a question..."
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && handleSendMessage()}
              />
              <Button onClick={handleSendMessage} size="icon">
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </aside>
      </div>

      {/* Forum Creation Modal */}
      {showForumModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="relative w-full max-w-lg bg-background rounded-lg shadow-lg p-6 m-4">
            <button
              onClick={handleCancelForumCreation}
              className="absolute top-4 right-4 text-muted-foreground hover:text-foreground"
            >
              <X className="h-5 w-5" />
            </button>

            <h2 className="text-2xl font-bold mb-2">Forum Doesn't Exist</h2>
            <p className="text-muted-foreground mb-6">
              No forum exists for "{presentationPackage?.metadata?.title}". 
              Would you like to create one and start the discussion?
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Share your initial opinion or question
                </label>
                <Textarea
                  placeholder="What are your thoughts on this document? What would you like to discuss?"
                  value={forumOpinion}
                  onChange={(e) => setForumOpinion(e.target.value)}
                  className="min-h-[120px]"
                  disabled={isCreatingForum}
                />
              </div>

              <div className="flex gap-3 justify-end">
                <Button
                  onClick={handleCancelForumCreation}
                  variant="outline"
                  disabled={isCreatingForum}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleCreateForum}
                  disabled={isCreatingForum || !forumOpinion.trim()}
                >
                  {isCreatingForum ? (
                    <>
                      <span className="animate-spin mr-2">⏳</span>
                      Creating...
                    </>
                  ) : (
                    <>
                      <Users className="mr-2 h-4 w-4" />
                      Create Forum
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LearningPlatform;
