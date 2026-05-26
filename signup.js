
// signup.js — Multi-step signup with validation

const API_URL = "http://localhost:3000/api";

let currentStep = 1;
const totalSteps = 3;

//   Field references  
const fields = {
  firstName:       document.getElementById("firstName"),
  lastName:        document.getElementById("lastName"),
  dob:             document.getElementById("dob"),
  gender:          document.getElementById("gender"),
  phone:           document.getElementById("phone"),
  email:           document.getElementById("email"),
  address:         document.getElementById("address"),
  matricNumber:    document.getElementById("matricNumber"),
  department:      document.getElementById("department"),
  level:           document.getElementById("level"),
  session:         document.getElementById("session"),
  password:        document.getElementById("password"),
  confirmPassword: document.getElementById("confirmPassword"),
  terms:           document.getElementById("terms"),
};

//   Step Navigation  
function nextStep(step) {
  if (!validateStep(step)) return;

  // Hide current
  document.getElementById(`formStep${step}`).classList.remove("active");

  // Mark current step as done
  const curIndicator = document.getElementById(`step-indicator-${step}`);
  curIndicator.classList.remove("active");
  curIndicator.classList.add("done");
  curIndicator.querySelector(".step-num").textContent = "✓";

  // Mark line as done
  const line = document.getElementById(`step-line-${step}`);
  if (line) line.classList.add("done");

  // Show next
  currentStep = step + 1;
  document.getElementById(`formStep${currentStep}`).classList.add("active");
  document.getElementById(`step-indicator-${currentStep}`).classList.add("active");
}

function prevStep(step) {
  // Hide current
  document.getElementById(`formStep${step}`).classList.remove("active");

  // Reactivate previous step indicator
  const prevIndicator = document.getElementById(`step-indicator-${step - 1}`);
  prevIndicator.classList.remove("done");
  prevIndicator.classList.add("active");
  prevIndicator.querySelector(".step-num").textContent = step - 1;

  // Remove done from line
  const line = document.getElementById(`step-line-${step - 1}`);
  if (line) line.classList.remove("done");

  // Deactivate current
  document.getElementById(`step-indicator-${step}`).classList.remove("active");

  // Show previous
  currentStep = step - 1;
  document.getElementById(`formStep${currentStep}`).classList.add("active");
}

//   Validation per step  
function validateStep(step) {
  clearErrors();
  let valid = true;

  if (step === 1) {
    if (!fields.firstName.value.trim()) {
      setError("firstNameError", "First name is required."); valid = false;
    }
    if (!fields.lastName.value.trim()) {
      setError("lastNameError", "Last name is required."); valid = false;
    }
    if (!fields.dob.value) {
      setError("dobError", "Date of birth is required."); valid = false;
    }
    if (!fields.gender.value) {
      setError("genderError", "Please select your gender."); valid = false;
    }
    if (!fields.phone.value.trim()) {
      setError("phoneError", "Phone number is required."); valid = false;
    } else if (!/^\+?[\d\s\-]{7,15}$/.test(fields.phone.value.trim())) {
      setError("phoneError", "Enter a valid phone number."); valid = false;
    }
    if (!fields.email.value.trim()) {
      setError("emailError", "Email address is required."); valid = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.value.trim())) {
      setError("emailError", "Enter a valid email address."); valid = false;
    }
    if (!fields.address.value.trim()) {
      setError("addressError", "Home address is required."); valid = false;
    }
  }

  if (step === 2) {
    if (!fields.matricNumber.value.trim()) {
      setError("matricError", "Matric number is required."); valid = false;
    }
    if (!fields.department.value) {
      setError("departmentError", "Please select your department."); valid = false;
    }
    if (!fields.level.value) {
      setError("levelError", "Please select your level."); valid = false;
    }
  }

  return valid;
}

function validateStep3() {
  clearErrors();
  let valid = true;

  if (fields.password.value.length < 6) {
    setError("passwordError", "Password must be at least 6 characters."); valid = false;
  }
  if (fields.confirmPassword.value !== fields.password.value) {
    setError("confirmPasswordError", "Passwords do not match."); valid = false;
  }
  if (!fields.terms.checked) {
    setError("termsError", "You must agree to the terms and conditions."); valid = false;
  }

  return valid;
}

//   Password Strength  
fields.password.addEventListener("input", () => {
  const pw = fields.password.value;
  const wrap = document.getElementById("passwordStrengthWrap");
  const bar = document.getElementById("strengthBar");
  const text = document.getElementById("strengthText");

  if (pw.length === 0) {
    wrap.style.display = "none";
    return;
  }

  wrap.style.display = "block";

  let score = 0;
  if (pw.length >= 6)  score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  const levels = [
    { label: "Very Weak",  color: "#ef4444", width: "20%" },
    { label: "Weak",       color: "#f97316", width: "40%" },
    { label: "Fair",       color: "#eab308", width: "60%" },
    { label: "Strong",     color: "#22c55e", width: "80%" },
    { label: "Very Strong",color: "#16a34a", width: "100%" },
  ];

  const lvl = levels[Math.min(score - 1, 4)] || levels[0];
  bar.style.width = lvl.width;
  bar.style.background = lvl.color;
  text.textContent = lvl.label;
  text.style.color = lvl.color;
});

//   Form Submit  
document.getElementById("signupForm").addEventListener("submit", async function (e) {
  e.preventDefault();

  if (!validateStep3()) return;

  const submitBtn = document.getElementById("submitBtn");
  submitBtn.textContent = "Creating account…";
  submitBtn.disabled = true;

  const payload = {
    firstName:    fields.firstName.value.trim(),
    lastName:     fields.lastName.value.trim(),
    dob:          fields.dob.value,
    gender:       fields.gender.value,
    phone:        fields.phone.value.trim(),
    email:        fields.email.value.trim(),
    address:      fields.address.value.trim(),
    matricNumber: fields.matricNumber.value.trim(),
    department:   fields.department.value,
    level:        fields.level.value,
    session:      fields.session?.value || "",
    password:     fields.password.value,
  };

  try {
    const response = await fetch(`${API_URL}/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
      setError("emailError", data.error || "Signup failed. Please try again.");
      submitBtn.textContent = " Create My Account";
      submitBtn.disabled = false;
      return;
    }

    // Success
    showSuccessBanner();
    setTimeout(() => {
      window.location.href = "loginpg.html";
    }, 2000);

  } catch (err) {
    setError("emailError", "Could not connect to server. Please check your connection.");
    submitBtn.textContent = "Create My Account";
    submitBtn.disabled = false;
  }
});

//   Success Banner  
function showSuccessBanner() {
  const card = document.querySelector(".signup-card");
  card.innerHTML = `
    <div style="text-align:center; padding: 48px 24px;">
      <div style="font-size:56px; margin-bottom:20px;"></div>
      <h2 style="font-size:24px; font-weight:700; color:#1a3a72; margin-bottom:10px;">
        Account Created Successfully!
      </h2>
      <p style="font-size:15px; color:#64748b; margin-bottom:24px;">
        Welcome to the FCFMT CS Portal. Redirecting you to login…
      </p>
      <div style="display:inline-flex; align-items:center; gap:8px; background:#eff6ff; color:#1e4d9b; border:1px solid #bfdbfe; border-radius:10px; padding:10px 20px; font-weight:600; font-size:14px;">
        ⏳ Redirecting in 2 seconds…
      </div>
    </div>
  `;
}

//  Helpers  
function setError(id, message) {
  const el = document.getElementById(id);
  if (el) el.textContent = message;
}

function clearErrors() {
  document.querySelectorAll(".error").forEach(el => el.textContent = "");
}

//   Real-time field validation  
fields.email.addEventListener("blur", () => {
  if (fields.email.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.value)) {
    setError("emailError", "Enter a valid email address.");
  } else {
    setError("emailError", "");
  }
});

fields.confirmPassword.addEventListener("input", () => {
  if (fields.confirmPassword.value && fields.confirmPassword.value !== fields.password.value) {
    setError("confirmPasswordError", "Passwords do not match.");
  } else {
    setError("confirmPasswordError", "");
  }
});