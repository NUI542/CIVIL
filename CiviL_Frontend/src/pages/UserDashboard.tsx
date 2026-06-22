import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { BookOpen, FileText, Scale, MessageSquare, Search, MoreVertical, Pin, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { authUtils, type User } from "@/utils/auth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface Document {
  _id: string;
  fileName: string;
  category: string;
  uploadedAt: string;
  processedAt?: string;
}

interface ChatSession {
  _id: string;
  documentId: string;
  documentTitle: string;
  documentCategory: string;
  lastMessageAt: string;
  messageCount: number;
  lastMessagePreview: string;
  isPinned?: boolean;
}

interface Category {
  id: string;
  name: string;
  icon: string;
  isCustom?: boolean;
}

const UserDashboard = () => {
  const [selectedCategory, setSelectedCategory] = useState("acts");
  const [searchQuery, setSearchQuery] = useState("");
  const [documents, setDocuments] = useState<Document[]>([]);
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [documentCategories, setDocumentCategories] = useState<Category[]>([]);
  const navigate = useNavigate();
  const { toast } = useToast();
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

  const fetchDocuments = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch('http://localhost:5000/api/documents');
      
      if (!response.ok) {
        throw new Error('Failed to fetch documents');
      }

      const result = await response.json();
      
      if (result.success) {
        setDocuments(result.data || []);
        
        // Calculate category counts
        const counts: Record<string, number> = {};
        result.data.forEach((doc: Document) => {
          counts[doc.category] = (counts[doc.category] || 0) + 1;
        });
        // Update counts while preserving existing values (like chats)
        setCategoryCounts(prev => ({ ...prev, ...counts }));
      } else {
        throw new Error(result.message || 'Failed to load documents');
      }
    } catch (error) {
      console.error('Error fetching documents:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to load documents';
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const fetchChatSessions = useCallback(async () => {
    if (!currentUser) return;
    
    try {
      const response = await fetch(`http://localhost:5000/api/chat/sessions`, {
        headers: authUtils.getAuthHeader()
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch chat sessions');
      }

      const result = await response.json();
      
      if (result.success) {
        setChatSessions(result.data || []);
        
        // Update category counts - show number of chat sessions
        setCategoryCounts(prev => ({
          ...prev,
          chats: result.data.length
        }));
      }
    } catch (error) {
      console.error('Error fetching chat sessions:', error);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchDocuments();
    fetchChatSessions();
  }, [fetchDocuments, fetchChatSessions]);

  // Fetch categories
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/categories');
        
        if (response.ok) {
          const result = await response.json();
          if (result.success && result.data) {
            setDocumentCategories(result.data);
          }
        }
      } catch (error) {
        console.error('Error fetching categories:', error);
      }
    };

    fetchCategories();
  }, []);

  const getIconComponent = (iconName: string) => {
    const icons: Record<string, typeof FileText> = {
      Scale,
      FileText,
      BookOpen,
    };
    return icons[iconName] || FileText;
  };

  const handleDocumentClick = (documentId: string, category: string) => {
    navigate(`/learning/${documentId}?category=${category}`);
  };

  const handleChatClick = (session: ChatSession) => {
    navigate(`/learning/${session.documentId}?category=${session.documentCategory}`);
  };

  const handlePinChat = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const response = await fetch(`http://localhost:5000/api/chat/sessions/${sessionId}/pin`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...authUtils.getAuthHeader()
        },
      });

      if (!response.ok) {
        throw new Error('Failed to pin chat');
      }

      const result = await response.json();
      
      if (result.success) {
        // Update local state
        setChatSessions(prev => 
          prev.map(chat => 
            chat._id === sessionId 
              ? { ...chat, isPinned: !chat.isPinned }
              : chat
          )
        );
        
        toast({
          title: "Success",
          description: result.data.isPinned ? "Chat pinned" : "Chat unpinned",
        });
      }
    } catch (error) {
      console.error('Error pinning chat:', error);
      toast({
        title: "Error",
        description: "Failed to pin chat",
        variant: "destructive",
      });
    }
  };

  const handleDeleteChat = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const response = await fetch(`http://localhost:5000/api/chat/sessions/${sessionId}`, {
        method: 'DELETE',
        headers: authUtils.getAuthHeader()
      });

      if (!response.ok) {
        throw new Error('Failed to delete chat');
      }

      const result = await response.json();
      
      if (result.success) {
        // Update local state
        setChatSessions(prev => prev.filter(chat => chat._id !== sessionId));
        
        // Update category counts
        setCategoryCounts(prev => ({
          ...prev,
          chats: (prev.chats || 0) - 1
        }));
        
        toast({
          title: "Success",
          description: "Chat deleted successfully",
        });
      }
    } catch (error) {
      console.error('Error deleting chat:', error);
      toast({
        title: "Error",
        description: "Failed to delete chat",
        variant: "destructive",
      });
    }
  };

  const filteredDocuments = documents.filter(
    doc => 
      doc.category === selectedCategory &&
      doc.fileName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredChats = chatSessions
    .filter(chat =>
      chat.documentTitle.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .sort((a, b) => {
      // Sort pinned chats to the top
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      // Then sort by last message time (most recent first)
      return new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime();
    });

  return (
    <div className="min-h-screen bg-background">
      <div className="flex">
        {/* Sidebar Navigation - Fixed */}
        <aside className="w-64 border-r border-border bg-muted/30 fixed left-0 top-16 bottom-0 overflow-y-auto">
          <div className="p-4">
            <h2 className="mb-4 text-lg font-semibold">Document Library</h2>
            <nav className="space-y-1">
              {documentCategories.map((category) => {
                const Icon = getIconComponent(category.icon);
                return (
                  <button
                    key={category.id}
                    onClick={() => setSelectedCategory(category.id)}
                    className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                      selectedCategory === category.id
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="flex-1 text-left">{category.name}</span>
                    <span className="text-xs">{categoryCounts[category.id] || 0}</span>
                  </button>
                );
              })}
              
              {/* Separator */}
              <div className="my-4 border-t border-border"></div>
              
              {/* My Chats Section */}
              <button
                onClick={() => setSelectedCategory('chats')}
                className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  selectedCategory === 'chats'
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <MessageSquare className="h-5 w-5" />
                <span className="flex-1 text-left">My Chats</span>
                <span className="text-xs">{categoryCounts['chats'] || 0}</span>
              </button>
            </nav>
          </div>
        </aside>

        {/* Main Content - With left margin for sidebar */}
        <main className="flex-1 ml-64 min-h-[calc(100vh-4rem)]">
          <div className="p-6 h-full flex flex-col">
            <div className="mb-6">
              <h1 className="mb-2 text-2xl font-bold">
                {selectedCategory === 'chats' 
                  ? 'My Chats' 
                  : documentCategories.find(c => c.id === selectedCategory)?.name}
              </h1>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search documents..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <ScrollArea className="flex-1">
              {loading ? (
                <div className="text-center py-12">
                  <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  <p className="mt-4 text-muted-foreground">Loading documents...</p>
                </div>
              ) : selectedCategory === 'chats' ? (
                <div className="space-y-3">
                  {filteredChats.length > 0 ? (
                    filteredChats.map((chat) => (
                      <div
                        key={chat._id}
                        className="relative w-full text-left rounded-lg border border-border bg-card p-4 hover:shadow-[var(--shadow-soft)] transition-shadow"
                      >
                        <div 
                          className="flex items-start justify-between cursor-pointer"
                          onClick={() => handleChatClick(chat)}
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold text-card-foreground">{chat.documentTitle}</h3>
                              {chat.isPinned && (
                                <Pin className="h-4 w-4 text-primary fill-primary" />
                              )}
                            </div>
                            <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                              {chat.lastMessagePreview}
                            </p>
                            <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
                              <span>{chat.messageCount} messages</span>
                              <span>•</span>
                              <span>{new Date(chat.lastMessageAt).toLocaleDateString('en-US', { 
                                month: 'short', 
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}</span>
                            </div>
                          </div>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                              <Button 
                                variant="ghost" 
                                size="sm"
                                className="h-8 w-8 p-0 flex-shrink-0"
                              >
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={(e) => handlePinChat(chat._id, e)}>
                                <Pin className="mr-2 h-4 w-4" />
                                {chat.isPinned ? 'Unpin chat' : 'Pin chat'}
                              </DropdownMenuItem>
                              <DropdownMenuItem 
                                onClick={(e) => handleDeleteChat(chat._id, e)}
                                className="text-destructive focus:text-destructive"
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete chat
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-12 text-muted-foreground">
                      No chat sessions yet. Start learning a document to begin chatting!
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredDocuments.length > 0 ? (
                    filteredDocuments.map((doc) => (
                      <button
                        key={doc._id}
                        onClick={() => handleDocumentClick(doc._id, doc.category)}
                        className="w-full text-left rounded-lg border border-border bg-card p-4 hover:shadow-[var(--shadow-soft)] transition-shadow"
                      >
                        <h3 className="font-semibold text-card-foreground">{doc.fileName}</h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Uploaded at: {new Date(doc.uploadedAt).toLocaleDateString('en-US', { 
                            year: 'numeric', 
                            month: 'long', 
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </p>
                      </button>
                    ))
                  ) : (
                    <div className="text-center py-12 text-muted-foreground">
                      No documents found in this category
                    </div>
                  )}
                </div>
              )}
            </ScrollArea>
          </div>
        </main>
      </div>
    </div>
  );
};

export default UserDashboard;
