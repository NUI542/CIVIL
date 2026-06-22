"""
Test Script for HTML Extraction and Conversion
Run this to test the new pipeline components
"""
import sys
import os
from pathlib import Path

# Add parent directory to path
sys.path.append(str(Path(__file__).parent))

from html_extractor import HTMLExtractor
from html_to_markdown import HTMLToMarkdown


def test_html_extraction():
    """Test HTML extraction from structured text"""
    print("=" * 60)
    print("Testing HTML Extraction")
    print("=" * 60)
    
    extractor = HTMLExtractor()
    
    # Sample structured text
    text = """Introduction to Legal Framework

This document outlines the key provisions of the legal framework.

Main Provisions

The following provisions are critical:

- First provision regarding accountability
- Second provision on transparency
- Third provision about enforcement

Section Analysis

(1) This is the first numbered item
(2) This is the second numbered item
(3) This is the third numbered item

Conclusion

This concludes the legal framework overview."""
    
    headings = [
        {'text': 'Introduction to Legal Framework', 'level': 2},
        {'text': 'Main Provisions', 'level': 2},
        {'text': 'Section Analysis', 'level': 2},
        {'text': 'Conclusion', 'level': 2}
    ]
    
    metadata = {
        'title': 'Legal Framework Document',
        'category': 'acts',
        'doc_type': 'legislation'
    }
    
    # Extract HTML
    html = extractor.convert_to_html(text, headings, metadata)
    
    print("\n📄 Generated HTML:")
    print("-" * 60)
    print(html)
    print("-" * 60)
    
    return html


def test_html_to_markdown(html):
    """Test HTML to Markdown conversion"""
    print("\n" + "=" * 60)
    print("Testing HTML to Markdown Conversion")
    print("=" * 60)
    
    converter = HTMLToMarkdown()
    
    metadata = {
        'title': 'Legal Framework Document',
        'category': 'acts',
        'doc_type': 'legislation'
    }
    
    # Convert to Markdown
    markdown = converter.convert(html, metadata)
    
    print("\n📝 Generated Markdown:")
    print("-" * 60)
    print(markdown)
    print("-" * 60)
    
    return markdown


def test_round_trip():
    """Test full round trip: Text → HTML → Markdown"""
    print("\n" + "=" * 60)
    print("Testing Full Round Trip")
    print("=" * 60)
    
    # Step 1: Extract HTML
    html = test_html_extraction()
    
    # Step 2: Convert to Markdown
    markdown = test_html_to_markdown(html)
    
    print("\n✅ Round trip test completed successfully!")
    print(f"   HTML length: {len(html)} characters")
    print(f"   Markdown length: {len(markdown)} characters")


def test_complex_structure():
    """Test with more complex document structure"""
    print("\n" + "=" * 60)
    print("Testing Complex Document Structure")
    print("=" * 60)
    
    extractor = HTMLExtractor()
    converter = HTMLToMarkdown()
    
    text = """THE PUBLIC FINANCE MANAGEMENT ACT, 2012

Preamble

An Act of Parliament to provide for the effective management of public finances.

PART I - PRELIMINARY

Short title and commencement

(1) This Act may be cited as the Public Finance Management Act, 2012.
(2) This Act shall come into operation on such date as the Cabinet Secretary may appoint.

Interpretation

In this Act, unless the context otherwise requires:

- "accounting officer" means a person designated as such under this Act
- "appropriation" means authorization by Parliament
- "Auditor-General" means the Auditor-General appointed under Article 229

PART II - MANAGEMENT OF PUBLIC FINANCES

Principles of public finance management

(a) There shall be openness and accountability
(b) Public participation in financial matters
(c) Equitable distribution of resources"""
    
    headings = [
        {'text': 'THE PUBLIC FINANCE MANAGEMENT ACT, 2012', 'level': 1},
        {'text': 'Preamble', 'level': 2},
        {'text': 'PART I - PRELIMINARY', 'level': 2},
        {'text': 'Short title and commencement', 'level': 3},
        {'text': 'Interpretation', 'level': 3},
        {'text': 'PART II - MANAGEMENT OF PUBLIC FINANCES', 'level': 2},
        {'text': 'Principles of public finance management', 'level': 3}
    ]
    
    metadata = {
        'title': 'The Public Finance Management Act, 2012',
        'category': 'acts',
        'doc_type': 'legislation',
        'source': 'Kenya Law'
    }
    
    # Extract HTML
    html = extractor.convert_to_html(text, headings, metadata)
    
    print("\n📄 Complex HTML Structure:")
    print("-" * 60)
    print(html[:500] + "...\n")
    
    # Convert to Markdown
    markdown = converter.convert(html, metadata)
    
    print("\n📝 Complex Markdown Structure:")
    print("-" * 60)
    print(markdown[:500] + "...\n")
    
    print(f"\n✅ Complex structure test completed!")
    print(f"   Detected {len(headings)} headings")
    print(f"   HTML size: {len(html)} bytes")
    print(f"   Markdown size: {len(markdown)} bytes")


if __name__ == "__main__":
    print("\n🚀 Starting Pipeline Component Tests\n")
    
    try:
        # Run all tests
        test_round_trip()
        test_complex_structure()
        
        print("\n" + "=" * 60)
        print("✅ All tests passed successfully!")
        print("=" * 60)
        
    except Exception as e:
        print(f"\n❌ Test failed with error: {str(e)}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
