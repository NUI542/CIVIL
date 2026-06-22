"""
Text Cleaning and Structuring Module
Cleans extracted text, detects headings, segments paragraphs, and converts to Markdown
"""
import re
import spacy
from typing import List, Dict, Tuple
import logging

logger = logging.getLogger(__name__)

# Load spaCy model
try:
    nlp = spacy.load("en_core_web_sm")
except OSError:
    logger.warning("spaCy model not found. Run: python -m spacy download en_core_web_sm")
    nlp = None


class TextCleaner:
    """Clean and structure extracted text"""
    
    def __init__(self):
        self.nlp = nlp
    
    def clean_text(self, text: str) -> str:
        """
        Clean raw text from PDF/OCR
        
        Args:
            text: Raw text
            
        Returns:
            Cleaned text
        """
        # Remove excessive whitespace
        text = re.sub(r'\s+', ' ', text)
        
        # Remove blank lines (keep only one newline)
        text = re.sub(r'\n\s*\n+', '\n\n', text)
        
        # Fix common OCR errors
        text = self._fix_ocr_errors(text)
        
        # Normalize punctuation spacing
        text = self._normalize_punctuation(text)
        
        # Remove repetitive headers/footers (page numbers, etc.)
        text = self._remove_headers_footers(text)
        
        return text.strip()
    
    def _fix_ocr_errors(self, text: str) -> str:
        """Fix common OCR errors"""
        # Fix common character substitutions
        replacements = {
            r'l\s+([a-z])': r'l\1',  # Fix broken words
            r'(\w)\s+\.\s+': r'\1. ',  # Fix broken punctuation
            r'\s+,': ',',  # Fix comma spacing
            r'\s+\.': '.',  # Fix period spacing
        }
        
        for pattern, replacement in replacements.items():
            text = re.sub(pattern, replacement, text)
        
        return text
    
    def _normalize_punctuation(self, text: str) -> str:
        """Normalize punctuation spacing"""
        # Add space after punctuation if missing
        text = re.sub(r'([.!?])([A-Z])', r'\1 \2', text)
        
        # Remove space before punctuation
        text = re.sub(r'\s+([,.!?;:])', r'\1', text)
        
        # Add space after punctuation
        text = re.sub(r'([,.!?;:])([^\s\d])', r'\1 \2', text)
        
        return text
    
    def _remove_headers_footers(self, text: str) -> str:
        """Remove repetitive headers and footers"""
        lines = text.split('\n')
        cleaned_lines = []
        
        # Track potential headers/footers
        line_frequency = {}
        for line in lines:
            line_stripped = line.strip()
            if len(line_stripped) < 50:  # Short lines are often headers/footers
                line_frequency[line_stripped] = line_frequency.get(line_stripped, 0) + 1
        
        # Remove lines that appear more than 3 times (likely headers/footers)
        for line in lines:
            line_stripped = line.strip()
            if line_frequency.get(line_stripped, 0) <= 3 or len(line_stripped) >= 50:
                cleaned_lines.append(line)
        
        return '\n'.join(cleaned_lines)
    
    def detect_headings(self, text: str, extracted_headings: List[Dict] = None) -> List[Dict]:
        """
        Detect headings using regex patterns and PDF metadata
        
        Args:
            text: Cleaned text
            extracted_headings: Headings from PDF extraction (if available)
            
        Returns:
            List of detected headings with levels
        """
        headings = []
        
        # Use PDF-extracted headings if available
        if extracted_headings:
            for heading in extracted_headings:
                headings.append({
                    'text': heading['text'],
                    'level': heading.get('level', 2),
                    'source': 'pdf'
                })
        
        # Regex patterns for common heading formats
        heading_patterns = [
            (r'^#{1,6}\s+(.+)$', 'markdown'),  # Markdown headings
            (r'^([A-Z][A-Z\s]{3,})$', 'all_caps'),  # ALL CAPS
            (r'^(Chapter|Section|Part|Article)\s+\d+[:.]\s*(.+)$', 'numbered'),
            (r'^(\d+\.\s+[A-Z].+)$', 'numbered_list'),
        ]
        
        lines = text.split('\n')
        for line in lines:
            line = line.strip()
            if not line or len(line) < 3:
                continue
            
            for pattern, heading_type in heading_patterns:
                match = re.match(pattern, line, re.MULTILINE)
                if match:
                    level = self._determine_heading_level_from_pattern(heading_type, line)
                    headings.append({
                        'text': line,
                        'level': level,
                        'source': 'regex'
                    })
                    break
        
        return headings
    
    def _determine_heading_level_from_pattern(self, heading_type: str, text: str) -> int:
        """Determine heading level based on pattern type"""
        if heading_type == 'all_caps':
            return 1
        elif heading_type == 'numbered':
            return 2
        elif heading_type == 'numbered_list':
            # Count leading numbers (1., 1.1., 1.1.1., etc.)
            level = len(re.findall(r'\d+\.', text.split()[0]))
            return min(level + 1, 6)
        else:
            return 2
    
    def segment_paragraphs(self, text: str) -> List[str]:
        """
        Segment text into paragraphs using spaCy
        
        Args:
            text: Cleaned text
            
        Returns:
            List of paragraphs
        """
        if not self.nlp:
            # Fallback to simple splitting if spaCy not available
            return [p.strip() for p in text.split('\n\n') if p.strip()]
        
        # Use spaCy for intelligent paragraph segmentation
        doc = self.nlp(text)
        
        paragraphs = []
        current_paragraph = []
        
        for sent in doc.sents:
            current_paragraph.append(sent.text.strip())
            
            # End paragraph on certain conditions
            if (len(' '.join(current_paragraph)) > 500 or  # Long paragraph
                sent.text.strip().endswith((':', ';\n', '.\n\n'))):  # Paragraph break
                paragraphs.append(' '.join(current_paragraph))
                current_paragraph = []
        
        # Add remaining text
        if current_paragraph:
            paragraphs.append(' '.join(current_paragraph))
        
        return [p for p in paragraphs if p.strip()]
    
    def convert_to_markdown(self, text: str, headings: List[Dict], metadata: Dict) -> str:
        """
        Convert cleaned text to structured Markdown
        
        Args:
            text: Cleaned text with structure preserved
            headings: Detected headings
            metadata: Document metadata
            
        Returns:
            Markdown-formatted text
        """
        lines = text.split('\n')
        markdown_lines = []
        
        # Don't add metadata header - it's displayed separately in the UI
        
        # Create a set of heading texts for quick lookup
        heading_texts = {h['text'].strip(): h['level'] for h in headings}
        
        # Process each line
        for line in lines:
            line_stripped = line.strip()
            
            if not line_stripped:
                markdown_lines.append('')  # Preserve blank lines for structure
                continue
            
            # Check if line is a heading
            if line_stripped in heading_texts:
                level = heading_texts[line_stripped]
                markdown_lines.append(f"\n{'#' * level} {line_stripped}\n")
            else:
                # Regular paragraph text or list item
                markdown_lines.append(line_stripped)
        
        # Join lines and normalize excessive blank lines
        markdown_text = '\n'.join(markdown_lines)
        
        # Normalize multiple consecutive blank lines to max 2
        markdown_text = re.sub(r'\n{4,}', '\n\n', markdown_text)
        
        return markdown_text
    
    def summarize_sections(self, paragraphs: List[str], max_paragraphs: int = 3) -> List[str]:
        """
        Summarize long sections using spaCy (optional)
        
        Args:
            paragraphs: List of paragraphs
            max_paragraphs: Maximum paragraphs to keep per section
            
        Returns:
            Summarized paragraphs
        """
        if not self.nlp or len(paragraphs) <= max_paragraphs:
            return paragraphs
        
        # For now, just return the most important paragraphs
        # In a production system, you'd use extractive summarization
        return paragraphs[:max_paragraphs]


if __name__ == "__main__":
    # Test the cleaner
    sample_text = """
    This   is   a    sample    text   with   excessive   spaces.
    
    
    
    This has too many blank lines.
    
    
    CHAPTER 1: INTRODUCTION
    
    This is the first paragraph of the chapter.It has some issues with spacing.
    
    Section 1.1 Background
    
    Another paragraph here.
    """
    
    cleaner = TextCleaner()
    cleaned = cleaner.clean_text(sample_text)
    print("Cleaned text:")
    print(cleaned)
    print("\n" + "="*50 + "\n")
    
    headings = cleaner.detect_headings(cleaned)
    print("Detected headings:")
    for h in headings:
        print(f"  Level {h['level']}: {h['text']}")
