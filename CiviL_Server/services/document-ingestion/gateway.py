"""
Python Gateway Service
Exposes the document ingestion pipeline as a callable service for Node.js
"""
import sys
import json
import os
from pathlib import Path

# Add current directory to path
sys.path.append(str(Path(__file__).parent))

from ingestion_pipeline import DocumentIngestionPipeline
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

def process_document_request(request_json: str) -> str:
    """
    Process a document ingestion request
    
    Args:
        request_json: JSON string with request parameters
        
    Returns:
        JSON string with results
    """
    try:
        # Parse request
        request = json.loads(request_json)
        
        document_id = request.get('documentId')
        pdf_path = request.get('pdfPath')
        category = request.get('category')
        admin_id = request.get('adminId')
        
        # Validate required fields
        if not all([document_id, pdf_path, category]):
            return json.dumps({
                'success': False,
                'error': 'Missing required fields: documentId, pdfPath, category'
            })
        
        # Get API key
        api_key = os.getenv('OPENAI_API_KEY')
        if not api_key:
            return json.dumps({
                'success': False,
                'error': 'OPENAI_API_KEY not configured'
            })
        
        # Initialize pipeline
        pipeline = DocumentIngestionPipeline(
            openai_api_key=api_key,
            mongodb_uri=os.getenv('MONGODB_URI', 'mongodb://localhost:27017/'),
            database_name='test'  # Use test database
        )
        
        # Process document
        result = pipeline.process_document(
            document_id=document_id,
            pdf_path=pdf_path,
            category=category,
            admin_id=admin_id
        )
        
        # Clean up
        pipeline.close()
        
        return json.dumps(result, default=str)
        
    except Exception as e:
        return json.dumps({
            'success': False,
            'error': str(e)
        })

if __name__ == "__main__":
    # Read JSON from stdin
    if len(sys.argv) > 1:
        # Command line argument
        request_json = sys.argv[1]
    else:
        # Read from stdin
        request_json = sys.stdin.read()
    
    # Process request
    result_json = process_document_request(request_json)
    
    # Write result to stdout
    print(result_json)
