# Quick Start Guide - Document Post-Processing

## Installation

### 1. Install Python Dependencies

```bash
cd CiviL_Server/services/document-ingestion
pip install markdown==3.5.1
```

All other dependencies should already be installed.

### 2. Verify Installation

```bash
python -c "import markdown; print('✅ Markdown installed:', markdown.__version__)"
```

Should output: `✅ Markdown installed: 3.5.1`

## Quick Test

### Run the Test Script

```bash
cd CiviL_Server/services/document-ingestion
python test_post_processing.py
```

**Expected Output**:

```
============================================================
POST-PROCESSING PIPELINE TEST
============================================================

[STEP 1] Testing Markdown Enhancement...
✅ Markdown enhanced successfully
   - Added metadata header: True
   - Length: 1523 characters
   - Has TOC: True
   - Saved to: test_output/enhanced.md

[STEP 2] Testing HTML Conversion...
✅ HTML converted successfully
   - Length: 15234 characters
   - Has styles: True
   - Has header: True
   - Saved to: test_output/document.html

[STEP 3] Testing Presentation Preparation...
✅ Presentation package created successfully
   - Document ID: test-document-123
   - Word count: 145
   - Sections: 4
   - Mobile optimized: True
   - Saved to: test_output/acts/test-document-123_presentation.json

[BONUS] Generating React Component...
✅ React component generated: test_output/DocumentViewer.tsx

============================================================
TEST SUMMARY
============================================================
✅ All tests passed!

Output files in: test_output
  - enhanced.md (enhanced markdown)
  - document.html (styled HTML)
  - acts/test-document-123_presentation.json (React package)
  - DocumentViewer.tsx (React component)

You can open document.html in a browser to see the result!
```

### View the Result

Open `test_output/document.html` in your browser to see a fully styled legal document!

## Usage Scenarios

### Scenario 1: Automatic Processing (Recommended)

**Post-processing is enabled by default.** Just upload documents normally:

1. Open admin dashboard: `http://localhost:8080`
2. Upload a PDF document
3. Wait for processing to complete
4. Document is now available in ALL formats:
   - Raw markdown: `processed_documents/{category}/{id}.md`
   - Enhanced markdown: `presentation_packages/enhanced_markdown/{category}/{id}_enhanced.md`
   - Styled HTML: `processed_html/{category}/{id}.html`
   - JSON package: `presentation_packages/{category}/{id}_presentation.json`

### Scenario 2: Batch Process Existing Documents

If you have existing documents that were processed before installing this update:

```bash
cd CiviL_Server/services/document-ingestion

# Process all documents
python post_processing_pipeline.py batch --input ../../processed_documents/

# Process only acts
python post_processing_pipeline.py batch --input ../../processed_documents/ --category acts

# Use dark theme
python post_processing_pipeline.py batch --input ../../processed_documents/ --theme dark
```

### Scenario 3: Process Single Document

```bash
python post_processing_pipeline.py single --input ../../processed_documents/acts/document_id.md
```

### Scenario 4: Use in React Frontend

```tsx
import DocumentViewer from "./components/DocumentViewer";

function App() {
  return (
    <DocumentViewer
      documentId="673ef45f9e87654321abcdef"
      category="acts"
      theme="light"
    />
  );
}
```

## API Usage

### Get Presentation Package

```bash
curl http://localhost:5000/api/documents/673ef45f9e87654321abcdef/presentation?category=acts
```

**Response**:

```json
{
  "success": true,
  "data": {
    "id": "673ef45f9e87654321abcdef",
    "metadata": {
      "title": "Kenya Constitution Act",
      "category": "acts",
      "word_count": 5000
    },
    "content": {
      "html": "<div>...</div>",
      "css_module": "/* CSS */",
      "mobile_optimized": true
    },
    "navigation": {
      "sections": [...]
    }
  }
}
```

### Get HTML

```bash
curl http://localhost:5000/api/documents/673ef45f9e87654321abcdef/html?category=acts
```

Returns styled HTML ready to display.

### Get All Documents

```bash
curl http://localhost:5000/api/documents/presentations/index
```

**Response**:

```json
{
  "success": true,
  "data": {
    "total_documents": 25,
    "documents": [
      {
        "id": "doc-1",
        "title": "Kenya Constitution Act",
        "category": "acts",
        "word_count": 5000,
        "sections": 12
      }
    ]
  }
}
```

## Configuration

### Disable Post-Processing (Optional)

In `.env`:

```env
ENABLE_POST_PROCESSING=false
```

Or in code:

```python
pipeline = DocumentIngestionPipeline(
    openai_api_key=api_key,
    enable_post_processing=False  # Disable
)
```

### Change Theme (Optional)

In `.env`:

```env
UI_THEME=dark
```

Or in code:

```python
pipeline = DocumentIngestionPipeline(
    openai_api_key=api_key,
    ui_theme='dark'  # or 'light'
)
```

## Troubleshooting

### Issue: "No module named 'markdown'"

**Solution**:

```bash
pip install markdown==3.5.1
```

### Issue: Test script fails

**Check**:

1. You're in the correct directory: `services/document-ingestion/`
2. Python dependencies installed: `pip list | grep markdown`
3. Python version 3.8+: `python --version`

### Issue: HTML not rendering properly

**Check**:

1. File encoding is UTF-8
2. CSS is included in the HTML file
3. Browser supports modern CSS (Chrome, Firefox, Edge, Safari)

### Issue: API returns 404

**Check**:

1. Server is running: `npm start`
2. Document exists in the correct category folder
3. Document ID is correct
4. Routes are loaded: Check server console for route registration

### Issue: React component has TypeScript errors

**Expected**: TypeScript errors are normal until React is installed in the frontend project.

**Solution**:

```bash
cd frontend
npm install react react-dom
npm install --save-dev @types/react @types/react-dom
```

## Verification Checklist

After installation, verify:

- [ ] Test script runs successfully
- [ ] HTML file opens in browser and looks styled
- [ ] Upload a document through admin dashboard
- [ ] Check `processed_html/` folder has HTML file
- [ ] Check `presentation_packages/` folder has JSON file
- [ ] API endpoint returns presentation package
- [ ] Can download HTML from DocumentViewer
- [ ] Print preview works

## Performance Expectations

**Single Document**:

- Processing time: +0.35s (from ~3s to ~3.35s)
- Storage: +15KB (HTML) + 5KB (JSON)

**Batch Processing**:

- 100 documents: ~35 seconds
- 1000 documents: ~6 minutes

## File Locations

After processing a document with ID `abc123` in category `acts`:

```
CiviL_Server/
├── processed_documents/acts/abc123.md                              # Raw markdown
├── processed_html/acts/abc123.html                                  # Styled HTML
└── presentation_packages/
    ├── acts/abc123_presentation.json                                # JSON package
    └── enhanced_markdown/acts/abc123_enhanced.md                    # Enhanced markdown
```

## Next Steps

1. ✅ **Test**: Run `test_post_processing.py`
2. ✅ **View**: Open `test_output/document.html` in browser
3. ✅ **Upload**: Upload a document through admin dashboard
4. ✅ **Verify**: Check all output folders have files
5. ✅ **API**: Test API endpoints with curl
6. ✅ **Frontend**: Use DocumentViewer component in React

## Support

If you encounter issues:

1. Check the logs in the terminal
2. Verify file permissions
3. Ensure MongoDB is running
4. Check API endpoints are accessible
5. Review `POST_PROCESSING_README.md` for detailed docs

## Features You Get

✅ **Automatic Enhancement** - Every uploaded document is enhanced  
✅ **Styled HTML** - Professional, responsive, branded documents  
✅ **JSON Packages** - Ready for React frontend  
✅ **Navigation** - Auto-generated table of contents  
✅ **Themes** - Light and dark mode support  
✅ **Mobile** - Fully responsive design  
✅ **Print** - Print-friendly styles  
✅ **Download** - Export as HTML or Markdown  
✅ **API** - REST endpoints for all formats  
✅ **React** - Ready-to-use component

---

**Ready to go!** 🚀

Start by running the test script, then upload a document through the admin dashboard to see it in action.
