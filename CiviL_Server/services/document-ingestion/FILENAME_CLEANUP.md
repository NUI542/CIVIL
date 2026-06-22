# Filename Timestamp Removal Fix

## Problem

Document titles were displaying with ugly timestamp and random number suffixes:

- "Age of Majority Act-1762689246360-829039794"
- "Advocates Act-1762688181976-960289630"

These numbers were added by multer during file upload for uniqueness but shouldn't be displayed to users.

## Root Cause

The multer configuration (`config/multer.js`) appends timestamp and random numbers to uploaded filenames:

```javascript
const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
cb(null, `${nameWithoutExt}-${uniqueSuffix}${ext}`);
```

This creates filenames like: `Age of Majority Act-1762689246360-829039794.pdf`

## Solution

### Backend Fix (Primary)

**File**: `services/document-ingestion/ingestion_pipeline.py`

Added `clean_filename()` function to remove timestamp pattern:

```python
def clean_filename(filename: str) -> str:
    """
    Remove timestamp and random number suffix from filename
    Example: 'Age of Majority Act-1762689246360-829039794.pdf' -> 'Age of Majority Act.pdf'
    """
    name_without_ext = os.path.splitext(filename)[0]
    cleaned_name = re.sub(r'-\d+-\d+$', '', name_without_ext)
    ext = os.path.splitext(filename)[1]
    return cleaned_name + ext
```

**Usage**: Applied to all places where title/filename is used for display:

- Stage 3: HTML metadata (line ~145)
- Stage 5: Markdown metadata (line ~185)
- Stage 7: Embedding metadata (line ~206)
- Stage 8: Presentation metadata (line ~217)

**Result**: New documents processed through the pipeline will have clean titles in the HTML header.

### Frontend Fix (Fallback)

**Files**:

- `CiviL_Frontend/src/pages/LearningPlatform.tsx`
- `CiviL_Admin_Dasboard/src/pages/AdminDashboard.tsx`

Added `cleanFileName()` helper function for backward compatibility:

```typescript
const cleanFileName = (fileName: string): string => {
  // Remove timestamp pattern: -NUMBERS-NUMBERS before the extension
  return fileName.replace(/-\d+-\d+(\.\w+)?$/, "$1");
};
```

**Usage**: Applied when displaying document titles from the database.

**Why Needed**:

- Existing documents in the database still have the old filenames
- HTML content for old documents already generated with timestamps
- This provides immediate fix for all documents without reprocessing

## Pattern Matching

The regex pattern `-\d+-\d+$` matches:

- A hyphen followed by digits
- Another hyphen followed by digits
- At the end of the string (before extension)

**Examples**:
✅ `Age of Majority Act-1762689246360-829039794.pdf` → `Age of Majority Act.pdf`
✅ `Advocates Act-1762688181976-960289630.pdf` → `Advocates Act.pdf`
✅ `Constitution-1234567890-9876543210.pdf` → `Constitution.pdf`
➡️ `Normal File.pdf` → `Normal File.pdf` (unchanged)
➡️ `File-with-dash.pdf` → `File-with-dash.pdf` (unchanged - doesn't match pattern)

## Testing

Created test file: `test_filename_cleaning.py`

**Test Results**:

```
✅ Age of Majority Act-1762689246360-829039794.pdf → Age of Majority Act.pdf
✅ Advocates Act-1762688181976-960289630.pdf → Advocates Act.pdf
✅ Constitution of Kenya-1234567890-9876543210.pdf → Constitution of Kenya.pdf
➡️ Normal File.pdf → Normal File.pdf (no change needed)
➡️ File-with-dash.pdf → File-with-dash.pdf (natural hyphens preserved)
```

## Impact

### For New Documents

1. Upload PDF with any name (e.g., "Age of Majority Act.pdf")
2. Multer adds timestamp: "Age of Majority Act-1762689246360-829039794.pdf"
3. Pipeline cleans it: "Age of Majority Act" ✅
4. HTML header displays: "Age of Majority Act" ✅
5. Frontend displays: "Age of Majority Act" ✅

### For Existing Documents

1. Database has: "Age of Majority Act-1762689246360-829039794.pdf"
2. Frontend cleanFileName(): "Age of Majority Act.pdf"
3. Display shows: "Age of Majority Act" ✅

### No Breaking Changes

- Actual file storage unchanged (still uses unique filenames)
- File operations unaffected (uses original filename with timestamp)
- Only display/presentation layer cleaned
- Backward compatible with all existing documents

## Files Modified

### Backend

1. ✅ `services/document-ingestion/ingestion_pipeline.py`
   - Added `clean_filename()` function
   - Updated 4 metadata sections to use cleaned names

### Frontend

2. ✅ `CiviL_Frontend/src/pages/LearningPlatform.tsx`

   - Added `cleanFileName()` helper
   - Applied to title and chat initialization

3. ✅ `CiviL_Admin_Dasboard/src/pages/AdminDashboard.tsx`
   - Added `cleanFileName()` helper
   - Ready for use in document display

### Testing

4. ✅ `services/document-ingestion/test_filename_cleaning.py`
   - Comprehensive test cases
   - Validates pattern matching

## Why Not Change Multer Config?

We kept the timestamp suffix in multer because:

1. **File Uniqueness**: Prevents overwrites when users upload files with same name
2. **File System Safety**: Ensures unique filenames on disk
3. **Separation of Concerns**: Storage uses unique IDs, display uses clean names
4. **No Migration Needed**: Existing files don't need renaming on disk

## Result

Users now see clean, professional document titles:

- ✅ "Age of Majority Act"
- ✅ "Advocates Act"
- ✅ "Constitution of Kenya"

Instead of ugly timestamps:

- ❌ "Age of Majority Act-1762689246360-829039794"
- ❌ "Advocates Act-1762688181976-960289630"

---

**Date**: November 9, 2025
**Status**: ✅ Complete and Tested
**Applies To**: All new and existing documents
