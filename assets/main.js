(() => {
  const root = document.documentElement;
  const languageButtons = [...document.querySelectorAll('[data-language]')];
  const themeButton = document.querySelector('#theme');
  const themeLabel = themeButton.querySelector('.theme-label');
  const translations = [...document.querySelectorAll('[data-zh]')];
  const english = new Map(translations.map(node => [node, node.innerHTML]));
  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const save = (key, value) => { try { localStorage.setItem(key, value); } catch { /* Preferences remain usable without storage. */ } };

  // Each page load starts in English; language changes apply to this visit.
  let language = 'en';
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  let preferredTheme = read('homepage-theme');
  if (!['light', 'dark'].includes(preferredTheme)) preferredTheme = null;

  function updateThemeLabel() {
    const dark = root.dataset.theme === 'dark';
    const shortLabel = language === 'zh' ? (dark ? '浅色' : '深色') : (dark ? 'Light' : 'Dark');
    const ariaLabel = language === 'zh' ? (dark ? '切换为浅色模式' : '切换为深色模式') : (dark ? 'Switch to light mode' : 'Switch to dark mode');
    if (themeLabel) themeLabel.textContent = shortLabel;
    else themeButton.textContent = shortLabel;
    themeButton.setAttribute('aria-label', ariaLabel);
  }

  function applyLanguage() {
    root.lang = language === 'zh' ? 'zh-CN' : 'en';
    translations.forEach(node => {
      if (language === 'zh') node.textContent = node.dataset.zh;
      else node.innerHTML = english.get(node);
    });
    languageButtons.forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.language === language));
    });
    updateThemeLabel();
  }

  function applyTheme() {
    root.dataset.theme = preferredTheme || (systemTheme.matches ? 'dark' : 'light');
    updateThemeLabel();
  }

  languageButtons.forEach(button => button.addEventListener('click', () => {
    if (language === button.dataset.language) return;
    language = button.dataset.language;
    applyLanguage();
  }));

  themeButton.addEventListener('click', () => {
    preferredTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    save('homepage-theme', preferredTheme);
    applyTheme();
  });

  systemTheme.addEventListener('change', () => { if (!preferredTheme) applyTheme(); });

  // BibTeX drawer & one-click copy.
  document.querySelectorAll('.bibtex-toggle').forEach(toggle => {
    toggle.hidden = false;
    const panel = document.getElementById(toggle.dataset.bibtexTarget);
    if (!panel) return;
    toggle.addEventListener('click', () => {
      const expanded = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!expanded));
      panel.hidden = expanded;
    });
  });

  document.querySelectorAll('.bibtex-copy').forEach(copyBtn => {
    const labelSpan = copyBtn.querySelector('span');
    let resetTimer = null;
    copyBtn.addEventListener('click', async () => {
      const codeEl = document.getElementById(copyBtn.dataset.copyTarget);
      if (!codeEl || !navigator.clipboard) return;
      try {
        await navigator.clipboard.writeText(codeEl.textContent.trim());
        if (labelSpan) labelSpan.textContent = language === 'zh' ? '已复制' : 'Copied';
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          if (labelSpan) labelSpan.textContent = language === 'zh' ? '复制' : 'Copy';
        }, 1600);
      } catch { /* Ignore clipboard errors in restricted contexts. */ }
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
    const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;
    if (nearBottom) {
      setActiveLink(trackedSections[trackedSections.length - 1].link);
      return;
    }
    let current = trackedSections[0].link;
    for (const { link, section } of trackedSections) {
      if (section.getBoundingClientRect().top <= 140) current = link;
    }
    setActiveLink(current);
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(updateScrollSpy);
      ticking = true;
    }
  }, { passive: true });

  navLinks.forEach(link => link.addEventListener('click', () => setActiveLink(link)));

  applyTheme();
  applyLanguage();
  updateScrollSpy();
  [...languageButtons, themeButton].forEach(button => { button.disabled = false; });
  requestAnimationFrame(() => root.classList.add('theme-ready'));
})();
