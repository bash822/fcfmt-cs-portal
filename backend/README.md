
# FCFMT CS Portal — Backend API

Node.js + Express REST API powering the FCFMT Computer Department student portal.  
Uses **lowdb** (a JSON-file database) — no database server required.

---

## 📁 Folder Structure

```
backend/
├── server.js          ← Main entry point (all routes)
├── .env               ← Environment variables (edit before running)
├── package.json
├── data/
│   └── db.json        ← Auto-created; stores all users, resources, saves
└── uploads/           ← Auto-created; stores uploaded files (PDF, DOCX, etc.)
```

---

## 🚀 Quick Start

### 1. Install dependencies
```bash
cd backend
npm install
```

### 2. Configure environment
Edit `.env`:
```env
PORT=3000
JWT_SECRET=replace_with_a_long_random_secret

# Set to 1 ONLY on first run to create the admin account
CREATE_ADMIN=1
ADMIN_EMAIL=admin@fcfmt.edu.ng
ADMIN_PASSWORD=Admin@1234
ADMIN_NAME=Administrator
```

### 3. Run the server
```bash
# Production
npm start

# Development (auto-restarts on file changes — requires nodemon)
npm run dev
```

The API will be available at **http://localhost:3000**.

> **After the first run**, set `CREATE_ADMIN=0` in `.env` so the admin seed doesn't run again.

---

## 🔌 Frontend Integration

The frontend JS files already point to `/api` (relative path).  
If you serve the HTML files from the same Express server, everything works automatically because the server does:

```js
app.use(express.static(path.join(__dirname, '..')));
```

Place your `backend/` folder **inside** the same directory as your HTML files:

```
project/
├── index.html
├── Loginpg.html
├── signup.html
├── Dashboard.html
├── Admin.html
├── *.css / *.js
└── backend/
    ├── server.js
    └── ...
```

Then run `node backend/server.js` and open `http://localhost:3000`.

---

## 📡 API Reference

All protected endpoints require the header:
```
Authorization: Bearer <token>
```

### Auth

| Method | Path | Body | Description |
|--------|------|------|-------------|
| `POST` | `/api/auth/signup` | JSON | Register new student |
| `POST` | `/api/auth/login`  | JSON | Login → returns `{ token, user }` |

**Signup body:**
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "dob": "2000-01-15",
  "gender": "Male",
  "phone": "+2348012345678",
  "email": "john@example.com",
  "address": "12 University Road",
  "matricNumber": "2022/CS/0123",
  "department": "Computer Science",
  "level": "200",
  "session": "2024/2025",
  "password": "secret123"
}
```

**Login body:**
```json
{ "username": "john@example.com", "password": "secret123" }
```
> `username` can be the student's **email** OR **matric number**.

---

### Student Routes (requires login)

| Method | Path | Description |
|--------|------|-------------|
| `GET`  | `/api/resources` | Get all resources (all 3 categories) |
| `GET`  | `/api/resources?q=search` | Search resources by title, course, type, or desc |
| `GET`  | `/api/saved` | Get current user's saved resources |
| `POST` | `/api/saved/toggle` | Toggle save/unsave `{ resourceId, category }` |

---

### Admin Routes (requires login + isAdmin)

| Method | Path | Description |
|--------|------|-------------|
| `GET`    | `/api/admin/resources` | Get all resources |
| `POST`   | `/api/admin/resources` | Upload resource (multipart/form-data) |
| `DELETE` | `/api/admin/resources/:category/:id` | Delete a resource |

**Upload resource fields (form-data):**
```
title      (text, required)
course     (text, required)
category   (text: "materials" | "questions" | "tutorials", required)
type       (text, required)
desc       (text, required)
file       (file, optional — PDF/DOCX/HTM/HTML, max 50MB)
```

---

## 🔒 Security Notes

- Passwords are hashed with **bcrypt** (12 salt rounds).
- JWTs expire after **7 days**.
- Admin routes are protected by `isAdmin` flag on the JWT.
- Change `JWT_SECRET` in `.env` before deploying to production.
- For production, restrict CORS `origin` in `server.js` to your actual domain.

---

## 🛠 Adding a Production Database

When your user base grows, swap lowdb for a real database:

- **SQLite** → install `better-sqlite3` and migrate the lowdb JSON
- **PostgreSQL** → use `pg` + `knex` or `prisma`
- **MongoDB** → use `mongoose`

The route logic stays the same; only the data-access layer changes.