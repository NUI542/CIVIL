"""
Quick test script to verify pipeline components
"""
import sys
from pathlib import Path

print("="*60)
print("Document Ingestion Pipeline - Component Check")
print("="*60)

# Test 1: Python version
print("\n1. Python Version:")
print(f"   {sys.version}")
if sys.version_info >= (3, 8):
    print("   ✓ Python 3.8+ detected")
else:
    print("   ✗ Python 3.8+ required")

# Test 2: Required packages
print("\n2. Required Packages:")
packages = {
    'fitz': 'PyMuPDF',
    'pytesseract': 'pytesseract',
    'PIL': 'Pillow',
    'spacy': 'spacy',
    'langchain': 'langchain',
    'openai': 'openai',
    'pymongo': 'pymongo'
}

missing = []
for module, name in packages.items():
    try:
        __import__(module)
        print(f"   ✓ {name}")
    except ImportError:
        print(f"   ✗ {name} - MISSING")
        missing.append(name)

# Test 3: spaCy model
print("\n3. spaCy Model:")
try:
    import spacy
    nlp = spacy.load("en_core_web_sm")
    print("   ✓ en_core_web_sm loaded")
except:
    print("   ✗ en_core_web_sm - MISSING")
    print("   Install with: python -m spacy download en_core_web_sm")

# Test 4: Tesseract
print("\n4. Tesseract OCR:")
try:
    import pytesseract
    version = pytesseract.get_tesseract_version()
    print(f"   ✓ Tesseract {version} detected")
except:
    print("   ✗ Tesseract not found")
    print("   Install from: https://github.com/UB-Mannheim/tesseract/wiki")

# Test 5: Environment variables
print("\n5. Environment Variables:")
try:
    from dotenv import load_dotenv
    import os
    
    # Try to load from parent directory
    env_path = Path(__file__).parent.parent.parent / '.env'
    load_dotenv(env_path)
    
    if os.getenv('OPENAI_API_KEY'):
        key = os.getenv('OPENAI_API_KEY')
        masked = key[:7] + "..." + key[-4:] if len(key) > 11 else "***"
        print(f"   ✓ OPENAI_API_KEY: {masked}")
    else:
        print("   ✗ OPENAI_API_KEY not found in .env")
    
    if os.getenv('MONGODB_URI'):
        print("   ✓ MONGODB_URI configured")
    else:
        print("   ⚠ MONGODB_URI not found (will use default)")
except Exception as e:
    print(f"   ✗ Error loading .env: {e}")

# Summary
print("\n" + "="*60)
if missing:
    print("❌ SETUP INCOMPLETE")
    print(f"\nMissing packages: {', '.join(missing)}")
    print("\nRun: pip install -r requirements.txt")
else:
    print("✅ ALL COMPONENTS READY")
    print("\nYou can now:")
    print("  1. Upload documents via Admin Dashboard")
    print("  2. Pipeline will process automatically")
    print("  3. Check MongoDB for results")

print("="*60)
