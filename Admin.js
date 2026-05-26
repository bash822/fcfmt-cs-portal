// Admin.js — Admin panel logic

const API_URL = "/api";
const token = localStorage.getItem("token");
const user  = JSON.parse(localStorage.getItem("user") || "null");

// ── Admin Guard ───────────────────────────────────────────────
if (!token || !user || !user.isAdmin) {
  alert("Access denied. Admins only.");
  window.location.href = "Loginpg.html";
}

// ── Navigation ────────────────────────────────────────────────
const navLinks = document.querySelectorAll(".nav-link");
const sections = document.querySelectorAll(".content-section");
const topbarTitle = document.getElementById("topbarTitle");

const sectionTitles = {
  upload: "Upload Resource",
  manage: "Manage Resources",
  stats:  "Overview",
};

navLinks.forEach(link => {
  link.addEventListener("click", () => {
    navLinks.forEach(btn => btn.classList.remove("active"));
    link.classList.add("active");

    const target = link.dataset.section;

    sections.forEach(s => s.classList.remove("active"));
    const targetSection = document.getElementById(target);
    if (targetSection) targetSection.classList.add("active");

    if (topbarTitle) topbarTitle.textContent = sectionTitles[target] || "Admin Panel";

    if (target === "manage") loadResources();
    if (target === "stats")  loadStats();

    closeSidebar();
  });
});

function navigateSection(id) {
  const targetSection = document.getElementById(id);
  if (targetSection) {
    sections.forEach(s => s.classList.remove("active"));
    targetSection.classList.add("active");
    if (topbarTitle) topbarTitle.textContent = sectionTitles[id] || "Admin Panel";
  }
}

// ── File Upload Area ──────────────────────────────────────────
const fileInput    = document.getElementById("fileInput");
const fileDropArea = document.getElementById("fileDropArea");
const uploadIcon   = document.getElementById("uploadIcon");
const uploadText   = document.getElementById("uploadText");

fileInput?.addEventListener("change", () => {
  const file = fileInput.files[0];
  if (file) {
    if (fileDropArea) fileDropArea.classList.add("has-file");
    if (uploadIcon) uploadIcon.textContent = getFileIcon(file.name);
    if (uploadText) uploadText.textContent = `${file.name} (${formatFileSize(file.size)})`;
  }
});

// Drag & Drop
fileDropArea?.addEventListener("dragover", (e) => {
  e.preventDefault();
  fileDropArea.style.borderColor = "#2563eb";
  fileDropArea.style.background  = "#eff6ff";
});

fileDropArea?.addEventListener("dragleave", () => {
  fileDropArea.style.borderColor = "";
  fileDropArea.style.background  = "";
});

fileDropArea?.addEventListener("drop", (e) => {
  e.preventDefault();
  fileDropArea.style.borderColor = "";
  fileDropArea.style.background  = "";

  const file = e.dataTransfer.files[0];
  if (file && fileInput) {
    const dt = new DataTransfer();
    dt.items.add(file);
    fileInput.files = dt.files;
    fileDropArea.classList.add("has-file");
    if (uploadIcon) uploadIcon.textContent = getFileIcon(file.name);
    if (uploadText) uploadText.textContent = `${file.name} (${formatFileSize(file.size)})`;
  }
});

// ── Upload Resource ───────────────────────────────────────────
async function uploadResource() {
  const title     = document.getElementById("title")?.value.trim();
  const course    = document.getElementById("course")?.value.trim();
  const category  = document.getElementById("category")?.value;
  const type      = document.getElementById("type")?.value.trim();
  const desc      = document.getElementById("desc")?.value.trim();
  const uploadBtn = document.getElementById("uploadBtn");

  if (!title || !course || !type || !desc) {
    showMsg("Please fill in all required fields.", "error");
    return;
  }

  const formData = new FormData();
  formData.append("title",    title);
  formData.append("course",   course);
  formData.append("category", category);
  formData.append("type",     type);
  formData.append("desc",     desc);

  if (fileInput?.files[0]) {
    const file = fileInput.files[0];
    if (file.size > 50 * 1024 * 1024) {
      showMsg("File is too large. Maximum size is 50MB.", "error");
      return;
    }
    formData.append("file", file);
  }

  if (uploadBtn) {
    uploadBtn.textContent = "⏳ Uploading…";
    uploadBtn.disabled = true;
  }

  try {
    const res  = await fetch(`${API_URL}/admin/resources`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const data = await res.json();

    if (res.ok) {
      showMsg("✅ Resource uploaded successfully!", "success");
      resetUploadForm();
    } else {
      showMsg(data.error || "Upload failed. Please try again.", "error");
    }
  } catch (err) {
    showMsg("Could not connect to server. Is the server running?", "error");
  }

  if (uploadBtn) {
    uploadBtn.textContent = "⬆ Upload Resource";
    uploadBtn.disabled = false;
  }
}

function resetUploadForm() {
  ["title", "course", "type", "desc"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  if (fileInput)    fileInput.value = "";
  if (fileDropArea) fileDropArea.classList.remove("has-file");
  if (uploadIcon)   uploadIcon.textContent = "📁";
  if (uploadText)   uploadText.textContent = "Click to browse or drag & drop a file";
}

function showMsg(text, type) {
  const el = document.getElementById("uploadMsg");
  if (!el) return;
  el.textContent = text;
  el.className = `msg ${type}`;
  el.style.display = "block";
  if (type === "success") {
    setTimeout(() => { el.style.display = "none"; }, 4000);
  }
}

// ── Load Resources ────────────────────────────────────────────
async function loadResources() {
  const category  = document.getElementById("filterCategory")?.value;
  const container = document.getElementById("resourceTable");
  if (!container) return;

  container.innerHTML = `
    <div style="text-align:center; padding:24px; color:#64748b;">
      <div style="font-size:24px; margin-bottom:8px;">⏳</div>
      Loading resources…
    </div>
  `;

  try {
    const res  = await fetch(`${API_URL}/admin/resources`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    const items = data[category] || [];

    if (items.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📭</div>
          <div class="empty-text">No resources in this category</div>
          <div class="empty-sub">Upload some resources using the Upload section.</div>
        </div>
      `;
      return;
    }

    container.innerHTML = items.map((item, i) => `
      <div class="resource-row" style="animation-delay:${i * 50}ms">
        <div class="resource-info">
          <div class="resource-title">${escapeHtml(item.title)}</div>
          <div class="resource-meta">
            <span>📘 ${escapeHtml(item.course)}</span>
            <span class="dot">·</span>
            <span>🏷 ${escapeHtml(item.type)}</span>
            <span class="dot">·</span>
            <span class="resource-file-status ${item.file ? "has-file" : "no-file"}">
              ${item.file ? "📄 File attached" : "⚠ No file"}
            </span>
          </div>
        </div>
        <div class="resource-actions">
          <button class="delete-btn" onclick="deleteResource('${escapeHtml(category)}', ${item.id})">
            🗑 Delete
          </button>
        </div>
      </div>
    `).join("");

  } catch (err) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">⚠️</div>
        <div class="empty-text">Could not load resources</div>
        <div class="empty-sub">Check your server connection and try again.</div>
      </div>
    `;
  }
}

// ── Delete Resource ───────────────────────────────────────────
async function deleteResource(category, id) {
  if (!confirm("Are you sure you want to delete this resource? This cannot be undone.")) return;

  try {
    const res  = await fetch(`${API_URL}/admin/resources/${category}/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();

    if (res.ok) {
      showToast("Resource deleted successfully.", "success");
      loadResources();
    } else {
      showToast(data.error || "Delete failed.", "error");
    }
  } catch (err) {
    showToast("Could not connect to server.", "error");
  }
}

// ── Load Stats ────────────────────────────────────────────────
async function loadStats() {
  try {
    const res  = await fetch(`${API_URL}/admin/resources`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();

    const mEl = document.getElementById("statMaterials");
    const qEl = document.getElementById("statQuestions");
    const tEl = document.getElementById("statTutorials");

    if (mEl) mEl.textContent = (data.materials || []).length;
    if (qEl) qEl.textContent = (data.questions || []).length;
    if (tEl) tEl.textContent = (data.tutorials || []).length;

  } catch (err) {
    console.error("Stats error:", err);
  }
}

// ── Sidebar (mobile) ──────────────────────────────────────────
function openSidebar() {
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("sidebarOverlay");
  if (sidebar) sidebar.classList.add("open");
  if (overlay) overlay.classList.add("active");
  document.body.style.overflow = "hidden";
}

function closeSidebar() {
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("sidebarOverlay");
  if (sidebar) sidebar.classList.remove("open");
  if (overlay) overlay.classList.remove("active");
  document.body.style.overflow = "";
}

// ── Logout ────────────────────────────────────────────────────
function logout() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  window.location.href = "Loginpg.html";
}

// ── Toast ─────────────────────────────────────────────────────
function showToast(message, type = "info") {
  let container = document.getElementById("toastContainer");
  if (!container) {
    container = document.createElement("div");
    container.id = "toastContainer";
    container.style.cssText = "position:fixed;bottom:24px;right:24px;z-index:999;display:flex;flex-direction:column;gap:10px;";
    document.body.appendChild(container);
  }

  const toast = document.createElement("div");
  toast.style.cssText = `
    background:#1e293b; color:#fff; padding:12px 18px; border-radius:12px;
    font-size:14px; box-shadow:0 12px 40px rgba(0,0,0,0.2);
    display:flex; align-items:center; gap:10px; min-width:260px;
    border-left:4px solid ${type === "success" ? "#22c55e" : type === "error" ? "#ef4444" : "#3b82f6"};
    animation: fadeUp 0.3s ease both;
    font-family: 'DM Sans', sans-serif;
  `;
  toast.innerHTML = `
    <span>${type === "success" ? "✅" : type === "error" ? "❌" : "ℹ️"}</span>
    <span>${message}</span>
  `;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(20px)";
    toast.style.transition = "all 0.3s ease";
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// ── Utils ─────────────────────────────────────────────────────
function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getFileIcon(filename) {
  const ext = filename.split(".").pop().toLowerCase();
  const icons = { pdf: "📄", doc: "📝", docx: "📝", htm: "🎬", html: "🎬" };
  return icons[ext] || "📁";
}

function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}