// landingpg.js — Landing Page Interactions

document.addEventListener("DOMContentLoaded", () => {

  // ── Navbar Scroll Effect ──────────────────────────────────
  const nav = document.getElementById("mainNav");

  window.addEventListener("scroll", () => {
    if (window.scrollY > 40) {
      nav.classList.add("scrolled");
    } else {
      nav.classList.remove("scrolled");
    }
  });

  // ── Smooth scroll for nav links ────────────────────────────
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener("click", function (e) {
      const target = document.querySelector(this.getAttribute("href"));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });

  // ── Animated Counter ───────────────────────────────────────
  function animateCounter(el, target, duration = 1600) {
    const suffix = target >= 100 ? "+" : "";
    let start = 0;
    const step = (timestamp) => {
      if (!start) start = timestamp;
      const progress = Math.min((timestamp - start) / duration, 1);
      // Ease out
      const ease = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.floor(ease * target) + suffix;
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // Start counters when hero stats become visible
  const statValues = document.querySelectorAll(".stat-value[data-target]");
  let countersStarted = false;

  const startCounters = () => {
    if (countersStarted) return;
    countersStarted = true;
    statValues.forEach(el => {
      const target = parseInt(el.getAttribute("data-target"));
      animateCounter(el, target);
    });
  };

  // Observer for stat counters
  const statsObs = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) startCounters();
    });
  }, { threshold: 0.3 });

  const statsSection = document.querySelector(".hero-stats");
  if (statsSection) statsObs.observe(statsSection);

  // Start after short delay anyway (in case already visible)
  setTimeout(startCounters, 800);

  // ── Scroll Reveal ──────────────────────────────────────────
  const reveals = document.querySelectorAll(".reveal");

  const revealObs = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
      if (entry.isIntersecting) {
        // Stagger children in the same parent
        const siblings = entry.target.parentElement.querySelectorAll(".reveal");
        let delay = 0;
        siblings.forEach((sib, idx) => {
          if (sib === entry.target) delay = idx * 90;
        });

        setTimeout(() => {
          entry.target.classList.add("visible");
        }, delay);

        revealObs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  reveals.forEach(el => revealObs.observe(el));

  // ── Button Hover Lift ──────────────────────────────────────
  document.querySelectorAll(".btn-primary, .btn-secondary, .btn-white, .btn-outline-white").forEach(btn => {
    btn.addEventListener("mouseenter", () => {
      btn.style.willChange = "transform";
    });
    btn.addEventListener("mouseleave", () => {
      btn.style.willChange = "auto";
    });
  });

  // ── Feature card stagger on scroll ────────────────────────
  const featureCards = document.querySelectorAll(".feature-card");
  featureCards.forEach((card, i) => {
    card.style.transitionDelay = `${i * 60}ms`;
  });

});

// ── Mobile Menu ────────────────────────────────────────────
function toggleMobileMenu() {
  // Simple toggle — for a real app you'd build a slide-down menu
  const nav = document.getElementById("mainNav");
  const btn = document.getElementById("mobileMenuBtn");

  if (nav.classList.contains("menu-open")) {
    nav.classList.remove("menu-open");
    btn.textContent = "☰";
  } else {
    nav.classList.add("menu-open");
    btn.textContent = "✕";
  }
}