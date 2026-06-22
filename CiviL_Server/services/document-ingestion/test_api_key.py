"""
Test OpenAI API key validity
"""
import os
from pathlib import Path
from dotenv import load_dotenv
from openai import OpenAI

# Load .env
env_path = Path(__file__).parent.parent.parent / '.env'
load_dotenv(env_path)

api_key = os.getenv('OPENAI_API_KEY')

if not api_key:
    print("❌ OPENAI_API_KEY not found in .env")
    exit(1)

print(f"Testing API key: {api_key[:10]}...{api_key[-4:]}")
print(f"Key length: {len(api_key)}")

try:
    # Initialize OpenAI client
    client = OpenAI(api_key=api_key)
    
    print("\n✓ OpenAI client initialized")
    
    # Test with a simple embedding call
    print("\nTesting embedding API call...")
    response = client.embeddings.create(
        model="text-embedding-3-large",
        input="This is a test."
    )
    
    print(f"✅ API call successful!")
    print(f"   Embedding dimensions: {len(response.data[0].embedding)}")
    print(f"   Model: {response.model}")
    
except Exception as e:
    print(f"\n❌ API call failed!")
    print(f"   Error: {str(e)}")
    print(f"\nPossible issues:")
    print("   1. Invalid API key")
    print("   2. API key doesn't have access to embeddings")
    print("   3. Insufficient credits")
    print("   4. Network/proxy issues")
    print("\nVerify your key at: https://platform.openai.com/api-keys")
