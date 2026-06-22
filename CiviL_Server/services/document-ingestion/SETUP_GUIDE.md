# Document Ingestion Pipeline - Setup Guide

## Overview

This pipeline automatically processes uploaded documents through multiple stages:

1. **PDF Text Extraction** - Detects PDF type and extracts text
2. **OCR Processing** - Handles image-based PDFs using Tesseract
3. **Text Cleaning** - Removes noise, detects headings, segments paragraphs
4. **Markdown Conversion** - Converts to structured Markdown format
5. **Embedding Generation** - Creates vector embeddings using OpenAI
6. **MongoDB Storage** - Stores chunks and embeddings for retrieval

## Prerequisites

### 1. Python Installation

- Python 3.8 or higher
- pip package manager

### 2. Tesseract OCR Installation (Windows)

1. Download Tesseract installer:

   - Visit: https://github.com/UB-Mannheim/tesseract/wiki
   - Download the latest Windows installer (e.g., `tesseract-ocr-w64-setup-5.3.3.exe`)

2. Install Tesseract:

   - Run the installer
   - Default installation path: `C:\Program Files\Tesseract-OCR`
   - Make sure to check "Add to PATH" during installation

3. Verify installation:
   ```bash
   tesseract --version
   ```

### 3. OpenAI API Key

1. Sign up at https://platform.openai.com/
2. Generate an API key from the API Keys section
3. Add to your `.env` file:
   ```
   OPENAI_API_KEY=sk-...
   ```

## Installation Steps

### Step 1: Install Python Dependencies

Navigate to the document-ingestion directory:

```bash
cd services/document-ingestion
```

Run the setup script:

```bash
python setup.py
```

This will:

- Install all required Python packages
- Download spaCy language model
- Check Tesseract installation

**Or install manually:**

```bash
pip install -r requirements.txt
python -m spacy download en_core_web_sm
```

### Step 2: Configure Environment Variables

Copy `.env.example` to `.env` in the server root:

```bash
cp .env.example .env
```

Edit `.env` and add your OpenAI API key:

```env
OPENAI_API_KEY=sk-your-actual-api-key-here
```

### Step 3: Verify MongoDB

Ensure MongoDB is running:

```bash
# Check if MongoDB is running
mongosh

# Or start MongoDB service (Windows)
net start MongoDB
```

### Step 4: Test the Pipeline

Test PDF extraction:

```bash
cd services/document-ingestion
python pdf_extractor.py
```

Test OCR:

```bash
python ocr_processor.py
```

Test complete pipeline:

```bash
python ingestion_pipeline.py
```

## Usage

### Automatic Processing

The pipeline automatically processes documents after upload. No manual intervention needed.

When you upload a document via the Admin Dashboard:

1. Document is saved to MongoDB
2. File is stored in `uploads/{category}/` directory
3. Ingestion pipeline is triggered automatically in the background
4. Processing happens asynchronously (doesn't block the upload response)

### Processing Flow

```
Upload Document
    ↓
Save to MongoDB
    ↓
Trigger Pipeline (async) ←----- Upload response returned immediately
    ↓
PDF Detection (text/image/mixed)
    ↓
Text Extraction + OCR (if needed)
    ↓
Text Cleaning & Structuring
    ↓
Markdown Conversion
    ↓
Save .md file to processed_documents/
    ↓
Text Chunking (1000 chars, 200 overlap)
    ↓
Generate Embeddings (OpenAI)
    ↓
Store in MongoDB (DocumentChunk collection)
    ↓
Update ProcessedDocument status
```

### Monitor Processing

Check ProcessedDocument collection:

```javascript
// In MongoDB shell
use civil_db
db.processeddocuments.find().pretty()
```

Check DocumentChunk collection:

```javascript
db.documentchunks.find().limit(5).pretty();
```

### Processed Files Location

- Original PDFs: `uploads/{category}/`
- Markdown files: `processed_documents/{category}/`

## Troubleshooting

### Python not found

- Ensure Python is installed and in PATH
- Try `python --version` or `python3 --version`

### Tesseract not found

- Install Tesseract from the link above
- Update path in `ocr_processor.py` if needed:
  ```python
  pytesseract.pytesseract.tesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'
  ```

### OpenAI API errors

- Verify API key is correct in `.env`
- Check API key has sufficient credits
- Ensure no rate limiting

### spaCy model not found

```bash
python -m spacy download en_core_web_sm
```

### MongoDB connection errors

- Ensure MongoDB is running
- Check `MONGODB_URI` in `.env`
- Verify database permissions

## Database Schema

### ProcessedDocument

```javascript
{
  _id: ObjectId,
  originalDocumentId: ObjectId,  // Reference to Document
  fileName: String,
  category: String,
  markdownContent: String,       // Full markdown text
  markdownFilePath: String,      // Path to .md file
  processingMetadata: {
    pdfType: String,             // 'text-based', 'image-based', 'mixed'
    totalPages: Number,
    ocrPagesCount: Number,
    textPagesCount: Number,
    processingDuration: Number,
    detectedHeadings: Number,
    wordCount: Number
  },
  status: String,                // 'processing', 'completed', 'failed'
  errorMessage: String,
  processedBy: ObjectId,         // Admin reference
  processedAt: Date
}
```

### DocumentChunk

```javascript
{
  _id: ObjectId,
  processedDocumentId: ObjectId,
  originalDocumentId: ObjectId,
  chunkIndex: Number,
  content: String,               // Chunk text
  embedding: [Number],           // 3072-dimensional vector (text-embedding-3-large)
  metadata: {
    category: String,
    fileName: String,
    pageNumbers: [Number],
    headings: [String],
    wordCount: Number,
    charCount: Number
  },
  createdAt: Date
}
```

## Performance Notes

- **Processing Time**: Varies by document size and type

  - Text-based PDFs: ~10-30 seconds
  - Image-based PDFs (OCR): ~1-5 minutes
  - Mixed PDFs: Varies based on image pages

- **API Costs**: OpenAI embeddings

  - text-embedding-3-large: $0.00013 per 1K tokens
  - Average document: $0.01-0.05 per document

- **Storage**:
  - Each chunk: ~1KB text + 12KB embedding vector
  - Average document: 10-50 chunks = 130-650KB per document

## Next Steps

After setup, you can:

1. Upload documents via Admin Dashboard
2. Monitor processing status in MongoDB
3. Implement search/retrieval using embeddings
4. Build LLM chat interface with document context
