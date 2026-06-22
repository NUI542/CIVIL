"""
Find all .env files and check for OPENAI_API_KEY in system environment
"""
import os
from pathlib import Path

print("=== Searching for .env files ===\n")

# Check current directory and parent directories
current = Path(__file__).resolve()
for parent in [current.parent, current.parent.parent, current.parent.parent.parent]:
    env_file = parent / '.env'
    if env_file.exists():
        print(f"✓ Found: {env_file}")
        # Read and check for OPENAI_API_KEY
        with open(env_file, 'r') as f:
            lines = f.readlines()
            for i, line in enumerate(lines, 1):
                if 'OPENAI_API_KEY' in line and not line.strip().startswith('#'):
                    # Mask the key
                    if '=' in line:
                        key = line.split('=', 1)[1].strip()
                        if len(key) > 15:
                            masked = key[:10] + "..." + key[-4:]
                        else:
                            masked = "***"
                        print(f"  Line {i}: OPENAI_API_KEY={masked}")
    else:
        print(f"✗ Not found: {env_file}")

print("\n=== System Environment Variables ===\n")

# Check if OPENAI_API_KEY is in system environment
system_key = os.environ.get('OPENAI_API_KEY')
if system_key:
    masked = system_key[:10] + "..." + system_key[-4:]
    print(f"⚠ OPENAI_API_KEY found in SYSTEM environment!")
    print(f"  Value: {masked}")
    print(f"  Length: {len(system_key)}")
    print("\nThis will OVERRIDE the .env file!")
    print("To remove it, run in PowerShell:")
    print('  [System.Environment]::SetEnvironmentVariable("OPENAI_API_KEY", $null, "User")')
else:
    print("✓ No OPENAI_API_KEY in system environment")

print("\n=== Load Order Test ===\n")

from dotenv import load_dotenv

# Load from the correct location
env_path = Path(__file__).parent.parent.parent / '.env'
print(f"Loading from: {env_path}")
load_dotenv(env_path, override=True)

loaded_key = os.getenv('OPENAI_API_KEY')
if loaded_key:
    masked = loaded_key[:10] + "..." + loaded_key[-4:]
    print(f"After load_dotenv: {masked}")
    print(f"Length: {len(loaded_key)}")
else:
    print("❌ Key not loaded")
