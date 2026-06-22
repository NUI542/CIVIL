"""Test filename cleaning function"""
import re
import os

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

# Test cases
test_files = [
    'Age of Majority Act-1762689246360-829039794.pdf',
    'Advocates Act-1762688181976-960289630.pdf',
    'Constitution of Kenya-1234567890-9876543210.pdf',
    'Normal File.pdf',
    'File-with-dash.pdf'
]

print('Filename Cleaning Test:')
print('=' * 80)
for f in test_files:
    cleaned = clean_filename(f)
    status = '✅' if cleaned != f else '➡️'
    print(f'{status} Original: {f}')
    print(f'   Cleaned:  {cleaned}')
    print()
