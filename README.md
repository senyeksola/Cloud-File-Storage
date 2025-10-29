# Cloud File Storage

Modern, elegant cloud storage platform with secure file management and sharing.

## Features
- 🔐 JWT authentication (register/login)
- 📤 Drag-and-drop file upload
- 📥 Secure file download
- 🔗 Share files with expiring links (1 hour)
- 🗑️ File management (list, delete)
- 💾 Storage: Local disk by default, optional AWS S3
- 🎨 Modern, responsive UI with Inter font
- 🔔 Toast notifications
- 📱 Mobile-friendly design
- 💼 Industry-grade UX

## Setup (Windows)
1. **Install Node.js** (already done via winget)
2. **Database**: Uses SQLite (zero-config, auto-creates `database.sqlite`)
3. **Environment**: `.env` already configured with defaults
4. **Run**:
   ```bash
   npm start
   ```
   App: http://localhost:3000

No MySQL or manual setup needed! Database and storage folders are created automatically.

## API
- POST `/api/auth/register` { email, password }
- POST `/api/auth/login` { email, password }
- POST `/api/files/upload` multipart `file`
- GET `/api/files/list`
- GET `/api/files/download/:id`
- DELETE `/api/files/:id`
- POST `/api/files/share/:id` { ttl }
- GET `/api/files/shared?token=...`

## Backup/Recovery
Utility functions in `src/utils/backup.js` for metadata JSON export/import. Storage objects should be backed up separately (copy `uploads/` or rely on S3 versioning/lifecycle).

## Notes
- This is a starter. Add rate limiting, validation, and admin features per your needs.
