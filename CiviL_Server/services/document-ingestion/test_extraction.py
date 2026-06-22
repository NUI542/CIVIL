"""
Quick test script to verify the extraction pipeline works
"""
import sys
from pathlib import Path
sys.path.append(str(Path(__file__).parent))

from pdf_extractor import PDFExtractor

# Test with a real PDF if available
pdf_files = list(Path('../../uploads/acts').glob('*.pdf'))

if pdf_files:
    test_pdf = str(pdf_files[0])
    print(f"Testing with: {test_pdf}")
    
    try:
        with PDFExtractor(test_pdf) as extractor:
            print(f"Total pages: {extractor.total_pages}")
            
            # Detect type
            pdf_type, metadata = extractor.detect_pdf_type()
            print(f"PDF type: {pdf_type}")
            
            # Extract text
            if pdf_type in ['text-based', 'mixed']:
                pages_data = extractor.extract_text_based()
                print(f"Extracted {len(pages_data)} pages")
                
                if pages_data:
                    first_page = pages_data[0]
                    print(f"\nFirst page keys: {first_page.keys()}")
                    print(f"Text length: {len(first_page['text'])}")
                    print(f"Number of headings: {len(first_page.get('headings', []))}")
                    print(f"\nFirst 500 chars of text:\n{first_page['text'][:500]}")
                    
        print("\n✅ Extraction test passed!")
        
    except Exception as e:
        print(f"\n❌ Error: {e}")
        import traceback
        traceback.print_exc()
else:
    print("No PDF files found in uploads directory")
