"""
Test if .env file is being read correctly
"""
import os
from pathlib import Path
from dotenv import load_dotenv

# Try to load from parent directory
env_path = Path(__file__).parent.parent.parent / '.env'
print(f"Looking for .env at: {env_path}")
print(f"File exists: {env_path.exists()}")

if env_path.exists():
    load_dotenv(env_path)
    print("\n.env file loaded")
else:
    print("\n.env file NOT FOUND")

# Check what was loaded
api_key = os.getenv('OPENAI_API_KEY')

if api_key:
    # Mask the key for security
    if len(api_key) > 15:
        masked = api_key[:10] + "..." + api_key[-8:]
    else:
        masked = "***"
    print(f"\nOPENAI_API_KEY found: {masked}")
    print(f"Key length: {len(api_key)} characters")
    print(f"Starts with: {api_key[:7]}")
    print(f"Ends with: {api_key[-4:]}")
else:
    print("\n❌ OPENAI_API_KEY NOT FOUND")
    print("\nEnvironment variables found:")
    for key, value in os.environ.items():
        if 'OPENAI' in key.upper():
            print(f"  {key}: {value[:10]}...")

# Check MongoDB URI too
mongo_uri = os.getenv('MONGODB_URI')
if mongo_uri:
    print(f"\n✓ MONGODB_URI found")
else:
    print(f"\n❌ MONGODB_URI not found")

db_name = os.getenv('DB_NAME')
if db_name:
    print(f"✓ DB_NAME: {db_name}")
else:
    print(f"⚠ DB_NAME not found (will use default)")
