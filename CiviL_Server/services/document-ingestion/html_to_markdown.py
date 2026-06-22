"""
HTML to Markdown Converter
Convert HTML content to clean Markdown for LLM referencing
"""
import re
from typing import Dict
from html.parser import HTMLParser
import logging

logger = logging.getLogger(__name__)


class HTML2MarkdownConverter(HTMLParser):
    """Convert HTML to Markdown format"""
    
    def __init__(self):
        super().__init__()
        self.markdown_parts = []
        self.current_tag = None
        self.tag_stack = []
        self.list_level = 0
        self.in_list = False
        self.list_item_content = []
        
    def handle_starttag(self, tag, attrs):
        """Handle opening HTML tags"""
        self.tag_stack.append(tag)
        
        if tag in ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']:
            level = int(tag[1])
            self.current_tag = f"{'#' * level} "
        elif tag == 'p':
            self.current_tag = 'p'
        elif tag == 'ul' or tag == 'ol':
            self.in_list = True
            self.list_level += 1
        elif tag == 'li':
            self.current_tag = 'li'
        elif tag == 'strong' or tag == 'b':
            self.markdown_parts.append('**')
        elif tag == 'em' or tag == 'i':
            self.markdown_parts.append('*')
        elif tag == 'code':
            self.markdown_parts.append('`')
        elif tag == 'pre':
            self.markdown_parts.append('\n```\n')
        elif tag == 'br':
            self.markdown_parts.append('\n')
        elif tag == 'hr':
            self.markdown_parts.append('\n---\n')
        
    def handle_endtag(self, tag):
        """Handle closing HTML tags"""
        if self.tag_stack and self.tag_stack[-1] == tag:
            self.tag_stack.pop()
        
        if tag in ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']:
            self.markdown_parts.append('\n\n')
            self.current_tag = None
        elif tag == 'p':
            self.markdown_parts.append('\n\n')
            self.current_tag = None
        elif tag == 'ul' or tag == 'ol':
            self.list_level -= 1
            if self.list_level == 0:
                self.in_list = False
                self.markdown_parts.append('\n')
        elif tag == 'li':
            self.markdown_parts.append('\n')
            self.current_tag = None
        elif tag == 'strong' or tag == 'b':
            self.markdown_parts.append('**')
        elif tag == 'em' or tag == 'i':
            self.markdown_parts.append('*')
        elif tag == 'code':
            self.markdown_parts.append('`')
        elif tag == 'pre':
            self.markdown_parts.append('\n```\n')
        
    def handle_data(self, data):
        """Handle text content"""
        data = data.strip()
        if not data:
            return
        
        if self.current_tag and self.current_tag.startswith('#'):
            # Heading
            self.markdown_parts.append(self.current_tag + data)
        elif self.current_tag == 'li':
            # List item
            indent = '  ' * (self.list_level - 1)
            self.markdown_parts.append(f"{indent}- {data}")
        else:
            # Regular text
            self.markdown_parts.append(data)
    
    def get_markdown(self) -> str:
        """Get the final Markdown output"""
        markdown = ''.join(self.markdown_parts)
        
        # Clean up excessive newlines
        markdown = re.sub(r'\n{3,}', '\n\n', markdown)
        
        # Clean up spaces
        markdown = re.sub(r' +', ' ', markdown)
        
        return markdown.strip()


class HTMLToMarkdown:
    """High-level HTML to Markdown converter"""
    
    def __init__(self):
        pass
    
    def convert(self, html_content: str, metadata: Dict = None) -> str:
        """
        Convert HTML content to Markdown
        
        Args:
            html_content: HTML content
            metadata: Optional metadata to add as frontmatter
            
        Returns:
            Markdown formatted text
        """
        # Add metadata frontmatter if provided
        markdown_parts = []
        
        if metadata:
            markdown_parts.append(self._create_frontmatter(metadata))
        
        # Parse HTML and convert to Markdown
        parser = HTML2MarkdownConverter()
        
        # Remove style tags and their content
        html_content = re.sub(r'<style[^>]*>.*?</style>', '', html_content, flags=re.DOTALL)
        
        # Remove script tags and their content
        html_content = re.sub(r'<script[^>]*>.*?</script>', '', html_content, flags=re.DOTALL)
        
        # Remove HTML comments
        html_content = re.sub(r'<!--.*?-->', '', html_content, flags=re.DOTALL)
        
        # Parse the cleaned HTML
        parser.feed(html_content)
        markdown_content = parser.get_markdown()
        
        markdown_parts.append(markdown_content)
        
        return '\n\n'.join(markdown_parts)
    
    def _create_frontmatter(self, metadata: Dict) -> str:
        """Create YAML frontmatter from metadata"""
        frontmatter = "---\n"
        
        if 'title' in metadata:
            frontmatter += f"title: {metadata['title']}\n"
        if 'category' in metadata:
            frontmatter += f"category: {metadata['category']}\n"
        if 'doc_type' in metadata:
            frontmatter += f"document_type: {metadata['doc_type']}\n"
        if 'source' in metadata:
            frontmatter += f"source: {metadata['source']}\n"
        
        frontmatter += "---\n"
        
        return frontmatter


if __name__ == "__main__":
    # Test the converter
    converter = HTMLToMarkdown()
    
    sample_html = """
    <div class="document-container">
        <header class="document-header">
            <h1>Sample Document</h1>
        </header>
        <div class="document-content">
            <h2>Introduction</h2>
            <p>This is a <strong>sample</strong> document.</p>
            <h2>Features</h2>
            <ul>
                <li>First feature</li>
                <li>Second feature</li>
                <li>Third feature</li>
            </ul>
            <h2>Conclusion</h2>
            <p>This is the <em>conclusion</em>.</p>
        </div>
    </div>
    """
    
    metadata = {
        'title': 'Sample Document',
        'category': 'acts',
        'doc_type': 'legislation'
    }
    
    markdown = converter.convert(sample_html, metadata)
    print(markdown)
