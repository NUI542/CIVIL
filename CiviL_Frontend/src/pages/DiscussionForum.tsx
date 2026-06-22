import { useState, useEffect } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ArrowUp, ArrowDown, Reply, FileText, BookOpen, Send, User as UserIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { authUtils, type User } from "@/utils/auth";

interface Opinion {
  _id: string;
  userId: string;
  content: string;
  votes: number;
  upvotes?: number;
  downvotes?: number;
  userVotes?: { [key: string]: number }; // Maps userId to their vote (1 or -1)
  replies?: Opinion[];
  createdAt: string;
}

interface Forum {
  _id: string;
  documentId: string;
  title: string;
  category: string;
  createdBy: string;
  opinions: Opinion[];
  participants: string[];
  totalVotes: number;
  hasReport: boolean;
  createdAt: string;
  updatedAt: string;
  participationDeadline?: string;
  concerned?: string;
  supportingDocuments?: Array<{
    _id: string;
    fileName: string;
  }>;
}

const DiscussionForum = () => {
  const { forumId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  
  const [forum, setForum] = useState<Forum | null>(null);
  const [newOpinion, setNewOpinion] = useState("");
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isDocumentListOpen, setIsDocumentListOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [votingOpinion, setVotingOpinion] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState<{ [key: string]: string }>({});
  
  // Check if admin is viewing (from admin dashboard)
  const isAdmin = location.state?.isAdmin || false;
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Fetch current user on mount
  useEffect(() => {
    const loadUser = async () => {
      const user = await authUtils.fetchUser();
      console.log('Loaded user in DiscussionForum:', user);
      if (user) {
        setCurrentUser(user);
      } else if (!isAdmin) {
        // If not authenticated and not admin, redirect to login
        toast({
          title: "Authentication Required",
          description: "Please log in to continue",
          variant: "destructive",
        });
        navigate('/login');
      }
    };
    loadUser();
  }, [navigate, toast, isAdmin]);

  // Helper function to count all opinions including replies recursively
  const countTotalOpinions = (opinions: Opinion[]): number => {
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

  // Fetch forum data
  useEffect(() => {
    const fetchForum = async () => {
      if (!forumId) return;

      try {
        setIsLoading(true);
        const response = await fetch(`http://localhost:5000/api/forums/${forumId}`);
        const result = await response.json();

        if (result.success) {
          setForum(result.data);
        } else {
          throw new Error(result.message || 'Failed to fetch forum');
        }
      } catch (error) {
        console.error('Error fetching forum:', error);
        toast({
          title: "Error",
          description: error instanceof Error ? error.message : "Failed to load forum",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchForum();
  }, [forumId, toast]);

  // Helper function to clean filename by removing timestamp suffix
  const cleanFileName = (fileName: string): string => {
    // Remove timestamp pattern: -NUMBERS-NUMBERS before the extension
    return fileName.replace(/-\d+-\d+(\.\w+)?$/, '$1');
  };

  const handleViewDocument = () => {
    if (!forum) return;
    
    // If there are supporting documents, show the document list
    if (forum.supportingDocuments && forum.supportingDocuments.length > 0) {
      setIsDocumentListOpen(true);
    } else {
      // Otherwise, directly navigate to the main document
      navigate(`/learning/${forum.documentId}`);
    }
  };

  const handleDocumentSelect = (documentId: string) => {
    setIsDocumentListOpen(false);
    navigate(`/learning/${documentId}`);
  };

  const handleViewReport = () => {
    setIsReportOpen(true);
  };

  const handleSubmitOpinion = async () => {
    if (!newOpinion.trim() || !forumId || isSubmitting || !currentUser) return;

    setIsSubmitting(true);

    try {
      const response = await fetch(`http://localhost:5000/api/forums/${forumId}/opinions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: currentUser._id,
          content: newOpinion
        })
      });

      const result = await response.json();

      if (result.success) {
        setForum(result.data);
        setNewOpinion("");
        toast({
          title: "Success",
          description: "Your opinion has been posted",
        });
      } else {
        throw new Error(result.message || 'Failed to post opinion');
      }
    } catch (error) {
      console.error('Error posting opinion:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to post opinion",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVote = async (opinionId: string, vote: number) => {
    if (!forumId || votingOpinion || !currentUser) {
      console.log('Vote blocked:', { forumId, votingOpinion, currentUser });
      if (!currentUser) {
        toast({
          title: "Error",
          description: "You must be logged in to vote",
          variant: "destructive",
        });
      }
      return;
    }

    console.log('Attempting vote:', { opinionId, vote, userId: currentUser._id });

    setVotingOpinion(opinionId);

    try {
      const response = await fetch(`http://localhost:5000/api/forums/${forumId}/opinions/${opinionId}/vote`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          vote,
          userId: currentUser._id
        })
      });

      const result = await response.json();

      if (result.success) {
        console.log('Vote result:', result.data); // Debug log
        // Refetch forum to get updated votes
        const forumResponse = await fetch(`http://localhost:5000/api/forums/${forumId}`);
        const forumResult = await forumResponse.json();
        if (forumResult.success) {
          console.log('Updated forum opinions:', JSON.stringify(forumResult.data.opinions, null, 2)); // Debug log
          setForum(forumResult.data);
        }
      } else {
        throw new Error(result.message || 'Failed to vote');
      }
    } catch (error) {
      console.error('Error voting:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to record vote",
        variant: "destructive",
      });
    } finally {
      setVotingOpinion(null);
    }
  };

  const OpinionCard = ({ opinion, depth = 0, isLastReply = false }: { opinion: Opinion; depth?: number; isLastReply?: boolean }) => {
    const upvotes = opinion.upvotes || 0;
    const downvotes = opinion.downvotes || 0;
    const totalVotes = opinion.votes || (upvotes - downvotes);
    const isReplying = replyingTo === opinion._id;
    
    // Get current user's vote on this opinion
    const userVote = currentUser && opinion.userVotes ? opinion.userVotes[currentUser._id] : null;
    const hasUpvoted = userVote === 1;
    const hasDownvoted = userVote === -1;
    
    const handleReply = async () => {
      const content = replyContent[opinion._id];
      if (!content?.trim() || !forumId || !currentUser) return;

      try {
        const response = await fetch(`http://localhost:5000/api/forums/${forumId}/opinions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            userId: currentUser._id,
            content,
            parentOpinionId: opinion._id
          })
        });

        const result = await response.json();

        if (result.success) {
          console.log('Reply added, forum data:', JSON.stringify(result.data.opinions, null, 2));
          setForum(result.data);
          setReplyContent({ ...replyContent, [opinion._id]: '' });
          setReplyingTo(null);
          
          toast({
            title: "Success",
            description: "Reply posted successfully",
          });
        } else {
          throw new Error(result.message || 'Failed to post reply');
        }
      } catch (error) {
        console.error('Error posting reply:', error);
        toast({
          title: "Error",
          description: error instanceof Error ? error.message : "Failed to post reply",
          variant: "destructive",
        });
      }
    };
    
    return (
      <div className={`py-4 ${depth > 0 ? 'ml-10 relative' : 'border-b border-border'}`}>
        {/* L-shaped connector line with rounded corner for nested replies */}
        {depth > 0 && (
          <>
            {/* Horizontal + curved part at top */}
            <div className="absolute left-[-24px] top-0 w-6 h-10 border-l-2 border-b-2 border-gray-400 rounded-bl-xl pointer-events-none" />
            {/* Vertical line extending down only if not the last reply */}
            {!isLastReply && (
              <div className="absolute left-[-24px] top-10 bottom-0 w-[2px] bg-gray-400 pointer-events-none" />
            )}
          </>
        )}
        
        <div className="flex items-start gap-2 mb-2">
          <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
            <UserIcon className="h-5 w-5 text-muted-foreground" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1">
              <span className="font-semibold text-sm">User {opinion.userId.slice(-6)}</span>
              <span className="text-xs text-muted-foreground">
                {new Date(opinion.createdAt).toLocaleString()}
              </span>
            </div>
            <p className="text-foreground">{opinion.content}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4 ml-10">
          <Button 
            size="sm" 
            variant="ghost"
            className="gap-1 hover:bg-transparent p-1"
            onClick={() => handleVote(opinion._id, 1)}
            disabled={votingOpinion === opinion._id || isAdmin || !currentUser}
          >
            <div className={`rounded-full flex items-center justify-center w-5 h-5 ${
              hasUpvoted 
                ? 'bg-green-600' 
                : 'border-2 border-green-600 bg-transparent'
            }`}>
              <ArrowUp 
                className={`h-4 w-4 ${hasUpvoted ? 'text-white' : 'text-green-600'}`}
                strokeWidth={3}
              />
            </div>
            <span className="text-xs font-medium ml-1">{upvotes}</span>
          </Button>
          <Button 
            size="sm" 
            variant="ghost"
            className="gap-1 hover:bg-transparent p-1"
            onClick={() => handleVote(opinion._id, -1)}
            disabled={votingOpinion === opinion._id || isAdmin || !currentUser}
          >
            <div className={`rounded-full flex items-center justify-center w-5 h-5 ${
              hasDownvoted 
                ? 'bg-red-600' 
                : 'border-2 border-red-600 bg-transparent'
            }`}>
              <ArrowDown 
                className={`h-4 w-4 ${hasDownvoted ? 'text-white' : 'text-red-600'}`}
                strokeWidth={3}
              />
            </div>
            <span className="text-xs font-medium ml-1">{downvotes}</span>
          </Button>
          <span 
            className={`text-sm font-semibold ml-2 ${
              totalVotes > 0 
                ? 'text-green-600' 
                : totalVotes < 0 
                ? 'text-orange-600' 
                : 'text-muted-foreground'
            }`}
          >
            {totalVotes > 0 ? '+' : ''}{totalVotes}
          </span>
          {!isAdmin && depth === 0 && (
            <Button
              size="sm"
              variant="ghost"
              className="gap-1"
              onClick={() => setReplyingTo(isReplying ? null : opinion._id)}
            >
              <Reply className="h-4 w-4" />
              <span className="text-xs">Reply</span>
            </Button>
          )}
        </div>

        {/* Reply Input */}
        {isReplying && !isAdmin && (
          <div className="mt-3 flex items-center gap-2">
            <Input
              autoFocus
              placeholder="Write your reply..."
              value={replyContent[opinion._id] || ''}
              onChange={(e) => {
                const newContent = { ...replyContent };
                newContent[opinion._id] = e.target.value;
                setReplyContent(newContent);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleReply();
                }
              }}
              className="flex-1"
            />
            <Button size="sm" onClick={handleReply} disabled={!replyContent[opinion._id]?.trim()}>
              <Send className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="outline" onClick={() => setReplyingTo(null)}>
              Cancel
            </Button>
          </div>
        )}

        {/* Nested Replies */}
        {opinion.replies && opinion.replies.length > 0 && (
          <div className="mt-4">
            {opinion.replies.map((reply, index) => (
              <OpinionCard 
                key={reply._id || `reply-${index}`} 
                opinion={reply} 
                depth={depth + 1}
                isLastReply={index === opinion.replies.length - 1}
              />
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <main className="flex flex-col flex-1 container mx-auto px-4 py-8 max-w-4xl">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          </div>
        ) : !forum ? (
          <div className="text-center py-12">
            <p className="text-red-500 mb-4">Forum not found</p>
            <Button onClick={() => navigate('/forums')} variant="outline">
              Back to Forums
            </Button>
          </div>
        ) : (
          <>
            {/* Forum Header */}
            <div className="mb-6 rounded-lg border-2 border-border bg-card p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h1 className="text-2xl font-bold">{forum.title}</h1>
                    <Badge variant="secondary">{forum.category}</Badge>
                  </div>
                  {(forum.concerned || forum.participationDeadline) && (
                    <div className="flex items-center gap-4 text-sm mb-2">
                      {forum.concerned && (
                        <span className="text-muted-foreground">
                          <span className="font-semibold">Concerned:</span> {forum.concerned}
                        </span>
                      )}
                      {forum.participationDeadline && (
                        <span className="text-muted-foreground">
                          <span className="font-semibold">Deadline:</span>{" "}
                          {new Date(forum.participationDeadline).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="flex items-center gap-4 text-sm text-muted-foreground mb-2">
                    <span>{forum.participants.length} participants</span>
                    <span>{countTotalOpinions(forum.opinions)} opinions</span>
                    <span>{forum.totalVotes} total votes</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Created {new Date(forum.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  <Button variant="outline" onClick={handleViewDocument}>
                    <BookOpen className="mr-2 h-4 w-4" />
                    View Document
                  </Button>
                  {forum.hasReport && (
                    <>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary">
                          <FileText className="mr-1 h-3 w-3" />
                          Report Available
                        </Badge>
                      </div>
                      <Button size="sm" variant="secondary" onClick={handleViewReport}>
                        View Report
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Opinions List */}
            <ScrollArea className="flex-1 mb-6">
              <div className="space-y-1 pr-4">
                {forum.opinions.length > 0 ? (
                  forum.opinions.map((opinion) => (
                    <OpinionCard key={opinion._id} opinion={opinion} />
                  ))
                ) : (
                  <div className="text-center py-12 text-muted-foreground">
                    <p>No opinions yet. Be the first to share your thoughts!</p>
                  </div>
                )}
              </div>
            </ScrollArea>

            {/* Opinion Input - Only show for non-admin users and when not replying */}
            {!isAdmin && !replyingTo && (
              <div className="sticky bottom-0 bg-background pt-4 border-t border-border">
                <div className="flex items-center gap-2">
                  <Input
                    placeholder="Share your opinion on this legislation..."
                    value={newOpinion}
                    onChange={(e) => setNewOpinion(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSubmitOpinion();
                      }
                    }}
                    className="flex-1"
                    disabled={isSubmitting}
                  />
                  <Button 
                    onClick={handleSubmitOpinion} 
                    size="icon"
                    disabled={isSubmitting || !newOpinion.trim()}
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Document List Modal */}
      <Dialog open={isDocumentListOpen} onOpenChange={setIsDocumentListOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Forum Documents</DialogTitle>
            <DialogDescription>
              Select a document to view in the learning platform
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            {forum && (
              <div className="space-y-2">
                {/* Main Document */}
                <button
                  onClick={() => handleDocumentSelect(forum.documentId)}
                  className="w-full text-left p-3 rounded-lg border-2 border-primary bg-primary/5 hover:bg-primary/10 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-5 w-5 text-primary" />
                    <div>
                      <div className="font-semibold text-foreground">{forum.title}</div>
                      <div className="text-xs text-muted-foreground">Main Document</div>
                    </div>
                  </div>
                </button>

                {/* Supporting Documents */}
                {forum.supportingDocuments && forum.supportingDocuments.length > 0 && (
                  <div className="ml-6 space-y-2 mt-3">
                    <div className="text-sm font-medium text-muted-foreground mb-2">Supporting Documents:</div>
                    {forum.supportingDocuments.map((doc) => (
                      <button
                        key={doc._id}
                        onClick={() => handleDocumentSelect(doc._id)}
                        className="w-full text-left p-3 rounded-lg border border-border hover:bg-muted transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-muted-foreground" />
                          <div className="font-medium text-foreground">{cleanFileName(doc.fileName)}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Report Modal */}
      <Dialog open={isReportOpen} onOpenChange={setIsReportOpen}>
        <DialogContent className="max-w-4xl max-h-[85vh] p-0 gap-0">
          <div className="bg-muted/30 border-b px-6 py-4">
            <DialogHeader>
              <DialogTitle className="text-xl">AI-Generated Forum Report</DialogTitle>
              <DialogDescription>
                Analysis of opinions and discussions on The Public Finance Management Act, 2012
              </DialogDescription>
            </DialogHeader>
          </div>
          <ScrollArea className="h-[calc(85vh-5rem)]">
            <div className="bg-background p-8 space-y-6">
              <section className="space-y-3">
                <h3 className="font-bold text-lg border-b pb-2">Summary</h3>
                <p className="text-foreground leading-relaxed">
                  The forum discussion shows strong support for increased accountability measures in public finance management. 
                  Participants emphasized the importance of clear implementation guidelines and strict compliance timelines.
                </p>
              </section>
              
              <section className="space-y-3">
                <h3 className="font-bold text-lg border-b pb-2">Key Themes</h3>
                <ul className="list-disc list-inside space-y-2 text-foreground leading-relaxed">
                  <li>Need for clearer implementation guidelines (mentioned by 67% of participants)</li>
                  <li>Support for stronger penalties for non-compliance</li>
                  <li>Concerns about potential loopholes in Section 7</li>
                  <li>Emphasis on fiscal responsibility and transparency</li>
                </ul>
              </section>
              
              <section className="space-y-3">
                <h3 className="font-bold text-lg border-b pb-2">Sentiment Analysis</h3>
                <p className="text-foreground leading-relaxed">
                  Overall sentiment: Positive (78% approval). Most participants view this legislation as a significant 
                  step forward, though concerns remain about implementation details.
                </p>
              </section>
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default DiscussionForum;
