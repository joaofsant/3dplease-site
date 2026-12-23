/* City pages: a file dropped here opens in the quote tool on the home page.
   It travels through this browser's own storage, nothing is sent until the customer orders. */
(function () {
  var zone = document.getElementById('dropzone'), input = document.getElementById('fileInput'), title = document.getElementById('dzTitle'), error = document.getElementById('dzError');
  // the box is the only button on the first screen; the one in the bar comes in after it
  var nav = document.querySelector('nav');
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { nav.classList.toggle('calm', e[0].isIntersecting && error.hidden); }, { rootMargin: '-64px 0px 0px' }).observe(zone); else nav.classList.remove('calm');
  var idle = title.textContent, busy = false;
  function fail(text) { busy = false; if (nav) nav.classList.remove('calm'); title.textContent = idle; error.textContent = text; error.hidden = false; input.value = ''; }
  function take(list) {
    var files = Array.prototype.slice.call(list || []);
    if (!files.length || busy) return;
    error.hidden = true;
    if (files.some(function (f) { return !/\.(stl|3mf|obj|step|stp)$/i.test(f.name); })) return fail('That file type isn\'t supported. Use STL, 3MF, OBJ or STEP.');
    if (files.some(function (f) { return f.size > 25 * 1024 * 1024; })) return fail('Files can be up to 25 MB each.');
    busy = true; title.textContent = 'Opening your price…';
    Promise.all(files.map(function (f) { return f.arrayBuffer().then(function (buf) { return { name: f.name, buf: buf }; }); })).then(function (all) {
      return new Promise(function (ok, no) {
        var open = indexedDB.open('3dplease', 1);
        open.onupgradeneeded = function () { open.result.createObjectStore('kv'); };
        open.onerror = no;
        open.onsuccess = function () {
          var tx = open.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put({ files: all, at: Date.now() }, 'print');
          tx.oncomplete = function () { open.result.close(); ok(); }; tx.onerror = tx.onabort = no;
        };
      });
    }).then(function () { try { gtag('event', 'area_upload', { page: location.pathname }); } catch (e) {} location.assign('/?loc=ireland&model=1#order'); })
      .catch(function () { fail('Your browser blocked this step. Tap Instant quote at the top and add your file there.'); });
  }
  input.addEventListener('change', function () { take(input.files); });
  zone.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  // the whole opening takes a dropped file
  var opening = document.getElementById('opening'), veil = document.getElementById('veil');
  opening.addEventListener('dragover', function (e) { e.preventDefault(); if (e.dataTransfer && [].slice.call(e.dataTransfer.types).indexOf('Files') >= 0) veil.hidden = false; });
  opening.addEventListener('dragleave', function (e) { if (!opening.contains(e.relatedTarget)) veil.hidden = true; });
  opening.addEventListener('drop', function (e) { e.preventDefault(); veil.hidden = true; take(e.dataTransfer.files); });
  addEventListener('pageshow', function (e) { if (e.persisted) { busy = false; title.textContent = idle; input.value = ''; } });
})();
