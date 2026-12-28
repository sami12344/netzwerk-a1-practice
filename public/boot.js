// Runs before the first paint: the saved theme, and whether this browser was signed in (then the start page stays hidden while the account loads).
try {
  var p = JSON.parse(localStorage.getItem('nw.prefs') || '{}');
  if (p.theme === 'light' || p.theme === 'dark') document.documentElement.setAttribute('data-theme', p.theme);
  if (localStorage.getItem('nw.in')) document.documentElement.classList.add('was-in');
} catch (e) { /* storage unavailable */ }
