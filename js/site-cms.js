/* Pages CMS content for the plain HTML site. No build tools or dependencies. */
(() => {
  'use strict';

  const page = document.body.dataset.page;
  const pages = { home: '/', about: '/about.html', services: '/services.html', media: '/media.html', contact: '/contact.html' };
  const canonicalOrigin = 'https://shannonstrings.com';
  const hostname = location.hostname.toLowerCase();
  const hostedProtocol = ['http:', 'https:'].includes(location.protocol);
  const environment = hostedProtocol && ['shannonstrings.com', 'www.shannonstrings.com'].includes(hostname)
    ? 'production' : hostedProtocol && hostname === 'preview.shannonstrings.com' ? 'preview' : 'local';
  document.body.dataset.environment = environment;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const text = value => typeof value === 'string' ? value : '';
  const isObject = value => value && typeof value === 'object' && !Array.isArray(value);
  const objects = value => Array.isArray(value) ? value.filter(isObject) : [];
  const strings = value => Array.isArray(value) ? value.filter(item => typeof item === 'string' && item.trim()) : [];
  const el = (tag, className = '', value) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof value === 'string') node.textContent = value;
    return node;
  };
  const set = (node, value, optional = false) => {
    if (!node || (!optional && typeof value !== 'string')) return;
    node.textContent = text(value);
    if (optional) node.hidden = !text(value).trim();
  };

  function safeURL(value, externalOnly = false) {
    const raw = text(value).trim();
    if (!raw || /[\u0000-\u0020\u007f\\]/.test(raw) || raw.startsWith('//')) return '';
    const scheme = raw.match(/^([a-z][a-z\d+.-]*):/i);
    if (scheme) {
      if (!/^(https?|mailto|tel)$/i.test(scheme[1])) return '';
      if (externalOnly && !/^https?$/i.test(scheme[1])) return '';
      try {
        const url = new URL(raw);
        if (url.username || url.password) return '';
        return url.href;
      } catch { return ''; }
    }
    if (externalOnly) return '';
    // Relative paths also work when the included HTML is opened from disk.
    return raw.replace(/^\//, '');
  }

  function localImage(value) {
    let raw = text(value).trim().replace(/^\//, '');
    if (!raw.startsWith('images/') || /[?#\\\u0000-\u001f\u007f]/.test(raw)) return '';
    try {
      raw = decodeURIComponent(raw);
      if (/[?#\\\u0000-\u001f\u007f]/.test(raw) || raw.split('/').some(part => part === '.' || part === '..')) return '';
      if (!/^images\/.+\.(png|jpe?g|gif|webp|avif|ico|svg)$/i.test(raw)) return '';
      return raw.split('/').map(part => encodeURIComponent(part)).join('/');
    } catch { return ''; }
  }

  function image(node, path, alt) {
    if (!node) return;
    const next = localImage(path);
    if (next) {
      const previous = node.getAttribute('src');
      const previousAlt = node.alt;
      if (previous && previous !== next) {
        node.addEventListener('error', () => { node.src = previous; node.alt = previousAlt; }, { once: true });
      }
      node.src = next;
    }
    if (typeof alt === 'string') node.alt = alt;
  }

  // Parse inside an inert template, then reconstruct a safe fragment for the live page.
  const allowedTags = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'blockquote', 'h2', 'h3', 'h4', 'hr', 'a']);
  const blockedTags = new Set(['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template', 'noscript', 'form', 'input', 'button', 'textarea', 'select', 'option', 'link', 'meta', 'base', 'img', 'audio', 'video', 'source']);
  function richFragment(value) {
    const source = new DOMParser().parseFromString('<template></template>', 'text/html');
    const template = source.querySelector('template');
    template.innerHTML = text(value);
    const fragment = document.createDocumentFragment();
    const copy = (input, parent) => {
      if (input.nodeType === Node.TEXT_NODE) { parent.append(document.createTextNode(input.nodeValue)); return; }
      if (input.nodeType !== Node.ELEMENT_NODE) return;
      const tag = input.tagName.toLowerCase();
      if (blockedTags.has(tag)) return;
      if (!allowedTags.has(tag)) { [...input.childNodes].forEach(child => copy(child, parent)); return; }
      const output = el(tag);
      if (tag === 'a') {
        const href = safeURL(input.getAttribute('href'));
        if (href) output.setAttribute('href', href);
        if (input.hasAttribute('title')) output.title = input.getAttribute('title');
      }
      [...input.childNodes].forEach(child => copy(child, output));
      parent.append(output);
    };
    [...template.content.childNodes].forEach(node => copy(node, fragment));
    return fragment;
  }
  function rich(node, value) {
    if (node) node.replaceChildren(richFragment(value));
    return node;
  }
  const richText = value => richFragment(value).textContent;
  const iconNames = { instagram: 'instagram', youtube: 'youtube', tiktok: 'tiktok', audio: 'headphones', video: 'play-circle', link: 'link-45deg' };
  function icon(platform) {
    const node = el('i', 'bi bi-' + (iconNames[platform] || 'link-45deg'));
    node.setAttribute('aria-hidden', 'true');
    return node;
  }

  function meta(name, value, property = false) {
    const attribute = property ? 'property' : 'name';
    const node = $(`meta[${attribute}="${name}"]`) || document.head.appendChild(el('meta'));
    node.setAttribute(attribute, name);
    node.content = text(value);
  }
  if (environment !== 'production') meta('robots', 'noindex, nofollow, noarchive');
  if (environment === 'preview' && !$('.preview-banner')) {
    const banner = el('div', 'preview-banner');
    banner.setAttribute('role', 'note');
    const message = el('div');
    message.append(el('strong', '', 'Preview site'), el('span', '', 'Changes here are not yet live. Contact forms send real inquiries.'));
    const link = el('a', '', 'Open Pages CMS ');
    link.href = 'https://app.pagescms.org/'; link.target = '_blank'; link.rel = 'noopener noreferrer';
    const symbol = el('i', 'bi bi-box-arrow-up-right'); symbol.setAttribute('aria-hidden', 'true'); link.append(symbol);
    banner.append(message, link); document.body.prepend(banner);
  }

  function profiles(data) {
    return objects(data.socialLinks).map(item => ({ ...item, url: safeURL(item.url, true) })).filter(item => item.url && text(item.label));
  }
  function socialLink(item, label = false) {
    const link = el('a');
    link.href = item.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
    link.append(icon(item.platform));
    if (label) link.append(document.createTextNode(text(item.label))); else link.setAttribute('aria-label', text(item.label));
    return link;
  }
  function emailLink(address, label = false) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(address))) return null;
    const link = el('a'); link.href = 'mailto:' + address;
    const symbol = el('i', 'bi bi-envelope-fill'); symbol.setAttribute('aria-hidden', 'true'); link.append(symbol);
    if (label) link.append(document.createTextNode(address)); else link.setAttribute('aria-label', 'Email');
    return link;
  }
  function applySite(data) {
    image($('.header-logo .logo-full'), data.logo, data.logoAlt);
    image($('.header-logo .logo-icon'), data.compactLogo, data.logoAlt);
    image($('.footer-logo img'), data.footerLogo, data.logoAlt);
    const favicon = localImage(data.favicon);
    if (favicon && $('link[rel="icon"]')) $('link[rel="icon"]').href = favicon;
    set($('.header-cta .btn-contact'), data.headerButtonText);
    set($('.footer-logo p'), data.footerDescription, true);
    set($('.footer-bottom > span:last-child'), data.location);
    const copyright = $('.footer-bottom > span:first-child');
    if (copyright && text(data.name)) {
      const year = $('#year') || el('span'); year.id = 'year'; year.textContent = new Date().getFullYear();
      copyright.replaceChildren('© ', year, ` ${data.name}. All rights reserved.`);
    }
    const social = profiles(data);
    ['.header-socials', '.footer-socials'].forEach(selector => {
      const node = $(selector);
      if (!node) return;
      const links = social.map(item => socialLink(item));
      const email = emailLink(data.email); if (email) links.push(email);
      node.replaceChildren(...links);
    });
    const sidebar = $('.sidebar-social-list');
    if (sidebar) {
      const rows = social.map(item => { const li = el('li'); li.append(socialLink(item, true)); return li; });
      const email = emailLink(data.email, true);
      if (email) { const li = el('li'); li.append(email); rows.push(li); }
      sidebar.replaceChildren(...rows);
    }
    set($('.contact-sidebar > .section-label'), data.contactSidebarHeading);
    const info = $('.sidebar-info p');
    if (info) {
      info.replaceChildren(text(data.contactLocationPrefix) ? text(data.contactLocationPrefix) + ' ' : '', el('strong', '', text(data.location)));
      if (text(data.contactAvailability)) info.append(el('br'), text(data.contactAvailability));
    }
    // Keep the contact fallback address current without touching the form itself.
    $$('.form-email-fallback a').forEach(link => { const address = emailLink(data.email); if (address) { link.href = address.href; link.textContent = data.email; } });
  }

  function applyHome(data) {
    const hero = isObject(data.hero) ? data.hero : {};
    image($('.hero-img'), hero.image, hero.imageAlt);
    const position = ['center 40%', 'center center', 'center top', 'center bottom', 'left center', 'right center'].includes(hero.position) ? hero.position : 'center 40%';
    if ($('.hero-img')) $('.hero-img').style.objectPosition = position;
    set($('.hero-eyebrow'), hero.eyebrow); set($('.hero-title'), hero.title);
    if (typeof data.introduction === 'string') rich($('.home-intro'), data.introduction);
    set($('.services-section .section-label'), data.servicesEyebrow);
    set($('.services-section .section-title'), data.servicesTitle);
  }
  function cta(node, label, url) {
    if (!node) return;
    const href = safeURL(url);
    node.hidden = !text(label) || !href;
    if (href) node.href = href;
    node.textContent = text(label);
  }
  function applyAbout(data) {
    image($('.about-photo img'), data.photo, data.photoAlt);
    set($('.about-photo-caption'), data.photoCaption, true);
    const locationLabel = $('.about-content .location');
    if (locationLabel) { locationLabel.hidden = !text(data.location); const pin = el('i', 'bi bi-geo-alt-fill'); pin.setAttribute('aria-hidden', 'true'); locationLabel.replaceChildren(pin, text(data.location)); }
    const title = $('.about-content h1');
    if (title && text(data.greeting) && text(data.highlightedName)) title.replaceChildren(data.greeting + ' ', el('span', '', data.highlightedName));
    if (typeof data.body === 'string') rich($('.about-content > .rich-text'), data.body);
    cta($('.about-cta a'), data.buttonText, data.buttonUrl);
  }
  function applyServices(data) {
    if (page === 'services') { set($('.page-hero h1'), data.title); set($('.page-hero p'), data.introduction, true); }
    const items = objects(data.items);
    const grid = $('.services-grid');
    if (grid) {
      grid.replaceChildren(...items.map((item, index) => {
        const article = el('article', 'service-card');
        const container = page === 'home' ? el('a') : article;
        if (page === 'home') { container.href = `services.html#service-${index + 1}`; article.append(container); }
        const path = localImage(item.image);
        if (path) { const photo = el('img'); photo.src = path; photo.alt = text(item.imageAlt); photo.loading = 'lazy'; container.append(photo); }
        const overlay = el('div', 'service-card-overlay');
        if (text(item.cardSubtitle)) overlay.append(el('p', 'service-card-sub', item.cardSubtitle));
        overlay.append(el(page === 'home' ? 'h3' : 'h2', 'service-card-title', text(item.name)));
        container.append(overlay); return article;
      }));
    }
    const details = $('.services-detail-grid');
    if (details) {
      details.replaceChildren(...items.map((item, index) => {
        const node = el('div', 'service-detail-item'); node.id = `service-${index + 1}`;
        node.append(el('h3', '', text(item.name)), rich(el('div', 'rich-text'), item.description));
        const available = strings(item.availableFor);
        if (available.length) { const list = el('p', 'service-availability'); if (text(data.availabilityLabel)) list.append(el('strong', '', data.availabilityLabel), ' '); list.append(available.join(' · ')); node.append(list); }
        return node;
      }));
    }
    cta($('.services-cta a'), data.buttonText, data.buttonUrl);
    const select = $('#service');
    if (select) {
      const selected = select.value;
      const empty = el('option', '', 'Select a service…'); empty.value = ''; empty.disabled = true; empty.defaultSelected = true;
      const options = items.map(item => { const option = el('option', '', text(item.name)); option.value = text(item.inquiryValue); return option; });
      const other = el('option', '', 'Other / General'); other.value = 'other';
      select.replaceChildren(empty, ...options, other);
      select.value = options.some(option => option.value === selected) || selected === 'other' ? selected : '';
    }
  }
  function applyContact(data) {
    if (page === 'contact') { set($('.page-hero h1'), data.title); set($('.page-hero p'), data.introduction, true); }
    set($('.contact-form .section-label'), data.formEyebrow); set($('.contact-form .section-title'), data.formTitle);
    const form = $('#contactForm');
    if (!form) return;
    if (typeof data.successMessage === 'string') form.dataset.successMessage = data.successMessage;
    if (text(data.submitLabel)) {
      form.dataset.submitLabel = data.submitLabel;
      if (form.dataset.sending !== 'true') set($('.btn-submit', form), data.submitLabel);
    }
  }
  function applyMedia(data, site) {
    const main = $('#main-content');
    if (!main) return;
    const items = objects(data.items).map(item => ({ ...item, url: safeURL(item.url, true) })).filter(item => item.url && text(item.title));
    const section = el('section', items.length ? 'media-section' : 'coming-soon-section');
    if (items.length) {
      const header = el('div', 'section-header');
      header.append(el('h1', 'section-title', text(data.title)), rich(el('div', 'rich-text'), data.description)); section.append(header);
      const grid = el('div', 'media-grid');
      items.forEach(item => {
        const article = el('article', 'media-card'); const path = localImage(item.thumbnail);
        if (path) { const photo = el('img'); photo.src = path; photo.alt = text(item.thumbnailAlt); photo.loading = 'lazy'; article.append(photo); }
        const body = el('div', 'media-card-body'); body.append(el('h2', '', item.title));
        if (text(item.description)) body.append(rich(el('div', 'rich-text'), item.description));
        const link = el('a', 'btn-outline'); link.href = item.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
        link.append(icon(item.platform), text(item.linkText) || 'Open recording', el('span', 'visually-hidden', `: ${item.title} (opens in a new tab)`));
        body.append(link); article.append(body); grid.append(article);
      });
      section.append(grid);
    } else {
      const inner = el('div', 'coming-soon-inner'); const path = localImage(data.placeholderImage);
      if (path) { const logo = el('img', 'coming-soon-icon'); logo.src = path; logo.alt = ''; logo.setAttribute('aria-hidden', 'true'); inner.append(logo); }
      inner.append(el('h1', '', text(data.emptyTitle)), rich(el('div', 'rich-text'), data.emptyMessage));
      const links = el('div', 'media-social-buttons');
      profiles(site).forEach(item => { const link = el('a', 'btn-outline', item.label); link.href = item.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; links.append(link); });
      inner.append(links); section.append(inner);
    }
    // Media has no forms or interactive controls whose listeners need preserving.
    main.replaceChildren(section);
  }

  function applyHead(data) {
    if (document.documentElement.dataset.seoRendered === 'true') return;
    const selected = data[page];
    const seo = isObject(selected?.seo) ? selected.seo : {};
    const hero = isObject(data.home.hero) ? data.home.hero : {};
    if (text(seo.title)) document.title = seo.title;
    meta('description', seo.description);
    const canonical = canonicalOrigin + (pages[page] || '/');
    const link = $('link[rel="canonical"]') || document.head.appendChild(el('link')); link.rel = 'canonical'; link.href = canonical;
    const sharingPath = localImage(seo.image) || localImage(hero.image);
    const sharingImage = sharingPath ? canonicalOrigin + '/' + sharingPath : '';
    const alt = text(seo.imageAlt) || text(hero.imageAlt);
    meta('og:type', ['website', 'profile'].includes(seo.ogType) ? seo.ogType : 'website', true);
    meta('og:site_name', text(data.site.name) + ' — Violinist', true);
    meta('og:title', text(seo.ogTitle) || text(seo.title), true);
    meta('og:description', text(seo.ogDescription) || text(seo.description), true);
    meta('og:url', canonical, true); meta('og:image', sharingImage, true); meta('og:image:alt', alt, true);
    meta('twitter:title', text(seo.twitterTitle) || text(seo.ogTitle) || text(seo.title));
    meta('twitter:description', text(seo.twitterDescription) || text(seo.ogDescription) || text(seo.description));
    meta('twitter:image', sharingImage); meta('twitter:image:alt', alt);
    const person = { '@type': 'Person', '@id': canonicalOrigin + '/#shannon', name: text(data.site.name), jobTitle: text(data.site.jobTitle), url: canonicalOrigin + '/', image: canonicalOrigin + '/' + localImage(data.about.photo), email: text(data.site.email), address: { '@type': 'PostalAddress', addressLocality: 'Buffalo', addressRegion: 'NY', addressCountry: 'US' }, sameAs: profiles(data.site).map(item => item.url) };
    const services = objects(data.services.items).map(item => ({ '@type': 'Service', name: text(item.name), description: richText(item.description), provider: { '@id': person['@id'] }, areaServed: 'Western New York' }));
    let schema;
    if (page === 'home') {
      person.description = text(data.home.seo?.description);
      person.areaServed = ['Buffalo, NY', 'Western New York', 'Niagara Falls, NY', 'Rochester, NY'];
      person.hasOfferCatalog = { '@type': 'OfferCatalog', name: 'Violin Services', itemListElement: services.map(item => ({ '@type': 'Offer', itemOffered: item })) };
      schema = { '@context': 'https://schema.org', '@graph': [person, { '@type': 'LocalBusiness', '@id': canonicalOrigin + '/#business', name: text(data.site.name) + ' — Violinist', description: text(data.home.seo?.description), url: canonicalOrigin + '/', image: person.image, email: person.email, address: person.address, areaServed: 'Western New York', sameAs: person.sameAs }] };
    } else if (page === 'about') schema = { '@context': 'https://schema.org', '@type': 'ProfilePage', mainEntity: person };
    else if (page === 'services') schema = { '@context': 'https://schema.org', '@type': 'ItemList', name: text(data.site.name) + ' Violin Services', description: text(data.services.seo?.description), url: canonical, itemListElement: services.map((item, index) => ({ '@type': 'ListItem', position: index + 1, item })) };
    if (schema) {
      $$('script[type="application/ld+json"]').forEach(node => node.remove());
      const script = el('script'); script.type = 'application/ld+json'; script.textContent = JSON.stringify(schema).replace(/</g, '\\u003c'); document.head.append(script);
    }
  }

  // The HTML remains readable from disk and whenever JSON cannot be fetched.
  if (location.protocol === 'file:') {
    window.ShannonStringsCMSReady = Promise.resolve(null);
    return;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  window.ShannonStringsCMSReady = Promise.all(['site', 'home', 'about', 'services', 'media', 'contact', 'integrations'].map(async name => {
    const response = await fetch(`content/${name}.json`, { cache: 'no-store', credentials: 'same-origin', headers: { Accept: 'application/json' }, signal: controller.signal });
    if (!response.ok) throw new Error('Content request failed.');
    const value = await response.json();
    if (!isObject(value)) throw new Error('Invalid content file.');
    return [name, value];
  })).then(entries => {
    const data = Object.fromEntries(entries);
    applySite(data.site);
    if (page === 'home') applyHome(data.home);
    if (page === 'about') applyAbout(data.about);
    if (['home', 'services', 'contact'].includes(page)) applyServices(data.services);
    if (['home', 'contact'].includes(page)) applyContact(data.contact);
    if (page === 'media') applyMedia(data.media, data.site);
    applyHead(data);
    document.documentElement.dataset.cmsReady = 'true';
    document.dispatchEvent(new CustomEvent('cms:updated', { detail: { data } }));
    return data;
  }).catch(() => {
    document.documentElement.dataset.cmsReady = 'fallback';
    console.warn('CMS content could not be loaded; showing the included site content.');
    return null;
  }).finally(() => clearTimeout(timeout));
})();
