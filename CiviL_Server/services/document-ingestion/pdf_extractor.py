"""
PDF Text Extraction Module
Detects PDF type (text-based, image-based, mixed) and extracts text using PyMuPDF
"""
import fitz  # PyMuPDF
from typing import Dict, List, Tuple
import re
import sys

class PDFExtractor:
    """Extract text from PDFs with intelligent type detection"""
    
    def __init__(self, pdf_path: str):
        self.pdf_path = pdf_path
        self.doc = fitz.open(pdf_path)
        self.total_pages = len(self.doc)
        
    def detect_pdf_type(self) -> Tuple[str, Dict]:
        """
        Detect if PDF is text-based, image-based, or mixed
        
        Returns:
            Tuple of (pdf_type, metadata)
            pdf_type: 'text-based', 'image-based', or 'mixed'
            metadata: dict with page-level details
        """
        text_pages = 0
        image_pages = 0
        page_details = []
        
        for page_num in range(self.total_pages):
            page = self.doc[page_num]
            text = page.get_text().strip()
            
            # Check if page has meaningful text (more than 50 characters)
            has_text = len(text) > 50
            
            # Check for images
            image_list = page.get_images()
            has_images = len(image_list) > 0
            
            if has_text:
                text_pages += 1
                page_type = 'text'
            elif has_images:
                image_pages += 1
                page_type = 'image'
            else:
                image_pages += 1  # Blank or scanned page
                page_type = 'blank'
            
            page_details.append({
                'page_number': page_num + 1,
                'type': page_type,
                'text_length': len(text),
                'image_count': len(image_list)
            })
        
        # Determine overall PDF type
        if text_pages == self.total_pages:
            pdf_type = 'text-based'
        elif image_pages == self.total_pages:
            pdf_type = 'image-based'
        else:
            pdf_type = 'mixed'
        
        metadata = {
            'total_pages': self.total_pages,
            'text_pages': text_pages,
            'image_pages': image_pages,
            'pdf_type': pdf_type,
            'page_details': page_details
        }
        
        return pdf_type, metadata
    
    def extract_text_based(self) -> List[Dict]:
        """
        Extract text from text-based PDFs with structure preservation
        
        Returns:
            List of dicts with page text and metadata
        """
        pages_data = []
        
        for page_num in range(self.total_pages):
            page = self.doc[page_num]
            
            # Extract detailed layout information
            page_dict = page.get_text("dict")
            
            # Process blocks to preserve structure
            structured_content = self._process_blocks_with_structure(page_dict)
            
            # Detect headings based on font size
            headings = self._detect_headings(page)
            
            pages_data.append({
                'page_number': page_num + 1,
                'text': structured_content['text'],
                'blocks': page_dict.get("blocks", []),
                'headings': headings,
                'char_count': len(structured_content['text'])
            })
        
        return pages_data
    
    def _process_blocks_with_structure(self, page_dict: Dict) -> Dict:
        """
        Process page blocks to preserve document structure including
        paragraphs, lists, tables, and spacing
        
        Args:
            page_dict: Dictionary from page.get_text("dict")
            
        Returns:
            Dictionary with structured text and metadata
        """
        blocks = page_dict.get("blocks", [])
        structured_lines = []
        prev_block_bottom = 0
        
        for block in blocks:
            if "lines" not in block:
                continue
            
            block_bbox = block.get("bbox", [0, 0, 0, 0])
            block_top = block_bbox[1]
            
            # Detect paragraph breaks based on vertical spacing
            vertical_gap = block_top - prev_block_bottom
            if prev_block_bottom > 0 and vertical_gap > 10:  # Significant gap
                structured_lines.append("")  # Add blank line for paragraph break
            
            block_text_lines = []
            has_list_items = False
            
            for line in block["lines"]:
                line_text = ""
                spans = line.get("spans", [])
                
                for span in spans:
                    text = span.get("text", "").strip()
                    if text:
                        line_text += text + " "
                
                line_text = line_text.strip()
                if line_text:
                    # Check if line contains multiple list items (e.g., "• item1 • item2")
                    # Split them into separate items
                    if self._contains_multiple_list_items(line_text):
                        split_items = self._split_list_items(line_text)
                        for item in split_items:
                            if self._is_list_item(item):
                                item = self._format_list_item(item)
                                has_list_items = True
                            block_text_lines.append(item)
                    else:
                        # Detect list items
                        if self._is_list_item(line_text):
                            line_text = self._format_list_item(line_text)
                            has_list_items = True
                        
                        block_text_lines.append(line_text)
            
            # If block contains list items, add each on separate line
            # Otherwise join with spaces for regular paragraphs
            if block_text_lines:
                if has_list_items:
                    # Add each list item as separate line
                    for line in block_text_lines:
                        structured_lines.append(line)
                else:
                    # Regular paragraph - join with spaces
                    block_text = " ".join(block_text_lines)
                    structured_lines.append(block_text)
            
            prev_block_bottom = block_bbox[3]
        
        # Combine all lines with smart spacing
        # Consecutive list items get single newline, others get double
        result_lines = []
        prev_was_list = False
        
        for i, line in enumerate(structured_lines):
            if not line.strip():
                continue
                
            is_list = self._is_list_item(line)
            
            # Add appropriate spacing
            if i > 0 and result_lines:
                # If both current and previous are list items, use single newline
                # Otherwise use double newline for paragraph separation
                if is_list and prev_was_list:
                    result_lines.append('\n')
                else:
                    result_lines.append('\n\n')
            
            result_lines.append(line)
            prev_was_list = is_list
        
        full_text = ''.join(result_lines)
        
        return {
            'text': full_text,
            'has_structure': True
        }
    
    def _is_list_item(self, text: str) -> bool:
        """Detect if text is a list item"""
        # Check for bullet points or numbered lists
        list_patterns = [
            r'^[•●○■▪▫◦‣⁃]-?\s',  # Bullet points
            r'^\d+[\.)]\s',  # Numbered lists (1. or 1))
            r'^[a-zA-Z][\.)]\s',  # Lettered lists (a. or a))
            r'^[-*+]\s',  # Markdown-style bullets
            r'^\(\d+\)\s',  # Bracketed numbers (1) (2) (3)
            r'^\([a-zA-Z]\)\s',  # Bracketed letters (a) (b) (c)
            r'^\([ivxlcdm]+\)\s',  # Bracketed roman numerals (i) (ii) (iii) (iv)
        ]
        
        for pattern in list_patterns:
            if re.match(pattern, text, re.IGNORECASE):
                return True
        return False
    
    def _contains_multiple_list_items(self, text: str) -> bool:
        """Check if text contains multiple list items on the same line"""
        # Count bullet characters
        bullet_count = len(re.findall(r'[•●○■▪▫◦‣⁃]', text))
        if bullet_count > 1:
            return True
        
        # Count numbered items like "(1) ... (2) ..."
        bracketed_count = len(re.findall(r'\(\d+\)\s', text))
        if bracketed_count > 1:
            return True
            
        return False
    
    def _split_list_items(self, text: str) -> List[str]:
        """Split text containing multiple list items into separate items"""
        items = []
        
        # Split by bullet characters
        if re.search(r'[•●○■▪▫◦‣⁃]', text):
            parts = re.split(r'([•●○■▪▫◦‣⁃]\s*)', text)
            current_item = ""
            
            for part in parts:
                if re.match(r'[•●○■▪▫◦‣⁃]\s*', part):
                    if current_item.strip():
                        items.append(current_item.strip())
                    current_item = part
                else:
                    current_item += part
            
            if current_item.strip():
                items.append(current_item.strip())
        
        # Split by bracketed numbers like "(1) ... (2) ..."
        elif re.search(r'\(\d+\)\s', text):
            parts = re.split(r'(\(\d+\)\s)', text)
            current_item = ""
            
            for part in parts:
                if re.match(r'\(\d+\)\s', part):
                    if current_item.strip():
                        items.append(current_item.strip())
                    current_item = part
                else:
                    current_item += part
            
            if current_item.strip():
                items.append(current_item.strip())
        
        # Filter out empty items
        return [item for item in items if item.strip()]
    
    def _format_list_item(self, text: str) -> str:
        """Format list item with proper markdown syntax"""
        # If already has markdown bullet, keep it
        if re.match(r'^[-*+]\s', text):
            return text
        
        # Convert bullet points to markdown
        if re.match(r'^[•●○■▪▫◦‣⁃]-?\s', text):
            converted = "- " + re.sub(r'^[•●○■▪▫◦‣⁃]-?\s', '', text)
            print(f"[DEBUG] Converted bullet: '{text[:50]}' -> '{converted[:50]}'", file=sys.stderr)
            return converted
        
        # Keep bracketed formats as-is - they're clear indicators
        if re.match(r'^\(\d+\)\s', text):
            return text  # Keep (1) format
        
        if re.match(r'^\([a-zA-Z]\)\s', text, re.IGNORECASE):
            return text  # Keep (a) format
        
        if re.match(r'^\([ivxlcdm]+\)\s', text, re.IGNORECASE):
            return text  # Keep (i) format
        
        # Convert numbered lists
        if re.match(r'^\d+[\.)]\s', text):
            return text  # Keep numbered format
        
        # Convert lettered lists
        if re.match(r'^[a-zA-Z][\.)]\s', text):
            return text  # Keep lettered format
        
        return text
    
    def _detect_headings(self, page) -> List[Dict]:
        """
        Detect headings based on font size and formatting
        
        Returns:
            List of detected headings with their properties
        """
        headings = []
        blocks = page.get_text("dict")["blocks"]
        
        # Calculate average font size
        font_sizes = []
        for block in blocks:
            if "lines" in block:
                for line in block["lines"]:
                    for span in line["spans"]:
                        font_sizes.append(span["size"])
        
        if not font_sizes:
            return headings
        
        avg_font_size = sum(font_sizes) / len(font_sizes)
        
        # Detect headings (text larger than average)
        for block in blocks:
            if "lines" in block:
                for line in block["lines"]:
                    for span in line["spans"]:
                        if span["size"] > avg_font_size * 1.2:  # 20% larger
                            text = span["text"].strip()
                            if text:
                                headings.append({
                                    'text': text,
                                    'font_size': span["size"],
                                    'is_bold': 'bold' in span["font"].lower(),
                                    'level': self._determine_heading_level(span["size"], avg_font_size)
                                })
        
        return headings
    
    def _determine_heading_level(self, font_size: float, avg_size: float) -> int:
        """Determine heading level (1-6) based on font size"""
        ratio = font_size / avg_size
        
        if ratio >= 2.0:
            return 1
        elif ratio >= 1.7:
            return 2
        elif ratio >= 1.5:
            return 3
        elif ratio >= 1.3:
            return 4
        elif ratio >= 1.2:
            return 5
        else:
            return 6
    
    def extract_page_text_only(self, page_num: int) -> str:
        """Extract text from a specific page"""
        page = self.doc[page_num]
        return page.get_text()
    
    def get_page_image(self, page_num: int, dpi: int = 300) -> bytes:
        """
        Convert a page to image for OCR processing
        
        Args:
            page_num: Page number (0-indexed)
            dpi: Resolution for image conversion
            
        Returns:
            Image bytes in PNG format
        """
        page = self.doc[page_num]
        mat = fitz.Matrix(dpi / 72, dpi / 72)  # 72 is default DPI
        pix = page.get_pixmap(matrix=mat)
        return pix.tobytes("png")
    
    def close(self):
        """Close the PDF document"""
        self.doc.close()
    
    def __enter__(self):
        return self
    
    def __exit__(self, exc_type, exc_val, exc_tb):
        self.close()


# Example usage
if __name__ == "__main__":
    # Test the extractor
    pdf_path = "sample.pdf"
    
    with PDFExtractor(pdf_path) as extractor:
        # Detect PDF type
        pdf_type, metadata = extractor.detect_pdf_type()
        print(f"PDF Type: {pdf_type}")
        print(f"Metadata: {metadata}")
        
        # Extract text if text-based
        if pdf_type in ['text-based', 'mixed']:
            pages_data = extractor.extract_text_based()
            print(f"\nExtracted {len(pages_data)} pages")
