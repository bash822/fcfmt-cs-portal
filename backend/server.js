
/**
 * server.js — FCFMT CS Portal Backend
 * Node.js + Express + lowdb (JSON file store)
 *
 * Endpoints exposed:
 *   POST   /api/auth/signup
 *   POST   /api/auth/login
 *
 *   GET    /api/resources          (student — all resources, optional ?q=)
 *   GET    /api/saved              (student — their saved list)
 *   POST   /api/saved/toggle       (student — save / unsave a resource)
 *
 *   GET    /api/admin/resources    (admin — all resources)
 *   POST   /api/admin/resources    (admin — upload new resource + optional file)
 *   DELETE /api/admin/resources/:category/:id  (admin — delete resource)
 *
 * Usage:
 *   node server.js          (default port 3000)
 *   PORT=5000 node server.js
 */

"use strict";

require("dotenv").config();

const path    = require("path");
const fs      = require("fs");
const express = require("express");
const cors    = require("cors");
const bcrypt  = require("bcryptjs");
const jwt     = require("jsonwebtoken");
const multer  = require("multer");

// ── lowdb (v1 sync API — CommonJS compatible) ─────────────────
const low    = require("lowdb");
const FileSync = require("lowdb/adapters/FileSync");

// ── Config ────────────────────────────────────────────────────
const PORT        = process.env.PORT || 3000;
const JWT_SECRET  = process.env.JWT_SECRET || "fcfmt_cs_portal_secret_2025_change_me";
const UPLOADS_DIR = path.join(__dirname, "uploads");
const DB_DIR      = path.join(__dirname, "data");

// Ensure directories exist
[UPLOADS_DIR, DB_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// ── Database ──────────────────────────────────────────────────
const db = low(new FileSync(path.join(DB_DIR, "db.json")));

db.defaults({
  users: [],
  resources: {
    materials: [],
    questions: [],
    tutorials: [],
  },
  saved: [],          // { userId, resourceId, category }
  nextId: { user: 1, resource: 1 },
}).write();

// ── Multer (file uploads) ─────────────────────────────────────
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename:    (_req, file, cb) => {
    const safe = Date.now() + "-" + file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, safe);
  },
});

const fileFilter = (_req, file, cb) => {
  const allowed = [".pdf", ".doc", ".docx", ".htm", ".html"];
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowed.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error("Only PDF, DOC, DOCX, HTM, HTML files are allowed."), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB
});

// ── App ───────────────────────────────────────────────────────
const app = express();

app.use(cors({
  origin: "*",          // tighten in production
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files publicly
app.use("/uploads", express.static(UPLOADS_DIR));

// Serve the frontend files from parent directory (optional convenience)
app.use(express.static(path.join(__dirname, "..")));

// ── Helpers  
function nextId(kind) {
  const id = db.get(`nextId.${kind}`).value();
  db.set(`nextId.${kind}`, id + 1).write();
  return id;
}

function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "7d" });
}

//   Middleware: authenticate  
function authenticate(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing or invalid token." });
  }
  const token = auth.slice(7);
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: "Token expired or invalid." });
  }
}

//   Middleware: admin only  
function adminOnly(req, res, next) {
  if (!req.user?.isAdmin) {
    return res.status(403).json({ error: "Admin access required." });
  }
  next();
}

 //  AUTH ROUTES
 

// POST /api/auth/signup
app.post("/api/auth/signup", async (req, res) => {
  try {
    const {
      firstName, lastName, dob, gender, phone, email,
      address, matricNumber, department, level, session, password,
    } = req.body;

    // Required fields
    if (!firstName || !lastName || !email || !matricNumber || !department || !level || !password) {
      return res.status(400).json({ error: "All required fields must be filled." });
    }

    // Basic email format
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Invalid email address." });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    // Check duplicates
    const users = db.get("users");
    if (users.find({ email }).value()) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }
    if (users.find({ matricNumber }).value()) {
      return res.status(409).json({ error: "This matric number is already registered." });
    }

    const hash = await bcrypt.hash(password, 12);

    const newUser = {
      id:           nextId("user"),
      firstName,
      lastName,
      name:         `${firstName} ${lastName}`,
      email:        email.toLowerCase().trim(),
      matricNumber: matricNumber.trim(),
      department,
      level,
      session:      session || "",
      dob:          dob || "",
      gender:       gender || "",
      phone:        phone || "",
      address:      address || "",
      password:     hash,
      isAdmin:      false,
      createdAt:    new Date().toISOString(),
    };

    users.push(newUser).write();

    return res.status(201).json({ message: "Account created successfully." });
  } catch (err) {
    console.error("Signup error:", err);
    return res.status(500).json({ error: "Server error. Please try again." });
  }
});

// POST /api/auth/login
app.post("/api/auth/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: "Username and password are required." });
    }

    // Find by email OR matric number
    const user = db.get("users").find(u =>
      u.email === username.toLowerCase().trim() ||
      u.matricNumber === username.trim()
    ).value();

    if (!user) {
      return res.status(401).json({ error: "Invalid credentials. Please try again." });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(401).json({ error: "Invalid credentials. Please try again." });
    }

    const token = signToken({
      id:      user.id,
      name:    user.name,
      email:   user.email,
      isAdmin: user.isAdmin,
    });

    return res.json({
      token,
      user: {
        id:           user.id,
        name:         user.name,
        firstName:    user.firstName,
        lastName:     user.lastName,
        email:        user.email,
        matricNumber: user.matricNumber,
        department:   user.department,
        level:        user.level,
        isAdmin:      user.isAdmin,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ error: "Server error. Please try again." });
  }
});

//   STUDENT ROUTES  (authenticated)

// GET /api/resources?q=search_term
app.get("/api/resources", authenticate, (req, res) => {
  try {
    const q = (req.query.q || "").toLowerCase().trim();
    const raw = db.get("resources").value();

    if (!q) {
      return res.json(raw);
    }

    // Search across all categories
    const filter = items =>
      items.filter(item =>
        (item.title  || "").toLowerCase().includes(q) ||
        (item.course || "").toLowerCase().includes(q) ||
        (item.type   || "").toLowerCase().includes(q) ||
        (item.desc   || "").toLowerCase().includes(q)
      );

    return res.json({
      materials: filter(raw.materials),
      questions: filter(raw.questions),
      tutorials: filter(raw.tutorials),
    });
  } catch (err) {
    console.error("Resources error:", err);
    return res.status(500).json({ error: "Could not load resources." });
  }
});

// GET /api/saved  — return this user's saved resources
app.get("/api/saved", authenticate, (req, res) => {
  try {
    const userId = req.user.id;
    const savedRows = db.get("saved").filter({ userId }).value();
    const resources = db.get("resources").value();

    const items = savedRows.map(row => {
      const list = resources[row.category] || [];
      const item = list.find(r => r.id === row.resourceId);
      return item ? { ...item, category: row.category } : null;
    }).filter(Boolean);

    return res.json(items);
  } catch (err) {
    console.error("Saved fetch error:", err);
    return res.status(500).json({ error: "Could not load saved items." });
  }
});

// POST /api/saved/toggle  — save or unsave a resource
app.post("/api/saved/toggle", authenticate, (req, res) => {
  try {
    const userId = req.user.id;
    const { resourceId, category } = req.body;

    if (!resourceId || !category) {
      return res.status(400).json({ error: "resourceId and category are required." });
    }

    const validCategories = ["materials", "questions", "tutorials"];
    if (!validCategories.includes(category)) {
      return res.status(400).json({ error: "Invalid category." });
    }

    const existing = db.get("saved").find({ userId, resourceId, category }).value();

    if (existing) {
      // Remove (unsave)
      db.get("saved").remove({ userId, resourceId, category }).write();
      return res.json({ saved: false });
    } else {
      // Add (save)
      db.get("saved").push({ userId, resourceId, category, savedAt: new Date().toISOString() }).write();
      return res.json({ saved: true });
    }
  } catch (err) {
    console.error("Save toggle error:", err);
    return res.status(500).json({ error: "Could not update saved list." });
  }
});


//  ADMIN ROUTES  (authenticated + isAdmin)
 

// GET /api/admin/resources  — all resources (all categories)
app.get("/api/admin/resources", authenticate, adminOnly, (req, res) => {
  try {
    return res.json(db.get("resources").value());
  } catch (err) {
    return res.status(500).json({ error: "Could not load resources." });
  }
});

// POST /api/admin/resources  — upload a new resource
app.post(
  "/api/admin/resources",
  authenticate,
  adminOnly,
  upload.single("file"),
  (req, res) => {
    try {
      const { title, course, category, type, desc } = req.body;

      if (!title || !course || !category || !type || !desc) {
        return res.status(400).json({ error: "All required fields must be filled." });
      }

      const validCategories = ["materials", "questions", "tutorials"];
      if (!validCategories.includes(category)) {
        return res.status(400).json({ error: "Invalid category." });
      }

      const fileUrl = req.file
        ? `/uploads/${req.file.filename}`
        : null;

      const resource = {
        id:         nextId("resource"),
        title:      title.trim(),
        course:     course.trim().toUpperCase(),
        type:       type.trim(),
        desc:       desc.trim(),
        file:       fileUrl,
        uploadedBy: req.user.id,
        createdAt:  new Date().toISOString(),
      };

      db.get(`resources.${category}`).push(resource).write();

      return res.status(201).json({ message: "Resource uploaded successfully.", resource });
    } catch (err) {
      console.error("Upload error:", err);
      return res.status(500).json({ error: "Upload failed. Please try again." });
    }
  }
);

// DELETE /api/admin/resources/:category/:id
app.delete("/api/admin/resources/:category/:id", authenticate, adminOnly, (req, res) => {
  try {
    const { category, id } = req.params;
    const resourceId = parseInt(id, 10);

    const validCategories = ["materials", "questions", "tutorials"];
    if (!validCategories.includes(category)) {
      return res.status(400).json({ error: "Invalid category." });
    }

    const resource = db.get(`resources.${category}`).find({ id: resourceId }).value();
    if (!resource) {
      return res.status(404).json({ error: "Resource not found." });
    }

    // Delete the physical file if it exists
    if (resource.file) {
      const filePath = path.join(__dirname, resource.file);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    // Remove from db
    db.get(`resources.${category}`).remove({ id: resourceId }).write();

    // Remove from all saved lists
    db.get("saved").remove({ resourceId, category }).write();

    return res.json({ message: "Resource deleted successfully." });
  } catch (err) {
    console.error("Delete error:", err);
    return res.status(500).json({ error: "Could not delete resource." });
  }
});

 
async function seedAdmin() {
  if (process.env.CREATE_ADMIN !== "1") return;

  const email    = process.env.ADMIN_EMAIL    || "admin@fcfmt.edu.ng";
  const password = process.env.ADMIN_PASSWORD || "Admin@1234";
  const name     = process.env.ADMIN_NAME     || "Administrator";

  const existing = db.get("users").find({ email }).value();
  if (existing) {
    if (!existing.isAdmin) {
      db.get("users").find({ email }).assign({ isAdmin: true }).write();
      console.log(`✅ Existing user promoted to admin: ${email}`);
    } else {
      console.log(`ℹ️  Admin already exists: ${email}`);
    }
    return;
  }

  const hash = await bcrypt.hash(password, 12);
  db.get("users").push({
    id:           nextId("user"),
    firstName:    name,
    lastName:     "",
    name,
    email,
    matricNumber: "ADMIN-001",
    department:   "Administration",
    level:        "N/A",
    session:      "",
    password:     hash,
    isAdmin:      true,
    createdAt:    new Date().toISOString(),
  }).write();

  console.log(`✅ Admin user created — Email: ${email}  Password: ${password}`);
}

//   404 fallback  
app.use((_req, res) => {
  res.status(404).json({ error: "Route not found." });
});

//   Global error handler  
app.use((err, _req, res, _next) => {
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ error: "File too large. Maximum size is 50MB." });
  }
  console.error("Unhandled error:", err);
  return res.status(500).json({ error: err.message || "Internal server error." });
});

//   Start  
seedAdmin().then(() => {
  app.listen(PORT, () => {
    console.log(`\n🚀 FCFMT CS Portal API running on http://localhost:${PORT}`);
    console.log(`   API base: http://localhost:${PORT}/api`);
    console.log(`   Uploads:  http://localhost:${PORT}/uploads`);
    console.log(`\n   To create an admin account, set in .env:`);
    console.log(`     CREATE_ADMIN=1`);
    console.log(`     ADMIN_EMAIL=admin@fcfmt.edu.ng`);
    console.log(`     ADMIN_PASSWORD=YourPassword`);
    console.log(`\n   Then restart the server once.\n`);
  });
});