# Document Ingestion Pipeline - Quick Start

## What Was Built

A complete document processing pipeline that automatically:

1. ✅ Extracts text from PDFs (text-based, image-based, or mixed)
2. ✅ Uses OCR (Tesseract) for scanned/image PDFs
3. ✅ Cleans and structures text with heading detection
4. ✅ Converts to Markdown format
5. ✅ Generates vector embeddings using OpenAI
6. ✅ Stores chunks in MongoDB for LLM retrieval
7. ✅ Triggers automatically after document upload

## Files Created

### Python Pipeline (`services/document-ingestion/`)

- `pdf_extractor.py` - PDF text extraction with PyMuPDF
- `ocr_processor.py` - OCR processing with Tesseract
- `text_cleaner.py` - Text cleaning and structuring with spaCy
- `embedding_pipeline.py` - Chunking and embedding with LangChain + OpenAI
- `ingestion_pipeline.py` - Main orchestrator
- `gateway.py` - Python service gateway for Node.js
- `requirements.txt` - Python dependencies
- `setup.py` - Installation script

### Node.js Integration

- `services/documentIngestionService.js` - Node.js service to call Python
- `models/ProcessedDocument.js` - MongoDB model for processed docs
- `models/DocumentChunk.js` - MongoDB model for embeddings
- `controllers/documentController.js` - Updated to trigger pipeline

### Documentation

- `services/document-ingestion/SETUP_GUIDE.md` - Complete setup instructions

## Installation (3 Steps)

### Step 1: Install Tesseract OCR (Windows)

1. Download: https://github.com/UB-Mannheim/tesseract/wiki
2. Install to: `C:\Program Files\Tesseract-OCR`
3. Add to PATH during installation
4. Verify: `tesseract --version`

### Step 2: Install Python Dependencies

```bash
cd services/document-ingestion
python setup.py
```

This installs:

- PyMuPDF (PDF processing)
- pytesseract (OCR)
- spaCy (NLP)
- LangChain (text splitting)
- OpenAI (embeddings)
- pymongo (MongoDB)

### Step 3: Add OpenAI API Key

Edit `.env` file in server root:

```env
OPENAI_API_KEY=sk-your-actual-key-here
```

Get your API key: https://platform.openai.com/api-keys

## How It Works

### Upload Flow

```
1. User uploads document via Admin Dashboard
2. Document saved to MongoDB + filesystem
3. Response returned immediately ("Upload successful")
4. Pipeline triggered in background (async)
5. Processing happens without blocking
```

### Processing Stages

```
PDF Upload
    ↓
Detect Type (text/image/mixed)
    ↓
Extract Text (PyMuPDF + OCR if needed)
    ↓
Clean & Structure (remove noise, detect headings)
    ↓
Convert to Markdown (.md file saved)
    ↓
Chunk Text (1000 chars, 200 overlap)
    ↓
Generate Embeddings (OpenAI)
    ↓
Store in MongoDB (chunks + embeddings)
    ↓
Status: completed ✓
```

## Testing

### Test Upload

1. Start server: `npm start`
2. Go to Admin Dashboard
3. Upload a PDF document
4. Check console logs for pipeline progress

### Check Processing Status

```bash
# Connect to MongoDB
mongosh "your-mongodb-uri"

# Check processed documents
use civil_db
db.processeddocuments.find().pretty()

# Check chunks and embeddings
db.documentchunks.find().limit(5).pretty()
```

### View Markdown Files

Processed documents saved to:

```
CiviL_Server/processed_documents/{category}/{documentId}.md
```

## What's Next

### 1. Use Embeddings for Search

```javascript
// Example: Search similar content
const result = await embeddingPipeline.search_similar_chunks(
  "What are the tax regulations?",
  top_k: 5,
  category_filter: "acts"
);
```

### 2. Build LLM Chat with Context

```javascript
// Retrieve relevant chunks
const chunks = await searchSimilar(userQuery);

// Send to OpenAI with context
const response = await openai.chat.completions.create({
  model: "gpt-4",
  messages: [
    { role: "system", content: "Use these documents: " + chunks },
    { role: "user", content: userQuery },
  ],
});
```

### 3. Monitor Processing

- Check `ProcessedDocument.status` field
- View `ProcessedDocument.processingMetadata` for stats
- Handle errors in `ProcessedDocument.errorMessage`

## Troubleshooting

| Issue                    | Solution                                                   |
| ------------------------ | ---------------------------------------------------------- |
| Python not found         | Install Python 3.8+ and add to PATH                        |
| Tesseract not found      | Install from link above, update path in `ocr_processor.py` |
| spaCy model missing      | Run: `python -m spacy download en_core_web_sm`             |
| OpenAI API error         | Check API key in `.env`, verify credits                    |
| MongoDB connection error | Verify MongoDB is running and `MONGODB_URI` is correct     |

## Cost Estimate

**OpenAI Embeddings (text-embedding-3-large):**

- $0.00013 per 1K tokens
- Average document: 10-50 chunks
- Cost per document: ~$0.01-0.05

**Storage:**

- Each chunk: ~13KB (1KB text + 12KB embedding)
- Average document: 130-650KB in MongoDB

## Performance

- Text-based PDF: 10-30 seconds
- Image-based PDF (OCR): 1-5 minutes
- Mixed PDF: Varies by image pages

Processing is **asynchronous** - uploads return immediately!

## Need Help?

See `services/document-ingestion/SETUP_GUIDE.md` for detailed instructions.
