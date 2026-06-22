import React, { useState, useEffect } from 'react';
import './DocumentViewer.css';

interface DocumentMetadata {
  title: string;
  category: string;
  document_type: string;
  date_processed: string;
  source: string;
  author: string;
  word_count: number;
}

interface DocumentSection {
  level: number;
  text: string;
  anchor: string;
}

interface PresentationPackage {
  id: string;
  metadata: DocumentMetadata;
  content: {
    html: string;
    css_module: string;
    theme_support: string[];
    mobile_optimized: boolean;
  };
  navigation: {
    sections: DocumentSection[];
    has_toc: boolean;
  };
}

interface DocumentViewerProps {
  documentId: string;
  category?: string;
  theme?: 'light' | 'dark';
  onError?: (error: string) => void;
}

const DocumentViewer: React.FC<DocumentViewerProps> = ({ 
  documentId, 
  category,
  theme = 'light',
  onError 
}) => {
  const [document, setDocument] = useState<PresentationPackage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<string>('');
  const [showNav, setShowNav] = useState(false);

  useEffect(() => {
    fetchDocument();
  }, [documentId, category]);

  const fetchDocument = async () => {
    try {
      setLoading(true);
      setError(null);

      const url = category 
        ? `/api/documents/${documentId}/presentation?category=${category}`
        : `/api/documents/${documentId}/presentation`;

      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Failed to load document: ${response.statusText}`);
      }

      const result = await response.json();
      
      if (!result.success) {
        throw new Error(result.message || 'Failed to load document');
      }

      setDocument(result.data);
    } catch (err: any) {
      const errorMsg = err.message || 'An error occurred while loading the document';
      setError(errorMsg);
      onError?.(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const scrollToSection = (anchor: string) => {
    const element = document.getElementById(anchor);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
      setActiveSection(anchor);
    }
  };

  const downloadDocument = async (format: 'html' | 'markdown') => {
    try {
      const endpoint = format === 'html' 
        ? `/api/documents/${documentId}/html${category ? `?category=${category}` : ''}`
        : `/api/documents/${documentId}/enhanced-markdown${category ? `?category=${category}` : ''}`;
      
      const response = await fetch(endpoint);
      
      if (format === 'html') {
        const html = await response.text();
        const blob = new Blob([html], { type: 'text/html' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${document?.metadata.title || documentId}.html`;
        a.click();
      } else {
        const result = await response.json();
        const blob = new Blob([result.data.content], { type: 'text/markdown' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${document?.metadata.title || documentId}.md`;
        a.click();
      }
    } catch (err) {
      console.error('Download failed:', err);
      alert('Failed to download document');
    }
  };

  const printDocument = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="document-loading">
        <div className="spinner"></div>
        <p>Loading document...</p>
      </div>
    );
  }

  if (error || !document) {
    return (
      <div className="document-error">
        <h2>⚠️ Error Loading Document</h2>
        <p>{error || 'Document not found'}</p>
        <button onClick={fetchDocument} className="retry-button">
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className={`document-viewer-wrapper theme-${theme}`}>
      {/* Document Header */}
      <header className="document-header-bar">
        <div className="header-content">
          <div className="document-badge-group">
            <span className="category-badge">{document.metadata.category.toUpperCase()}</span>
            <span className="type-badge">{document.metadata.document_type}</span>
          </div>
          <h1 className="document-title-main">{document.metadata.title}</h1>
          <div className="document-metadata-bar">
            <span className="meta-item">
              <span className="meta-icon">📄</span>
              {document.metadata.document_type}
            </span>
            <span className="meta-item">
              <span className="meta-icon">📅</span>
              {new Date(document.metadata.date_processed).toLocaleDateString()}
            </span>
            <span className="meta-item">
              <span className="meta-icon">📝</span>
              {document.metadata.word_count.toLocaleString()} words
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="document-actions">
          <button 
            onClick={() => setShowNav(!showNav)} 
            className="action-btn"
            title="Toggle Navigation"
          >
            📑 Contents
          </button>
          <button 
            onClick={() => downloadDocument('html')} 
            className="action-btn"
            title="Download HTML"
          >
            💾 HTML
          </button>
          <button 
            onClick={() => downloadDocument('markdown')} 
            className="action-btn"
            title="Download Markdown"
          >
            📝 Markdown
          </button>
          <button 
            onClick={printDocument} 
            className="action-btn"
            title="Print Document"
          >
            🖨️ Print
          </button>
        </div>
      </header>

      <div className="document-layout">
        {/* Navigation Sidebar */}
        {document.navigation.sections.length > 0 && (
          <aside className={`document-navigation ${showNav ? 'show' : ''}`}>
            <h3>Navigation</h3>
            <nav>
              <ul className="nav-list">
                {document.navigation.sections.map((section, index) => (
                  <li 
                    key={index}
                    className={`nav-item level-${section.level} ${activeSection === section.anchor ? 'active' : ''}`}
                  >
                    <button
                      onClick={() => scrollToSection(section.anchor)}
                      className="nav-link"
                    >
                      {section.text}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>
        )}

        {/* Main Content */}
        <main className="document-main-content">
          <div 
            className="rendered-document"
            data-theme={theme}
            dangerouslySetInnerHTML={{ __html: document.content.html }}
          />
        </main>
      </div>

      {/* Footer */}
      <footer className="document-footer-bar">
        <p>Source: {document.metadata.source}</p>
        <p>Processed by {document.metadata.author}</p>
      </footer>
    </div>
  );
};

export default DocumentViewer;
