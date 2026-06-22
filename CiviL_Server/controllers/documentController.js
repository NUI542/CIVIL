import Document from '../models/Document.js';
import ProcessedDocument from '../models/ProcessedDocument.js';
import DocumentChunk from '../models/DocumentChunk.js';
import path from 'path';
import fs from 'fs';
import documentIngestionService from '../services/documentIngestionService.js';

// Upload single document
export const uploadDocument = async (req, res) => {
  try {
    console.log('Upload request received');
    console.log('User:', req.user);
    console.log('File:', req.file);
    console.log('Body:', req.body);

    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const { category, title, description, tags } = req.body;

    if (!category) {
      // Delete uploaded file if validation fails
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ message: 'Category is required' });
    }

    const document = new Document({
      title: title || req.file.originalname,
      category,
      fileName: req.file.filename,
      filePath: req.file.path,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      uploadedBy: req.admin.adminId,
      description: description || '',
      tags: tags ? JSON.parse(tags) : [],
      status: 'active'
    });

    console.log('Saving document:', document);
    await document.save();
    console.log('Document saved successfully');

    // Process document through ingestion pipeline synchronously
    console.log('Starting document ingestion pipeline...');
    try {
      const ingestionResult = await documentIngestionService.processDocument({
        documentId: document._id.toString(),
        pdfPath: path.resolve(document.filePath),
        category: document.category,
        adminId: req.admin.adminId
      });

      console.log('Document processing completed:', ingestionResult);

      res.status(201).json({
        message: 'Document uploaded and processed successfully',
        document: {
          id: document._id,
          title: document.title,
          category: document.category,
          fileName: document.fileName,
          fileSize: document.fileSize,
          uploadDate: document.uploadDate
        },
        processing: {
          processedDocumentId: ingestionResult.processedDocumentId,
          chunksCreated: ingestionResult.chunksCreated,
          duration: ingestionResult.duration
        }
      });
    } catch (processingError) {
      console.error('Document processing error:', processingError);
      // Document is saved but processing failed
      res.status(201).json({
        message: 'Document uploaded but processing failed',
        document: {
          id: document._id,
          title: document.title,
          category: document.category,
          fileName: document.fileName,
          fileSize: document.fileSize,
          uploadDate: document.uploadDate
        },
        processing: {
          error: processingError.message,
          status: 'failed'
        }
      });
    }
  } catch (error) {
    // Clean up uploaded file on error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    console.error('Upload error:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ message: 'Error uploading document', error: error.message });
  }
};

// Upload multiple documents (batch upload)
export const uploadDocuments = async (req, res) => {
  try {
    console.log('Batch upload request received');
    console.log('User:', req.user);
    console.log('Files:', req.files);
    console.log('Body:', req.body);

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'No files uploaded' });
    }

    const { category, description, tags } = req.body;

    if (!category) {
      // Delete all uploaded files if validation fails
      req.files.forEach(file => {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      });
      return res.status(400).json({ message: 'Category is required' });
    }

    const documents = [];
    const errors = [];

    for (const file of req.files) {
      try {
        const document = new Document({
          title: file.originalname,
          category,
          fileName: file.filename,
          filePath: file.path,
          fileSize: file.size,
          mimeType: file.mimetype,
          uploadedBy: req.admin.adminId,
          description: description || '',
          tags: tags ? JSON.parse(tags) : [],
          status: 'active'
        });

        console.log('Saving document:', document.title);
        await document.save();
        console.log('Document saved:', document._id);
        
        // Process document through ingestion pipeline synchronously
        console.log('Processing document:', document.title);
        try {
          const ingestionResult = await documentIngestionService.processDocument({
            documentId: document._id.toString(),
            pdfPath: path.resolve(document.filePath),
            category: document.category,
            adminId: req.admin.adminId
          });

          documents.push({
            id: document._id,
            title: document.title,
            fileName: document.fileName,
            fileSize: document.fileSize,
            processing: {
              processedDocumentId: ingestionResult.processedDocumentId,
              chunksCreated: ingestionResult.chunksCreated
            }
          });
        } catch (processingError) {
          console.error('Processing error for:', document.title, processingError);
          documents.push({
            id: document._id,
            title: document.title,
            fileName: document.fileName,
            fileSize: document.fileSize,
            processing: {
              error: processingError.message,
              status: 'failed'
            }
          });
        }
      } catch (error) {
        console.error('Error saving document:', file.originalname, error);
        errors.push({
          fileName: file.originalname,
          error: error.message
        });
        // Clean up file on error
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      }
    }

    console.log(`Batch upload complete: ${documents.length} success, ${errors.length} errors`);

    res.status(201).json({
      message: `Successfully uploaded ${documents.length} document(s)`,
      documents,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error) {
    // Clean up all uploaded files on error
    if (req.files) {
      req.files.forEach(file => {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      });
    }
    console.error('Batch upload error:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ message: 'Error uploading documents', error: error.message });
  }
};

// Get all documents (from ProcessedDocument collection)
export const getDocuments = async (req, res) => {
  try {
    const { category, status = 'completed' } = req.query;
    
    const filter = { status };
    if (category) {
      filter.category = category;
    }

    const documents = await ProcessedDocument.find(filter)
      .select('_id fileName category processedAt processingMetadata.wordCount originalDocumentId')
      .populate('originalDocumentId', 'title uploadDate')
      .sort({ processedAt: -1 });

    // Map to match frontend expectations
    const formattedDocuments = documents.map(doc => ({
      _id: doc._id,
      fileName: doc.originalDocumentId?.title || doc.fileName, // Use original title
      category: doc.category,
      uploadedAt: doc.originalDocumentId?.uploadDate || doc.processedAt,
      processedAt: doc.processedAt,
      wordCount: doc.processingMetadata?.wordCount
    }));

    res.json({ 
      success: true,
      data: formattedDocuments,
      count: formattedDocuments.length
    });
  } catch (error) {
    console.error('Get documents error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Error fetching documents', 
      error: error.message 
    });
  }
};

// Get single document by ID (from ProcessedDocument collection)
export const getDocument = async (req, res) => {
  try {
    const document = await ProcessedDocument.findById(req.params.id)
      .populate('originalDocumentId', 'title description tags uploadDate')
      .populate('processedBy', 'name email');

    if (!document) {
      return res.status(404).json({ 
        success: false,
        message: 'Document not found' 
      });
    }

    res.json({ 
      success: true,
      data: {
        _id: document._id,
        fileName: document.originalDocumentId?.title || document.fileName,
        category: document.category,
        htmlContent: document.htmlContent,
        markdownContent: document.markdownContent,
        uploadedAt: document.originalDocumentId?.uploadDate || document.processedAt,
        processedAt: document.processedAt,
        metadata: document.processingMetadata,
        status: document.status
      }
    });
  } catch (error) {
    console.error('Get document error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Error fetching document', 
      error: error.message 
    });
  }
};

// Delete document and all its versions
export const deleteDocument = async (req, res) => {
  try {
    console.log('Delete request for document:', req.params.id);
    
    // Find the processed document first (this is what we get from the frontend)
    const processedDocument = await ProcessedDocument.findById(req.params.id);

    if (!processedDocument) {
      return res.status(404).json({ 
        success: false,
        message: 'Document not found' 
      });
    }

    const originalDocumentId = processedDocument.originalDocumentId;
    console.log('Original document ID:', originalDocumentId);

    // Find the original document
    const originalDocument = await Document.findById(originalDocumentId);

    // Delete physical files
    const filesToDelete = [];
    
    // Add original PDF file path
    if (originalDocument && originalDocument.filePath) {
      filesToDelete.push(originalDocument.filePath);
    }

    // Add processed HTML and Markdown files
    if (processedDocument.htmlFilePath) {
      filesToDelete.push(processedDocument.htmlFilePath);
    }
    if (processedDocument.markdownFilePath) {
      filesToDelete.push(processedDocument.markdownFilePath);
    }

    // Delete physical files from filesystem
    for (const filePath of filesToDelete) {
      try {
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
          console.log('Deleted file:', filePath);
        }
      } catch (err) {
        console.error('Error deleting file:', filePath, err);
      }
    }

    // Delete from all database collections
    // 1. Delete all document chunks
    const chunksDeleted = await DocumentChunk.deleteMany({ 
      originalDocumentId: originalDocumentId 
    });
    console.log('Deleted chunks:', chunksDeleted.deletedCount);

    // 2. Delete processed document
    await ProcessedDocument.findByIdAndDelete(req.params.id);
    console.log('Deleted processed document');

    // 3. Delete original document
    if (originalDocument) {
      await Document.findByIdAndDelete(originalDocumentId);
      console.log('Deleted original document');
    }

    res.json({ 
      success: true,
      message: 'Document and all its versions deleted successfully',
      deletedItems: {
        files: filesToDelete.length,
        chunks: chunksDeleted.deletedCount,
        processedDocument: 1,
        originalDocument: originalDocument ? 1 : 0
      }
    });
  } catch (error) {
    console.error('Delete document error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Error deleting document', 
      error: error.message 
    });
  }
};

// Download document
export const downloadDocument = async (req, res) => {
  try {
    const document = await Document.findById(req.params.id);

    if (!document) {
      return res.status(404).json({ message: 'Document not found' });
    }

    if (!fs.existsSync(document.filePath)) {
      return res.status(404).json({ message: 'File not found on server' });
    }

    res.download(document.filePath, document.fileName);
  } catch (error) {
    console.error('Download document error:', error);
    res.status(500).json({ message: 'Error downloading document', error: error.message });
  }
};
