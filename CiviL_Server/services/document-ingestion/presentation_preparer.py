"""
Presentation Preparation Module
Step 3: Package HTML for React frontend with full responsive support
"""
import json
import os
from pathlib import Path
from typing import Dict, List
from datetime import datetime


class PresentationPreparer:
    """Prepare processed documents for frontend presentation"""
    
    def __init__(self, output_dir: str = "processed_html"):
        self.output_dir = output_dir
        os.makedirs(output_dir, exist_ok=True)
    
    def prepare_for_react(
        self,
        html_content: str,
        metadata: Dict,
        document_id: str
    ) -> Dict:
        """
        Package HTML content for React frontend
        
        Args:
            html_content: Styled HTML from HTMLConverter
            metadata: Document metadata
            document_id: Unique document identifier
            
        Returns:
            JSON-serializable dict ready for frontend
        """
        # Extract just the content div (without embedded styles)
        content_html = self._extract_content_div(html_content)
        
        # Get CSS separately for React styling
        css_module = self._extract_css_module(html_content)
        
        # Create presentation package
        package = {
            'id': document_id,
            'metadata': {
                'title': metadata.get('title', 'Untitled Document'),
                'category': metadata.get('category', 'general'),
                'document_type': metadata.get('doc_type', 'legal'),
                'date_processed': metadata.get('date_processed', datetime.now().isoformat()),
                'source': metadata.get('source', 'Official Kenya Government'),
                'author': metadata.get('author', 'CiviL Kenya'),
                'file_path': metadata.get('file_path', ''),
                'page_count': metadata.get('page_count', 0),
                'word_count': self._count_words(content_html)
            },
            'content': {
                'html': content_html,
                'css_module': css_module,
                'theme_support': ['light', 'dark'],
                'mobile_optimized': True
            },
            'navigation': {
                'sections': self._extract_sections(content_html),
                'has_toc': 'table-of-contents' in content_html.lower()
            },
            'accessibility': {
                'heading_structure': self._analyze_heading_structure(content_html),
                'has_alt_text': True,
                'keyboard_navigable': True
            }
        }
        
        return package
    
    def save_presentation_package(
        self,
        package: Dict,
        category: str = None
    ) -> str:
        """
        Save presentation package to output directory
        
        Args:
            package: Presentation package from prepare_for_react
            category: Optional category subdirectory
            
        Returns:
            Path to saved JSON file
        """
        # Create category subdirectory if specified
        if category:
            output_path = Path(self.output_dir) / category
        else:
            output_path = Path(self.output_dir)
        
        output_path.mkdir(parents=True, exist_ok=True)
        
        # Generate filename
        doc_id = package['id']
        filename = f"{doc_id}_presentation.json"
        filepath = output_path / filename
        
        # Save JSON
        with open(filepath, 'w', encoding='utf-8') as f:
            json.dump(package, f, indent=2, ensure_ascii=False)
        
        return str(filepath)
    
    def create_react_component(self, package: Dict) -> str:
        """
        Generate a React component template for the document
        
        Args:
            package: Presentation package
            
        Returns:
            React component code as string
        """
        metadata = package['metadata']
        
        component_code = f'''import React from 'react';
import {{ useState, useEffect }} from 'react';
import './DocumentViewer.css';

interface DocumentViewerProps {{
  documentId: string;
  theme?: 'light' | 'dark';
}}

const DocumentViewer: React.FC<DocumentViewerProps> = ({{ documentId, theme = 'light' }}) => {{
  const [document, setDocument] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {{
    // Fetch document data
    fetch(`/api/documents/${{documentId}}/presentation`)
      .then(res => res.json())
      .then(data => {{
        setDocument(data);
        setLoading(false);
      }})
      .catch(err => {{
        setError(err.message);
        setLoading(false);
      }});
  }}, [documentId]);

  if (loading) {{
    return (
      <div className="document-loading">
        <div className="spinner"></div>
        <p>Loading document...</p>
      </div>
    );
  }}

  if (error) {{
    return (
      <div className="document-error">
        <h2>Error Loading Document</h2>
        <p>{{error}}</p>
      </div>
    );
  }}

  return (
    <div 
      className="document-viewer-wrapper"
      data-theme={{theme}}
    >
      {{/* Document Header */}}
      <div className="document-metadata">
        <span className="category-badge">{{document.metadata.category}}</span>
        <h1>{{document.metadata.title}}</h1>
        <div className="metadata-info">
          <span>📄 {{document.metadata.document_type}}</span>
          <span>📅 {{new Date(document.metadata.date_processed).toLocaleDateString()}}</span>
          <span>📝 {{document.metadata.word_count}} words</span>
        </div>
      </div>

      {{/* Document Content */}}
      <div 
        className="document-content-area"
        dangerouslySetInnerHTML={{ __html: document.content.html }}
      />

      {{/* Document Footer */}}
      <div className="document-footer">
        <p>Source: {{document.metadata.source}}</p>
        <p>Processed by CiviL Kenya</p>
      </div>
    </div>
  );
}};

export default DocumentViewer;
'''
        return component_code
    
    def _extract_content_div(self, html: str) -> str:
        """Extract the content div from full HTML"""
        import re
        match = re.search(r'<div class="document-container".*?>(.*?)</div>\s*(?=<style>|$)', html, re.DOTALL)
        if match:
            return match.group(0)
        return html
    
    def _extract_css_module(self, html: str) -> str:
        """Extract CSS as a separate module"""
        import re
        match = re.search(r'<style>(.*?)</style>', html, re.DOTALL)
        if match:
            return match.group(1).strip()
        return ""
    
    def _count_words(self, html: str) -> int:
        """Count words in HTML content"""
        import re
        # Remove HTML tags
        text = re.sub(r'<[^>]+>', ' ', html)
        # Count words
        words = re.findall(r'\b\w+\b', text)
        return len(words)
    
    def _extract_sections(self, html: str) -> List[Dict]:
        """Extract section headings for navigation"""
        import re
        sections = []
        
        # Find all h2 and h3 headings
        headings = re.findall(r'<h([23])>(.*?)</h\1>', html)
        
        for level, text in headings:
            # Create anchor from text
            anchor = re.sub(r'[^\w\s-]', '', text.lower())
            anchor = re.sub(r'\s+', '-', anchor)
            
            sections.append({
                'level': int(level),
                'text': text,
                'anchor': anchor
            })
        
        return sections
    
    def _analyze_heading_structure(self, html: str) -> Dict:
        """Analyze heading hierarchy for accessibility"""
        import re
        structure = {}
        
        for level in range(1, 7):
            headings = re.findall(rf'<h{level}>(.*?)</h{level}>', html)
            structure[f'h{level}'] = len(headings)
        
        return structure


if __name__ == "__main__":
    # Test the preparer
    preparer = PresentationPreparer()
    
    sample_html = """
<div class="document-container" data-theme="light" data-category="acts">
    <header class="document-header">
        <h1 class="document-title">Test Document</h1>
    </header>
    <div class="document-content">
        <h2>Introduction</h2>
        <p>This is test content.</p>
    </div>
</div>
<style>
.document-container { color: black; }
</style>
"""
    
    metadata = {
        'title': 'Test Document',
        'category': 'acts',
        'doc_type': 'legislation',
        'source': 'Kenya Law'
    }
    
    package = preparer.prepare_for_react(sample_html, metadata, 'test-123')
    print(json.dumps(package, indent=2))
