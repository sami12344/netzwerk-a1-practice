// Applies the saved theme before the first paint (no flash of the wrong theme).
try {
  var p = JSON.parse(localStorage.getItem('nw.prefs') || '{}');
  if (p.theme === 'light' || p.theme === 'dark') document.documentElement.setAttribute('data-theme', p.theme);
} catch (e) { /* storage unavailable */ }
