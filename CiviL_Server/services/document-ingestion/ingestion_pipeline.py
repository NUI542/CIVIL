"""
Main Document Ingestion Pipeline
Orchestrates all stages: extraction, OCR, cleaning, and embedding
"""
import os
import sys
import re
from pathlib import Path
from datetime import datetime
from typing import Dict
import logging

# Add parent directory to path for imports
sys.path.append(str(Path(__file__).parent))

from pdf_extractor import PDFExtractor
from ocr_processor import OCRProcessor
from text_cleaner import TextCleaner
from html_extractor import HTMLExtractor
from html_to_markdown import HTMLToMarkdown
from embedding_pipeline import EmbeddingPipeline
from presentation_preparer import PresentationPreparer
from pymongo import MongoClient
from bson.objectid import ObjectId

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


def clean_filename(filename: str) -> str:
    """
    Remove timestamp and random number suffix from filename
    Example: 'Age of Majority Act-1762689246360-829039794.pdf' -> 'Age of Majority Act.pdf'
    """
    # Remove extension first
    name_without_ext = os.path.splitext(filename)[0]
    
    # Remove timestamp pattern: -NUMBERS-NUMBERS at the end
    # Pattern matches: hyphen, digits, hyphen, digits at the end of string
    cleaned_name = re.sub(r'-\d+-\d+$', '', name_without_ext)
    
    # Add extension back
    ext = os.path.splitext(filename)[1]
    return cleaned_name + ext


class DocumentIngestionPipeline:
    """Main orchestrator for document ingestion"""
    
    def __init__(
        self,
        openai_api_key: str,
        mongodb_uri: str = "mongodb://localhost:27017/",
        database_name: str = "test",
        markdown_output_dir: str = None,
        enable_post_processing: bool = True,
        ui_theme: str = "light"
    ):
        """
        Initialize the complete ingestion pipeline
        
        Args:
            openai_api_key: OpenAI API key for embeddings
            mongodb_uri: MongoDB connection string
            database_name: Database name
            markdown_output_dir: Directory to save .md files
            enable_post_processing: Enable HTML conversion and presentation prep
            ui_theme: UI theme for HTML output (light/dark)
        """
        self.openai_api_key = openai_api_key
        self.enable_post_processing = enable_post_processing
        
        # Initialize components
        self.ocr_processor = OCRProcessor()
        self.text_cleaner = TextCleaner()
        self.html_extractor = HTMLExtractor()
        self.html_to_markdown = HTMLToMarkdown()
        self.embedding_pipeline = EmbeddingPipeline(
            openai_api_key=openai_api_key,
            mongodb_uri=mongodb_uri,
            database_name=database_name
        )
        
        # Initialize post-processing components if enabled
        if enable_post_processing:
            self.presentation_preparer = PresentationPreparer(
                output_dir=os.path.join(
                    os.path.dirname(os.path.dirname(__file__)),
                    'presentation_packages'
                )
            )
            logger.info(f"Post-processing enabled")
        
        # MongoDB setup
        self.mongo_client = MongoClient(mongodb_uri)
        self.db = self.mongo_client[database_name]
        self.processed_docs_collection = self.db['processeddocuments']
        self.documents_collection = self.db['documents']
        
        # Markdown output directory
        self.markdown_output_dir = markdown_output_dir or os.path.join(
            os.path.dirname(os.path.dirname(__file__)),
            'processed_documents'
        )
        os.makedirs(self.markdown_output_dir, exist_ok=True)
    
    def process_document(
        self,
        document_id: str,
        pdf_path: str,
        category: str,
        admin_id: str = None
    ) -> Dict:
        """
        Complete pipeline to process a document
        
        Args:
            document_id: MongoDB ObjectId of the original document
            pdf_path: Path to the PDF file
            category: Document category
            admin_id: Admin who uploaded the document
            
        Returns:
            Dict with processing results
        """
        start_time = datetime.utcnow()
        logger.info(f"Starting ingestion for document {document_id}")
        
        # Create ProcessedDocument record
        processed_doc = self._create_processed_document_record(
            document_id,
            pdf_path,
            category,
            admin_id
        )
        processed_doc_id = str(processed_doc['_id'])
        
        try:
            # Stage 1: Extract text from PDF
            logger.info("Stage 1: PDF text extraction")
            extracted_data = self._extract_pdf_text(pdf_path)
            
            # Stage 2: Clean and structure text
            logger.info("Stage 2: Text cleaning and structuring")
            cleaned_data = self._clean_and_structure(extracted_data)
            
            # Stage 3: Convert to HTML first (rich text format)
            logger.info("Stage 3: Converting to HTML")
            
            # Clean filename to remove timestamp suffix
            original_filename = os.path.basename(pdf_path)
            clean_name = clean_filename(original_filename)
            
            html_content = self._convert_to_html(
                cleaned_data,
                {
                    'title': clean_name.replace('.pdf', ''),
                    'fileName': clean_name,
                    'category': category,
                    'doc_type': 'legal',
                    'source': 'Official Kenya Government',
                    'processedAt': datetime.utcnow().isoformat()
                }
            )
            
            # Stage 4: Save HTML file
            logger.info("Stage 4: Saving HTML file")
            html_path = self._save_html(
                html_content,
                document_id,
                category
            )
            
            # Stage 5: Convert HTML to Markdown (for LLM referencing)
            logger.info("Stage 5: Converting HTML to Markdown")
            markdown_text = self._html_to_markdown(
                html_content,
                {
                    'title': clean_name.replace('.pdf', ''),
                    'category': category,
                    'doc_type': 'legal'
                }
            )
            
            # Stage 6: Save Markdown file
            logger.info("Stage 6: Saving Markdown file")
            markdown_path = self._save_markdown(
                markdown_text,
                document_id,
                category
            )
            
            # Stage 7: Generate embeddings and store chunks (using Markdown)
            logger.info("Stage 7: Generating embeddings and chunking")
            embedding_result = self.embedding_pipeline.process_document(
                markdown_text,
                processed_doc_id,
                document_id,
                {
                    'category': category,
                    'fileName': clean_name
                }
            )
            
            # Stage 8: Post-processing (optional - enhance HTML for presentation)
            presentation_package = None
            
            if self.enable_post_processing:
                logger.info("Stage 8: Post-processing for presentation")
                try:
                    # Prepare metadata for presentation
                    doc_metadata = {
                        'title': clean_name.replace('.pdf', ''),
                        'category': category,
                        'doc_type': 'legal',
                        'source': 'Official Kenya Government',
                        'file_path': pdf_path,
                        'page_count': extracted_data['metadata'].get('total_pages', 0)
                    }
                    
                    # Prepare presentation package from HTML
                    presentation_package = self.presentation_preparer.prepare_for_react(
                        html_content,
                        doc_metadata,
                        document_id
                    )
                    
                    # Save presentation package
                    package_path = self.presentation_preparer.save_presentation_package(
                        presentation_package,
                        category=category
                    )
                    
                    logger.info(f"Post-processing complete. Package: {package_path}")
                    
                except Exception as pp_error:
                    logger.warning(f"Post-processing failed (non-critical): {str(pp_error)}")
            
            # Calculate duration
            duration = (datetime.utcnow() - start_time).total_seconds()
            
            # Update ProcessedDocument with results
            update_data = {
                'status': 'completed',
                'htmlContent': html_content,
                'htmlFilePath': html_path,
                'markdownContent': markdown_text,
                'markdownFilePath': markdown_path,
                'processingMetadata': {
                    **extracted_data['metadata'],
                    'processingDuration': duration,
                    'detectedHeadings': len(cleaned_data.get('headings', [])),
                    'wordCount': len(markdown_text.split()),
                }
            }
            
            if presentation_package:
                update_data['presentationReady'] = True
            
            self._update_processed_document(processed_doc_id, update_data)
            
            logger.info(f"Document {document_id} processed successfully in {duration:.2f}s")
            
            result = {
                'success': True,
                'processedDocumentId': processed_doc_id,
                'htmlPath': html_path,
                'markdownPath': markdown_path,
                'chunksCreated': embedding_result.get('chunks_created', 0),
                'duration': duration,
                'metadata': extracted_data['metadata']
            }
            
            if presentation_package:
                result['presentationPackage'] = presentation_package
            
            return result
            
        except Exception as e:
            logger.error(f"Processing failed for document {document_id}: {str(e)}", exc_info=True)
            
            # Update ProcessedDocument with error
            self._update_processed_document(
                processed_doc_id,
                {
                    'status': 'failed',
                    'errorMessage': str(e)
                }
            )
            
            return {
                'success': False,
                'error': str(e),
                'processedDocumentId': processed_doc_id
            }
    
    def _extract_pdf_text(self, pdf_path: str) -> Dict:
        """Extract text from PDF based on type"""
        with PDFExtractor(pdf_path) as extractor:
            # Detect PDF type
            pdf_type, metadata = extractor.detect_pdf_type()
            logger.info(f"PDF type detected: {pdf_type}")
            
            all_text = []
            all_headings = []
            all_blocks = []  # Store block-level structure
            
            if pdf_type == 'text-based':
                # Extract text directly with block structure
                pages_data = extractor.extract_text_based()
                for page_data in pages_data:
                    all_text.append(page_data['text'])
                    all_headings.extend(page_data.get('headings', []))
                    # Preserve block structure for HTML conversion
                    all_blocks.extend(page_data.get('blocks', []))
            
            elif pdf_type == 'image-based':
                # Use OCR for all pages
                logger.info("Processing image-based PDF with OCR")
                for page_num in range(extractor.total_pages):
                    image_bytes = extractor.get_page_image(page_num)
                    ocr_result = self.ocr_processor.process_image_bytes(image_bytes)
                    
                    if ocr_result['success']:
                        page_text = self.ocr_processor.reconstruct_page_text(
                            ocr_result,
                            page_num + 1
                        )
                        all_text.append(page_text)
            
            else:  # mixed
                # Combine both approaches
                logger.info("Processing mixed PDF")
                for page_detail in metadata['page_details']:
                    page_num = page_detail['page_number'] - 1
                    
                    if page_detail['type'] == 'text':
                        # Extract text
                        text = extractor.extract_page_text_only(page_num)
                        all_text.append(text)
                    else:
                        # Use OCR
                        image_bytes = extractor.get_page_image(page_num)
                        ocr_result = self.ocr_processor.process_image_bytes(image_bytes)
                        
                        if ocr_result['success']:
                            page_text = self.ocr_processor.reconstruct_page_text(
                                ocr_result,
                                page_num + 1
                            )
                            all_text.append(page_text)
            
            combined_text = '\n\n'.join(all_text)
            
            return {
                'text': combined_text,
                'headings': all_headings,
                'blocks': all_blocks,  # Include block structure
                'metadata': metadata
            }
    
    def _clean_and_structure(self, extracted_data: Dict) -> Dict:
        """Clean and structure extracted text"""
        # Clean text
        cleaned_text = self.text_cleaner.clean_text(extracted_data['text'])
        
        # Detect headings
        headings = self.text_cleaner.detect_headings(
            cleaned_text,
            extracted_data.get('headings', [])
        )
        
        # Segment paragraphs
        paragraphs = self.text_cleaner.segment_paragraphs(cleaned_text)
        
        return {
            'text': cleaned_text,
            'headings': headings,
            'paragraphs': paragraphs,
            'blocks': extracted_data.get('blocks', [])  # Pass through block structure
        }
    
    def _convert_to_html(self, cleaned_data: Dict, metadata: Dict) -> str:
        """Convert cleaned text to HTML format"""
        html = self.html_extractor.convert_to_html(
            cleaned_data['text'],
            cleaned_data['headings'],
            metadata,
            blocks=cleaned_data.get('blocks')  # Pass block structure for better HTML
        )
        return html
    
    def _html_to_markdown(self, html_content: str, metadata: Dict) -> str:
        """Convert HTML to Markdown format for LLM referencing"""
        markdown = self.html_to_markdown.convert(
            html_content,
            metadata
        )
        return markdown
    
    def _convert_to_markdown(self, cleaned_data: Dict, metadata: Dict) -> str:
        """Convert to Markdown format"""
        markdown = self.text_cleaner.convert_to_markdown(
            cleaned_data['text'],
            cleaned_data['headings'],
            metadata
        )
        return markdown
    
    def _save_markdown(self, markdown_text: str, document_id: str, category: str) -> str:
        """Save Markdown to file"""
        # Create category subdirectory
        category_dir = os.path.join(self.markdown_output_dir, category)
        os.makedirs(category_dir, exist_ok=True)
        
        # Generate filename
        filename = f"{document_id}.md"
        filepath = os.path.join(category_dir, filename)
        
        # Write file
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(markdown_text)
        
        logger.info(f"Markdown saved to: {filepath}")
        return filepath
    
    def _save_html(self, html_content: str, document_id: str, category: str) -> str:
        """Save HTML to file"""
        # Create HTML output directory
        html_output_dir = os.path.join(
            os.path.dirname(os.path.dirname(__file__)),
            'processed_html',
            category
        )
        os.makedirs(html_output_dir, exist_ok=True)
        
        # Generate filename
        filename = f"{document_id}.html"
        filepath = os.path.join(html_output_dir, filename)
        
        # Write file
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(html_content)
        
        logger.info(f"HTML saved to: {filepath}")
        return filepath
    
    def _create_processed_document_record(
        self,
        document_id: str,
        pdf_path: str,
        category: str,
        admin_id: str = None
    ) -> Dict:
        """Create initial ProcessedDocument record"""
        doc = {
            'originalDocumentId': ObjectId(document_id),
            'fileName': os.path.basename(pdf_path),
            'category': category,
            'status': 'processing',
            'processedBy': ObjectId(admin_id) if admin_id else None,
            'processedAt': datetime.utcnow()
        }
        
        result = self.processed_docs_collection.insert_one(doc)
        doc['_id'] = result.inserted_id
        
        return doc
    
    def _update_processed_document(self, processed_doc_id: str, updates: Dict):
        """Update ProcessedDocument record"""
        self.processed_docs_collection.update_one(
            {'_id': ObjectId(processed_doc_id)},
            {'$set': updates}
        )
    
    def close(self):
        """Clean up resources"""
        self.embedding_pipeline.close()
        self.mongo_client.close()


if __name__ == "__main__":
    from dotenv import load_dotenv
    load_dotenv()
    
    # Get API key
    api_key = os.getenv('OPENAI_API_KEY')
    if not api_key:
        print("Error: OPENAI_API_KEY not found in .env file")
        sys.exit(1)
    
    # Initialize pipeline
    pipeline = DocumentIngestionPipeline(openai_api_key=api_key)
    
    # Example usage
    # result = pipeline.process_document(
    #     document_id="507f1f77bcf86cd799439011",
    #     pdf_path="path/to/document.pdf",
    #     category="acts",
    #     admin_id="507f191e810c19729de860ea"
    # )
    # print(f"Processing result: {result}")
    
    pipeline.close()
