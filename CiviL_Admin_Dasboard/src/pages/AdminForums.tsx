import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Users, MessageSquare, TrendingUp, FileText, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import * as authUtils from "@/utils/auth";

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
}

interface Opinion {
  _id: string;
  userId: string;
  content: string;
  votes: number;
  upvotes?: number;
  downvotes?: number;
  replies?: Opinion[];
  createdAt: string;
}

const AdminForums = () => {
  const [forums, setForums] = useState<Forum[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const forumRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});
  
  // Get the selected forum ID from navigation state
  const selectedForumId = location.state?.selectedForumId;

  // Fetch forums from database
  useEffect(() => {
    const fetchForums = async () => {
      try {
        setLoading(true);
        const response = await fetch('http://localhost:5000/api/forums');
        
        if (!response.ok) {
          throw new Error('Failed to fetch forums');
        }

        const result = await response.json();
        
        if (result.success) {
          setForums(result.data || []);
        } else {
          throw new Error(result.message || 'Failed to load forums');
        }
      } catch (error) {
        console.error('Error fetching forums:', error);
        toast({
          title: "Error",
          description: error instanceof Error ? error.message : "Failed to load forums",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchForums();
  }, [toast]);

  // Scroll to and highlight the selected forum
  useEffect(() => {
    if (selectedForumId && forumRefs.current[selectedForumId]) {
      setTimeout(() => {
        forumRefs.current[selectedForumId]?.scrollIntoView({
          behavior: 'smooth',
          block: 'center'
        });
      }, 100);
    }
  }, [selectedForumId, forums]); // Add forums as dependency

  const handleLogout = () => {
    authUtils.clearAuth();
    toast({
      title: "Logged out",
      description: "You have been successfully logged out",
    });
    navigate("/login");
  };

  const handleGenerateReport = (forumId: string) => {
    toast({
      title: "Generating report",
      description: "The AI is analyzing community discussions and generating a comprehensive report...",
    });

    // Simulate report generation
    setTimeout(() => {
      setForums(forums.map(f => 
        f._id === forumId ? { ...f, hasReport: true } : f
      ));
      
      toast({
        title: "Report generated successfully",
        description: "The report is now available for viewing and download",
      });
    }, 2000);
  };

  const handleViewReport = (forumId: string) => {
    alert(`Viewing report for forum ${forumId}`);
  };

  const handleViewForum = (forumId: string) => {
    navigate(`/forum/${forumId}`, { state: { isAdmin: true } });
  };

  // Count total opinions including nested replies
  const countAllOpinions = (opinions: Opinion[]): number => {
    let count = opinions.length;
    opinions.forEach(opinion => {
      if (opinion.replies && opinion.replies.length > 0) {
        count += countAllOpinions(opinion.replies);
      }
    });
    return count;
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar isAuthenticated isAdmin onLogout={handleLogout} />
      
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="mb-2 text-3xl font-bold">Forum Reports Management</h1>
          <p className="text-muted-foreground">
            Generate AI-powered reports from community discussions
          </p>
        </div>

        <div className="space-y-4">
          {loading ? (
            <div className="text-center py-12">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              <p className="mt-4 text-muted-foreground">Loading forums...</p>
            </div>
          ) : forums.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <p>No forums found. Forums will appear here once users create discussions.</p>
            </div>
          ) : (
            forums.map((forum) => {
              const totalOpinions = countAllOpinions(forum.opinions);
              
              return (
                <Card
                  key={forum._id}
                  ref={(el) => (forumRefs.current[forum._id] = el)}
                  className={`border-2 hover:shadow-[var(--shadow-medium)] transition-all ${
                    selectedForumId === forum._id ? 'ring-2 ring-primary ring-offset-2' : ''
                  }`}
                >
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <h2 className="mb-2 text-xl font-semibold">{forum.title}</h2>
                        <p className="mb-4 text-muted-foreground">
                          Category: {forum.category} • Created {new Date(forum.createdAt).toLocaleDateString()}
                        </p>
                        
                        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Users className="h-4 w-4" />
                            <span>{forum.participants.length} participants</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <MessageSquare className="h-4 w-4" />
                            <span>{totalOpinions} opinions</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <TrendingUp className="h-4 w-4" />
                            <span>{forum.totalVotes} total votes</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-2">
                        {forum.hasReport ? (
                          <>
                            <Badge variant="secondary" className="mb-2">
                              <FileText className="mr-1 h-3 w-3" />
                              Report Available
                            </Badge>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleViewReport(forum._id)}
                            >
                              View Report
                            </Button>
                          </>
                        ) : (
                          <>
                            <Badge variant="outline" className="mb-2">No Report Yet</Badge>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handleGenerateReport(forum._id)}
                            >
                              <Sparkles className="mr-2 h-4 w-4" />
                              Generate Report
                            </Button>
                          </>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleViewForum(forum._id)}
                        >
                          View Discussion
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </main>
    </div>
  );
};

export default AdminForums;
