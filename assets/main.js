(() => {
  const root = document.documentElement;
  const languageSwitch = document.querySelector('.language-switch');
  const languageButtons = [...document.querySelectorAll('[data-language]')];
  const themeButton = document.querySelector('#theme');
  const themeLabel = themeButton.querySelector('.theme-label');
  const translations = [...document.querySelectorAll('[data-zh]')];
  const english = new Map(translations.map(node => [node, node.textContent]));
  const ariaLabels = [...document.querySelectorAll('[data-aria-zh]')]
    .map(node => ({ node, en: node.getAttribute('aria-label'), zh: node.dataset.ariaZh }));
  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const save = (key, value) => { try { localStorage.setItem(key, value); } catch { /* Preferences remain usable without storage. */ } };
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  // Each page load starts in English; language changes apply to this visit.
  let language = 'en';
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  let preferredTheme = read('homepage-theme');
  if (!['light', 'dark'].includes(preferredTheme)) preferredTheme = null;
  let langTransitionTimer = null;

  function updateLanguageSlider() {
    if (!languageSwitch) return;
    const activeButton = languageButtons.find(button => button.dataset.language === language);
    if (!activeButton) return;
    languageSwitch.style.setProperty('--slider-x', `${activeButton.offsetLeft}px`);
    languageSwitch.style.setProperty('--slider-w', `${activeButton.offsetWidth}px`);
    languageSwitch.style.setProperty('--slider-opacity', '1');
  }

  function updateThemeLabel() {
    const dark = root.dataset.theme === 'dark';
    const shortLabel = language === 'zh' ? (dark ? '浅色' : '深色') : (dark ? 'Light' : 'Dark');
    const ariaLabel = language === 'zh' ? (dark ? '切换为浅色模式' : '切换为深色模式') : (dark ? 'Switch to light mode' : 'Switch to dark mode');
    if (themeLabel) themeLabel.textContent = shortLabel;
    else themeButton.textContent = shortLabel;
    themeButton.setAttribute('aria-label', ariaLabel);
  }

  const emailLink = document.querySelector('.email-copy');
  const emailFeedback = document.querySelector('.email-feedback');
  const emailStatus = document.querySelector('.email-status');

  function updateEmailLabels() {
    if (!emailLink) return;
    const address = emailLink.dataset.email || '';
    emailLink.setAttribute('title', language === 'zh' ? '点击复制邮箱' : 'Click to copy email');
    emailLink.setAttribute('aria-label', language === 'zh' ? `复制邮箱地址 ${address}` : `Copy email address ${address}`);
  }

  // Anchor a visible block near the reading edge, even when its heading is offscreen.
  function readingPosition() {
    if (window.scrollY <= 0) return null;
    const edge = parseFloat(getComputedStyle(root).scrollPaddingTop);
    const blocks = document.querySelectorAll(
      'main h2, #about p, .research-list li, .keywords, ' +
      '.venue-mark, .publication h3, .authors, .venue, .paper-ratings, ' +
      '.paper-links summary, details[open] .paper-panel, .news-list li, .education-row, footer'
    );
    for (const block of blocks) {
      const { top, bottom } = block.getBoundingClientRect();
      if (bottom > edge && top < window.innerHeight) {
        // Avoid carrying fractional scroll rounding into the next language switch.
        return { block, top: Math.abs(top - edge) < 1 ? edge : top };
      }
    }
    return null;
  }

  function commitLanguageText(preservePosition = false) {
    const anchor = preservePosition && readingPosition();
    clearCopyFeedback();
    root.lang = language === 'zh' ? 'zh-CN' : 'en';
    translations.forEach(node => {
      node.textContent = language === 'zh' ? node.dataset.zh : english.get(node);
    });
    ariaLabels.forEach(label => label.node.setAttribute('aria-label', label[language]));
    updateThemeLabel();
    updateEmailLabels();
    if (anchor) {
      const delta = anchor.block.getBoundingClientRect().top - anchor.top;
      if (Math.abs(delta) >= 0.5) window.scrollBy({ top: delta, behavior: 'instant' });
    }
    scheduleScrollSpy();
  }

  function applyLanguage(animate = false) {
    clearTimeout(langTransitionTimer);
    languageButtons.forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.language === language));
    });
    updateLanguageSlider();

    if (!animate || reducedMotion.matches) {
      root.classList.remove('is-lang-out');
      commitLanguageText(animate);
      return;
    }

    root.classList.add('is-lang-out');
    langTransitionTimer = setTimeout(() => {
      commitLanguageText(true);
      root.classList.remove('is-lang-out');
    }, 100);
  }

  function applyTheme() {
    root.dataset.theme = preferredTheme || (systemTheme.matches ? 'dark' : 'light');
    updateThemeLabel();
  }

  languageButtons.forEach(button => button.addEventListener('click', () => {
    if (language === button.dataset.language) return;
    language = button.dataset.language;
    applyLanguage(true);
  }));

  themeButton.addEventListener('click', () => {
    preferredTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    save('homepage-theme', preferredTheme);
    applyTheme();
  });

  systemTheme.addEventListener('change', () => { if (!preferredTheme) applyTheme(); });
  window.addEventListener('resize', updateLanguageSlider, { passive: true });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(updateLanguageSlider).catch(() => {});
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch { /* Fall back to execCommand below. */ }
    }
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    helper.style.pointerEvents = 'none';
    const focused = document.activeElement;
    document.body.appendChild(helper);
    helper.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    helper.remove();
    focused?.focus({ preventScroll: true });
    return copied;
  }

  function selectNodeText(node) {
    if (!node || !window.getSelection) return;
    const range = document.createRange();
    range.selectNodeContents(node);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }

  // Only the most recent copy operation owns the selection and feedback.
  let copyResetTimer;
  let activeCopy = null;

  function clearCopyFeedback() {
    if (!activeCopy) return;
    clearTimeout(copyResetTimer);
    const { control, status, label } = activeCopy;
    control.classList.remove('is-copied');
    status.textContent = '';
    status.classList.add('sr-only');
    if (label) label.textContent = language === 'zh' ? label.dataset.zh : english.get(label);
    activeCopy = null;
  }

  async function copyWithFeedback(control, source, status) {
    clearCopyFeedback();
    const label = control === emailLink ? null : control.querySelector('span');
    const operation = { control, status, label };
    activeCopy = operation;
    const copied = await copyText(source.textContent.trim());
    if (activeCopy !== operation) return;
    if (copied) {
      const message = language === 'zh' ? (label ? '已复制' : '已复制邮箱') : 'Copied';
      (label || emailFeedback).textContent = message;
      control.classList.add('is-copied');
      status.textContent = message;
    } else {
      selectNodeText(source);
      status.classList.remove('sr-only');
      status.textContent = language === 'zh' ? '已选中文字，请手动复制' : 'Text selected. Copy manually.';
    }
    copyResetTimer = setTimeout(clearCopyFeedback, copied ? 1600 : 5000);
  }

  // Preserve mailto: for modified clicks, the context menu and no-JS browsing.
  if (emailLink) {
    const emailAddressEl = emailLink.querySelector('.email-address');
    emailLink.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      copyWithFeedback(emailLink, emailAddressEl, emailStatus);
    });
  }

  const panels = [...document.querySelectorAll('details[name="publication-panel"]')];

  function keepSummaryVisible(summary) {
    const edge = parseFloat(getComputedStyle(root).scrollPaddingTop);
    if (summary.getBoundingClientRect().top < edge - 0.5) {
      summary.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }

  function watchCollapsingPanels(panel, summary) {
    if (reducedMotion.matches || !('ResizeObserver' in window)) return;
    // A preceding paper can keep shrinking after the native toggle event.
    for (const other of panels) {
      if (other === panel) break;
      if (other.parentElement === panel.parentElement) continue;
      const clip = other.querySelector('.panel-clip');
      if (!clip?.offsetHeight) continue;
      const observer = new ResizeObserver(([entry]) => {
        if (panel.open) keepSummaryVisible(summary);
        if (!panel.open || !entry.contentRect.height) observer.disconnect();
      });
      observer.observe(clip);
    }
  }

  panels.forEach(panel => {
    const summary = panel.querySelector('summary');
    const button = panel.querySelector('.panel-copy');
    const source = document.getElementById(button.dataset.copyTarget);
    panel.addEventListener('toggle', () => {
      if (!panel.open) {
        if (activeCopy?.control === button) clearCopyFeedback();
        return;
      }
      // Older browsers ignore the exclusive group on <details name="…">.
      if (!('name' in panel)) {
        panels.forEach(other => {
          if (other !== panel) other.open = false;
        });
      }
      keepSummaryVisible(summary);
      watchCollapsingPanels(panel, summary);
    });

    if (!source) return;
    const status = document.createElement('div');
    status.className = 'panel-status sr-only';
    status.setAttribute('role', 'status');
    source.before(status);
    button.hidden = false;
    button.addEventListener('click', () => copyWithFeedback(button, source, status));
  });

  // Lightweight section scroll-spy for sidebar navigation.
  const navLinks = [...document.querySelectorAll('.section-nav a[href^="#"]')];
  const trackedSections = navLinks
    .map(link => ({ link, section: document.querySelector(link.getAttribute('href')) }))
    .filter(item => item.section);

  function setActiveLink(activeLink) {
    if (activeLink.hasAttribute('aria-current')) return;
    activeLink.parentElement.style.setProperty('--nav-index', navLinks.indexOf(activeLink));
    navLinks.forEach(link => {
      const isCurrent = link === activeLink;
      link.classList.toggle('is-active', isCurrent);
      if (isCurrent) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  }

  let ticking = false;
  function updateScrollSpy() {
    ticking = false;
    if (!trackedSections.length) return;
    const atBottom = window.innerHeight + window.scrollY >= root.scrollHeight - 1;
    if (atBottom) {
      // Several anchors can share the last scroll position on a tall screen.
      const target = document.querySelector(':target');
      const offset = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
      const anchored = target && target.getBoundingClientRect().top >= offset - 1
        && trackedSections.find(({ section }) => section.contains(target));
      const fallback = window.scrollY > 0 ? trackedSections.length - 1 : 0;
      setActiveLink(anchored ? anchored.link : trackedSections[fallback].link);
      return;
    }
    let current = trackedSections[0].link;
    for (const { link, section } of trackedSections) {
      if (section.getBoundingClientRect().top <= 140) current = link;
    }
    setActiveLink(current);
  }

  function scheduleScrollSpy() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(updateScrollSpy);
  }

  window.addEventListener('scroll', scheduleScrollSpy, { passive: true });
  window.addEventListener('hashchange', scheduleScrollSpy);
  window.addEventListener('resize', scheduleScrollSpy);
  if ('ResizeObserver' in window) {
    new ResizeObserver(scheduleScrollSpy).observe(document.querySelector('main'));
  }

  applyTheme();
  applyLanguage();
  [...languageButtons, themeButton].forEach(button => { button.disabled = false; });
  requestAnimationFrame(() => {
    updateLanguageSlider();
    requestAnimationFrame(() => root.classList.add('theme-ready'));
  });
})();
