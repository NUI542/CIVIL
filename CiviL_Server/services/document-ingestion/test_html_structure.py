"""
Test HTML Structure Preservation
Verify that block-level structure is properly preserved in HTML output
"""
import sys
from pathlib import Path

# Add parent directory to path
sys.path.append(str(Path(__file__).parent))

from html_extractor import HTMLExtractor

def test_block_structure_preservation():
    """Test that blocks with different fonts/spacing are converted to proper HTML"""
    
    extractor = HTMLExtractor()
    
    # Simulate blocks from PyMuPDF with different properties
    mock_blocks = [
        {
            'type': 0,
            'bbox': [100, 100, 500, 130],
            'lines': [
                {
                    'spans': [
                        {
                            'text': 'CONSTITUTION OF KENYA',
                            'size': 24.0,
                            'font': 'Arial-Bold'
                        }
                    ]
                }
            ]
        },
        {
            'type': 0,
            'bbox': [100, 150, 500, 170],
            'lines': [
                {
                    'spans': [
                        {
                            'text': 'Chapter One: SOVEREIGNTY',
                            'size': 18.0,
                            'font': 'Arial-Bold'
                        }
                    ]
                }
            ]
        },
        {
            'type': 0,
            'bbox': [100, 190, 500, 210],
            'lines': [
                {
                    'spans': [
                        {
                            'text': '1. Supreme authority',
                            'size': 14.0,
                            'font': 'Arial-Bold'
                        }
                    ]
                }
            ]
        },
        {
            'type': 0,
            'bbox': [100, 220, 500, 260],
            'lines': [
                {
                    'spans': [
                        {
                            'text': 'All sovereign power belongs to the people of Kenya and shall be exercised only in accordance with this Constitution.',
                            'size': 12.0,
                            'font': 'Arial'
                        }
                    ]
                }
            ]
        },
        {
            'type': 0,
            'bbox': [100, 280, 500, 300],
            'lines': [
                {
                    'spans': [
                        {
                            'text': '(a) First point of the article',
                            'size': 12.0,
                            'font': 'Arial'
                        }
                    ]
                }
            ]
        },
        {
            'type': 0,
            'bbox': [100, 305, 500, 325],
            'lines': [
                {
                    'spans': [
                        {
                            'text': '(b) Second point of the article',
                            'size': 12.0,
                            'font': 'Arial'
                        }
                    ]
                }
            ]
        }
    ]
    
    headings = [
        {'text': 'CONSTITUTION OF KENYA', 'level': 1},
        {'text': 'Chapter One: SOVEREIGNTY', 'level': 2}
    ]
    
    metadata = {
        'title': 'Test Document',
        'category': 'constitution',
        'doc_type': 'legal'
    }
    
    # Convert blocks to HTML
    html = extractor.convert_to_html(
        text='',  # Not used when blocks are provided
        headings=headings,
        metadata=metadata,
        blocks=mock_blocks
    )
    
    # Verify structure
    print("Generated HTML Structure:")
    print("=" * 80)
    print(html)
    print("=" * 80)
    
    # Check for proper elements
    assert '<h1>' in html, "Should have h1 heading"
    assert '<h2>' in html, "Should have h2 heading"
    assert '<h3>' in html or '<h4>' in html, "Should have h3/h4 heading"
    assert '<p>' in html, "Should have paragraphs"
    assert '<ol>' in html or '<ul>' in html, "Should have lists"
    assert 'CONSTITUTION OF KENYA' in html, "Should have document title"
    
    print("\n✅ All structure tests passed!")
    print("\nKey Features Detected:")
    print(f"  - Headings (h1): {html.count('<h1>')}")
    print(f"  - Headings (h2): {html.count('<h2>')}")
    print(f"  - Headings (h3): {html.count('<h3>')}")
    print(f"  - Paragraphs: {html.count('<p>')}")
    print(f"  - Lists (ol): {html.count('<ol>')}")
    print(f"  - Lists (ul): {html.count('<ul>')}")
    print(f"  - List items: {html.count('<li>')}")

if __name__ == '__main__':
    test_block_structure_preservation()
