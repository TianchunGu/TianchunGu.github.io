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
  let activeThemeTransition = null;
  let themeFallbackTimer = null;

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
      'main h2, #research, .keywords, .venue-mark, .publication h3, .authors, .venue, .paper-ratings, ' +
      '.paper-links summary, .paper-panel, .news-list li, .education-row, footer'
    );
    for (const block of blocks) {
      const { top, bottom } = block.getBoundingClientRect();
      if (bottom > edge && top < window.innerHeight) return { block, top };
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

  function applyThemeFallback() {
    clearTimeout(themeFallbackTimer);
    if (!reducedMotion.matches) {
      root.classList.add('theme-transitioning');
      themeFallbackTimer = setTimeout(() => {
        root.classList.remove('theme-transitioning');
      }, 760);
    } else {
      root.classList.remove('theme-transitioning');
    }
    applyTheme();
  }

  function clearThemeTransition(rec) {
    if (activeThemeTransition !== rec) return;
    activeThemeTransition = null;
    applyTheme();
    void root.offsetWidth;
    root.classList.remove('is-theme-vt', 'is-theme-shrink');
  }

  languageButtons.forEach(button => button.addEventListener('click', () => {
    if (language === button.dataset.language) return;
    language = button.dataset.language;
    applyLanguage(true);
  }));

  function handleThemeToggle(clientX, clientY) {
    const isGoingDark = (preferredTheme || root.dataset.theme) !== 'dark';
    const nextTheme = isGoingDark ? 'dark' : 'light';
    preferredTheme = nextTheme;
    save('homepage-theme', preferredTheme);

    // Reverse an in-flight ripple smoothly from its current radius instead of
    // snapping or falling back to a full-page fade.
    if (activeThemeTransition) {
      const rec = activeThemeTransition;
      if (rec.anim && rec.anim.playState !== 'finished') {
        rec.anim.playbackRate = nextTheme === rec.startedTheme ? 1 : -1;
        return;
      }
      if (!rec.ready) {
        return;
      }
      rec.transition.skipTransition();
      clearThemeTransition(rec);
    }

    if (reducedMotion.matches ||
        typeof document.startViewTransition !== 'function' ||
        root.classList.contains('theme-transitioning')) {
      applyThemeFallback();
      return;
    }

    const rect = themeButton.getBoundingClientRect();
    const hasPointerCoords = clientX > 0 || clientY > 0;
    const x = hasPointerCoords ? clientX : rect.left + rect.width / 2;
    const y = hasPointerCoords ? clientY : rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    root.classList.add('is-theme-vt');
    root.classList.toggle('is-theme-shrink', !isGoingDark);
    let transition;
    try {
      transition = document.startViewTransition(() => applyTheme());
    } catch {
      root.classList.remove('is-theme-vt', 'is-theme-shrink');
      applyThemeFallback();
      return;
    }
    const rec = { transition, anim: null, startedTheme: nextTheme, ready: false };
    activeThemeTransition = rec;

    transition.ready.then(() => {
      if (activeThemeTransition !== rec) return;
      rec.ready = true;
      const clipPath = [
        `circle(0px at ${x}px ${y}px)`,
        `circle(${endRadius}px at ${x}px ${y}px)`
      ];
      const anim = root.animate(
        { clipPath: isGoingDark ? clipPath : [...clipPath].reverse() },
        {
          duration: 850,
          easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
          fill: 'both',
          pseudoElement: isGoingDark
            ? '::view-transition-new(root)'
            : '::view-transition-old(root)'
        }
      );
      rec.anim = anim;
      if (preferredTheme !== rec.startedTheme) {
        anim.playbackRate = -1;
      }
      anim.onfinish = () => clearThemeTransition(rec);
    }).catch(() => {});

    const cleanup = () => clearThemeTransition(rec);
    transition.finished.then(cleanup, cleanup);
  }

  themeButton.addEventListener('click', event => {
    handleThemeToggle(event.clientX, event.clientY);
  });

  // Chromium routes pointer clicks on active view-transition overlays to <html>;
  // forward clicks inside the theme button bounds so rapid clicks never drop.
  document.addEventListener('click', event => {
    if (!activeThemeTransition || themeButton.contains(event.target)) return;
    const rect = themeButton.getBoundingClientRect();
    if (
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom
    ) {
      event.preventDefault();
      event.stopPropagation();
      handleThemeToggle(event.clientX, event.clientY);
    }
  }, true);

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

  const panels = document.querySelectorAll('details[name="publication-panel"]');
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
      // Closing an earlier paper can move the new summary behind the sticky toolbar.
      if (summary.getBoundingClientRect().top < parseFloat(getComputedStyle(root).scrollPaddingTop)) {
        summary.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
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
