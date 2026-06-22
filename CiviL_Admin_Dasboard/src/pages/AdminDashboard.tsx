import { useState, useRef, ChangeEvent, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BookOpen, FileText, Scale, Upload, Users, MessageSquare, TrendingUp, Sparkles, X, Plus, User, ArrowUpCircle, ArrowDownCircle, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import * as authUtils from "@/utils/auth";
import { marked } from 'marked';
import "../styles/document-styling.css";

interface Admin {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface Document {
  _id: string;
  fileName: string;
  category: string;
  uploadedAt: string;
  processedAt?: string;
}

interface Category {
  id: string;
  name: string;
  icon: string;
  isCustom?: boolean;
}

interface Forum {
  id: string;
  title: string;
  category: string;
  participants: number;
  opinions: number;
  votes: number;
  hasReport: boolean;
  createdAt: string;
  updatedAt: string;
  participationDeadline?: string;
  concerned?: string;
  supportingDocuments?: string[];
}

interface DetailedOpinion {
  _id: string;
  userId: string;
  content: string;
  votes: number;
  upvotes?: number;
  downvotes?: number;
  replies?: DetailedOpinion[];
  createdAt: string;
}

interface DetailedForum {
  _id: string;
  documentId: string;
  title: string;
  category: string;
  createdBy: string;
  opinions: DetailedOpinion[];
  participants: string[];
  totalVotes: number;
  hasReport: boolean;
  createdAt: string;
  updatedAt: string;
  participationDeadline?: string;
  concerned?: string;
  supportingDocuments?: string[];
}

const AdminDashboard = () => {
  const [selectedCategory, setSelectedCategory] = useState("upload");
  const [uploadCategory, setUploadCategory] = useState("");
  const [forums, setForums] = useState<Forum[]>([]);
  const [loadingForums, setLoadingForums] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [loading, setLoading] = useState(true);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null);
  const [documentContent, setDocumentContent] = useState<string>("");
  const [showDocumentModal, setShowDocumentModal] = useState(false);
  const [loadingDocument, setLoadingDocument] = useState(false);
  const [documentCategories, setDocumentCategories] = useState<Category[]>([
    { id: "acts", name: "Acts in Force", icon: "Scale" },
    { id: "bills-tabled", name: "Tabled Bills", icon: "FileText" },
    { id: "bills-drafted", name: "Bills Drafted", icon: "FileText" },
    { id: "constitution", name: "Constitution", icon: "BookOpen" },
  ]);
  const [showNewCategoryDialog, setShowNewCategoryDialog] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [documentToDelete, setDocumentToDelete] = useState<Document | null>(null);
  const [deleting, setDeleting] = useState(false);
  
  // Create Forum state
  const [showCreateForumDialog, setShowCreateForumDialog] = useState(false);
  const [creatingForum, setCreatingForum] = useState(false);
  const [forumMainDocument, setForumMainDocument] = useState("");
  const [forumSupportingDocs, setForumSupportingDocs] = useState<string[]>([]);
  const [forumDeadline, setForumDeadline] = useState("");
  const [forumConcerned, setForumConcerned] = useState("");
  
  // Edit Forum Details state
  const [showEditForumDialog, setShowEditForumDialog] = useState(false);
  const [editingForum, setEditingForum] = useState(false);
  const [forumToEdit, setForumToEdit] = useState<string | null>(null);
  const [editForumSupportingDocs, setEditForumSupportingDocs] = useState<string[]>([]);
  const [editForumDeadline, setEditForumDeadline] = useState("");
  const [editForumConcerned, setEditForumConcerned] = useState("");

  // Helper function to clean filename by removing timestamp suffix
  const cleanFileName = (fileName: string): string => {
    // Remove timestamp pattern: -NUMBERS-NUMBERS before the extension
    return fileName.replace(/-\d+-\d+(\.\w+)?$/, '$1');
  };

  // Helper function to recursively count all opinions including nested replies
  const countTotalOpinions = (opinions: DetailedOpinion[]): number => {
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

  const [showForumModal, setShowForumModal] = useState(false);
  const [selectedForum, setSelectedForum] = useState<DetailedForum | null>(null);
  const [loadingForum, setLoadingForum] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportContent, setReportContent] = useState<string>("");
  const [reportTitle, setReportTitle] = useState<string>("");
  const [loadingReport, setLoadingReport] = useState(false);
  const [generatingReportId, setGeneratingReportId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  // Check authentication on mount
  useEffect(() => {
    const checkAuth = async () => {
      const token = authUtils.getToken();
      
      if (!token) {
        console.log('No token found, redirecting to login');
        toast({
          title: "Authentication required",
          description: "Please log in to access the admin dashboard",
          variant: "destructive",
        });
        navigate("/login");
        return;
      }

      try {
        console.log('Verifying admin token...');
        const response = await fetch('http://localhost:5000/api/admin/auth/me', {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });

        if (response.ok) {
          const data = await response.json();
          console.log('Admin authenticated:', data.data.admin);
          setAdmin(data.data.admin);
          setLoading(false);
        } else {
          console.log('Token invalid, clearing auth and redirecting');
          authUtils.clearAuth();
          toast({
            title: "Session expired",
            description: "Please log in again",
            variant: "destructive",
          });
          navigate("/login");
        }
      } catch (error) {
        console.error('Auth check error:', error);
        authUtils.clearAuth();
        navigate("/login");
      }
    };

    checkAuth();
  }, [navigate, toast]);

  // Fetch documents
  const fetchDocuments = async () => {
    try {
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
        setCategoryCounts(counts);
      }
    } catch (error) {
      console.error('Error fetching documents:', error);
      toast({
        title: "Error",
        description: "Failed to load documents",
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    fetchDocuments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  // Fetch forums
  useEffect(() => {
    const fetchForums = async () => {
      setLoadingForums(true);
      try {
        const response = await fetch('http://localhost:5000/api/forums');
        
        if (response.ok) {
          const result = await response.json();
          console.log('Fetched forums:', result);
          if (result.success && result.data) {
            const forumsData = result.data || [];
            console.log('Forums data:', forumsData);
            console.log('First forum:', forumsData[0]);
            setForums(forumsData);
          }
        } else {
          throw new Error('Failed to fetch forums');
        }
      } catch (error) {
        console.error('Error fetching forums:', error);
        toast({
          title: "Error",
          description: "Failed to load forums",
          variant: "destructive",
        });
      } finally {
        setLoadingForums(false);
      }
    };

    fetchForums();
  }, [toast]);

  const handleDocumentClick = async (doc: Document) => {
    setLoadingDocument(true);
    setShowDocumentModal(true);
    setSelectedDocument(doc);

    try {
      const response = await fetch(`http://localhost:5000/api/documents/${doc._id}`);
      
      if (!response.ok) {
        throw new Error('Failed to fetch document content');
      }

      const result = await response.json();
      
      if (result.success && result.data) {
        const docData = result.data;
        
        // Configure marked options
        // Use HTML content directly if available, otherwise fall back to markdown
        let htmlContent;
        
        if (docData.htmlContent) {
          // Use the pre-processed HTML with preserved structure from server
          htmlContent = docData.htmlContent;
          console.log('Using HTML content from server');
        } else {
          // Fallback: Convert markdown to HTML (for old documents without HTML)
          console.log('Falling back to markdown conversion');
          marked.setOptions({
            breaks: true,
            gfm: true,
          });
          
          let processedMarkdown = docData.markdownContent || 'Content not available';
          processedMarkdown = processedMarkdown
            .replace(/\. ([A-Z])/g, '.\n\n$1')
            .replace(/(#{1,6} .+)(\n)([^#\n])/g, '$1\n\n$3')
            .replace(/\n\n\n+/g, '\n\n');
          
          htmlContent = await marked.parse(processedMarkdown);
          
          // Ensure htmlContent is a string
          if (typeof htmlContent !== 'string') {
            htmlContent = String(htmlContent);
          }
        }
        
        htmlContent = htmlContent.replace(
          /<p>(.+?)\s*(\.{4,})\s*(\d+)\s*<\/p>/g,
          '<div class="toc-entry"><span class="toc-title">$1</span><span class="toc-dots"></span><span class="toc-page">$3</span></div>'
        );
        
        // HTML content already includes complete structure with header, content, and footer
        // from the backend's html_extractor.py - use it directly without wrapping
        setDocumentContent(htmlContent);
      }
    } catch (error) {
      console.error('Error fetching document content:', error);
      toast({
        title: "Error",
        description: "Failed to load document content",
        variant: "destructive",
      });
    } finally {
      setLoadingDocument(false);
    }
  };

  const handleCloseModal = () => {
    setShowDocumentModal(false);
    setSelectedDocument(null);
    setDocumentContent("");
  };

  const handleLogout = () => {
    authUtils.clearAuth();
    toast({
      title: "Logged out",
      description: "You have been successfully logged out",
    });
    navigate("/login");
  };

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      const fileArray = Array.from(files);
      console.log('Files selected:', fileArray.map(f => f.name));
      setSelectedFiles(prev => [...prev, ...fileArray]);
    }
  };

  const handleRemoveFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (files) {
      const fileArray = Array.from(files);
      console.log('Files dropped:', fileArray.map(f => f.name));
      setSelectedFiles(prev => [...prev, ...fileArray]);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  const handleUpload = async () => {
    console.log('Upload button clicked');
    console.log('Upload category:', uploadCategory);
    console.log('Selected files:', selectedFiles);

    if (!uploadCategory) {
      toast({
        title: "Category required",
        description: "Please select a document category",
        variant: "destructive",
      });
      return;
    }

    if (selectedFiles.length === 0) {
      toast({
        title: "No files selected",
        description: "Please select at least one file to upload",
        variant: "destructive",
      });
      return;
    }

    setUploading(true);

    try {
      const token = authUtils.getToken();
      console.log('Token:', token ? 'Present' : 'Missing');
      
      if (!token) {
        toast({
          title: "Authentication required",
          description: "Please log in to upload documents",
          variant: "destructive",
        });
        navigate("/login");
        return;
      }

      const formData = new FormData();
      formData.append('category', uploadCategory);
      
      if (selectedFiles.length === 1) {
        // Single file upload
        console.log('Single file upload mode');
        formData.append('document', selectedFiles[0]);
        
        toast({
          title: "Processing document",
          description: `${selectedFiles[0].name} is being uploaded and processed...`,
        });

        console.log('Sending request to:', 'http://localhost:5000/api/documents/upload');
        const response = await fetch('http://localhost:5000/api/documents/upload', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`
          },
          body: formData
        });

        console.log('Response status:', response.status);
        const data = await response.json();
        console.log('Response data:', data);

        if (response.ok) {
          toast({
            title: "Document uploaded and processed",
            description: `${selectedFiles[0].name} is now available`,
          });
          setSelectedFiles([]);
          setUploadCategory("");
          
          // Reload documents to show the new document
          await fetchDocuments();
        } else {
          throw new Error(data.message || 'Upload failed');
        }
      } else {
        // Batch upload
        console.log('Batch upload mode, files:', selectedFiles.length);
        selectedFiles.forEach(file => {
          formData.append('documents', file);
        });

        toast({
          title: "Processing documents",
          description: `${selectedFiles.length} document(s) are being uploaded and processed...`,
        });

        console.log('Sending request to:', 'http://localhost:5000/api/documents/upload-batch');
        const response = await fetch('http://localhost:5000/api/documents/upload-batch', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`
          },
          body: formData
        });

        console.log('Response status:', response.status);
        const data = await response.json();
        console.log('Response data:', data);

        if (response.ok) {
          toast({
            title: "Documents uploaded and processed",
            description: `${selectedFiles.length} document(s) are now available`,
          });
          setSelectedFiles([]);
          setUploadCategory("");
          
          // Reload documents to show the new documents
          await fetchDocuments();
        } else {
          throw new Error(data.message || 'Batch upload failed');
        }
      }
    } catch (error) {
      console.error('Upload error:', error);
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "An error occurred during upload",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleGenerateReport = async (forumId: string) => {
    try {
      setGeneratingReportId(forumId);
      
      // Check if this is a regeneration
      const forum = forums.find(f => f.id === forumId);
      const isRegeneration = forum?.hasReport;
      
      toast({
        title: isRegeneration ? "Regenerating report" : "Generating report",
        description: "The AI is analyzing community discussions and generating a comprehensive report...",
      });

      const response = await fetch(`http://localhost:5000/api/forums/${forumId}/generate-report`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      const result = await response.json();

      if (result.success) {
        // Update forum list to show report is available
        setForums(forums.map(f => 
          f.id === forumId ? { ...f, hasReport: true } : f
        ));
        
        toast({
          title: isRegeneration ? "Report regenerated successfully" : "Report generated successfully",
          description: "The report is now available for viewing and download",
        });
      } else {
        throw new Error(result.message || 'Failed to generate report');
      }
    } catch (error) {
      console.error('Error generating report:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to generate report",
        variant: "destructive",
      });
    } finally {
      setGeneratingReportId(null);
    }
  };

  const handleViewReport = async (forumId: string) => {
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

  const handleViewForum = async (forumId: string) => {
    setLoadingForum(true);
    setShowForumModal(true);
    
    try {
      const response = await fetch(`http://localhost:5000/api/forums/${forumId}`);
      const result = await response.json();

      if (result.success) {
        setSelectedForum(result.data);
      } else {
        throw new Error(result.message || 'Failed to fetch forum details');
      }
    } catch (error) {
      console.error('Error fetching forum details:', error);
      toast({
        title: "Error",
        description: "Failed to load forum discussion",
        variant: "destructive",
      });
      setShowForumModal(false);
    } finally {
      setLoadingForum(false);
    }
  };

  const handleCloseForumModal = () => {
    setShowForumModal(false);
    setSelectedForum(null);
  };

  const handleCreateForum = async () => {
    if (!forumMainDocument) {
      toast({
        title: "Main document required",
        description: "Please select a main document for the forum",
        variant: "destructive",
      });
      return;
    }

    setCreatingForum(true);

    try {
      const token = authUtils.getToken();
      
      // Get the selected document details
      const selectedDoc = documents.find(doc => doc._id === forumMainDocument);
      if (!selectedDoc) {
        throw new Error('Selected document not found');
      }

      // Create the forum with required fields (no initial opinion)
      const response = await fetch('http://localhost:5000/api/forums', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          documentId: forumMainDocument,
          title: cleanFileName(selectedDoc.fileName),
          category: selectedDoc.category,
          userId: admin?.id || 'admin',
          participationDeadline: forumDeadline || null,
          concerned: forumConcerned || null
        })
      });

      const result = await response.json();

      if (response.ok && result.success) {
        toast({
          title: "Forum created",
          description: "The forum has been created successfully",
        });
        
        // Refresh forums list
        const forumsResponse = await fetch('http://localhost:5000/api/forums');
        if (forumsResponse.ok) {
          const forumsResult = await forumsResponse.json();
          if (forumsResult.success && forumsResult.data) {
            setForums(forumsResult.data);
          }
        }
        
        // Reset form and close dialog
        setShowCreateForumDialog(false);
        setForumMainDocument("");
        setForumSupportingDocs([]);
        setForumDeadline("");
        setForumConcerned("");
      } else {
        throw new Error(result.message || 'Failed to create forum');
      }
    } catch (error) {
      console.error('Error creating forum:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create forum",
        variant: "destructive",
      });
    } finally {
      setCreatingForum(false);
    }
  };

  const handleEditForumClick = (forum: Forum) => {
    setForumToEdit(forum.id);
    setEditForumSupportingDocs(forum.supportingDocuments || []);
    setEditForumDeadline(forum.participationDeadline ? new Date(forum.participationDeadline).toISOString().split('T')[0] : "");
    setEditForumConcerned(forum.concerned || "");
    setShowEditForumDialog(true);
  };

  const handleUpdateForumDetails = async () => {
    if (!forumToEdit) return;

    setEditingForum(true);

    try {
      const token = authUtils.getToken();

      const response = await fetch(`http://localhost:5000/api/forums/${forumToEdit}/details`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          participationDeadline: editForumDeadline || null,
          concerned: editForumConcerned || null,
          supportingDocuments: editForumSupportingDocs
        })
      });

      const result = await response.json();

      if (response.ok && result.success) {
        toast({
          title: "Forum updated",
          description: "Forum details have been updated successfully",
        });
        
        // Refresh forums list
        const forumsResponse = await fetch('http://localhost:5000/api/forums');
        if (forumsResponse.ok) {
          const forumsResult = await forumsResponse.json();
          if (forumsResult.success && forumsResult.data) {
            setForums(forumsResult.data);
          }
        }
        
        // Reset form and close dialog
        setShowEditForumDialog(false);
        setForumToEdit(null);
        setEditForumSupportingDocs([]);
        setEditForumDeadline("");
        setEditForumConcerned("");
      } else {
        throw new Error(result.message || 'Failed to update forum');
      }
    } catch (error) {
      console.error('Error updating forum:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update forum",
        variant: "destructive",
      });
    } finally {
      setEditingForum(false);
    }
  };

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) {
      toast({
        title: "Category name required",
        description: "Please enter a category name",
        variant: "destructive",
      });
      return;
    }

    setCreatingCategory(true);

    try {
      const token = authUtils.getToken();
      const response = await fetch('http://localhost:5000/api/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: newCategoryName,
          icon: 'FileText'
        })
      });

      const result = await response.json();

      if (response.ok && result.success) {
        setDocumentCategories([...documentCategories, result.data]);
        setUploadCategory(result.data.id);
        setShowNewCategoryDialog(false);
        setNewCategoryName("");
        
        toast({
          title: "Category created",
          description: `${result.data.name} has been added successfully`,
        });
      } else {
        throw new Error(result.message || 'Failed to create category');
      }
    } catch (error) {
      console.error('Error creating category:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create category",
        variant: "destructive",
      });
    } finally {
      setCreatingCategory(false);
    }
  };

  const handleCategorySelect = (value: string) => {
    if (value === "new-category") {
      setShowNewCategoryDialog(true);
    } else {
      setUploadCategory(value);
    }
  };

  const handleDeleteClick = (doc: Document, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent opening the document modal
    setDocumentToDelete(doc);
    setShowDeleteDialog(true);
  };

  const handleDeleteConfirm = async () => {
    if (!documentToDelete) return;

    setDeleting(true);

    try {
      const token = authUtils.getToken();
      const response = await fetch(`http://localhost:5000/api/documents/${documentToDelete._id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const result = await response.json();

      if (response.ok && result.success) {
        // Remove from local state
        setDocuments(documents.filter(doc => doc._id !== documentToDelete._id));
        
        // Update category counts
        const newCounts = { ...categoryCounts };
        if (newCounts[documentToDelete.category]) {
          newCounts[documentToDelete.category]--;
        }
        setCategoryCounts(newCounts);

        toast({
          title: "Document deleted",
          description: `${cleanFileName(documentToDelete.fileName)} and all its versions have been deleted successfully`,
        });

        setShowDeleteDialog(false);
        setDocumentToDelete(null);
      } else {
        throw new Error(result.message || 'Failed to delete document');
      }
    } catch (error) {
      console.error('Error deleting document:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete document",
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteCancel = () => {
    setShowDeleteDialog(false);
    setDocumentToDelete(null);
  };

  const getIconComponent = (iconName: string) => {
    const icons: Record<string, typeof FileText> = {
      Scale,
      FileText,
      BookOpen,
    };
    return icons[iconName] || FileText;
  };

  // Show loading state while checking authentication
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Verifying authentication...</p>
        </div>
      </div>
    );
  }

  // Don't render dashboard if not authenticated
  if (!admin) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar isAuthenticated isAdmin onLogout={handleLogout} />
      
      <div className="flex h-[calc(100vh-4rem)]">
        {/* Sidebar Navigation */}
        <aside className="w-64 border-r border-border bg-muted/30">
          <div className="p-4">
            <h2 className="mb-4 text-lg font-semibold">Admin Panel</h2>
            <nav className="space-y-1">
              {/* Document Categories */}
              {documentCategories.map((category) => {
                const Icon = getIconComponent(category.icon);
                const count = categoryCounts[category.id] || 0;
                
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
                    <span className="text-xs">{count}</span>
                  </button>
                );
              })}

              {/* Separator */}
              <div className="my-4 border-t border-border"></div>

              {/* Upload Section */}
              <button
                onClick={() => setSelectedCategory('upload')}
                className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  selectedCategory === 'upload'
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Upload className="h-5 w-5" />
                <span className="flex-1 text-left">Upload Documents</span>
              </button>

              {/* Separator */}
              <div className="my-4 border-t border-border"></div>

              {/* Forums Section */}
              <button
                onClick={() => setSelectedCategory('forums')}
                className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  selectedCategory === 'forums'
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Users className="h-5 w-5" />
                <span className="flex-1 text-left">Forums</span>
              </button>
            </nav>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-hidden">
          <div className="p-6 h-full">
            {selectedCategory === "upload" ? (
              <div className="max-w-2xl">
                <h1 className="mb-6 text-2xl font-bold">Upload Documents</h1>
                <Card>
                  <CardContent className="p-6">
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="category">Document Category</Label>
                        <Select value={uploadCategory} onValueChange={handleCategorySelect}>
                          <SelectTrigger id="category">
                            <SelectValue placeholder="Select category" />
                          </SelectTrigger>
                          <SelectContent>
                            {documentCategories.map((category) => (
                              <SelectItem key={category.id} value={category.id}>
                                {category.name}
                              </SelectItem>
                            ))}
                            <SelectItem value="new-category" className="text-primary font-medium">
                              <div className="flex items-center gap-2">
                                <Plus className="h-4 w-4" />
                                <span>Add New Category</span>
                              </div>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div>
                        <Label>Document File(s)</Label>
                        <div 
                          className="mt-2 flex items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted/30 p-12 text-center cursor-pointer hover:bg-muted/50 transition-colors"
                          onDrop={handleDrop}
                          onDragOver={handleDragOver}
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <div>
                            <Upload className="mx-auto h-12 w-12 text-muted-foreground" />
                            <p className="mt-2 text-sm text-muted-foreground">
                              Drag and drop your file(s) here, or click to browse
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              Supports PDF, DOC, DOCX, TXT (max 10MB per file)
                            </p>
                            <Button variant="secondary" className="mt-4" type="button">
                              Select File(s)
                            </Button>
                          </div>
                        </div>
                        <input
                          ref={fileInputRef}
                          type="file"
                          multiple
                          accept=".pdf,.doc,.docx,.txt"
                          onChange={handleFileSelect}
                          className="hidden"
                        />
                      </div>

                      {selectedFiles.length > 0 && (
                        <div className="space-y-2">
                          <Label>Selected Files ({selectedFiles.length})</Label>
                          <div className="space-y-2 max-h-48 overflow-y-auto">
                            {selectedFiles.map((file, index) => (
                              <div
                                key={index}
                                className="flex items-center justify-between p-3 bg-muted/50 rounded-md"
                              >
                                <div className="flex items-center gap-2 flex-1 min-w-0">
                                  <FileText className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                  <div className="min-w-0 flex-1">
                                    <p className="text-sm font-medium truncate">{file.name}</p>
                                    <p className="text-xs text-muted-foreground">
                                      {formatFileSize(file.size)}
                                    </p>
                                  </div>
                                </div>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleRemoveFile(index)}
                                  className="flex-shrink-0"
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <Button 
                        onClick={handleUpload} 
                        className="w-full" 
                        disabled={uploading || selectedFiles.length === 0 || !uploadCategory}
                      >
                        {uploading ? "Uploading..." : `Upload ${selectedFiles.length > 0 ? `(${selectedFiles.length})` : ""} Document${selectedFiles.length !== 1 ? 's' : ''}`}
                      </Button>
                      
                      {/* Debug info */}
                      <div className="text-xs text-muted-foreground mt-2">
                        <p>Category: {uploadCategory || 'Not selected'}</p>
                        <p>Files: {selectedFiles.length}</p>
                        <p>Button enabled: {(!uploading && selectedFiles.length > 0 && uploadCategory) ? 'Yes' : 'No'}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            ) : selectedCategory === "forums" ? (
              <div>
                <div className="mb-8 flex items-start justify-between">
                  <div>
                    <h1 className="mb-2 text-2xl font-bold">Forums Management</h1>
                    <p className="text-muted-foreground">
                      Generate AI-powered reports from community discussions
                    </p>
                  </div>
                  <Button onClick={() => setShowCreateForumDialog(true)}>
                    <Plus className="mr-2 h-4 w-4" />
                    Create Forum
                  </Button>
                </div>

                {loadingForums ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="text-center">
                      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
                      <p className="text-muted-foreground">Loading forums...</p>
                    </div>
                  </div>
                ) : forums.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No forums found. Forums will appear here once users create discussions.</p>
                  </div>
                ) : (
                  <ScrollArea className="h-[calc(100vh-16rem)]">
                    <div className="space-y-4 pr-4">
                      {forums
                        .filter(forum => forum && forum.id) // Only render forums with valid id
                        .map((forum) => (
                        <Card
                          key={forum.id}
                          className="border-2 hover:shadow-[var(--shadow-medium)] transition-shadow cursor-pointer"
                          onClick={() => handleViewForum(forum.id)}
                        >
                          <CardContent className="p-6">
                            <div className="flex items-start justify-between gap-4">
                              <div className="flex-1">
                                <h2 className="mb-2 text-xl font-semibold">{forum.title}</h2>
                                <div className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
                                  <span className="font-medium">{forum.category}</span>
                                  <span>•</span>
                                  <span>Created {new Date(forum.createdAt).toLocaleDateString()}</span>
                                  <span>•</span>
                                  <span>Last updated {new Date(forum.updatedAt).toLocaleDateString()}</span>
                                </div>
                                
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
                                    <div className="flex gap-2">
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleViewReport(forum.id);
                                        }}
                                      >
                                        View Report
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="secondary"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleGenerateReport(forum.id);
                                        }}
                                        disabled={generatingReportId === forum.id}
                                      >
                                        {generatingReportId === forum.id ? (
                                          <>
                                            Regenerating
                                            <span className="ml-1 inline-flex gap-0.5 text-lg">
                                              <span className="animate-pulse" style={{ animationDelay: '0s', animationDuration: '1.4s' }}>.</span>
                                              <span className="animate-pulse" style={{ animationDelay: '0.2s', animationDuration: '1.4s' }}>.</span>
                                              <span className="animate-pulse" style={{ animationDelay: '0.4s', animationDuration: '1.4s' }}>.</span>
                                            </span>
                                          </>
                                        ) : (
                                          <>
                                            <Sparkles className="mr-2 h-4 w-4" />
                                            Regenerate
                                          </>
                                        )}
                                      </Button>
                                    </div>
                                  </>
                                ) : (
                                  <>
                                    <Badge variant="outline" className="mb-2">No Report Yet</Badge>
                                    <Button
                                      size="sm"
                                      variant="secondary"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleGenerateReport(forum.id);
                                      }}
                                      disabled={generatingReportId === forum.id}
                                    >
                                      {generatingReportId === forum.id ? (
                                        <>
                                          Generating
                                          <span className="ml-1 inline-flex gap-0.5 text-lg">
                                            <span className="animate-pulse" style={{ animationDelay: '0s', animationDuration: '1.4s' }}>.</span>
                                            <span className="animate-pulse" style={{ animationDelay: '0.2s', animationDuration: '1.4s' }}>.</span>
                                            <span className="animate-pulse" style={{ animationDelay: '0.4s', animationDuration: '1.4s' }}>.</span>
                                          </span>
                                        </>
                                      ) : (
                                        <>
                                          <Sparkles className="mr-2 h-4 w-4" />
                                          Generate Report
                                        </>
                                      )}
                                    </Button>
                                  </>
                                )}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleEditForumClick(forum);
                                  }}
                                >
                                  Edit Details
                                </Button>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </div>
            ) : (
              <div>
                <h1 className="mb-6 text-2xl font-bold">
                  {documentCategories.find(c => c.id === selectedCategory)?.name}
                </h1>
                
                <ScrollArea className="h-[calc(100vh-12rem)]">
                  <div className="space-y-3">
                    {documents
                      .filter(doc => doc.category === selectedCategory)
                      .map((doc) => (
                        <div
                          key={doc._id}
                          className="w-full rounded-lg border border-border bg-card hover:shadow-[var(--shadow-soft)] transition-shadow group"
                        >
                          <div className="flex items-start gap-3 p-4">
                            <button
                              onClick={() => handleDocumentClick(doc)}
                              className="flex-1 text-left"
                            >
                              <h3 className="font-semibold text-card-foreground">{cleanFileName(doc.fileName)}</h3>
                              <p className="mt-1 text-sm text-muted-foreground">
                                Uploaded: {new Date(doc.uploadedAt).toLocaleDateString('en-US', { 
                                  year: 'numeric', 
                                  month: 'long', 
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </p>
                            </button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => handleDeleteClick(doc, e)}
                              className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive hover:bg-destructive/10"
                              title="Delete document and all versions"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    
                    {documents.filter(doc => doc.category === selectedCategory).length === 0 && (
                      <div className="text-center py-12 text-muted-foreground">
                        No documents found in this category
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Document Modal */}
      {showDocumentModal && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
          onClick={handleCloseModal}
        >
          <div 
            className="relative w-full max-w-6xl h-[90vh] mx-4 bg-background rounded-lg shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header - Only close button, title is in HTML content */}
            <div className="sticky top-0 z-10 flex items-center justify-end px-6 py-4 border-b bg-background">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCloseModal}
                className="h-8 w-8 p-0"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Modal Content */}
            <ScrollArea className="h-[calc(90vh-5rem)]">
              {loadingDocument ? (
                <div className="flex items-center justify-center h-full">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
                    <p className="text-muted-foreground">Loading document...</p>
                  </div>
                </div>
              ) : (
                <div 
                  dangerouslySetInnerHTML={{ __html: documentContent }}
                />
              )}
            </ScrollArea>
          </div>
        </div>
      )}

      {/* New Category Dialog */}
      <Dialog open={showNewCategoryDialog} onOpenChange={setShowNewCategoryDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Category</DialogTitle>
            <DialogDescription>
              Create a new document category that will be available for all users.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="category-name">Category Name</Label>
            <Input
              id="category-name"
              placeholder="Enter category name"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleCreateCategory();
                }
              }}
              className="mt-2"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowNewCategoryDialog(false);
                setNewCategoryName("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateCategory}
              disabled={creatingCategory || !newCategoryName.trim()}
            >
              {creatingCategory ? "Creating..." : "Create Category"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Forum Dialog */}
      <Dialog open={showCreateForumDialog} onOpenChange={setShowCreateForumDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create New Forum</DialogTitle>
            <DialogDescription>
              Create a forum for community discussion on a specific document.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div>
              <Label htmlFor="main-document">Main Document *</Label>
              <Select value={forumMainDocument} onValueChange={setForumMainDocument}>
                <SelectTrigger id="main-document" className="mt-2">
                  <SelectValue placeholder="Select main document" />
                </SelectTrigger>
                <SelectContent>
                  {documents.map((doc) => (
                    <SelectItem key={doc._id} value={doc._id}>
                      {cleanFileName(doc.fileName)} ({doc.category})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="supporting-docs">Supporting Documents (Optional)</Label>
              <Select 
                value="" 
                onValueChange={(value) => {
                  if (value && !forumSupportingDocs.includes(value) && value !== forumMainDocument) {
                    setForumSupportingDocs([...forumSupportingDocs, value]);
                  }
                }}
              >
                <SelectTrigger id="supporting-docs" className="mt-2">
                  <SelectValue placeholder="Add supporting documents" />
                </SelectTrigger>
                <SelectContent>
                  {documents
                    .filter(doc => doc._id !== forumMainDocument && !forumSupportingDocs.includes(doc._id))
                    .map((doc) => (
                      <SelectItem key={doc._id} value={doc._id}>
                        {cleanFileName(doc.fileName)} ({doc.category})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              
              {forumSupportingDocs.length > 0 && (
                <div className="mt-2 space-y-2">
                  {forumSupportingDocs.map((docId) => {
                    const doc = documents.find(d => d._id === docId);
                    return doc ? (
                      <div key={docId} className="flex items-center justify-between p-2 bg-muted/50 rounded-md">
                        <span className="text-sm">{cleanFileName(doc.fileName)}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setForumSupportingDocs(forumSupportingDocs.filter(id => id !== docId))}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : null;
                  })}
                </div>
              )}
            </div>

            <div>
              <Label htmlFor="deadline">Participation Deadline (Optional)</Label>
              <Input
                id="deadline"
                type="date"
                value={forumDeadline}
                onChange={(e) => setForumDeadline(e.target.value)}
                className="mt-2"
              />
            </div>

            <div>
              <Label htmlFor="concerned">Concerned (Optional)</Label>
              <Input
                id="concerned"
                placeholder="e.g., All Citizens, Legal Professionals, etc."
                value={forumConcerned}
                onChange={(e) => setForumConcerned(e.target.value)}
                className="mt-2"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowCreateForumDialog(false);
                setForumMainDocument("");
                setForumSupportingDocs([]);
                setForumDeadline("");
                setForumConcerned("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateForum}
              disabled={creatingForum || !forumMainDocument}
            >
              {creatingForum ? "Creating..." : "Create Forum"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Forum Details Dialog */}
      <Dialog open={showEditForumDialog} onOpenChange={setShowEditForumDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Forum Details</DialogTitle>
            <DialogDescription>
              Update the participation deadline, concerned parties, and supporting documents for this forum.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div>
              <Label htmlFor="edit-supporting-docs">Supporting Documents (Optional)</Label>
              <Select 
                value="" 
                onValueChange={(value) => {
                  if (value && !editForumSupportingDocs.includes(value)) {
                    setEditForumSupportingDocs([...editForumSupportingDocs, value]);
                  }
                }}
              >
                <SelectTrigger id="edit-supporting-docs" className="mt-2">
                  <SelectValue placeholder="Add supporting documents" />
                </SelectTrigger>
                <SelectContent>
                  {documents
                    .filter(doc => !editForumSupportingDocs.includes(doc._id))
                    .map((doc) => (
                      <SelectItem key={doc._id} value={doc._id}>
                        {cleanFileName(doc.fileName)} ({doc.category})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              
              {editForumSupportingDocs.length > 0 && (
                <div className="mt-2 space-y-2">
                  {editForumSupportingDocs.map((docId) => {
                    const doc = documents.find(d => d._id === docId);
                    return doc ? (
                      <div key={docId} className="flex items-center justify-between p-2 bg-muted/50 rounded-md">
                        <span className="text-sm">{cleanFileName(doc.fileName)}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditForumSupportingDocs(editForumSupportingDocs.filter(id => id !== docId))}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : null;
                  })}
                </div>
              )}
            </div>

            <div>
              <Label htmlFor="edit-deadline">Participation Deadline (Optional)</Label>
              <Input
                id="edit-deadline"
                type="date"
                value={editForumDeadline}
                onChange={(e) => setEditForumDeadline(e.target.value)}
                className="mt-2"
              />
            </div>

            <div>
              <Label htmlFor="edit-concerned">Concerned (Optional)</Label>
              <Input
                id="edit-concerned"
                placeholder="e.g., All Citizens, Legal Professionals, etc."
                value={editForumConcerned}
                onChange={(e) => setEditForumConcerned(e.target.value)}
                className="mt-2"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowEditForumDialog(false);
                setForumToEdit(null);
                setEditForumSupportingDocs([]);
                setEditForumDeadline("");
                setEditForumConcerned("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpdateForumDetails}
              disabled={editingForum}
            >
              {editingForum ? "Updating..." : "Update Details"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Document</DialogTitle>
            <DialogDescription>
              This action cannot be undone. This will permanently delete the document and all its versions from the system.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-4">
              <div className="flex items-start gap-3">
                <Trash2 className="h-5 w-5 text-destructive mt-0.5" />
                <div className="flex-1">
                  <h4 className="font-semibold text-destructive mb-1">
                    {documentToDelete && cleanFileName(documentToDelete.fileName)}
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    This will delete:
                  </p>
                  <ul className="text-sm text-muted-foreground mt-2 space-y-1 list-disc list-inside">
                    <li>Original document file</li>
                    <li>Processed document (HTML and Markdown)</li>
                    <li>All document chunks and embeddings</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={handleDeleteCancel}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteConfirm}
              disabled={deleting}
            >
              {deleting ? "Deleting..." : "Delete Document"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Forum Discussion Modal */}
      {showForumModal && (
        <Dialog open={showForumModal} onOpenChange={setShowForumModal}>
          <DialogContent className="max-w-6xl max-h-[95vh]">
            {loadingForum ? (
              <div className="flex items-center justify-center py-12">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
                  <p className="text-muted-foreground">Loading discussion...</p>
                </div>
              </div>
            ) : selectedForum ? (
              <>
                {/* Forum Header - Matching User Discussion Forum */}
                <div className="rounded-lg border-2 border-border bg-card p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h1 className="text-2xl font-bold">{selectedForum.title}</h1>
                        <Badge variant="secondary">{selectedForum.category}</Badge>
                      </div>
                      {(selectedForum.concerned || selectedForum.participationDeadline) && (
                        <div className="flex items-center gap-4 text-sm mb-2">
                          {selectedForum.concerned && (
                            <span className="text-muted-foreground">
                              <span className="font-semibold">Concerned:</span> {selectedForum.concerned}
                            </span>
                          )}
                          {selectedForum.participationDeadline && (
                            <span className="text-muted-foreground">
                              <span className="font-semibold">Deadline:</span>{" "}
                              {new Date(selectedForum.participationDeadline).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      )}
                      <div className="flex items-center gap-4 text-sm text-muted-foreground mb-2">
                        <span>{selectedForum.participants.length} participants</span>
                        <span>{countTotalOpinions(selectedForum.opinions)} opinions</span>
                        <span>{selectedForum.totalVotes} total votes</span>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Created {new Date(selectedForum.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex flex-col gap-2">
                      {selectedForum.hasReport && (
                        <>
                          <div className="flex items-center gap-2">
                            <Badge variant="secondary">
                              <FileText className="mr-1 h-3 w-3" />
                              Report Available
                            </Badge>
                          </div>
                          <Button size="sm" variant="secondary" onClick={() => handleViewReport(selectedForum._id)}>
                            View Report
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Opinions List */}
                <ScrollArea className="h-[calc(95vh-16rem)] pr-4 mt-6">
                  {selectedForum.opinions && selectedForum.opinions.length > 0 ? (
                    <div className="space-y-1">
                      {selectedForum.opinions.map((opinion) => (
                        <OpinionCard
                          key={opinion._id}
                          opinion={opinion}
                          depth={0}
                          isLastReply={false}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-12 text-muted-foreground">
                      <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No opinions yet. Be the first to share your thoughts!</p>
                    </div>
                  )}
                </ScrollArea>
              </>
            ) : null}
          </DialogContent>
        </Dialog>
      )}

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

// OpinionCard component for displaying opinions in admin view (read-only)
const OpinionCard = ({ 
  opinion, 
  depth = 0,
  isLastReply = false
}: { 
  opinion: DetailedOpinion; 
  depth?: number;
  isLastReply?: boolean;
}) => {
  const upvotes = opinion.upvotes || 0;
  const downvotes = opinion.downvotes || 0;
  const totalVotes = upvotes - downvotes;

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
          <User className="h-5 w-5 text-muted-foreground" />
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
          className="gap-1 cursor-default"
          disabled
        >
          <ArrowUpCircle className="h-5 w-5 text-green-600" />
          <span className="text-xs font-medium">{upvotes}</span>
        </Button>
        <Button 
          size="sm" 
          variant="ghost" 
          className="gap-1 cursor-default"
          disabled
        >
          <ArrowDownCircle className="h-5 w-5 text-red-600" />
          <span className="text-xs font-medium">{downvotes}</span>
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
      </div>

      {/* Render nested replies */}
      {opinion.replies && opinion.replies.length > 0 && (
        <div className="mt-2">
          {opinion.replies.map((reply, index) => (
            <OpinionCard
              key={reply._id}
              opinion={reply}
              depth={depth + 1}
              isLastReply={index === opinion.replies!.length - 1}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
