// Tema antes de pintar (sin parpadeo): el elegido por el usuario o, si no hay, el del sistema.
// Fichero aparte (no inline) para que la Content-Security-Policy no tenga que permitir scripts inline.
(function () {
  var t = localStorage.getItem('aguila.tema');
  if (t !== 'light' && t !== 'dark') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = t;
  if (t === 'dark') document.querySelector('meta[name="theme-color"]').setAttribute('content', '#12242e');
})();
