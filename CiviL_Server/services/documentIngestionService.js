import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Service to trigger Python document ingestion pipeline
 */
class DocumentIngestionService {
  constructor() {
    this.pythonScriptPath = path.join(
      __dirname,
      '..',
      'services',
      'document-ingestion',
      'gateway.py'
    );
  }

  /**
   * Process a document through the ingestion pipeline
   * 
   * @param {Object} options - Processing options
   * @param {string} options.documentId - MongoDB ObjectId of the document
   * @param {string} options.pdfPath - Absolute path to the PDF file
   * @param {string} options.category - Document category
   * @param {string} options.adminId - Admin who uploaded the document
   * @returns {Promise<Object>} Processing results
   */
  async processDocument({ documentId, pdfPath, category, adminId }) {
    return new Promise((resolve, reject) => {
      console.log('=== Starting Document Ingestion Pipeline ===');
      console.log('Document ID:', documentId);
      console.log('PDF Path:', pdfPath);
      console.log('Category:', category);
      console.log('Admin ID:', adminId);
      console.log('Python script path:', this.pythonScriptPath);

      // Prepare request data
      const requestData = JSON.stringify({
        documentId,
        pdfPath,
        category,
        adminId
      });

      console.log('Request data:', requestData);

      // Spawn Python process
      console.log('Spawning Python process...');
      const pythonProcess = spawn('python', [this.pythonScriptPath, requestData]);

      let stdout = '';
      let stderr = '';

      // Collect stdout
      pythonProcess.stdout.on('data', (data) => {
        const output = data.toString();
        stdout += output;
        console.log('[Python stdout]:', output);
      });

      // Collect stderr
      pythonProcess.stderr.on('data', (data) => {
        const error = data.toString();
        stderr += error;
        console.error('[Python stderr]:', error);
      });

      // Handle process completion
      pythonProcess.on('close', (code) => {
        console.log('Python process exited with code:', code);
        console.log('Full stdout:', stdout);
        console.log('Full stderr:', stderr);

        if (code !== 0) {
          console.error('❌ Python process failed with exit code:', code);
          console.error('stderr:', stderr);
          reject(new Error(`Ingestion pipeline failed with exit code ${code}: ${stderr}`));
          return;
        }

        try {
          // Parse JSON result
          console.log('Attempting to parse Python output...');
          const result = JSON.parse(stdout);
          console.log('Parsed result:', result);
          
          if (result.success) {
            console.log('✅ Document ingestion completed successfully');
            console.log('Processed Document ID:', result.processedDocumentId);
            console.log('Chunks created:', result.chunksCreated);
            console.log('Duration:', result.duration, 'seconds');
            resolve(result);
          } else {
            console.error('❌ Ingestion pipeline error:', result.error);
            reject(new Error(result.error));
          }
        } catch (error) {
          console.error('❌ Failed to parse Python output');
          console.error('Raw stdout:', stdout);
          console.error('Parse error:', error.message);
          reject(new Error(`Failed to parse ingestion pipeline output: ${error.message}`));
        }
      });

      // Handle process errors
      pythonProcess.on('error', (error) => {
        console.error('Failed to start Python process:', error);
        reject(new Error(`Failed to start ingestion pipeline: ${error.message}`));
      });
    });
  }

  /**
   * Process a document asynchronously (fire and forget)
   * Useful for background processing
   * 
   * @param {Object} options - Processing options
   */
  processDocumentAsync(options) {
    this.processDocument(options)
      .then((result) => {
        console.log('Background ingestion completed:', result.processedDocumentId);
      })
      .catch((error) => {
        console.error('Background ingestion failed:', error.message);
      });
  }
}

export default new DocumentIngestionService();
