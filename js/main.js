/* Navigation and hosted-only integrations for the plain HTML website. */
(() => {
  'use strict';
  document.documentElement.classList.add('js-enabled');

  const hostname = location.hostname.toLowerCase();
  const hostedProtocol = ['http:', 'https:'].includes(location.protocol);
  const isProduction = hostedProtocol && ['shannonstrings.com', 'www.shannonstrings.com'].includes(hostname);
  const isPreview = hostedProtocol && hostname === 'preview.shannonstrings.com';
  const environment = isProduction ? 'production' : isPreview ? 'preview' : 'local';
  const isHosted = isProduction || isPreview;
  document.body.dataset.environment = environment;

  const year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());
  const toggle = document.querySelector('.nav-toggle');
  const navList = document.querySelector('.nav-list');
  if (toggle && navList) {
    const setNavigationOpen = isOpen => {
      navList.classList.toggle('open', isOpen);
      toggle.setAttribute('aria-expanded', String(isOpen));
      toggle.setAttribute('aria-label', isOpen ? 'Close navigation' : 'Open navigation');
      const icon = toggle.querySelector('.bi');
      if (icon) { icon.classList.toggle('bi-list', !isOpen); icon.classList.toggle('bi-x-lg', isOpen); }
    };
    toggle.addEventListener('click', () => setNavigationOpen(!navList.classList.contains('open')));
    navList.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setNavigationOpen(false)));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && navList.classList.contains('open')) { setNavigationOpen(false); toggle.focus(); }
    });
    const desktopQuery = window.matchMedia('(min-width: 901px)');
    desktopQuery.addEventListener('change', event => { if (event.matches) setNavigationOpen(false); });
  }

  const form = document.getElementById('contactForm');
  const button = form?.querySelector('.btn-submit');
  const feedback = document.getElementById('formFeedback');
  const widget = form?.querySelector('.cf-turnstile');
  let formReady = false;
  const buttonLabel = () => form?.dataset.submitLabel || button?.dataset.defaultLabel || 'Send Message';
  if (button) button.dataset.defaultLabel = button.textContent.trim();

  function showFeedback(message, state) {
    if (!feedback) return;
    feedback.className = `form-feedback form-feedback--${state}`;
    feedback.textContent = message;
    feedback.focus({ preventScroll: true });
  }
  function resetChallenge() {
    if (window.turnstile && typeof window.turnstile.reset === 'function') {
      try { window.turnstile.reset(); } catch { /* The widget may not have finished initializing. */ }
    }
  }
  function loadScript(id, source) {
    if (document.getElementById(id)) return;
    const script = document.createElement('script'); script.id = id; script.src = source; script.async = true; document.head.append(script);
  }

  if (form) {
    form.dataset.environment = environment;
    form.action = '#';
    form.method = 'post';
    if (widget) widget.hidden = !isHosted;
    const note = form.querySelector('.form-environment-note') || document.createElement('p');
    note.className = 'form-note form-environment-note';
    note.textContent = isPreview ? "Preview form: submissions are sent to Shannon's real inbox." : !isHosted ? 'Local preview: this form does not send messages.' : '';
    note.hidden = isProduction;
    if (!note.isConnected) button.before(note);
    if (isPreview && !form.querySelector('[name="websiteEnvironment"]')) {
      const field = document.createElement('input'); field.type = 'hidden'; field.name = 'websiteEnvironment'; field.value = 'preview'; form.append(field);
    }
    if (!isHosted) button.disabled = false;

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (button.disabled || !form.reportValidity()) return;
      feedback.className = 'form-feedback'; feedback.textContent = '';
      // Check the actual hostname; a changed HTML data attribute cannot enable sending locally.
      if (!isHosted) { showFeedback('This is a local preview. Your message has not been sent.', 'info'); return; }
      if (!formReady) { showFeedback('The contact form is unavailable right now. Please use the email link.', 'error'); return; }
      const data = new FormData(form);
      if (widget && !data.get('cf-turnstile-response')) {
        showFeedback('Please complete the security check before sending. If it does not load, refresh this page or use the email link.', 'error'); return;
      }
      button.disabled = true; form.dataset.sending = 'true'; button.textContent = 'Sending…';
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 30000);
      try {
        const response = await fetch(form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' }, signal: controller.signal });
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          const message = Array.isArray(body?.errors) ? body.errors.map(error => error.message).filter(value => typeof value === 'string').join(' ') : '';
          throw new Error(message || 'Something went wrong. Please try again.');
        }
        form.reset(); showFeedback(form.dataset.successMessage || "Message sent! I'll be in touch soon.", 'success');
      } catch (error) {
        showFeedback(error.name === 'AbortError'
          ? 'The request timed out. Your message may have been received. Please wait a moment before trying again, or contact Shannon by email.'
          : error.message || 'Something went wrong. Please try again.', 'error');
      } finally {
        window.clearTimeout(timeout); form.dataset.sending = 'false'; button.disabled = false; button.textContent = buttonLabel(); resetChallenge();
      }
    });
  }

  // CMS text updates never replace the form, menu, or their event listeners.
  document.addEventListener('cms:updated', () => {
    if (button && form.dataset.sending !== 'true') button.textContent = buttonLabel();
  });
  Promise.resolve(window.ShannonStringsCMSReady).then(data => {
    const settings = data?.integrations || {
      formspreeId: form?.dataset.formspreeId || '',
      turnstileSiteKey: widget?.dataset.sitekey || '',
      analyticsId: document.body.dataset.analyticsId || ''
    };
    if (isProduction && /^G-[A-Z0-9]+$/.test(settings.analyticsId || '')) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date()); window.gtag('config', settings.analyticsId);
      loadScript('site-google-analytics', 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(settings.analyticsId));
    }
    if (!form || !isHosted) return;
    if (!/^[a-z\d]{6,32}$/i.test(settings.formspreeId || '') || !/^[a-z\d_-]{10,100}$/i.test(settings.turnstileSiteKey || '')) {
      button.disabled = true; showFeedback('The contact form is unavailable right now. Please use the email link.', 'error'); return;
    }
    form.action = 'https://formspree.io/f/' + settings.formspreeId;
    widget.dataset.sitekey = settings.turnstileSiteKey; widget.hidden = false;
    formReady = true; button.disabled = false; button.textContent = buttonLabel();
    loadScript('site-turnstile', 'https://challenges.cloudflare.com/turnstile/v0/api.js');
  });
})();
