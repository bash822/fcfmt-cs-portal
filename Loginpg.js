// Loginpg.js — Login page logic

const API_URL = "/api";

const loginForm     = document.getElementById("loginForm");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const loginBtn      = document.getElementById("loginBtn");
const loginBtnText  = document.getElementById("loginBtnText");

// ── Form Submit ───────────────────────────────────────────────
loginForm.addEventListener("submit", async function (e) {
  e.preventDefault();
  clearErrors();

  let valid = true;

  const username = usernameInput.value.trim();
  const password = passwordInput.value;

  if (!username) {
    showError("usernameError", "Matric number or email is required.");
    valid = false;
  }

  if (!password) {
    showError("passwordError", "Password is required.");
    valid = false;
  } else if (password.length < 6) {
    showError("passwordError", "Password must be at least 6 characters.");
    valid = false;
  }

  if (!valid) return;

  setLoading(true);

  try {
    const response = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });

    const data = await response.json();

    if (!response.ok) {
      showError("usernameError", data.error || "Invalid credentials. Please try again.");
      setLoading(false);
      return;
    }

    // Store auth data
    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));

    // Redirect based on role
    if (data.user && data.user.isAdmin) {
      window.location.href = "Admin.html";
    } else {
      window.location.href = "Dashboard.html";
    }

  } catch (err) {
    showError("usernameError", "Could not connect to server. Please check your connection.");
    setLoading(false);
  }
});

// ── Remember Me ───────────────────────────────────────────────
const rememberMe    = document.getElementById("rememberMe");
const savedUsername = localStorage.getItem("rememberedUser");

if (savedUsername) {
  usernameInput.value = savedUsername;
  if (rememberMe) rememberMe.checked = true;
}

loginForm.addEventListener("submit", () => {
  if (rememberMe && rememberMe.checked) {
    localStorage.setItem("rememberedUser", usernameInput.value.trim());
  } else {
    localStorage.removeItem("rememberedUser");
  }
});

// ── Helpers ───────────────────────────────────────────────────
function showError(id, message) {
  const el = document.getElementById(id);
  if (el) el.textContent = message;
}

function clearErrors() {
  document.querySelectorAll(".error").forEach(el => (el.textContent = ""));
}

function setLoading(loading) {
  if (loading) {
    loginBtn.disabled = true;
    loginBtnText.textContent = "Logging in…";
  } else {
    loginBtn.disabled = false;
    loginBtnText.textContent = "Login to Dashboard";
  }
}

// ── Input focus animations ────────────────────────────────────
[usernameInput, passwordInput].forEach(input => {
  if (!input) return;
  input.addEventListener("focus", () => {
    input.closest(".input-wrap")?.classList.add("focused");
  });
  input.addEventListener("blur", () => {
    input.closest(".input-wrap")?.classList.remove("focused");
  });
});