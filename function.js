// function.js — Dashboard logic

const API_URL = "/api";

// ── Auth Guard ────────────────────────────────────────────────
const token = localStorage.getItem("token");
const user  = JSON.parse(localStorage.getItem("user") || "null");

if (!token || !user) {
  window.location.href = "Loginpg.html";
}

// ── DOM References ────────────────────────────────────────────
const welcomeHeading  = document.getElementById("welcomeHeading");
const sidebarUserName = document.getElementById("sidebarUserName");
const userAvatar      = document.getElementById("userAvatar");
const recentList      = document.getElementById("recentList");
const materialsList   = document.getElementById("materialsList");
const questionsList   = document.getElementById("questionsList");
const tutorialsList   = document.getElementById("tutorialsList");
const savedList       = document.getElementById("savedList");
const savedCountEl    = document.getElementById("savedCount");
const searchInput     = document.getElementById("searchInput");
const navLinks        = document.querySelectorAll(".nav-link");
const sections        = document.querySelectorAll(".content-section");

let savedIds = new Set();
let allResources = { materials: [], questions: [], tutorials: [] };

// ── Set User Info ─────────────────────────────────────────────
if (user) {
  const name = user.name || user.firstName || "Student";
  if (welcomeHeading)  welcomeHeading.textContent  = `Welcome back, ${name} 👋`;
  if (sidebarUserName) sidebarUserName.textContent  = name;
  if (userAvatar)      userAvatar.textContent        = name.charAt(0).toUpperCase();
}

// ── API Helpers ───────────────────────────────────────────────
async function apiGet(path) {
  try {
    const res = await fetch(`${API_URL}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401 || res.status === 403) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "Loginpg.html";
      return null;
    }
    return res.json();
  } catch (err) {
    console.error("API error:", err);
    return null;
  }
}

async function apiPost(path, body) {
  try {
    const res = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    return res.json();
  } catch (err) {
    console.error("API error:", err);
    return null;
  }
}

// ── Recent Updates ────────────────────────────────────────────
function renderRecent() {
  if (!recentList) return;
  const updates = [
    { text: "New lecture notes uploaded for COM 101.", icon: "📘" },
    { text: "Past questions added for COM 201.", icon: "📝" },
    { text: "New JavaScript tutorial available.", icon: "🎬" },
    { text: "Lecture notes uploaded for COM 221.", icon: "📘" },
    { text: "Past questions added for COM 225.", icon: "📝" },
    { text: "New Python programming tutorial available.", icon: "🎬" },
  ];

  recentList.innerHTML = updates.map(u => `
    <li>
      <div class="update-dot"></div>
      <span>${u.icon} ${u.text}</span>
    </li>
  `).join("");
}

// ── File Button ───────────────────────────────────────────────
function createFileButton(item) {
  if (!item.file) {
    return `<span class="no-file">No file available yet</span>`;
  }

  const f = item.file.toLowerCase();

  if (f.endsWith(".pdf")) {
    return `
      <a href="${item.file}" target="_blank" class="file-btn view-btn">📄 View PDF</a>
      <a href="${item.file}" download class="file-btn download-btn">⬇ Download</a>
    `;
  }
  if (f.endsWith(".docx") || f.endsWith(".doc")) {
    return `<a href="${item.file}" download class="file-btn download-btn">⬇ Download Doc</a>`;
  }
  if (f.endsWith(".htm") || f.endsWith(".html")) {
    return `<a href="${item.file}" target="_blank" class="file-btn watch-btn">▶ Watch Tutorial</a>`;
  }
  return `<a href="${item.file}" target="_blank" class="file-btn view-btn">📄 View File</a>`;
}

// ── Resource Card ─────────────────────────────────────────────
function createCard(item, category) {
  const isSaved = savedIds.has(item.id);

  const categoryIcon = {
    materials: "📘",
    questions: "📝",
    tutorials: "🎬",
  }[category] || "";

  return `
    <article class="resource-card">
      <div class="resource-card-tag">${categoryIcon} ${category}</div>
      <h4>${escapeHtml(item.title)}</h4>
      <div class="meta">
        <span>📘 ${escapeHtml(item.course)}</span>
        <span>🏷 ${escapeHtml(item.type)}</span>
      </div>
      <p class="desc">${escapeHtml(item.desc || "")}</p>
      <div class="card-actions">
        ${createFileButton(item)}
        <button
          class="file-btn save-btn ${isSaved ? "saved" : ""}"
          onclick="toggleSave(${item.id}, '${category}', this)"
          data-id="${item.id}"
        >
          ${isSaved ? "✓ Saved" : "🔖 Save"}
        </button>
      </div>
    </article>
  `;
}

// ── Render Section ────────────────────────────────────────────
function renderSection(items, container, category) {
  if (!container) return;
  const q = (searchInput?.value || "").toLowerCase();
  const filtered = q
    ? items.filter(item =>
        item.title.toLowerCase().includes(q) ||
        item.course.toLowerCase().includes(q) ||
        (item.type || "").toLowerCase().includes(q)
      )
    : items;

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="grid-column:1/-1; text-align:center; padding:40px; color:#94a3b8;">
        <div style="font-size:36px; margin-bottom:12px;">📭</div>
        <div style="font-size:15px; font-weight:600; color:#64748b;">
          ${q ? "No results found for your search." : "No resources available yet."}
        </div>
        <div style="font-size:13px; margin-top:6px;">
          ${q ? "Try a different keyword." : "Check back soon or contact an admin."}
        </div>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map((item, i) => {
    const card = createCard(item, category);
    return card.replace('<article class="resource-card">', `<article class="resource-card" style="animation-delay:${i * 60}ms">`);
  }).join("");
}

// ── Toggle Save ───────────────────────────────────────────────
async function toggleSave(resourceId, category, btn) {
  btn.disabled = true;
  btn.style.opacity = "0.6";

  const data = await apiPost("/saved/toggle", { resourceId, category });
  if (!data) {
    btn.disabled = false;
    btn.style.opacity = "1";
    return;
  }

  if (data.saved) {
    savedIds.add(resourceId);
    btn.textContent = "✓ Saved";
    btn.classList.add("saved");
    showToast("Resource saved! 🔖", "success");
  } else {
    savedIds.delete(resourceId);
    btn.textContent = "🔖 Save";
    btn.classList.remove("saved");
    showToast("Removed from saved.", "info");
  }

  btn.disabled = false;
  btn.style.opacity = "1";

  if (savedCountEl) savedCountEl.textContent = savedIds.size;

  if (document.getElementById("saved")?.classList.contains("active")) {
    loadSaved();
  }
}

// ── Load Saved ────────────────────────────────────────────────
async function loadSaved() {
  if (!savedList) return;
  savedList.innerHTML = renderSkeletons(3);

  const items = await apiGet("/saved");
  if (!items) return;

  savedIds = new Set(items.map(i => i.id));
  if (savedCountEl) savedCountEl.textContent = savedIds.size;

  if (items.length === 0) {
    savedList.innerHTML = `
      <div style="grid-column:1/-1; text-align:center; padding:48px 24px; color:#94a3b8;">
        <div style="font-size:40px; margin-bottom:14px;">🔖</div>
        <div style="font-size:15px; font-weight:600; color:#64748b;">No saved items yet.</div>
        <div style="font-size:13px; margin-top:6px;">Browse materials and click "Save" to bookmark them here.</div>
      </div>
    `;
    return;
  }

  savedList.innerHTML = items.map((item, i) => `
    <article class="resource-card" style="animation-delay:${i * 60}ms">
      <div class="resource-card-tag">${getCategoryIcon(item.category)} ${item.category || ""}</div>
      <h4>${escapeHtml(item.title)}</h4>
      <div class="meta">
        <span>📘 ${escapeHtml(item.course)}</span>
        <span>🏷 ${escapeHtml(item.type)}</span>
      </div>
      <p class="desc">${escapeHtml(item.desc || "")}</p>
      <div class="card-actions">
        ${createFileButton(item)}
        <button
          class="file-btn save-btn saved"
          onclick="toggleSave(${item.id}, '${item.category}', this)"
        >✓ Saved</button>
      </div>
    </article>
  `).join("");
}

// ── Load All ──────────────────────────────────────────────────
async function loadAll() {
  renderRecent();

  if (materialsList) materialsList.innerHTML = renderSkeletons(3);
  if (questionsList) questionsList.innerHTML = renderSkeletons(3);
  if (tutorialsList) tutorialsList.innerHTML = renderSkeletons(3);

  const [resources, saved] = await Promise.all([
    apiGet("/resources"),
    apiGet("/saved"),
  ]);

  if (saved) {
    savedIds = new Set(saved.map(i => i.id));
    if (savedCountEl) savedCountEl.textContent = savedIds.size;
  }

  if (resources) {
    allResources = {
      materials: resources.materials || [],
      questions: resources.questions || [],
      tutorials: resources.tutorials || [],
    };
  }

  renderSection(allResources.materials, materialsList, "materials");
  renderSection(allResources.questions, questionsList, "questions");
  renderSection(allResources.tutorials, tutorialsList, "tutorials");

  if (saved && saved.length > 0 && savedList) {
    savedList.innerHTML = saved.map((item, i) => `
      <article class="resource-card" style="animation-delay:${i * 60}ms">
        <div class="resource-card-tag">${getCategoryIcon(item.category)} ${item.category || ""}</div>
        <h4>${escapeHtml(item.title)}</h4>
        <div class="meta">
          <span>📘 ${escapeHtml(item.course)}</span>
          <span>🏷 ${escapeHtml(item.type)}</span>
        </div>
        <p class="desc">${escapeHtml(item.desc || "")}</p>
        <div class="card-actions">
          ${createFileButton(item)}
          <button class="file-btn save-btn saved" onclick="toggleSave(${item.id}, '${item.category}', this)">
            ✓ Saved
          </button>
        </div>
      </article>
    `).join("");
  }
}

// ── Navigation ────────────────────────────────────────────────
navLinks.forEach(link => {
  link.addEventListener("click", () => {
    navLinks.forEach(btn => btn.classList.remove("active"));
    link.classList.add("active");

    sections.forEach(section => section.classList.remove("active"));
    const target = document.getElementById(link.dataset.section);
    if (target) target.classList.add("active");

    closeSidebar();

    if (link.dataset.section === "saved") loadSaved();
  });
});

function navigateTo(sectionId) {
  navLinks.forEach(btn => btn.classList.remove("active"));
  sections.forEach(section => section.classList.remove("active"));

  const target = document.getElementById(sectionId);
  if (target) target.classList.add("active");

  const matchingLink = document.querySelector(`[data-section="${sectionId}"]`);
  if (matchingLink) matchingLink.classList.add("active");

  if (sectionId === "saved") loadSaved();
}

// ── Search ────────────────────────────────────────────────────
let searchTimeout;
searchInput?.addEventListener("input", () => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(async () => {
    const q = searchInput.value.toLowerCase().trim();

    if (!q) {
      renderSection(allResources.materials, materialsList, "materials");
      renderSection(allResources.questions, questionsList, "questions");
      renderSection(allResources.tutorials, tutorialsList, "tutorials");
      return;
    }

    const resources = await apiGet(`/resources?q=${encodeURIComponent(q)}`);
    if (resources) {
      renderSection(resources.materials || [], materialsList, "materials");
      renderSection(resources.questions || [], questionsList, "questions");
      renderSection(resources.tutorials || [], tutorialsList, "tutorials");
    } else {
      renderSection(allResources.materials, materialsList, "materials");
      renderSection(allResources.questions, questionsList, "questions");
      renderSection(allResources.tutorials, tutorialsList, "tutorials");
    }
  }, 350);
});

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
  window.location.href = "index.html";
}

// ── Toast ─────────────────────────────────────────────────────
function showToast(message, type = "info") {
  const container = document.getElementById("toastContainer");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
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
  }, 3000);
}

// ── Skeleton Loader ───────────────────────────────────────────
function renderSkeletons(count) {
  return Array(count).fill("").map(() => `
    <div style="background:#fff; border-radius:18px; padding:22px; border:1px solid #e2e8f0;">
      <div class="skeleton" style="width:60px; height:20px; border-radius:100px;"></div>
      <div class="skeleton" style="width:80%; height:16px; margin-top:14px;"></div>
      <div class="skeleton" style="width:50%; height:13px;"></div>
      <div class="skeleton" style="width:100%; height:40px; margin-top:10px;"></div>
      <div class="skeleton" style="width:120px; height:36px; margin-top:14px; border-radius:8px;"></div>
    </div>
  `).join("");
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

function getCategoryIcon(cat) {
  const icons = { materials: "📘", questions: "📝", tutorials: "🎬" };
  return icons[cat] || "";
}

// ── Init ──────────────────────────────────────────────────────
loadAll();
updateDashboardStats();


// ── Update Dashboard Stats ────────────────────────────────────
async function updateDashboardStats() {
  const resources = await apiGet("/resources");
  if (!resources) return;

  const materials  = resources.materials  || [];
  const questions  = resources.questions  || [];
  const tutorials  = resources.tutorials  || [];

  // Total resources across all categories
  const total = materials.length + questions.length + tutorials.length;

  // Unique course codes across all resources
  const allItems = [...materials, ...questions, ...tutorials];
  const uniqueCourses = new Set(allItems.map(item => item.course)).size;

  // Materials uploaded in the last 7 days
  const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const recentCount = allItems.filter(item => {
    return item.createdAt && new Date(item.createdAt) >= oneWeekAgo;
  }).length;

  // Update the cards
  const coursesEl  = document.getElementById("totalCoursesCount");
  const materialsEl = document.getElementById("newMaterialsCount");

  if (coursesEl)   coursesEl.textContent  = uniqueCourses || total || 0;
  if (materialsEl) materialsEl.textContent = recentCount;
}