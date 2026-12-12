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
  let emailState = 'idle';

  function getEmailCopiedLabel() {
    return language === 'zh' ? '已复制邮箱' : 'Copied';
  }

  function updateEmailLabels() {
    if (!emailLink) return;
    const address = emailLink.dataset.email || '';
    emailLink.setAttribute('title', language === 'zh' ? '点击复制邮箱' : 'Click to copy email');
    emailLink.setAttribute('aria-label', language === 'zh' ? `复制邮箱地址 ${address}` : `Copy email address ${address}`);
    if (emailState === 'copied' && emailFeedback) {
      emailFeedback.textContent = getEmailCopiedLabel();
    }
  }

  function commitLanguageText() {
    root.lang = language === 'zh' ? 'zh-CN' : 'en';
    translations.forEach(node => {
      node.textContent = language === 'zh' ? node.dataset.zh : english.get(node);
    });
    ariaLabels.forEach(label => label.node.setAttribute('aria-label', label[language]));
    updateThemeLabel();
    updateEmailLabels();
    scheduleScrollSpy();
  }

  function applyLanguage(animate = false) {
    clearTimeout(langTransitionTimer);
    languageButtons.forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.language === language));
    });
    updateLanguageSlider();

    if (!animate || reducedMotion.matches) {
      root.classList.remove('is-lang-out', 'is-lang-enter');
      commitLanguageText();
      return;
    }

    // Phase 1: softly dissolve current content while slider starts gliding.
    root.classList.remove('is-lang-enter');
    root.classList.add('is-lang-out');

    langTransitionTimer = setTimeout(() => {
      // Phase 2: swap text while invisible (no layout jump), then glide in smoothly.
      commitLanguageText();
      root.classList.remove('is-lang-out');
      root.classList.add('is-lang-enter');
      void root.offsetWidth;
      requestAnimationFrame(() => {
        root.classList.remove('is-lang-enter');
      });
    }, 145);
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
    document.body.appendChild(helper);
    helper.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    helper.remove();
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

  // Click-to-copy email address while keeping mailto: for right-click / no-JS fallback.
  if (emailLink) {
    const emailAddressEl = emailLink.querySelector('.email-address');
    let emailResetTimer = null;

    const showEmailFeedback = state => {
      emailState = state;
      clearTimeout(emailResetTimer);
      if (state === 'copied') {
        if (emailFeedback) emailFeedback.textContent = getEmailCopiedLabel();
        if (emailStatus) emailStatus.textContent = getEmailCopiedLabel();
        emailLink.classList.add('is-copied');
        emailResetTimer = setTimeout(() => {
          emailState = 'idle';
          emailLink.classList.remove('is-copied');
          if (emailStatus) emailStatus.textContent = '';
        }, 1600);
      } else {
        emailLink.classList.remove('is-copied');
        if (emailStatus) {
          emailStatus.textContent = language === 'zh' ? '已选中邮箱，请按 Ctrl 或 Cmd+C 复制' : 'Email selected; press Ctrl or Cmd+C to copy';
        }
        emailResetTimer = setTimeout(() => {
          emailState = 'idle';
          if (emailStatus) emailStatus.textContent = '';
        }, 2000);
      }
    };

    emailLink.addEventListener('click', async event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const address = emailLink.dataset.email || emailAddressEl?.textContent.trim() || '';
      if (!address) return;
      const ok = await copyText(address);
      if (ok) {
        showEmailFeedback('copied');
      } else {
        selectNodeText(emailAddressEl);
        showEmailFeedback('fallback');
      }
    });
  }

  const panels = document.querySelectorAll('details[name="publication-panel"]');
  panels.forEach(panel => {
    const summary = panel.querySelector('summary');
    const button = panel.querySelector('.panel-copy');
    const source = document.getElementById(button.dataset.copyTarget);
    const label = button.querySelector('span');
    let resetTimer;
    const resetLabel = () => {
      clearTimeout(resetTimer);
      label.textContent = language === 'zh' ? label.dataset.zh : english.get(label);
    };

    panel.addEventListener('toggle', () => {
      if (!panel.open) {
        resetLabel();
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
    button.hidden = false;
    button.addEventListener('click', async () => {
      if (!await copyText(source.textContent.trim())) {
        selectNodeText(source);
        return;
      }
      if (!panel.open) return;
      label.textContent = language === 'zh' ? '已复制' : 'Copied';
      clearTimeout(resetTimer);
      resetTimer = setTimeout(resetLabel, 1600);
    });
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
