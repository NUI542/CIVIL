# Document Upload Feature

## Overview

The document upload feature allows administrators to upload single or multiple documents to the CiviL platform. Documents are categorized and stored in MongoDB with file metadata.

## Features

- ✅ Single file upload
- ✅ Batch file upload (multiple files at once)
- ✅ Drag and drop support
- ✅ File type validation (PDF, DOC, DOCX, TXT)
- ✅ File size limit (10MB per file)
- ✅ Real-time file preview with remove option
- ✅ Category-based organization
- ✅ Secure authentication-based uploads

## API Endpoints

### Upload Single Document

**POST** `/api/documents/upload`

**Headers:**

- `Authorization: Bearer <token>`

**Body (multipart/form-data):**

- `document`: File
- `category`: String (acts|bills-tabled|bills-drafted|constitution)
- `title`: String (optional)
- `description`: String (optional)
- `tags`: JSON array (optional)

**Response:**

```json
{
  "message": "Document uploaded successfully",
  "document": {
    "id": "document_id",
    "title": "document_title",
    "category": "acts",
    "fileName": "file_name",
    "fileSize": 12345,
    "uploadDate": "2024-11-01T12:00:00.000Z"
  }
}
```

### Upload Multiple Documents (Batch)

**POST** `/api/documents/upload-batch`

**Headers:**

- `Authorization: Bearer <token>`

**Body (multipart/form-data):**

- `documents`: File[] (multiple files)
- `category`: String (acts|bills-tabled|bills-drafted|constitution)
- `description`: String (optional)
- `tags`: JSON array (optional)

**Response:**

```json
{
  "message": "Successfully uploaded 3 document(s)",
  "documents": [
    {
      "id": "doc_id_1",
      "title": "file1.pdf",
      "fileName": "file1-123456789.pdf",
      "fileSize": 12345
    }
  ],
  "errors": []
}
```

### Get All Documents

**GET** `/api/documents?category=acts&status=active`

**Headers:**

- `Authorization: Bearer <token>`

**Response:**

```json
{
  "documents": [
    {
      "_id": "doc_id",
      "title": "Document Title",
      "category": "acts",
      "fileName": "file.pdf",
      "fileSize": 12345,
      "uploadDate": "2024-11-01T12:00:00.000Z",
      "uploadedBy": {
        "name": "Admin User",
        "email": "admin@example.com"
      }
    }
  ]
}
```

### Get Single Document

**GET** `/api/documents/:id`

### Download Document

**GET** `/api/documents/:id/download`

### Delete Document

**DELETE** `/api/documents/:id`

## Database Schema

### Document Collection

```javascript
{
  title: String (required),
  category: String (enum: acts, bills-tabled, bills-drafted, constitution),
  fileName: String (required),
  filePath: String (required),
  fileSize: Number (required),
  mimeType: String (required),
  uploadedBy: ObjectId (ref: User),
  uploadDate: Date (default: now),
  description: String,
  tags: [String],
  status: String (enum: active, archived, deleted, default: active),
  createdAt: Date,
  updatedAt: Date
}
```

## File Storage

- Files are stored in `CiviL_Server/uploads/` directory
- Files are organized by category in subdirectories
- Filename format: `originalname-timestamp-random.ext`
- Example: `budget-2024-1730462400000-123456789.pdf`

## Frontend Usage

### AdminDashboard Features

1. **Select Category**: Choose document type from dropdown
2. **Add Files**:
   - Click the upload area to browse files
   - Drag and drop files onto the upload area
3. **Preview**: See all selected files with name and size
4. **Remove**: Click X button to remove individual files
5. **Upload**: Click upload button to send files to server

### Supported File Types

- PDF (.pdf)
- Microsoft Word (.doc, .docx)
- Plain Text (.txt)

### File Size Limit

- Maximum 10MB per file

## Testing

To test the upload feature:

1. Start the server:

   ```bash
   cd CiviL_Server
   node server.js
   ```

2. Start the admin dashboard:

   ```bash
   cd CiviL_Admin_Dashboard
   npm run dev
   ```

3. Log in as an administrator

4. Navigate to "Upload Documents" in the sidebar

5. Select a category and upload files

6. Verify files are uploaded successfully

## Error Handling

The system handles various error scenarios:

- No file selected
- Invalid file type
- File too large
- Missing category
- Authentication failure
- Server errors

All errors display user-friendly toast notifications.
