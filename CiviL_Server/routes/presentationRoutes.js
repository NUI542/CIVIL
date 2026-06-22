import express from 'express';
import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

/**
 * Get presentation package for a document
 * GET /api/documents/:documentId/presentation
 */
router.get('/:documentId/presentation', async (req, res) => {
  try {
    const { documentId } = req.params;
    const category = req.query.category; // Optional category filter
    
    // Search for presentation package
    let packagePath;
    const baseDir = path.join(__dirname, '../services/presentation_packages');
    
    console.log('Looking for presentation package:', { documentId, category, baseDir });
    
    if (category) {
      // Search in specific category
      packagePath = path.join(baseDir, category, `${documentId}_presentation.json`);
      console.log('Checking path:', packagePath);
      
      try {
        await fs.access(packagePath);
        console.log('Found at:', packagePath);
      } catch (err) {
        console.log('Not found in category folder, searching root...');
        // Try root directory as fallback
        packagePath = path.join(baseDir, `${documentId}_presentation.json`);
        try {
          await fs.access(packagePath);
          console.log('Found at root:', packagePath);
        } catch (err2) {
          packagePath = null;
        }
      }
    } else {
      // Search across all categories
      const categories = ['acts', 'bills-tabled', 'bills-drafted', 'constitution', 'bills', 'regulations', 'case_law', 'general'];
      
      // First try root directory
      const rootPath = path.join(baseDir, `${documentId}_presentation.json`);
      try {
        await fs.access(rootPath);
        packagePath = rootPath;
        console.log('Found at root:', packagePath);
      } catch (err) {
        // Then search in category folders
        for (const cat of categories) {
          const testPath = path.join(baseDir, cat, `${documentId}_presentation.json`);
          try {
            await fs.access(testPath);
            packagePath = testPath;
            console.log('Found in category:', cat, testPath);
            break;
          } catch (err) {
            // File doesn't exist, continue searching
            continue;
          }
        }
      }
    }
    
    if (!packagePath) {
      console.error('Presentation package not found for:', documentId);
      return res.status(404).json({
        success: false,
        message: 'Presentation package not found',
        documentId: documentId,
        searchedIn: baseDir
      });
    }
    
    // Read and return package
    console.log('Reading package from:', packagePath);
    const packageData = await fs.readFile(packagePath, 'utf-8');
    const presentation = JSON.parse(packageData);
    
    res.json({
      success: true,
      data: presentation
    });
    
  } catch (error) {
    console.error('Error retrieving presentation:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve presentation package',
      error: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

/**
 * Get HTML content for a document
 * GET /api/documents/:documentId/html
 */
router.get('/:documentId/html', async (req, res) => {
  try {
    const { documentId } = req.params;
    const category = req.query.category;
    
    // Search for HTML file
    let htmlPath;
    const baseDir = path.join(__dirname, '../../processed_html');
    
    if (category) {
      htmlPath = path.join(baseDir, category, `${documentId}.html`);
    } else {
      // Search across all categories
      const categories = ['acts', 'bills', 'regulations', 'case_law', 'general'];
      
      for (const cat of categories) {
        const testPath = path.join(baseDir, cat, `${documentId}.html`);
        try {
          await fs.access(testPath);
          htmlPath = testPath;
          break;
        } catch (err) {
          continue;
        }
      }
    }
    
    if (!htmlPath) {
      return res.status(404).json({
        success: false,
        message: 'HTML file not found'
      });
    }
    
    // Read and return HTML
    const htmlContent = await fs.readFile(htmlPath, 'utf-8');
    
    // Return as HTML
    res.setHeader('Content-Type', 'text/html');
    res.send(htmlContent);
    
  } catch (error) {
    console.error('Error retrieving HTML:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve HTML content',
      error: error.message
    });
  }
});

/**
 * Get enhanced markdown for a document
 * GET /api/documents/:documentId/enhanced-markdown
 */
router.get('/:documentId/enhanced-markdown', async (req, res) => {
  try {
    const { documentId } = req.params;
    const category = req.query.category;
    
    // Search for enhanced markdown
    let markdownPath;
    const baseDir = path.join(__dirname, '../../presentation_packages/enhanced_markdown');
    
    if (category) {
      markdownPath = path.join(baseDir, category, `${documentId}_enhanced.md`);
    } else {
      // Search across all categories
      const categories = ['acts', 'bills', 'regulations', 'case_law', 'general'];
      
      for (const cat of categories) {
        const testPath = path.join(baseDir, cat, `${documentId}_enhanced.md`);
        try {
          await fs.access(testPath);
          markdownPath = testPath;
          break;
        } catch (err) {
          continue;
        }
      }
    }
    
    if (!markdownPath) {
      return res.status(404).json({
        success: false,
        message: 'Enhanced markdown not found'
      });
    }
    
    // Read and return markdown
    const markdownContent = await fs.readFile(markdownPath, 'utf-8');
    
    res.json({
      success: true,
      data: {
        documentId,
        content: markdownContent
      }
    });
    
  } catch (error) {
    console.error('Error retrieving enhanced markdown:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve enhanced markdown',
      error: error.message
    });
  }
});

/**
 * Get list of all presentation packages
 * GET /api/documents/presentations/index
 */
router.get('/presentations/index', async (req, res) => {
  try {
    const indexPath = path.join(__dirname, '../../presentation_packages/index.json');
    
    // Check if index exists
    try {
      await fs.access(indexPath);
    } catch (err) {
      return res.json({
        success: true,
        data: {
          total_documents: 0,
          documents: []
        }
      });
    }
    
    // Read and return index
    const indexData = await fs.readFile(indexPath, 'utf-8');
    const index = JSON.parse(indexData);
    
    res.json({
      success: true,
      data: index
    });
    
  } catch (error) {
    console.error('Error retrieving index:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve presentation index',
      error: error.message
    });
  }
});

export default router;
