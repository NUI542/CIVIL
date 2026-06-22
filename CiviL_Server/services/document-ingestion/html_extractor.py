"""
HTML Extraction Module
Extract document content as rich HTML, preserving structure and formatting from PDF
"""
import re
from typing import Dict, List
import logging

logger = logging.getLogger(__name__)


class HTMLExtractor:
    """Extract and structure document content as semantic HTML"""
    
    def __init__(self):
        pass
    
    def convert_to_html(
        self,
        text: str,
        headings: List[Dict],
        metadata: Dict,
        blocks: List[Dict] = None
    ) -> str:
        """
        Convert structured text to rich HTML, preserving document structure
        
        Args:
            text: Cleaned text from PDF
            headings: Detected headings with levels
            metadata: Document metadata
            blocks: Optional block-level structure from PDF (bbox, fonts, spacing)
            
        Returns:
            Semantic HTML with embedded styles
        """
        html_parts = []
        
        # Add document header
        html_parts.append(self._create_header(metadata))
        
        # Process text into structured HTML
        # If we have block data, use it for better structure preservation
        if blocks:
            html_content = self._process_blocks_to_html(blocks, headings, metadata)
        else:
            html_content = self._process_text_to_html(text, headings)
        
        html_parts.append(html_content)
        
        # Add footer
        html_parts.append(self._create_footer())
        
        # Wrap in container with embedded styles
        full_html = f"""<div class="document-container">
{chr(10).join(html_parts)}
</div>

{self._get_embedded_styles()}"""
        
        return full_html
    
    def _create_header(self, metadata: Dict) -> str:
        """Create HTML header with document metadata"""
        title = metadata.get('title', 'Untitled Document')
        category = metadata.get('category', 'general')
        
        header = f"""<header class="document-header">
    <div class="document-meta">
        <span class="category-badge">{category.replace('-', ' ').title()}</span>
    </div>
    <h1 class="document-title">{self._escape_html(title)}</h1>
</header>"""
        
        return header
    
    def _process_text_to_html(self, text: str, headings: List[Dict]) -> str:
        """
        Process text into structured HTML, preserving document formatting
        
        Args:
            text: Cleaned text from PDF
            headings: List of detected headings
            
        Returns:
            Structured HTML content
        """
        html_parts = ['<div class="document-content">']
        
        # Create a map of heading texts for quick lookup
        heading_texts = {h['text'].strip(): h for h in headings}
        
        lines = text.split('\n')
        current_paragraph = []
        in_list = False
        list_items = []
        list_type = None  # 'ul' or 'ol'
        
        for line in lines:
            line_stripped = line.strip()
            
            if not line_stripped:
                # Empty line - close current paragraph or list
                if current_paragraph:
                    html_parts.append(f'<p>{" ".join(current_paragraph)}</p>')
                    current_paragraph = []
                if in_list and list_items:
                    html_parts.append(self._close_list(list_items, list_type))
                    list_items = []
                    list_type = None
                    in_list = False
                continue
            
            # Check if this line is a heading
            if line_stripped in heading_texts:
                # Close any open paragraph or list
                if current_paragraph:
                    html_parts.append(f'<p>{" ".join(current_paragraph)}</p>')
                    current_paragraph = []
                if in_list and list_items:
                    html_parts.append(self._close_list(list_items, list_type))
                    list_items = []
                    list_type = None
                    in_list = False
                
                heading = heading_texts[line_stripped]
                level = heading['level']
                html_parts.append(f'<h{level}>{self._escape_html(line_stripped)}</h{level}>')
                continue
            
            # Check if this is a list item
            item_info = self._analyze_list_item(line_stripped)
            if item_info:
                # Close paragraph if open
                if current_paragraph:
                    html_parts.append(f'<p>{" ".join(current_paragraph)}</p>')
                    current_paragraph = []
                
                # Check if we need to close previous list of different type
                if in_list and list_type != item_info['list_type']:
                    html_parts.append(self._close_list(list_items, list_type))
                    list_items = []
                    list_type = None
                    in_list = False
                
                in_list = True
                list_type = item_info['list_type']
                list_items.append(item_info['content'])
                continue
            
            # Check if this looks like a table row
            if '|' in line_stripped and line_stripped.count('|') >= 2:
                # Close any open structures
                if current_paragraph:
                    html_parts.append(f'<p>{" ".join(current_paragraph)}</p>')
                    current_paragraph = []
                if in_list and list_items:
                    html_parts.append(self._close_list(list_items, list_type))
                    list_items = []
                    list_type = None
                    in_list = False
                
                # Preserve as preformatted text
                html_parts.append(f'<pre class="table-text">{self._escape_html(line_stripped)}</pre>')
                continue
            
            # Regular text line
            if in_list:
                # Close the list and start new paragraph
                html_parts.append(self._close_list(list_items, list_type))
                list_items = []
            # Check if this looks like a table row
            if '|' in line_stripped and line_stripped.count('|') >= 2:
                # Close any open structures
                if current_paragraph:
                    html_parts.append(f'<p>{" ".join(current_paragraph)}</p>')
                    current_paragraph = []
                if in_list and list_items:
                    html_parts.append(self._close_list(list_items, list_type))
                    list_items = []
                    list_type = None
                    in_list = False
                
                # Preserve as preformatted text
                html_parts.append(f'<pre class="table-text">{self._escape_html(line_stripped)}</pre>')
                continue
            
            # Regular text line
            if in_list:
                # Close the list and start new paragraph
                html_parts.append(self._close_list(list_items, list_type))
                list_items = []
                list_type = None
                in_list = False
            
            # Add to current paragraph
            current_paragraph.append(self._escape_html(line_stripped))
        
        # Close any remaining open structures
        if current_paragraph:
            html_parts.append(f'<p>{" ".join(current_paragraph)}</p>')
        if in_list and list_items:
            html_parts.append(self._close_list(list_items, list_type))
        
        html_parts.append('</div>')
        
        return '\n'.join(html_parts)
    
    def _process_blocks_to_html(self, blocks: List[Dict], headings: List[Dict], metadata: Dict = None) -> str:
        """
        Process PDF blocks with rich structure data to HTML
        Uses actual PDF layout information (fonts, spacing, bounding boxes)
        
        Args:
            blocks: List of block dictionaries from PyMuPDF
            headings: Detected headings for validation
            metadata: Optional document metadata to skip duplicate title
            
        Returns:
            Structured HTML preserving document layout
        """
        html_parts = ['<div class="document-content">']
        
        # Build heading lookup for fast access
        heading_texts = {h['text'].strip().lower(): h for h in headings}
        
        # Get document title to avoid duplicating it
        doc_title = metadata.get('title', '').strip().lower() if metadata else ''
        title_skipped = False  # Flag to skip only the first occurrence
        
        # Track state
        in_list = False
        list_items = []
        list_type = None
        prev_block_bottom = 0
        prev_font_size = 0
        
        for block in blocks:
            # Skip non-text blocks
            if block.get('type') != 0:  # 0 = text block in PyMuPDF
                continue
            
            lines = block.get('lines', [])
            if not lines:
                continue
            
            # Analyze block properties
            block_bbox = block.get('bbox', [0, 0, 0, 0])
            block_top = block_bbox[1]
            block_bottom = block_bbox[3]
            
            # Calculate vertical spacing
            vertical_gap = block_top - prev_block_bottom if prev_block_bottom > 0 else 0
            
            # Extract all text and analyze font properties
            block_texts = []
            max_font_size = 0
            min_font_size = 999
            font_sizes = []
            is_bold = False
            is_italic = False
            
            for line in lines:
                line_text_parts = []
                for span in line.get('spans', []):
                    text = span.get('text', '').strip()
                    if text:
                        line_text_parts.append(text)
                        
                        # Track font properties
                        font_size = span.get('size', 12)
                        font_sizes.append(font_size)
                        max_font_size = max(max_font_size, font_size)
                        min_font_size = min(min_font_size, font_size)
                        
                        font_name = span.get('font', '').lower()
                        if 'bold' in font_name:
                            is_bold = True
                        if 'italic' in font_name or 'oblique' in font_name:
                            is_italic = True
                
                if line_text_parts:
                    block_texts.append(' '.join(line_text_parts))
            
            if not block_texts:
                continue
            
            # Join all text in block
            full_block_text = ' '.join(block_texts).strip()
            avg_font_size = sum(font_sizes) / len(font_sizes) if font_sizes else 12
            
            # Close list if we have significant vertical gap
            if in_list and vertical_gap > 15:
                html_parts.append(self._close_list(list_items, list_type))
                list_items = []
                list_type = None
                in_list = False
            
            # Determine block type based on structure
            
            # 1. Check if it's a heading (larger font or in heading list)
            is_heading = False
            heading_level = 2
            
            if full_block_text.lower() in heading_texts:
                is_heading = True
                heading_level = heading_texts[full_block_text.lower()].get('level', 2)
            elif max_font_size > 14 or (is_bold and len(full_block_text) < 100):
                # Large font or short bold text likely a heading
                is_heading = True
                # Determine level by font size
                if max_font_size >= 24:
                    heading_level = 1
                elif max_font_size >= 18:
                    heading_level = 2
                elif max_font_size >= 14:
                    heading_level = 3
                else:
                    heading_level = 4
            
            if is_heading:
                # Skip the first heading if it matches the document title (already in header)
                if not title_skipped and doc_title and full_block_text.lower() == doc_title:
                    title_skipped = True
                    prev_block_bottom = block_bottom
                    prev_font_size = max_font_size
                    continue
                
                # Close any open list
                if in_list:
                    html_parts.append(self._close_list(list_items, list_type))
                    list_items = []
                    list_type = None
                    in_list = False
                
                html_parts.append(f'<h{heading_level}>{self._escape_html(full_block_text)}</h{heading_level}>')
                prev_block_bottom = block_bottom
                prev_font_size = max_font_size
                continue
            
            # 2. Check if it's a list item
            list_info = self._analyze_list_item(full_block_text)
            
            if list_info:
                current_list_type = list_info['list_type']
                
                # Start new list or continue existing
                if not in_list:
                    in_list = True
                    list_type = current_list_type
                    list_items = []
                elif list_type != current_list_type:
                    # List type changed, close old and start new
                    html_parts.append(self._close_list(list_items, list_type))
                    list_items = []
                    list_type = current_list_type
                
                list_items.append(list_info['content'])
                prev_block_bottom = block_bottom
                prev_font_size = avg_font_size
                continue
            
            # 3. Check if it's a table (multiple columns detected)
            if '|' in full_block_text or '\t' in full_block_text:
                # Close any open list
                if in_list:
                    html_parts.append(self._close_list(list_items, list_type))
                    list_items = []
                    list_type = None
                    in_list = False
                
                # Preserve as preformatted for now
                html_parts.append(f'<pre class="table-text">{self._escape_html(full_block_text)}</pre>')
                prev_block_bottom = block_bottom
                prev_font_size = avg_font_size
                continue
            
            # 4. Regular paragraph
            # Close any open list
            if in_list:
                html_parts.append(self._close_list(list_items, list_type))
                list_items = []
                list_type = None
                in_list = False
            
            # Apply styling if needed
            styled_text = self._escape_html(full_block_text)
            if is_bold and not is_heading:
                styled_text = f'<strong>{styled_text}</strong>'
            if is_italic and not is_heading:
                styled_text = f'<em>{styled_text}</em>'
            
            html_parts.append(f'<p>{styled_text}</p>')
            
            prev_block_bottom = block_bottom
            prev_font_size = avg_font_size
        
        # Close any remaining list
        if in_list and list_items:
            html_parts.append(self._close_list(list_items, list_type))
        
        html_parts.append('</div>')
        
        return '\n'.join(html_parts)
    
    def _analyze_list_item(self, text: str) -> Dict:
        """
        Analyze if text is a list item and determine its type
        
        Returns:
            Dict with 'list_type' ('ul' or 'ol') and 'content', or None if not a list item
        """
        # Check for ordered list patterns (numbered or lettered)
        ordered_patterns = [
            r'^\d+[\.)]\s+(.+)',  # 1. or 1) 
            r'^[a-zA-Z][\.)]\s+(.+)',  # a. or a)
            r'^\(\d+\)\s+(.+)',  # (1)
            r'^\([a-zA-Z]\)\s+(.+)',  # (a)
            r'^\([ivxlcdm]+\)\s+(.+)',  # (i), (ii), (iii)
        ]
        
        for pattern in ordered_patterns:
            match = re.match(pattern, text, re.IGNORECASE)
            if match:
                content = self._escape_html(match.group(1))
                return {'list_type': 'ol', 'content': content}
        
        # Check for unordered list patterns (bullets)
        bullet_patterns = [
            r'^[•●○■▪▫◦‣⁃\-\*\+]\s+(.+)',  # Various bullet characters
        ]
        
        for pattern in bullet_patterns:
            match = re.match(pattern, text)
            if match:
                content = self._escape_html(match.group(1))
                return {'list_type': 'ul', 'content': content}
        
        return None
    
    def _close_list(self, items: List[str], list_type: str) -> str:
        """Create HTML list from items"""
        if not items:
            return ''
        
        list_html = f'<{list_type}>\n'
        for item in items:
            list_html += f'  <li>{item}</li>\n'
        list_html += f'</{list_type}>'
        return list_html
    
    def _escape_html(self, text: str) -> str:
        """Escape HTML special characters"""
        replacements = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
        }
        for char, escape in replacements.items():
            text = text.replace(char, escape)
        return text
    
    def _create_footer(self) -> str:
        """Create HTML footer"""
        return """<footer class="document-footer">
    <p>Processed by CiviL Kenya | Official Legal Documents</p>
</footer>"""
    
    def _get_embedded_styles(self) -> str:
        """Get embedded CSS styles for the document"""
        return """<style>
/* Import Google Fonts for better typography */
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=Merriweather:wght@300;400;700;900&family=Fira+Code:wght@400;500&display=swap');

/* Document Container */
.document-container {
    max-width: 1100px;
    margin: 0 auto;
    padding: 3rem 2.5rem;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    line-height: 1.9;
    color: #1e293b;
    background: linear-gradient(to bottom, #ffffff 0%, #f8fafc 100%);
    min-height: 100vh;
}

/* Document Header */
.document-header {
    margin-bottom: 3.5rem;
    padding-bottom: 2.5rem;
    border-bottom: 3px solid #e2e8f0;
    position: relative;
}

.document-meta {
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-bottom: 1.25rem;
}

.category-badge {
    display: inline-flex;
    align-items: center;
    padding: 0.5rem 1.125rem;
    background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
    color: white;
    font-size: 0.8125rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    border-radius: 0.5rem;
    box-shadow: 0 4px 12px rgba(59, 130, 246, 0.25);
    transition: transform 0.2s, box-shadow 0.2s;
}

.category-badge:hover {
    transform: translateY(-1px);
    box-shadow: 0 6px 16px rgba(59, 130, 246, 0.35);
}

.document-title {
    font-family: 'Merriweather', Georgia, serif;
    font-size: 2.75rem;
    font-weight: 900;
    color: #0f172a;
    margin: 0;
    line-height: 1.2;
    letter-spacing: -0.02em;
    text-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
}

/* Document Content */
.document-content {
    margin-bottom: 4rem;
    font-size: 1.0625rem;
}

.document-content h1 {
    font-family: 'Merriweather', Georgia, serif;
    font-size: 2.25rem;
    font-weight: 800;
    color: #0f172a;
    margin-top: 3.5rem;
    margin-bottom: 1.5rem;
    line-height: 1.3;
    letter-spacing: -0.01em;
    position: relative;
    padding-bottom: 0.75rem;
}

.document-content h1::after {
    content: '';
    position: absolute;
    bottom: 0;
    left: 0;
    width: 80px;
    height: 4px;
    background: linear-gradient(to right, #3b82f6, #8b5cf6);
    border-radius: 2px;
}

.document-content h2 {
    font-family: 'Merriweather', Georgia, serif;
    font-size: 1.875rem;
    font-weight: 700;
    color: #1e293b;
    margin-top: 2.75rem;
    margin-bottom: 1.25rem;
    line-height: 1.35;
    letter-spacing: -0.01em;
}

.document-content h3 {
    font-family: 'Inter', sans-serif;
    font-size: 1.5rem;
    font-weight: 700;
    color: #334155;
    margin-top: 2.25rem;
    margin-bottom: 1rem;
    line-height: 1.4;
    letter-spacing: -0.01em;
}

.document-content h4 {
    font-family: 'Inter', sans-serif;
    font-size: 1.25rem;
    font-weight: 700;
    color: #475569;
    margin-top: 2rem;
    margin-bottom: 0.875rem;
    letter-spacing: -0.005em;
}

.document-content h5,
.document-content h6 {
    font-family: 'Inter', sans-serif;
    font-size: 1.125rem;
    font-weight: 600;
    color: #64748b;
    margin-top: 1.75rem;
    margin-bottom: 0.75rem;
}

.document-content p {
    margin-bottom: 1.5rem;
    color: #334155;
    font-size: 1.0625rem;
    line-height: 1.9;
    text-align: justify;
    text-justify: inter-word;
    hyphens: auto;
}

.document-content p:first-of-type {
    font-size: 1.125rem;
    color: #1e293b;
}

.document-content ul,
.document-content ol {
    margin-bottom: 2rem;
    padding-left: 2.5rem;
    color: #334155;
}

.document-content li {
    margin-bottom: 1rem;
    color: #334155;
    font-size: 1.0625rem;
    line-height: 1.85;
    padding-left: 0.5rem;
}

.document-content ul li {
    list-style-type: none;
    position: relative;
}

.document-content ul li::before {
    content: '▸';
    color: #3b82f6;
    font-weight: 700;
    position: absolute;
    left: -1.5rem;
    font-size: 1.2em;
}

.document-content ol li {
    list-style-type: decimal;
}

.document-content ol li::marker {
    color: #334155;
    font-weight: 600;
    font-size: 1em;
}

/* Nested lists */
.document-content ul ul li::before,
.document-content ol ul li::before {
    content: '◦';
    color: #8b5cf6;
    font-size: 1.4em;
}

/* Legal List Items (numbered sections) */
.legal-list-item {
    margin-bottom: 2rem;
    padding: 1.25rem;
    padding-left: 3rem;
    position: relative;
    background: #f8fafc;
    border-left: 4px solid #3b82f6;
    border-radius: 0.5rem;
    transition: all 0.2s;
}

.legal-list-item:hover {
    background: #f1f5f9;
    transform: translateX(4px);
}

.list-marker {
    position: absolute;
    left: 1rem;
    font-weight: 700;
    color: #334155;
    font-size: 1.125rem;
}

.list-content {
    display: block;
    color: #334155;
    font-size: 1.0625rem;
    line-height: 1.85;
}

/* Table Text */
.table-text {
    background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
    border: 2px solid #e2e8f0;
    border-radius: 0.75rem;
    padding: 1.5rem;
    margin: 2rem 0;
    overflow-x: auto;
    font-family: 'Fira Code', 'Courier New', monospace;
    font-size: 0.9375rem;
    line-height: 1.7;
    color: #1e293b;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
}

/* Strong and Emphasis */
.document-content strong,
.document-content b {
    font-weight: 700;
    color: #0f172a;
    background: linear-gradient(to right, #dbeafe, transparent);
    padding: 0.125rem 0.25rem;
    border-radius: 0.25rem;
}

.document-content em,
.document-content i {
    font-style: italic;
    color: #475569;
    font-family: 'Merriweather', Georgia, serif;
}

/* Code */
.document-content code {
    background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%);
    color: #92400e;
    padding: 0.25rem 0.625rem;
    border-radius: 0.375rem;
    font-family: 'Fira Code', 'Courier New', monospace;
    font-size: 0.9375rem;
    font-weight: 500;
    border: 1px solid #fbbf24;
}

.document-content pre {
    background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
    color: #e2e8f0;
    padding: 1.5rem;
    border-radius: 0.75rem;
    overflow-x: auto;
    margin: 2rem 0;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
    border: 1px solid #334155;
}

.document-content pre code {
    background: transparent;
    color: inherit;
    padding: 0;
    border: none;
}

/* Links */
.document-content a {
    color: #3b82f6;
    text-decoration: none;
    font-weight: 600;
    border-bottom: 2px solid transparent;
    transition: all 0.2s;
    background: linear-gradient(to right, rgba(59, 130, 246, 0.1), transparent);
    padding: 0.125rem 0.25rem;
    border-radius: 0.25rem;
}

.document-content a:hover {
    color: #2563eb;
    border-bottom-color: #3b82f6;
    background: linear-gradient(to right, rgba(59, 130, 246, 0.15), transparent);
}

/* Blockquotes */
.document-content blockquote {
    border-left: 5px solid #3b82f6;
    padding: 1.5rem 2rem;
    margin: 2rem 0;
    background: linear-gradient(to right, rgba(59, 130, 246, 0.05), transparent);
    border-radius: 0 0.5rem 0.5rem 0;
    color: #475569;
    font-style: italic;
    font-family: 'Merriweather', Georgia, serif;
    box-shadow: 0 2px 8px rgba(59, 130, 246, 0.1);
}

.document-content blockquote::before {
    content: '"';
    font-size: 4rem;
    color: #3b82f6;
    opacity: 0.2;
    position: absolute;
    margin-left: -1.5rem;
    margin-top: -1rem;
    font-family: Georgia, serif;
}

/* Horizontal Rule */
.document-content hr {
    border: none;
    height: 3px;
    background: linear-gradient(to right, transparent, #3b82f6, transparent);
    margin: 3rem 0;
    border-radius: 2px;
}

/* Document Footer */
.document-footer {
    margin-top: 4rem;
    padding-top: 2.5rem;
    padding-bottom: 2rem;
    border-top: 3px solid transparent;
    background: linear-gradient(to right, #e2e8f0, #cbd5e1) padding-box,
                linear-gradient(to right, #e2e8f0, #cbd5e1) border-box;
    border-image-slice: 1;
    text-align: center;
}

.document-footer p {
    margin: 0;
    color: #64748b;
    font-size: 0.9375rem;
    font-weight: 500;
    letter-spacing: 0.025em;
}

/* Selection styling */
::selection {
    background: rgba(59, 130, 246, 0.2);
    color: #0f172a;
}

/* Smooth scrolling */
html {
    scroll-behavior: smooth;
}

/* Responsive Design */
@media (max-width: 768px) {
    .document-container {
        padding: 2rem 1.5rem;
    }
    
    .document-title {
        font-size: 2rem;
    }
    
    .document-content h1 {
        font-size: 1.75rem;
    }
    
    .document-content h2 {
        font-size: 1.5rem;
    }
    
    .document-content h3 {
        font-size: 1.25rem;
    }
    
    .document-content p,
    .document-content li,
    .list-content {
        font-size: 1rem;
    }
    
    .document-content ul,
    .document-content ol {
        padding-left: 1.5rem;
    }
}

/* Print Styles */
@media print {
    .document-container {
        max-width: none;
        padding: 0;
        background: white;
    }
    
    .document-content h1::after {
        display: none;
    }
    
    .document-content a {
        color: #0f172a;
        border-bottom: none;
        background: none;
    }
    
    .document-content {
        page-break-inside: avoid;
    }
    
    .document-content h1,
    .document-content h2,
    .document-content h3 {
        page-break-after: avoid;
    }
    
    .category-badge {
        box-shadow: none;
    }
    
    .legal-list-item {
        page-break-inside: avoid;
    }
}

/* Loading animation for better UX */
@keyframes fadeIn {
    from {
        opacity: 0;
        transform: translateY(10px);
    }
    to {
        opacity: 1;
        transform: translateY(0);
    }
}

.document-container > * {
    animation: fadeIn 0.4s ease-out;
}
</style>"""


if __name__ == "__main__":
    # Test the HTML extractor
    extractor = HTMLExtractor()
    
    sample_text = """Introduction

This is a sample document with multiple paragraphs.

It has several sections and formatting.

Key Points:
- First point
- Second point
- Third point

Conclusion

This is the final section."""
    
    headings = [
        {'text': 'Introduction', 'level': 2},
        {'text': 'Key Points:', 'level': 2},
        {'text': 'Conclusion', 'level': 2}
    ]
    
    metadata = {
        'title': 'Sample Document',
        'category': 'acts'
    }
    
    html = extractor.convert_to_html(sample_text, headings, metadata)
    print(html)
