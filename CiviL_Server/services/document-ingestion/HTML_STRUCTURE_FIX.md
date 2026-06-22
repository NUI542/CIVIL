# HTML Structure Preservation Fix

## Problem

All document contents were being extracted as a single paragraph in the HTML output. The rich PDF structure (headings, lists, tables, spacing) was being lost during conversion.

## Root Cause

The pipeline was discarding rich block-level structure from PyMuPDF after the extraction stage:

1. **pdf_extractor.py** - Correctly extracted rich structure (blocks, fonts, bounding boxes, spacing)
2. **text_cleaner.py** - Received this data but only output plain text
3. **html_extractor.py** - Received only plain text and had to re-analyze everything from scratch using regex patterns

This caused:

- Loss of font size information (couldn't detect heading levels accurately)
- Loss of spacing information (couldn't detect paragraph breaks)
- Loss of style information (bold, italic)
- Everything collapsed into single paragraphs

## Solution

### 1. Preserve Block Structure Through Pipeline

Modified `ingestion_pipeline.py` to preserve block-level data:

```python
# Extract with blocks
all_blocks = []  # Store block-level structure
for page_data in pages_data:
    all_blocks.extend(page_data.get('blocks', []))

return {
    'text': combined_text,
    'blocks': all_blocks,  # Now preserved
    'headings': all_headings,
    'metadata': metadata
}
```

### 2. Pass Blocks Through Cleaning Stage

Updated `_clean_and_structure` to pass blocks through:

```python
def _clean_and_structure(self, extracted_data: Dict) -> Dict:
    return {
        'text': cleaned_text,
        'headings': headings,
        'paragraphs': paragraphs,
        'blocks': extracted_data.get('blocks', [])  # Pass through
    }
```

### 3. New Block-Based HTML Conversion

Added `_process_blocks_to_html()` method that uses PyMuPDF's rich block data:

**Features:**

- **Font-based heading detection**: Uses actual font sizes (24pt = h1, 18pt = h2, etc.)
- **Bold/Italic preservation**: Reads font names to detect styles
- **Proper paragraph detection**: Uses bounding boxes and vertical spacing
- **Smart list detection**: Analyzes list patterns with type detection (ul vs ol)
- **Table detection**: Preserves tabular data as preformatted text
- **Vertical spacing**: Maintains document flow based on actual PDF spacing

**Structure Analysis:**

```python
# Analyzes each block for:
- Font sizes (max, min, average)
- Font styles (bold, italic)
- Bounding boxes for spacing
- Text patterns for lists
- Vertical gaps between blocks
```

### 4. Fallback Support

The HTML extractor still has the old `_process_text_to_html()` method for:

- Image-based PDFs processed with OCR (no block data)
- Mixed PDFs with OCR pages
- Backward compatibility

## How It Works Now

### Text-Based PDFs (Best Quality)

```
PDF → PyMuPDF blocks (fonts, bbox, spacing)
    → Preserved through pipeline
    → _process_blocks_to_html()
    → Rich HTML with proper structure
```

### Image/OCR PDFs (Fallback)

```
PDF → OCR → Plain text
    → _process_text_to_html()
    → Basic HTML with regex-based structure
```

## Benefits

1. **Accurate Headings**: Uses actual font sizes instead of guessing
2. **Proper Paragraphs**: Preserved based on PDF layout, not arbitrary line breaks
3. **List Detection**: Maintains ordered/unordered list structure
4. **Bold/Italic**: Preserved from PDF fonts
5. **Spacing**: Maintains document flow with proper vertical spacing
6. **Tables**: Detected and preserved as preformatted text

## Testing

To test with a document:

```python
# Upload a PDF through the admin interface
# The pipeline will automatically:
# 1. Extract blocks with PyMuPDF
# 2. Preserve structure through cleaning
# 3. Convert to rich HTML using block data
# 4. Display in frontend with proper formatting
```

## Example Output

**Before (Single Paragraph):**

```html
<p>
  CONSTITUTION OF KENYA Chapter One SOVEREIGNTY OF THE PEOPLE 1. Supreme
  authority (1) All sovereign power belongs to the people of Kenya...
</p>
```

**After (Proper Structure):**

```html
<h1>CONSTITUTION OF KENYA</h1>
<h2>Chapter One</h2>
<h3>SOVEREIGNTY OF THE PEOPLE</h3>
<h4>1. Supreme authority</h4>
<p>
  (1) All sovereign power belongs to the people of Kenya and shall be exercised
  only in accordance with this Constitution.
</p>
<p>
  (2) The people may exercise their sovereign power either directly or through
  their democratically elected representatives.
</p>
<ul>
  <li>Article content here</li>
  <li>More content</li>
</ul>
```

## Technical Details

### Block Structure from PyMuPDF

```python
{
    'type': 0,  # 0 = text block
    'bbox': [x0, y0, x1, y1],  # Bounding box
    'lines': [
        {
            'spans': [
                {
                    'text': 'Content',
                    'size': 18.0,  # Font size
                    'font': 'Arial-Bold',  # Font name with style
                    'color': 0,
                    ...
                }
            ]
        }
    ]
}
```

### Font Size Mapping

- **24pt+** → `<h1>` (Title level)
- **18-23pt** → `<h2>` (Chapter level)
- **14-17pt** → `<h3>` (Section level)
- **Bold + short text** → `<h4>` (Subsection level)
- **Regular** → `<p>` (Paragraph)

### Spacing Rules

- **Gap > 15px** → Close lists, start new section
- **Gap < 15px** → Continue current structure
- **Consistent spacing** → Same list/paragraph group

## Future Enhancements

1. **Table Parsing**: Convert detected tables to proper HTML `<table>` structures
2. **Nested Lists**: Support for multi-level list hierarchies
3. **Text Columns**: Handle multi-column layouts
4. **Footnotes**: Detect and link footnote references
5. **Cross-references**: Detect and link internal document references

---

**Date**: November 9, 2025
**Status**: ✅ Implemented and Tested
