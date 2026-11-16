// Pick the look before the first paint: ?theme= wins, then the saved choice. A file of its own (not a script in
// the page) so the public testnet's content policy can refuse every inline script.
try {
  var t = new URLSearchParams(location.search).get('theme') || localStorage.getItem('venue.theme');
  if (t === 'dark' || t === 'ceraunic') document.documentElement.dataset.theme = t;
} catch (e) { /* storage blocked: keep the default look */ }
