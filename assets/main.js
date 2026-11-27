(() => {
  const root = document.documentElement;
  const languageButtons = [...document.querySelectorAll('[data-language]')];
  const themeButton = document.querySelector('#theme');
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
    themeButton.textContent = language === 'zh' ? (dark ? '浅色模式' : '深色模式') : (dark ? 'Light mode' : 'Dark mode');
    themeButton.setAttribute('aria-label', themeButton.textContent);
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
  applyTheme();
  applyLanguage();
  [...languageButtons, themeButton].forEach(button => { button.disabled = false; });
})();
