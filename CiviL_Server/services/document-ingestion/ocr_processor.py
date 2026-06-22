"""
OCR Processing Module
Handles OCR for image-based and mixed PDFs using Tesseract
"""
import pytesseract
from PIL import Image
import io
from typing import Dict, List
import logging

# Configure Tesseract path for Windows
# Adjust this path based on your Tesseract installation
try:
    # Try default Windows installation path
    pytesseract.pytesseract.tesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'
except:
    pass

logger = logging.getLogger(__name__)

class OCRProcessor:
    """Process images and scanned PDFs using Tesseract OCR"""
    
    def __init__(self, language='eng', config='--psm 1'):
        """
        Initialize OCR processor
        
        Args:
            language: Tesseract language code (default: 'eng' for English)
            config: Tesseract configuration
                    --psm 1: Automatic page segmentation with OSD
                    --psm 3: Fully automatic page segmentation (default)
                    --psm 6: Assume a single uniform block of text
        """
        self.language = language
        self.config = config
    
    def process_image_bytes(self, image_bytes: bytes) -> Dict:
        """
        Process image bytes and extract text using OCR
        
        Args:
            image_bytes: Image data in bytes
            
        Returns:
            Dict with extracted text and metadata
        """
        try:
            # Convert bytes to PIL Image
            image = Image.open(io.BytesIO(image_bytes))
            
            # Preprocess image for better OCR
            image = self._preprocess_image(image)
            
            # Extract text using Tesseract
            text = pytesseract.image_to_string(
                image,
                lang=self.language,
                config=self.config
            )
            
            # Get detailed OCR data
            data = pytesseract.image_to_data(
                image,
                lang=self.language,
                output_type=pytesseract.Output.DICT
            )
            
            # Calculate confidence
            confidences = [int(conf) for conf in data['conf'] if conf != '-1']
            avg_confidence = sum(confidences) / len(confidences) if confidences else 0
            
            return {
                'text': text.strip(),
                'confidence': avg_confidence,
                'word_count': len(text.split()),
                'char_count': len(text),
                'success': True
            }
            
        except Exception as e:
            logger.error(f"OCR processing failed: {str(e)}")
            return {
                'text': '',
                'confidence': 0,
                'word_count': 0,
                'char_count': 0,
                'success': False,
                'error': str(e)
            }
    
    def _preprocess_image(self, image: Image.Image) -> Image.Image:
        """
        Preprocess image for better OCR results
        
        Args:
            image: PIL Image
            
        Returns:
            Preprocessed PIL Image
        """
        # Convert to grayscale
        image = image.convert('L')
        
        # Increase contrast (optional)
        # from PIL import ImageEnhance
        # enhancer = ImageEnhance.Contrast(image)
        # image = enhancer.enhance(2)
        
        return image
    
    def process_multiple_images(self, image_bytes_list: List[bytes]) -> List[Dict]:
        """
        Process multiple images in batch
        
        Args:
            image_bytes_list: List of image data in bytes
            
        Returns:
            List of OCR results
        """
        results = []
        for idx, image_bytes in enumerate(image_bytes_list):
            logger.info(f"Processing image {idx + 1}/{len(image_bytes_list)}")
            result = self.process_image_bytes(image_bytes)
            result['image_index'] = idx
            results.append(result)
        
        return results
    
    def reconstruct_page_text(self, ocr_result: Dict, page_number: int) -> str:
        """
        Reconstruct text from OCR result with page metadata
        
        Args:
            ocr_result: OCR result dict
            page_number: Page number for reference
            
        Returns:
            Formatted text with metadata
        """
        text = ocr_result.get('text', '')
        confidence = ocr_result.get('confidence', 0)
        
        # Add page marker
        header = f"--- Page {page_number} (OCR Confidence: {confidence:.1f}%) ---\n\n"
        
        return header + text


# Test Tesseract installation
def check_tesseract_installation():
    """Check if Tesseract is properly installed"""
    try:
        version = pytesseract.get_tesseract_version()
        print(f"✓ Tesseract is installed: {version}")
        return True
    except Exception as e:
        print(f"✗ Tesseract not found: {str(e)}")
        print("\nPlease install Tesseract OCR:")
        print("Windows: https://github.com/UB-Mannheim/tesseract/wiki")
        print("After installation, add to PATH or update pytesseract.tesseract_cmd")
        return False


if __name__ == "__main__":
    # Test OCR processor
    check_tesseract_installation()
    
    # Example usage
    # processor = OCRProcessor()
    # with open('test_image.png', 'rb') as f:
    #     image_bytes = f.read()
    # result = processor.process_image_bytes(image_bytes)
    # print(f"Extracted text: {result['text'][:100]}...")
