# Blog Platform (Minimal)

This repository contains a minimal blog platform built with Node.js (Express) and SQLite.

Features:

- User registration and login (JWT)
- Create, edit, delete posts (owner-only for edit/delete)
- Commenting on posts
- Simple single-page frontend in `public/`

Quick start:

1. Copy `.env.example` to `.env` and set `JWT_SECRET` (and optionally `PORT` and `DB_FILE`).
2. Install dependencies:

```bash
npm install
```

3. Start the server:

```bash
npm run dev    # or npm start
```

4. Open http://localhost:4000/ in your browser.

Notes:

- The server creates `data/blog.db` by default and initializes schema automatically.
- This is a simple learning project — do not use in production without hardening (rate limiting, input validation, stronger secrets, HTTPS, etc.).

Next steps (suggestions):

- Add pagination, user profiles, and edit UI for posts.
- Add file/image uploads.
- Replace the frontend with React or another framework for a richer UX.
