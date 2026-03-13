/* ==========================================
   Shannon Yardley – Violin Portfolio
   main.js
   ========================================== */

/* ── Replace these two values before going live ───────────────────────────── */
const FORMSPREE_ID       = 'mvzwrljq';   // e.g. 'xpwzabcd'
const RECAPTCHA_SITE_KEY = '6LcN24gsAAAAADQZrc7QmmlS8Rrt4Xe_AGt83NCa';  // v3 site key
/* ─────────────────────────────────────────────────────────────────────────── */

document.addEventListener('DOMContentLoaded', () => {

  /* --- Active nav link --- */
  const currentPage = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-list a').forEach(link => {
    const href = link.getAttribute('href');
    if (
      href === currentPage ||
      (currentPage === '' && href === 'index.html') ||
      (currentPage === 'index.html' && href === 'index.html')
    ) {
      link.classList.add('active');
    }
  });

  /* --- Mobile nav toggle --- */
  const toggle = document.querySelector('.nav-toggle');
  const navList = document.querySelector('.nav-list');
  if (toggle && navList) {
    toggle.addEventListener('click', () => {
      const isOpen = navList.classList.toggle('open');
      toggle.setAttribute('aria-expanded', isOpen);
    });
    navList.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        navList.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* --- Contact form --- */
  const form = document.getElementById('contactForm');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const btn      = form.querySelector('.btn-submit');
    const feedback = document.getElementById('formFeedback');

    // Reset state
    feedback.className = 'form-feedback';
    feedback.textContent = '';

    // Loading
    btn.disabled = true;
    btn.textContent = 'Sending…';

    try {
      // 1. Get reCAPTCHA v3 token
      const token = await grecaptcha.execute(RECAPTCHA_SITE_KEY, { action: 'contact' });

      // 2. Build form data (includes all named fields)
      const data = new FormData(form);
      data.set('g-recaptcha-response', token);

      // 3. POST to Formspree
      const res = await fetch(`https://formspree.io/f/${FORMSPREE_ID}`, {
        method: 'POST',
        body: data,
        headers: { 'Accept': 'application/json' }
      });

      if (res.ok) {
        feedback.className = 'form-feedback form-feedback--success';
        feedback.textContent = 'Message sent! I\'ll be in touch soon.';
        form.reset();
        btn.textContent = 'Send Message';
        btn.disabled = false;
      } else {
        const body = await res.json();
        const msg = body?.errors?.map(err => err.message).join(', ')
                    || 'Something went wrong. Please try again.';
        throw new Error(msg);
      }

    } catch (err) {
      feedback.className = 'form-feedback form-feedback--error';
      feedback.textContent = err.message || 'Something went wrong. Please try again.';
      btn.textContent = 'Send Message';
      btn.disabled = false;
    }
  });

});
