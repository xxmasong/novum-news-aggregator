(function () {
  // Install: the browser's prompt when it offers one, otherwise a short hint.
  var deferred = null;
  var buttons = document.querySelectorAll('[data-install]');
  var alts = document.querySelectorAll('[data-install-alt]');
  var hints = document.querySelectorAll('[data-install-hint]');
  var standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  var show = function (on) {
    buttons.forEach(function (b) { b.hidden = !on; });
    alts.forEach(function (a) { a.hidden = on; });
    hints.forEach(function (h) { h.hidden = on || standalone; });
  };
  show(false);
  if (standalone) hints.forEach(function (h) { h.textContent = 'Novum is installed on this device.'; h.hidden = false; });

  addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    show(true);
  });
  addEventListener('appinstalled', function () {
    deferred = null;
    show(false);
    hints.forEach(function (h) { h.textContent = 'Novum is installed. Open it from your home screen.'; h.hidden = false; });
  });
  buttons.forEach(function (b) {
    b.addEventListener('click', function () {
      if (!deferred) return;
      var event = deferred;
      deferred = null;
      event.prompt();
      event.userChoice.finally(function () { show(false); });
    });
  });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(function () {});
})();
