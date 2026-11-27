(() => {
  // Count only the published homepage; local and staging previews stay private.
  const productionHosts = new Set(['tianchungu.github.io']);
  const isProduction = location.protocol === 'https:' && productionHosts.has(location.hostname);
  if (!isProduction) {
    document.querySelector('#stats-preview').hidden = false;
    return;
  }
  const script = document.createElement('script');
  script.src = 'https://events.vercount.one/js';
  script.async = true;
  document.head.append(script);
})();
