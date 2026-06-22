"""
Setup script for document ingestion pipeline
Run this once to install dependencies and download spaCy model
"""
import subprocess
import sys

def install_requirements():
    """Install Python packages from requirements.txt"""
    print("Installing Python packages...")
    subprocess.check_call([sys.executable, "-m", "pip", "install", "-r", "requirements.txt"])
    print("✓ Packages installed successfully")

def download_spacy_model():
    """Download spaCy English model"""
    print("\nDownloading spaCy English model...")
    subprocess.check_call([sys.executable, "-m", "spacy", "download", "en_core_web_sm"])
    print("✓ spaCy model downloaded successfully")

def check_tesseract():
    """Check if Tesseract is installed"""
    print("\nChecking Tesseract OCR installation...")
    try:
        result = subprocess.run(["tesseract", "--version"], capture_output=True, text=True)
        if result.returncode == 0:
            print("✓ Tesseract is installed")
            print(result.stdout.split('\n')[0])
        else:
            print("⚠ Tesseract not found. Please install:")
            print("  Windows: Download from https://github.com/UB-Mannheim/tesseract/wiki")
            print("  Add to PATH: C:\\Program Files\\Tesseract-OCR")
    except FileNotFoundError:
        print("⚠ Tesseract not found. Please install:")
        print("  Windows: Download from https://github.com/UB-Mannheim/tesseract/wiki")
        print("  Add to PATH: C:\\Program Files\\Tesseract-OCR")

if __name__ == "__main__":
    print("=== Document Ingestion Pipeline Setup ===\n")
    
    try:
        install_requirements()
        download_spacy_model()
        check_tesseract()
        
        print("\n=== Setup Complete! ===")
        print("\nNext steps:")
        print("1. If Tesseract is not installed, download and install it")
        print("2. Add your OPENAI_API_KEY to .env file")
        print("3. Run the ingestion pipeline")
        
    except Exception as e:
        print(f"\n❌ Setup failed: {str(e)}")
        sys.exit(1)
