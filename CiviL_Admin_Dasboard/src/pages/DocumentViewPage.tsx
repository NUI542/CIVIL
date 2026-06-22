import { useParams, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import DocumentViewer from '@/components/DocumentViewer';

const DocumentViewPage = () => {
  const { documentId } = useParams<{ documentId: string }>();
  const navigate = useNavigate();
  const category = new URLSearchParams(window.location.search).get('category') || undefined;

  const handleError = (error: string) => {
    console.error('Document loading error:', error);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Back Button */}
      <div className="bg-white border-b sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <Button
            variant="ghost"
            onClick={() => navigate(-1)}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
        </div>
      </div>

      {/* Document Viewer */}
      {documentId && (
        <DocumentViewer
          documentId={documentId}
          category={category}
          theme="light"
          onError={handleError}
        />
      )}
    </div>
  );
};

export default DocumentViewPage;
