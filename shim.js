/* Mi Rincón (Aula ST) · v3.1 — conexión de la página (GitHub) con su Apps Script.
   Reemplaza google.script.run por envíos al enlace /exec que está en config.js.
   Las pantallas de consulta se muestran al instante con lo último visto y se actualizan solas. */
(function () {
  'use strict';
  var URL = String(window.AULA_URL || '').trim();
  var PREF = 'aulaST:c:';
  var LEER = { panel: 1, misProyectos: 1, inicioDocente: 1, motivacion: 1 };
  var EN_QUIZ = /^quiz/;
  var ultimaApp = null;

  function huella(t) { var h = 5381, s = String(t || ''); for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); }
  function leer(k) { try { var v = localStorage.getItem(k); return v === null ? null : v; } catch (e) { return null; } }
  function guardar(k, v) { try { localStorage.setItem(k, v); } catch (e) { borrarCache(); } }
  function borrarCache() {
    try { var q = []; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(PREF) === 0) q.push(k); } q.forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {}
  }

  function enviar(fn, args) {
    if (!URL || !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(URL)) {
      return Promise.reject(new Error('Falta el enlace del servidor en config.js'));
    }
    var cuerpo = JSON.stringify({ fn: fn, args: args });
    var opc = { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: cuerpo, redirect: 'follow' };
    var ctl = null, reloj = null;
    if (window.AbortController) { ctl = new AbortController(); opc.signal = ctl.signal; reloj = setTimeout(function () { ctl.abort(); }, 330000); }
    return fetch(URL, opc).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      if (reloj) clearTimeout(reloj);
      if (!j || typeof j !== 'object') throw new Error('Respuesta no válida');
      if (j.e) throw new Error(j.e);
      return j.r;
    }, function (err) { if (reloj) clearTimeout(reloj); throw err; });
  }

  /* Datos propios de la marca Aula ST: ícono ST y sin institución */
  function marca(r) {
    if (r && r.app) {
      r.app.logo = ''; r.app.logoTexto = 'ST'; r.app.institucion = ''; r.app.url = location.origin + location.pathname;
      var nom = String(window.AULA_NOMBRE || '').trim();
      if (nom) r.app.nombre = nom.slice(0, 40);
    }
    return r;
  }

  function llamar(fn, args, ok, ko) {
    var exito = function (r) { if (ok) ok(r); };
    var falla = function (e) { if (ko) ko(e); };

    if (fn === 'iniciarSesion' || fn === 'cerrarSesion') borrarCache();

    var accion = fn === 'api' ? args[1] : '';
    var datos = fn === 'api' ? (args[2] || {}) : null;
    var esInicio = fn === 'inicializar' && !!args[0];
    var usarCache = esInicio || (fn === 'api' && LEER[accion] && !(datos && datos.fresco === true) && !!args[0]);
    var clave = !usarCache ? '' : (esInicio ? PREF + huella(args[0]) + ':inicializar' : PREF + huella(args[0]) + ':' + accion + ':' + JSON.stringify(datos));
    var previo = usarCache ? leer(clave) : null;
    var mostrado = false;

    if (previo) {
      try { var viejo = JSON.parse(previo); mostrado = true; setTimeout(function () { exito(viejo); }, 0); } catch (e) { previo = null; }
    }

    enviar(fn, args).then(function (r) {
      if (fn === 'inicializar') { r = marca(r); if (r && r.app) ultimaApp = r.app; }
      if (fn === 'iniciarSesion' && r && r.ok && r.token && r.usuario && !r.usuario.debeCambiar && ultimaApp) {
        guardar(PREF + huella(r.token) + ':inicializar', JSON.stringify({ app: ultimaApp, usuario: r.usuario }));
      }
      if (r && r.sesion === false) borrarCache();
      if (!usarCache) { exito(r); return; }
      var txt = JSON.stringify(r);
      if (esInicio) { if (r && r.usuario) guardar(clave, txt); else borrarCache(); }
      else if (r && r.ok) guardar(clave, txt);
      if (mostrado && txt === previo) return;
      if (mostrado && r && r.ok && accion === 'misProyectos' && window.S && EN_QUIZ.test(String(window.S.vista || ''))) {
        window.S.e = r.datos;
        return;
      }
      exito(r);
    }, function (err) {
      if (mostrado) return;
      falla(err);
    });
  }

  function corredor(ok, ko) {
    return new Proxy({}, {
      get: function (t, k) {
        if (k === 'withSuccessHandler') return function (f) { return corredor(f, ko); };
        if (k === 'withFailureHandler') return function (f) { return corredor(ok, f); };
        if (k === 'withUserObject') return function () { return corredor(ok, ko); };
        if (typeof k !== 'string') return undefined;
        return function () { llamar(k, Array.prototype.slice.call(arguments), ok, ko); };
      }
    });
  }

  window.google = { script: { run: corredor(null, null), host: { close: function () {} } } };
  if (!URL) {
    document.addEventListener('DOMContentLoaded', function () {
      var d = document.createElement('div');
      d.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:99999;background:#b91c1c;color:#fff;padding:10px 14px;font:600 14px Segoe UI,Arial;text-align:center';
      d.textContent = 'Falta configurar el enlace del servidor (archivo config.js).';
      document.body.appendChild(d);
    });
  }
})();
