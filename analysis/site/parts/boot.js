// Last part: starts the page once every component has registered.
if (typeof document !== 'undefined') OB.start(JSON.parse(document.getElementById('data').textContent));
