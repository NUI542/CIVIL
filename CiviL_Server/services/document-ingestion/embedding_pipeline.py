"""
Embedding and Chunking Pipeline
Uses LangChain for text splitting and OpenAI for embeddings
Stores chunks and embeddings in MongoDB
"""
import os
from typing import List, Dict
from langchain.text_splitter import RecursiveCharacterTextSplitter
from openai import OpenAI
from pymongo import MongoClient
from bson.objectid import ObjectId
import logging
from datetime import datetime

logger = logging.getLogger(__name__)


class EmbeddingPipeline:
    """Generate embeddings and store in MongoDB"""
    
    def __init__(
        self,
        openai_api_key: str,
        mongodb_uri: str = "mongodb://localhost:27017/",
        database_name: str = "test",
        embedding_model: str = "text-embedding-3-large"
    ):
        """
        Initialize embedding pipeline
        
        Args:
            openai_api_key: OpenAI API key
            mongodb_uri: MongoDB connection string
            database_name: Database name
            embedding_model: OpenAI embedding model to use
        """
        # Initialize OpenAI client
        self.openai_client = OpenAI(api_key=openai_api_key)
        self.embedding_model = embedding_model
        
        # Initialize MongoDB
        self.mongo_client = MongoClient(mongodb_uri)
        self.db = self.mongo_client[database_name]
        self.chunks_collection = self.db['documentchunks']
        
        # Initialize text splitter
        self.text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=1000,  # Characters per chunk
            chunk_overlap=200,  # Overlap between chunks
            length_function=len,
            separators=["\n\n", "\n", ". ", " ", ""]
        )
    
    def chunk_text(self, text: str, metadata: Dict = None) -> List[Dict]:
        """
        Split text into semantic chunks
        
        Args:
            text: Markdown text to chunk
            metadata: Additional metadata to attach to chunks
            
        Returns:
            List of chunks with metadata
        """
        # Split text
        chunks = self.text_splitter.create_documents([text])
        
        # Add metadata to each chunk
        chunk_dicts = []
        for idx, chunk in enumerate(chunks):
            chunk_dict = {
                'chunk_index': idx,
                'content': chunk.page_content,
                'word_count': len(chunk.page_content.split()),
                'char_count': len(chunk.page_content),
                'metadata': metadata or {}
            }
            chunk_dicts.append(chunk_dict)
        
        logger.info(f"Created {len(chunk_dicts)} chunks from text")
        return chunk_dicts
    
    def generate_embeddings(self, texts: List[str]) -> List[List[float]]:
        """
        Generate embeddings for a list of texts
        
        Args:
            texts: List of text strings
            
        Returns:
            List of embedding vectors
        """
        try:
            # OpenAI embedding API call
            response = self.openai_client.embeddings.create(
                model=self.embedding_model,
                input=texts
            )
            
            # Extract embeddings
            embeddings = [item.embedding for item in response.data]
            
            logger.info(f"Generated {len(embeddings)} embeddings")
            return embeddings
            
        except Exception as e:
            logger.error(f"Embedding generation failed: {str(e)}")
            raise
    
    def store_chunks_with_embeddings(
        self,
        chunks: List[Dict],
        processed_document_id: str,
        original_document_id: str,
        batch_size: int = 100
    ) -> List[str]:
        """
        Generate embeddings for chunks and store in MongoDB
        
        Args:
            chunks: List of chunk dicts
            processed_document_id: ID of ProcessedDocument
            original_document_id: ID of original Document
            batch_size: Number of chunks to process at once
            
        Returns:
            List of inserted chunk IDs
        """
        inserted_ids = []
        
        # Process in batches to avoid API limits
        for i in range(0, len(chunks), batch_size):
            batch = chunks[i:i + batch_size]
            
            # Extract texts for embedding
            texts = [chunk['content'] for chunk in batch]
            
            # Generate embeddings
            embeddings = self.generate_embeddings(texts)
            
            # Prepare documents for MongoDB
            documents_to_insert = []
            for chunk, embedding in zip(batch, embeddings):
                doc = {
                    'processedDocumentId': ObjectId(processed_document_id),
                    'originalDocumentId': ObjectId(original_document_id),
                    'chunkIndex': chunk['chunk_index'],
                    'content': chunk['content'],
                    'embedding': embedding,
                    'metadata': {
                        'category': chunk['metadata'].get('category'),
                        'fileName': chunk['metadata'].get('fileName'),
                        'pageNumbers': chunk['metadata'].get('pageNumbers', []),
                        'headings': chunk['metadata'].get('headings', []),
                        'wordCount': chunk['word_count'],
                        'charCount': chunk['char_count'],
                    },
                    'createdAt': datetime.utcnow()
                }
                documents_to_insert.append(doc)
            
            # Insert batch
            result = self.chunks_collection.insert_many(documents_to_insert)
            inserted_ids.extend([str(id) for id in result.inserted_ids])
            
            logger.info(f"Inserted batch {i//batch_size + 1}: {len(documents_to_insert)} chunks")
        
        logger.info(f"Total chunks stored: {len(inserted_ids)}")
        return inserted_ids
    
    def process_document(
        self,
        markdown_text: str,
        processed_document_id: str,
        original_document_id: str,
        metadata: Dict
    ) -> Dict:
        """
        Complete pipeline: chunk text, generate embeddings, store in MongoDB
        
        Args:
            markdown_text: Cleaned Markdown text
            processed_document_id: ID of ProcessedDocument
            original_document_id: ID of original Document
            metadata: Document metadata
            
        Returns:
            Dict with processing results
        """
        start_time = datetime.utcnow()
        
        try:
            # Step 1: Chunk the text
            chunks = self.chunk_text(markdown_text, metadata)
            
            # Step 2: Generate embeddings and store
            chunk_ids = self.store_chunks_with_embeddings(
                chunks,
                processed_document_id,
                original_document_id
            )
            
            duration = (datetime.utcnow() - start_time).total_seconds()
            
            return {
                'success': True,
                'chunks_created': len(chunk_ids),
                'chunk_ids': chunk_ids,
                'duration_seconds': duration
            }
            
        except Exception as e:
            logger.error(f"Document processing failed: {str(e)}")
            return {
                'success': False,
                'error': str(e),
                'duration_seconds': (datetime.utcnow() - start_time).total_seconds()
            }
    
    def search_similar_chunks(
        self,
        query: str,
        top_k: int = 5,
        category_filter: str = None
    ) -> List[Dict]:
        """
        Search for similar chunks using vector similarity
        
        Args:
            query: Search query
            top_k: Number of results to return
            category_filter: Optional category to filter by
            
        Returns:
            List of similar chunks with scores
        """
        # Generate query embedding
        query_embedding = self.generate_embeddings([query])[0]
        
        # Build MongoDB aggregation pipeline
        pipeline = []
        
        # Filter by category if specified
        if category_filter:
            pipeline.append({
                '$match': {'metadata.category': category_filter}
            })
        
        # Vector similarity search (requires MongoDB Atlas or MongoDB 6.0+ with vector search)
        # Note: This is a simplified version. Production would use MongoDB Atlas Vector Search
        
        # For now, fetch all chunks and compute similarity in Python
        # In production, use MongoDB Atlas Vector Search or a dedicated vector DB
        chunks = list(self.chunks_collection.find(
            {'metadata.category': category_filter} if category_filter else {}
        ).limit(1000))
        
        # Compute cosine similarity
        from numpy import dot
        from numpy.linalg import norm
        
        results = []
        for chunk in chunks:
            chunk_embedding = chunk['embedding']
            similarity = dot(query_embedding, chunk_embedding) / (
                norm(query_embedding) * norm(chunk_embedding)
            )
            
            results.append({
                'chunk_id': str(chunk['_id']),
                'content': chunk['content'],
                'similarity': float(similarity),
                'metadata': chunk['metadata']
            })
        
        # Sort by similarity and return top_k
        results.sort(key=lambda x: x['similarity'], reverse=True)
        return results[:top_k]
    
    def close(self):
        """Close MongoDB connection"""
        self.mongo_client.close()


if __name__ == "__main__":
    # Test the pipeline
    import os
    from dotenv import load_dotenv
    
    load_dotenv()
    
    api_key = os.getenv('OPENAI_API_KEY')
    if not api_key:
        print("Error: OPENAI_API_KEY not found in environment")
        exit(1)
    
    pipeline = EmbeddingPipeline(openai_api_key=api_key)
    
    # Test chunking
    sample_text = """
    # Sample Document
    
    This is a sample document for testing the embedding pipeline.
    
    ## Section 1
    
    This section contains important information about the topic.
    
    ## Section 2
    
    This section provides additional details and context.
    """
    
    chunks = pipeline.chunk_text(sample_text, {'category': 'test', 'fileName': 'sample.md'})
    print(f"Created {len(chunks)} chunks")
    for i, chunk in enumerate(chunks):
        print(f"\nChunk {i + 1}:")
        print(chunk['content'][:100] + "...")
    
    pipeline.close()
