import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, Users, MessageSquare, TrendingUp, FileText } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Forum {
  id: string;
  documentId: string;
  title: string;
  category: string;
  participants: number;
  opinions: number;
  votes: number;
  hasReport: boolean;
  createdAt: string;
  updatedAt: string;
}

const Forums = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [forums, setForums] = useState<Forum[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportContent, setReportContent] = useState<string>("");
  const [reportTitle, setReportTitle] = useState<string>("");
  const [loadingReport, setLoadingReport] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  // Fetch forums from database
  useEffect(() => {
    const fetchForums = async () => {
      try {
        setIsLoading(true);
        const response = await fetch('http://localhost:5000/api/forums');
        const result = await response.json();

        if (result.success) {
          setForums(result.data);
        } else {
          throw new Error(result.message || 'Failed to fetch forums');
        }
      } catch (error) {
        console.error('Error fetching forums:', error);
        toast({
          title: "Error",
          description: error instanceof Error ? error.message : "Failed to load forums",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchForums();
  }, [toast]);

  const handleForumClick = (forumId: string) => {
    navigate(`/forum/${forumId}`);
  };

  const handleViewReport = async (forumId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    setLoadingReport(true);
    setShowReportModal(true);
    
    try {
      const response = await fetch(`http://localhost:5000/api/forums/${forumId}/report`);
      const result = await response.json();

      if (result.success) {
        setReportContent(result.data.report);
        setReportTitle(result.data.title);
      } else {
        throw new Error(result.message || 'Failed to fetch report');
      }
    } catch (error) {
      console.error('Error fetching report:', error);
      toast({
        title: "Error",
        description: "Failed to load report",
        variant: "destructive",
      });
      setShowReportModal(false);
    } finally {
      setLoadingReport(false);
    }
  };

  const handleCloseReportModal = () => {
    setShowReportModal(false);
    setReportContent("");
    setReportTitle("");
  };

  const filteredForums = forums.filter((forum) =>
    forum.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="mb-2 text-3xl font-bold">Community Forums</h1>
          <p className="text-muted-foreground">
            Join discussions and share your views on Kenya's legislation
          </p>
        </div>

        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search forums by document title..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 text-base"
            />
          </div>
        </div>

        <div className="space-y-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
          ) : filteredForums.length > 0 ? (
            filteredForums.map((forum) => (
              <Card
                key={forum.id}
                className="cursor-pointer hover:shadow-[var(--shadow-medium)] transition-shadow border-2"
                onClick={() => handleForumClick(forum.id)}
              >
                <CardContent className="p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h2 className="text-xl font-semibold">{forum.title}</h2>
                        <Badge variant="secondary" className="text-xs">
                          {forum.category}
                        </Badge>
                      </div>
                      <p className="mb-4 text-sm text-muted-foreground">
                        Created {new Date(forum.createdAt).toLocaleDateString()} • 
                        Last updated {new Date(forum.updatedAt).toLocaleDateString()}
                      </p>
                      
                      <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <Users className="h-4 w-4" />
                          <span>{forum.participants} participants</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <MessageSquare className="h-4 w-4" />
                          <span>{forum.opinions} opinions</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <TrendingUp className="h-4 w-4" />
                          <span>{forum.votes} total votes</span>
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
                            onClick={(e) => handleViewReport(forum.id, e)}
                          >
                            View Report
                          </Button>
                        </>
                      ) : (
                        <Badge variant="outline">No Report Yet</Badge>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <div className="text-center py-12">
              <p className="text-muted-foreground">
                {searchQuery ? 'No forums found matching your search' : 'No forums available yet'}
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                Create a forum by clicking "Join Forum" on any document in the Learning Platform
              </p>
            </div>
          )}
        </div>
      </main>

      {/* Report Modal */}
      {showReportModal && (
        <Dialog open={showReportModal} onOpenChange={setShowReportModal}>
          <DialogContent className="max-w-6xl max-h-[90vh] w-[90vw]">
            <DialogHeader>
              <DialogTitle>Forum Report: {reportTitle}</DialogTitle>
              <DialogDescription>
                AI-generated analysis of community discussions and recommendations
              </DialogDescription>
            </DialogHeader>

            {loadingReport ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
              </div>
            ) : reportContent ? (
              <ScrollArea className="h-[calc(90vh-12rem)]">
                <div 
                  className="prose prose-sm max-w-none p-6"
                  dangerouslySetInnerHTML={{ 
                    __html: reportContent
                      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
                      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
                      .replace(/^### (.*$)/gim, '<h3 class="text-lg font-semibold mt-6 mb-3">$1</h3>')
                      .replace(/^## (.*$)/gim, '<h2 class="text-xl font-bold mt-8 mb-4">$1</h2>')
                      .replace(/^# (.*$)/gim, '<h1 class="text-2xl font-bold mt-8 mb-4">$1</h1>')
                      .replace(/^- (.*$)/gim, '<li>$1</li>')
                      .replace(/(<li>.*<\/li>)/s, '<ul class="list-disc ml-6 space-y-2">$1</ul>')
                      .replace(/^\d+\. (.*$)/gim, '<li>$1</li>')
                      .replace(/\n\n/g, '<br><br>')
                  }}
                />
              </ScrollArea>
            ) : null}

            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button variant="outline" onClick={handleCloseReportModal}>
                Close
              </Button>
              <Button 
                onClick={() => {
                  const blob = new Blob([reportContent], { type: 'text/markdown' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `forum-report-${reportTitle.replace(/[^a-z0-9]/gi, '-').toLowerCase()}.md`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                <FileText className="mr-2 h-4 w-4" />
                Download Report
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

export default Forums;
