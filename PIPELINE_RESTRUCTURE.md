# Document Processing Pipeline Restructure

## Overview

The document processing pipeline has been restructured to extract content as HTML rich text first, then convert HTML to Markdown. Both formats are now saved and stored in the database.

## Changes Made

### 1. New Modules Created

#### `html_extractor.py`

- **Purpose**: Extract document content as rich HTML with proper formatting
- **Features**:
  - Converts cleaned text to structured HTML
  - Preserves headings, paragraphs, lists, and special formatting
  - Creates semantic HTML with proper tags (h1-h6, p, ul, li)
  - Escapes HTML special characters for security

#### `html_to_markdown.py`

- **Purpose**: Convert HTML content to clean Markdown for LLM referencing
- **Features**:
  - Custom HTML parser that generates Markdown
  - Preserves document structure and formatting
  - Adds YAML frontmatter with metadata
  - Handles headings, lists, bold, italic, code blocks

### 2. Updated Pipeline Flow

#### Old Flow:

1. Extract PDF text
2. Clean and structure text
3. Convert to Markdown
4. Save Markdown file
5. Generate embeddings
6. (Optional) Enhance Markdown → Convert to HTML → Create presentation package

#### New Flow:

1. Extract PDF text
2. Clean and structure text
3. **Convert to HTML first** (rich text format)
4. **Save HTML file**
5. **Convert HTML to Markdown** (for LLM referencing)
6. **Save Markdown file**
7. Generate embeddings (using Markdown)
8. (Optional) Create presentation package from HTML

### 3. Database Schema Updates

#### ProcessedDocument Model (`ProcessedDocument.js`)

Added new fields:

```javascript
htmlContent: {
  type: String,
  required: true,
},
htmlFilePath: {
  type: String,
  required: true,
},
```

Existing fields remain:

- `markdownContent` - For LLM referencing
- `markdownFilePath` - Path to .md file

### 4. API Updates

#### Document Controller (`documentController.js`)

Updated `getDocument` endpoint to return both HTML and Markdown:

```javascript
data: {
  _id: document._id,
  fileName: document.fileName,
  category: document.category,
  htmlContent: document.htmlContent,      // NEW
  markdownContent: document.markdownContent,
  // ... other fields
}
```

### 5. Frontend Updates

#### LearningPlatform.tsx

- Now uses `htmlContent` directly from the server
- Falls back to markdown conversion for backward compatibility
- Removed complex markdown preprocessing logic
- Cleaner, faster rendering

```typescript
if (doc.htmlContent) {
  // Use pre-processed HTML from server
  htmlContent = doc.htmlContent;
} else {
  // Fallback to markdown conversion
  htmlContent = await marked.parse(processedMarkdown);
}
```

#### AdminDashboard.tsx

- Same updates as LearningPlatform
- Uses HTML content for document preview modal
- Maintains backward compatibility

## Benefits

### 1. **Better Formatting Preservation**

- HTML maintains richer formatting from PDFs
- Lists, tables, and special characters preserved correctly
- No markdown conversion artifacts

### 2. **Improved Performance**

- Frontend receives ready-to-display HTML
- No client-side markdown parsing needed
- Faster page loads and rendering

### 3. **LLM Optimization**

- Markdown format optimized for LLM understanding
- Clean, structured text without HTML tags
- Better context for embeddings and RAG

### 4. **Dual Format Benefits**

- HTML for human-readable display
- Markdown for machine processing
- Each format optimized for its purpose

### 5. **Backward Compatibility**

- Frontend falls back to markdown if HTML not available
- Existing documents continue to work
- Gradual migration possible

## File Structure

```
services/document-ingestion/
├── ingestion_pipeline.py          # Updated main orchestrator
├── html_extractor.py              # NEW - HTML extraction
├── html_to_markdown.py            # NEW - HTML to MD converter
├── pdf_extractor.py               # Unchanged
├── ocr_processor.py               # Unchanged
├── text_cleaner.py                # Unchanged
├── embedding_pipeline.py          # Unchanged
├── markdown_enhancer.py           # Used in optional post-processing
├── html_converter.py              # Used in optional post-processing
└── presentation_preparer.py       # Uses HTML directly now

processed_documents/               # Markdown files (.md)
processed_html/                    # HTML files (.html)
presentation_packages/             # React-ready packages
```

## Usage

### Processing a New Document

```python
from ingestion_pipeline import DocumentIngestionPipeline

pipeline = DocumentIngestionPipeline(
    openai_api_key="your-key",
    enable_post_processing=True
)

result = pipeline.process_document(
    document_id="507f1f77bcf86cd799439011",
    pdf_path="path/to/document.pdf",
    category="acts",
    admin_id="507f191e810c19729de860ea"
)

# Result contains:
# - htmlPath: Path to saved HTML file
# - markdownPath: Path to saved Markdown file
# - processedDocumentId: MongoDB ID
# - chunksCreated: Number of embedding chunks
```

### Frontend Display

```typescript
// Fetch document
const response = await fetch(`/api/documents/${documentId}`);
const { data } = await response.json();

// Display HTML directly
<div dangerouslySetInnerHTML={{ __html: data.htmlContent }} />;

// Or use markdown for special processing
const htmlFromMarkdown = await marked.parse(data.markdownContent);
```

## Migration Notes

### Existing Documents

- Existing documents with only markdown will continue to work
- Frontend automatically falls back to markdown conversion
- No data loss or breaking changes

### Reprocessing

To get HTML versions of existing documents:

1. Run documents through the pipeline again
2. Or create a migration script to convert existing markdown to HTML

### Database Migration

The schema change is backward compatible:

- New fields added but not required for existing docs
- Queries work with both old and new documents

## Testing

1. **Test HTML Extraction**

   ```bash
   cd services/document-ingestion
   python html_extractor.py
   ```

2. **Test HTML to Markdown Conversion**

   ```bash
   python html_to_markdown.py
   ```

3. **Test Full Pipeline**

   ```bash
   python ingestion_pipeline.py
   ```

4. **Test Frontend Display**
   - Upload a new document
   - View in LearningPlatform
   - Check Admin document preview

## Future Enhancements

1. **CSS Styling**: Add document-specific styles to HTML
2. **Interactive Elements**: Add TOC, annotations to HTML
3. **Rich Media**: Support images, diagrams in HTML
4. **Export Formats**: Generate PDF, DOCX from HTML
5. **Version Control**: Track HTML and Markdown versions separately
