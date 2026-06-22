# Frontend Integration - DocumentViewer Component

## ✅ What Was Fixed

I've properly integrated the DocumentViewer component into **both existing frontends** instead of creating a separate one.

## 📂 Files Added/Modified

### User Frontend (`CiviL_Frontend/`)

**New Files:**

1. `src/components/DocumentViewer.tsx` - Main document viewer component
2. `src/components/DocumentViewer.css` - Styling for document viewer
3. `src/pages/DocumentsPage.tsx` - Browse all documents
4. `src/pages/DocumentViewPage.tsx` - View single document (with Navbar & Footer)

**Modified:**

- `src/App.tsx` - Added routes:
  - `/documents` - Browse documents
  - `/documents/:documentId` - View specific document

### Admin Frontend (`CiviL_Admin_Dasboard/`)

**New Files:**

1. `src/components/DocumentViewer.tsx` - Main document viewer component
2. `src/components/DocumentViewer.css` - Styling for document viewer
3. `src/pages/DocumentViewPage.tsx` - View single document (admin version)

**Modified:**

- `src/App.tsx` - Added route:
  - `/admin/documents/:documentId` - View specific document (protected)

## 🎯 How to Use

### For Citizens (User Frontend)

**1. Browse Documents:**

```tsx
// Navigate to documents page
navigate("/documents");
```

**2. View Specific Document:**

```tsx
// From anywhere in the app
navigate("/documents/673ef45f9e87654321abcdef?category=acts");
```

**3. Add Link in Navbar** (if needed):

```tsx
// In Navbar.tsx, add:
<Link to="/documents">
  <Button>Legal Documents</Button>
</Link>
```

### For Admins (Admin Dashboard)

**1. View Uploaded Document:**

```tsx
// After uploading, navigate to view it
navigate(`/admin/documents/${documentId}?category=${category}`);
```

**2. Add to AdminDashboard.tsx** (in the documents list):

```tsx
// In the uploaded documents section
<Button
  onClick={() =>
    navigate(`/admin/documents/${doc._id}?category=${doc.category}`)
  }
>
  View Document
</Button>
```

## 🚀 Integration Example

### In AdminDashboard.tsx (Upload Documents Section)

Add a "View" button next to uploaded documents:

```tsx
// Find where documents are listed after upload
// Add this button:
<Button
  variant="outline"
  size="sm"
  onClick={() =>
    navigate(`/admin/documents/${document._id}?category=${document.category}`)
  }
>
  <FileText className="h-4 w-4 mr-2" />
  View
</Button>
```

### In User Frontend Home Page

Add a featured documents section:

```tsx
import { useNavigate } from "react-router-dom";

const Home = () => {
  const navigate = useNavigate();

  return (
    <section>
      <h2>Featured Legal Documents</h2>
      <Button onClick={() => navigate("/documents")}>
        Browse All Documents
      </Button>
    </section>
  );
};
```

## 📋 Component Props

### DocumentViewer Component

```typescript
interface DocumentViewerProps {
  documentId: string; // MongoDB document ID
  category?: string; // Optional: acts, bills, regulations, etc.
  theme?: "light" | "dark"; // UI theme
  onError?: (error: string) => void; // Error callback
}
```

### Usage:

```tsx
<DocumentViewer
  documentId="673ef45f9e87654321abcdef"
  category="acts"
  theme="light"
  onError={(error) => console.error(error)}
/>
```

## 🎨 Features Available

✅ **Styled HTML Display** - Professional, responsive document rendering  
✅ **Navigation Sidebar** - Auto-generated table of contents  
✅ **Download Options** - Export as HTML or Markdown  
✅ **Print Support** - Print-friendly formatting  
✅ **Mobile Responsive** - Works on all screen sizes  
✅ **Theme Support** - Light and dark modes  
✅ **Category Badges** - Visual document categorization  
✅ **Metadata Display** - Shows word count, date, source

## 🔄 Workflow

### User Journey:

1. User visits `/documents`
2. Browses available legal documents
3. Clicks on a document card
4. Navigates to `/documents/:documentId`
5. Views styled document with navigation
6. Can download or print

### Admin Journey:

1. Admin uploads PDF via dashboard
2. Pipeline processes document automatically
3. Admin clicks "View" button
4. Navigates to `/admin/documents/:documentId`
5. Views processed document with all enhancements

## 🛠️ Next Steps

### 1. Add Document Links in AdminDashboard

```tsx
// In AdminDashboard.tsx, find the uploaded documents section
// Add view button for each document
{
  uploadedDocuments.map((doc) => (
    <div key={doc._id} className="flex items-center justify-between">
      <span>{doc.fileName}</span>
      <Button
        size="sm"
        variant="outline"
        onClick={() =>
          navigate(`/admin/documents/${doc._id}?category=${doc.category}`)
        }
      >
        View
      </Button>
    </div>
  ));
}
```

### 2. Add Documents Link in User Navbar

```tsx
// In CiviL_Frontend/src/components/Navbar.tsx
<NavigationMenuItem>
  <Link to="/documents">
    <NavigationMenuLink>
      <FileText className="h-4 w-4 mr-2" />
      Legal Documents
    </NavigationMenuLink>
  </Link>
</NavigationMenuItem>
```

### 3. Test the Integration

```bash
# Start user frontend
cd CiviL_Frontend
npm run dev

# Start admin frontend (in another terminal)
cd CiviL_Admin_Dasboard
npm run dev

# Start backend server (in another terminal)
cd CiviL_Server
npm start
```

Then:

1. Upload a document via admin dashboard (http://localhost:8080 or 8081)
2. Navigate to the document view page
3. Verify styled HTML renders correctly
4. Test download and print functions
5. Check navigation sidebar works
6. Test on mobile viewport

## 📝 API Endpoints Used

The component automatically calls these endpoints:

```
GET /api/documents/:documentId/presentation?category=acts
GET /api/documents/:documentId/html?category=acts
GET /api/documents/:documentId/enhanced-markdown?category=acts
GET /api/documents/presentations/index
```

Make sure your backend server is running on `http://localhost:5000`.

## 🐛 Troubleshooting

### Document not loading:

- Check console for API errors
- Verify document ID is correct
- Ensure backend server is running
- Check MongoDB has the document

### Styling not applied:

- Verify DocumentViewer.css is imported
- Check browser console for CSS errors
- Ensure HTML content has proper structure

### Navigation not working:

- Verify routes are added in App.tsx
- Check React Router version compatibility
- Ensure all imports are correct

## 📦 Summary

Instead of creating a separate frontend, I've now **properly integrated** the DocumentViewer component into:

1. ✅ **User Frontend** - Citizens can browse and view documents at `/documents`
2. ✅ **Admin Frontend** - Admins can view uploaded documents at `/admin/documents/:id`

Both frontends use the **same component** but with appropriate navigation wrappers (Navbar/Footer for users, protected routes for admins).

The styled HTML files generated by the post-processing pipeline are now **directly consumable** by your existing React applications!
