 

"use strict";

require("dotenv").config();

const path    = require("path");
const fs      = require("fs");
const express = require("express");
const cors    = require("cors");
const bcrypt  = require("bcryptjs");
const jwt     = require("jsonwebtoken");
const multer  = require("multer");
const mongoose = require("mongoose");

//  Config 
const PORT        = process.env.PORT || 3000;
const JWT_SECRET  = process.env.JWT_SECRET || "fcfmt_cs_portal_secret_2025";
const MONGO_URI   = process.env.MONGO_URI;
const UPLOADS_DIR = path.join(__dirname, "uploads");

// Ensure uploads directory exists
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

//  MongoDB Schemas 

// User Schema
const userSchema = new mongoose.Schema({
  firstName:    { type: String, required: true },
  lastName:     { type: String, default: '' },
  name:         { type: String },
  email:        { type: String, required: true, unique: true, lowercase: true },
  matricNumber: { type: String, required: true, unique: true },
  department:   { type: String, required: true },
  level:        { type: String, required: true },
  session:      { type: String, default: "" },
  dob:          { type: String, default: "" },
  gender:       { type: String, default: "" },
  phone:        { type: String, default: "" },
  address:      { type: String, default: "" },
  password:     { type: String, required: true },
  isAdmin:      { type: Boolean, default: false },
}, { timestamps: true });

// Resource Schema
const resourceSchema = new mongoose.Schema({
  title:      { type: String, required: true },
  course:     { type: String, required: true },
  category:   { type: String, required: true, enum: ["materials", "questions", "tutorials"] },
  type:       { type: String, required: true },
  desc:       { type: String, required: true },
  file:       { type: String, default: null },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });

// Saved Schema
const savedSchema = new mongoose.Schema({
  userId:     { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  resourceId: { type: mongoose.Schema.Types.ObjectId, ref: "Resource", required: true },
  category:   { type: String, required: true },
}, { timestamps: true });

const User     = mongoose.model("User",     userSchema);
const Resource = mongoose.model("Resource", resourceSchema);
const Saved    = mongoose.model("Saved",    savedSchema);

//   Multer  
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
  allowed.includes(ext) ? cb(null, true) : cb(new Error("Only PDF, DOC, DOCX, HTM, HTML files are allowed."), false);
};

const upload = multer({ storage, fileFilter, limits: { fileSize: 50 * 1024 * 1024 } });

//   App  
const app = express();

app.use(cors({ origin: "*", methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"], allowedHeaders: ["Content-Type", "Authorization"] }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static(UPLOADS_DIR));
app.use(express.static(path.join(__dirname, "..")));

//   Helpers  
function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "7d" });
}

function authenticate(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) return res.status(401).json({ error: "Missing or invalid token." });
  try {
    req.user = jwt.verify(auth.slice(7), JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: "Token expired or invalid." });
  }
}

function adminOnly(req, res, next) {
  if (!req.user?.isAdmin) return res.status(403).json({ error: "Admin access required." });
  next();
}



// POST /api/auth/signup
app.post("/api/auth/signup", async (req, res) => {
  try {
    const { firstName, lastName, dob, gender, phone, email, address, matricNumber, department, level, session, password } = req.body;

    if (!firstName || !lastName || !email || !matricNumber || !department || !level || !password) {
      return res.status(400).json({ error: "All required fields must be filled." });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Invalid email address." });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    const existingEmail  = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingEmail) return res.status(409).json({ error: "An account with this email already exists." });

    const existingMatric = await User.findOne({ matricNumber: matricNumber.trim() });
    if (existingMatric) return res.status(409).json({ error: "This matric number is already registered." });

    const hash = await bcrypt.hash(password, 12);

    const newUser = await User.create({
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
    });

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

    if (!username || !password) return res.status(400).json({ error: "Username and password are required." });

    const user = await User.findOne({
      $or: [
        { email: username.toLowerCase().trim() },
        { matricNumber: username.trim() }
      ]
    });

    if (!user) return res.status(401).json({ error: "Invalid credentials. Please try again." });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ error: "Invalid credentials. Please try again." });

    const token = signToken({ id: user._id, name: user.name, email: user.email, isAdmin: user.isAdmin });

    return res.json({
      token,
      user: {
        id:           user._id,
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


//  STUDENT ROUTES
 
// GET /api/resources?q=search
app.get("/api/resources", authenticate, async (req, res) => {
  try {
    const q = (req.query.q || "").trim();

    const filter = q ? {
      $or: [
        { title:  { $regex: q, $options: "i" } },
        { course: { $regex: q, $options: "i" } },
        { type:   { $regex: q, $options: "i" } },
        { desc:   { $regex: q, $options: "i" } },
      ]
    } : {};

    const [materials, questions, tutorials] = await Promise.all([
      Resource.find({ ...filter, category: "materials"  }).sort({ createdAt: -1 }),
      Resource.find({ ...filter, category: "questions"  }).sort({ createdAt: -1 }),
      Resource.find({ ...filter, category: "tutorials"  }).sort({ createdAt: -1 }),
    ]);

    return res.json({ materials, questions, tutorials });
  } catch (err) {
    console.error("Resources error:", err);
    return res.status(500).json({ error: "Could not load resources." });
  }
});

// GET /api/saved
app.get("/api/saved", authenticate, async (req, res) => {
  try {
    const savedRows = await Saved.find({ userId: req.user.id }).populate("resourceId");
    const items = savedRows
      .filter(row => row.resourceId)
      .map(row => ({ ...row.resourceId.toObject(), category: row.category }));
    return res.json(items);
  } catch (err) {
    console.error("Saved fetch error:", err);
    return res.status(500).json({ error: "Could not load saved items." });
  }
});

// POST /api/saved/toggle
app.post("/api/saved/toggle", authenticate, async (req, res) => {
  try {
    const { resourceId, category } = req.body;
    if (!resourceId || !category) return res.status(400).json({ error: "resourceId and category are required." });

    const validCategories = ["materials", "questions", "tutorials"];
    if (!validCategories.includes(category)) return res.status(400).json({ error: "Invalid category." });

    const existing = await Saved.findOne({ userId: req.user.id, resourceId, category });

    if (existing) {
      await Saved.deleteOne({ _id: existing._id });
      return res.json({ saved: false });
    } else {
      await Saved.create({ userId: req.user.id, resourceId, category });
      return res.json({ saved: true });
    }
  } catch (err) {
    console.error("Save toggle error:", err);
    return res.status(500).json({ error: "Could not update saved list." });
  }
});


//  ADMIN ROUTES


// GET /api/admin/resources
app.get("/api/admin/resources", authenticate, adminOnly, async (req, res) => {
  try {
    const [materials, questions, tutorials] = await Promise.all([
      Resource.find({ category: "materials" }).sort({ createdAt: -1 }),
      Resource.find({ category: "questions" }).sort({ createdAt: -1 }),
      Resource.find({ category: "tutorials" }).sort({ createdAt: -1 }),
    ]);
    return res.json({ materials, questions, tutorials });
  } catch (err) {
    return res.status(500).json({ error: "Could not load resources." });
  }
});

// POST /api/admin/resources
app.post("/api/admin/resources", authenticate, adminOnly, upload.single("file"), async (req, res) => {
  try {
    const { title, course, category, type, desc } = req.body;

    if (!title || !course || !category || !type || !desc) {
      return res.status(400).json({ error: "All required fields must be filled." });
    }

    const validCategories = ["materials", "questions", "tutorials"];
    if (!validCategories.includes(category)) return res.status(400).json({ error: "Invalid category." });

    const resource = await Resource.create({
      title:      title.trim(),
      course:     course.trim().toUpperCase(),
      category,
      type:       type.trim(),
      desc:       desc.trim(),
      file:       req.file ? `/uploads/${req.file.filename}` : null,
      uploadedBy: req.user.id,
    });

    return res.status(201).json({ message: "Resource uploaded successfully.", resource });
  } catch (err) {
    console.error("Upload error:", err);
    return res.status(500).json({ error: "Upload failed. Please try again." });
  }
});

// DELETE /api/admin/resources/:category/:id
app.delete("/api/admin/resources/:category/:id", authenticate, adminOnly, async (req, res) => {
  try {
    const { category, id } = req.params;

    const validCategories = ["materials", "questions", "tutorials"];
    if (!validCategories.includes(category)) return res.status(400).json({ error: "Invalid category." });

    const resource = await Resource.findById(id);
    if (!resource) return res.status(404).json({ error: "Resource not found." });

    // Delete physical file if exists
    if (resource.file) {
      const filePath = path.join(__dirname, resource.file);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }

    await Resource.deleteOne({ _id: id });
    await Saved.deleteMany({ resourceId: id });

    return res.json({ message: "Resource deleted successfully." });
  } catch (err) {
    console.error("Delete error:", err);
    return res.status(500).json({ error: "Could not delete resource." });
  }
});

//   Seed Admin  
async function seedAdmin() {
  if (process.env.CREATE_ADMIN !== "1") return;

  const email    = process.env.ADMIN_EMAIL    || "admin@fcfmt.edu.ng";
  const password = process.env.ADMIN_PASSWORD || "Admin@1234";
  const name     = process.env.ADMIN_NAME     || "Administrator";

  const existing = await User.findOne({ email });
  if (existing) {
    if (!existing.isAdmin) {
      await User.updateOne({ email }, { isAdmin: true });
      console.log(`✅ Existing user promoted to admin: ${email}`);
    } else {
      console.log(`ℹ️  Admin already exists: ${email}`);
    }
    return;
  }

  const hash = await bcrypt.hash(password, 12);
  await User.create({
    firstName:    name,
    lastName:     'Admin',
    name,
    email,
    matricNumber: "ADMIN-001",
    department:   "Administration",
    level:        "N/A",
    password:     hash,
    isAdmin:      true,
  });

  console.log(`✅ Admin created — Email: ${email}  Password: ${password}`);
}

//   404 & Error Handler  
app.use((_req, res) => res.status(404).json({ error: "Route not found." }));

app.use((err, _req, res, _next) => {
  if (err.code === "LIMIT_FILE_SIZE") return res.status(400).json({ error: "File too large. Max 50MB." });
  console.error("Unhandled error:", err);
  return res.status(500).json({ error: err.message || "Internal server error." });
});

//   Connect to MongoDB then Start  
mongoose.connect(MONGO_URI)
  .then(async () => {
    console.log("✅ Connected to MongoDB Atlas");
    await seedAdmin();
    app.listen(PORT, () => {
      console.log(`\n🚀 FCFMT CS Portal running on http://localhost:${PORT}`);
      console.log(`   API: http://localhost:${PORT}/api\n`);
    });
  })
  .catch(err => {
    console.error("❌ MongoDB connection failed:", err.message);
    process.exit(1);
  });