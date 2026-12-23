// Last part: starts the page once every component has registered.
if (typeof document !== 'undefined' && document.getElementById('data'))
  OB.start(JSON.parse(document.getElementById('data').textContent));
