(() => {
  const root = document.documentElement;
  const languageSwitch = document.querySelector('.language-switch');
  const languageButtons = [...document.querySelectorAll('[data-language]')];
  const themeButton = document.querySelector('#theme');
  const themeLabel = themeButton.querySelector('.theme-label');
  const translations = [...document.querySelectorAll('[data-zh]')];
  const english = new Map(translations.map(node => [node, node.innerHTML]));
  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const save = (key, value) => { try { localStorage.setItem(key, value); } catch { /* Preferences remain usable without storage. */ } };
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  // Each page load starts in English; language changes apply to this visit.
  let language = 'en';
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  let preferredTheme = read('homepage-theme');
  if (!['light', 'dark'].includes(preferredTheme)) preferredTheme = null;
  let langTransitionTimer = null;
  let themeIconTimer = null;
  let themeFallbackTimer = null;

  function updateLanguageSlider() {
    if (!languageSwitch) return;
    const activeButton = languageButtons.find(button => button.dataset.language === language);
    if (!activeButton) return;
    languageSwitch.style.setProperty('--slider-x', `${activeButton.offsetLeft}px`);
    languageSwitch.style.setProperty('--slider-w', `${activeButton.offsetWidth}px`);
    languageSwitch.style.setProperty('--slider-opacity', '1');
  }

  function triggerThemeIconAnimation() {
    if (reducedMotion.matches) return;
    themeButton.classList.remove('is-animating');
    void themeButton.offsetWidth;
    themeButton.classList.add('is-animating');
    clearTimeout(themeIconTimer);
    themeIconTimer = setTimeout(() => {
      themeButton.classList.remove('is-animating');
    }, 680);
  }

  function updateThemeLabel() {
    const dark = root.dataset.theme === 'dark';
    const shortLabel = language === 'zh' ? (dark ? '浅色' : '深色') : (dark ? 'Light' : 'Dark');
    const ariaLabel = language === 'zh' ? (dark ? '切换为浅色模式' : '切换为深色模式') : (dark ? 'Switch to light mode' : 'Switch to dark mode');
    if (themeLabel) themeLabel.textContent = shortLabel;
    else themeButton.textContent = shortLabel;
    themeButton.setAttribute('aria-label', ariaLabel);
  }

  function commitLanguageText() {
    root.lang = language === 'zh' ? 'zh-CN' : 'en';
    translations.forEach(node => {
      if (language === 'zh') node.textContent = node.dataset.zh;
      else node.innerHTML = english.get(node);
    });
    updateThemeLabel();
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

  function applyTheme(animateIcon = false) {
    root.dataset.theme = preferredTheme || (systemTheme.matches ? 'dark' : 'light');
    updateThemeLabel();
    if (animateIcon) triggerThemeIconAnimation();
  }

  languageButtons.forEach(button => button.addEventListener('click', () => {
    if (language === button.dataset.language) return;
    language = button.dataset.language;
    applyLanguage(true);
  }));

  themeButton.addEventListener('click', event => {
    const isGoingDark = root.dataset.theme !== 'dark';
    preferredTheme = isGoingDark ? 'dark' : 'light';
    save('homepage-theme', preferredTheme);

    const rect = themeButton.getBoundingClientRect();
    const hasPointerCoords = event.clientX > 0 || event.clientY > 0;
    const x = hasPointerCoords ? event.clientX : rect.left + rect.width / 2;
    const y = hasPointerCoords ? event.clientY : rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    if (!reducedMotion.matches && typeof document.startViewTransition === 'function') {
      root.classList.add('is-theme-vt');
      if (!isGoingDark) root.classList.add('is-theme-shrink');
      const transition = document.startViewTransition(() => {
        applyTheme(isGoingDark);
      });
      transition.ready.then(() => {
        const clipPath = [
          `circle(0px at ${x}px ${y}px)`,
          `circle(${endRadius}px at ${x}px ${y}px)`
        ];
        document.documentElement.animate(
          {
            clipPath: isGoingDark ? clipPath : [...clipPath].reverse()
          },
          {
            duration: 560,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'both',
            pseudoElement: isGoingDark
              ? '::view-transition-new(root)'
              : '::view-transition-old(root)'
          }
        );
      }).catch(() => {});
      transition.finished.finally(() => {
        root.classList.remove('is-theme-vt', 'is-theme-shrink');
        if (!isGoingDark) triggerThemeIconAnimation();
      });
    } else {
      if (!reducedMotion.matches) {
        root.classList.add('theme-transitioning');
        clearTimeout(themeFallbackTimer);
        themeFallbackTimer = setTimeout(() => {
          root.classList.remove('theme-transitioning');
        }, 460);
      }
      applyTheme(true);
    }
  });

  systemTheme.addEventListener('change', () => { if (!preferredTheme) applyTheme(true); });
  window.addEventListener('resize', updateLanguageSlider, { passive: true });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(updateLanguageSlider).catch(() => {});
  }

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
  requestAnimationFrame(() => {
    updateLanguageSlider();
    requestAnimationFrame(() => root.classList.add('theme-ready'));
  });
})();
