// Lógica de la pantalla del TV. Escrito en JS "antiguo" (sin ?. ni ??)
// para que funcione en WebViews viejos de Android TV.
(function () {
  // Modo estático (GitHub Pages): sin servidor; el apartamento viene en la URL (?apto=201)
  // y todo lo demás sale de config.json. Lo activa sitio/index.html con window.NOOK_STATIC.
  var STATIC = !!window.NOOK_STATIC;
  var aptId = STATIC ? queryParam('apto') : location.pathname.split('/').filter(Boolean)[1];
  var IMG_BASE = STATIC ? 'actividades/' : '/actividades/';
  var POLL_MS = STATIC ? 5 * 60000 : 20000; // estático: revisa config.json cada 5 min

  function queryParam(name) {
    var m = new RegExp('[?&]' + name + '=([^&#]*)').exec(location.search);
    return m ? decodeURIComponent(m[1]) : '';
  }
  var HARD_RELOAD_MS = 6 * 3600000; // recarga completa cada 6 h (toma cambios de diseño)

  var T = {
    es: {
      welcome: 'Bienvenido, {name}.',
      welcomeGeneric: 'Bienvenido a {brand}.',
      sub: 'Estamos felices de tenerte aquí. Esperamos que disfrutes tu estadía.',
      subGeneric: 'Tu hogar en la ciudad.',
      checkoutToday: 'Hoy es tu check-out ({time}). ¡Gracias por quedarte con nosotros!',
      wifi: 'Wi-Fi', password: 'Contraseña',
      checkout: 'Check-out', checkoutHint: 'Deja las llaves y cierra la puerta',
      guide: 'Guía de Nook', guideTitle: 'Tu estadía en Medellín', guideHint: 'Escanea el código con tu celular',
      todo: 'Qué hacer en Medellín', watch: 'Ver ahora',
      support: '¿Necesitas algo? Escríbenos al WhatsApp'
    },
    en: {
      welcome: 'Welcome, {name}.',
      welcomeGeneric: 'Welcome to {brand}.',
      sub: "We're glad you're here. Enjoy your stay.",
      subGeneric: 'Your home in the city.',
      checkoutToday: 'Check-out is today at {time}. Thanks for staying with us!',
      wifi: 'Wi-Fi', password: 'Password',
      checkout: 'Check-out', checkoutHint: 'Leave the keys and lock the door',
      guide: 'Nook guide', guideTitle: 'Your stay in Medellín', guideHint: 'Scan the code with your phone',
      todo: 'Things to do in Medellín', watch: 'Watch now',
      support: 'Need anything? Message us on WhatsApp'
    }
  };

  var state = { data: null, version: null, lang: 'es' };

  function $(id) { return document.getElementById(id); }
  function t(key, vars) {
    var s = (T[state.lang] || T.es)[key] || key;
    for (var k in (vars || {})) s = s.replace('{' + k + '}', vars[k]);
    return s;
  }
  function locale() { return state.lang === 'en' ? 'en-US' : 'es-CO'; }

  function getJson(url) {
    return fetch(url, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }

  // En modo estático el QR ya viene generado como archivo (config.qr.*).
  function qr(img, text, file) {
    if (!text) { img.hidden = true; return; }
    var src = STATIC ? file : '/api/qr?text=' + encodeURIComponent(text);
    if (!src) { img.hidden = true; return; }
    if (img.getAttribute('src') !== src) img.src = src;
    img.hidden = false;
  }

  function parseLocal(s) { return s ? new Date(s) : null; }

  function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  function fmtTime(d) {
    return d.toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' });
  }

  // Texto traducible de la config: usa campoEn si el idioma es inglés y existe.
  function tr(obj, field) {
    if (state.lang === 'en' && obj[field + 'En']) return obj[field + 'En'];
    return obj[field] || '';
  }

  // ---------- Selector de idioma (control remoto) ----------
  // La elección del huésped se recuerda solo durante su estadía en este TV.
  function langKey() {
    var d = state.data || {};
    return 'nookLang:' + aptId + ':' + (d.guestName || '') + ':' + (d.checkOut || '');
  }
  function getLangOverride() {
    try { return localStorage.getItem(langKey()); } catch (e) { return null; }
  }
  function setLang(lang) {
    try { localStorage.setItem(langKey(), lang); } catch (e) {}
    render();
  }
  function markLang() {
    var btns = document.querySelectorAll('#langSwitch button');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('on', btns[i].getAttribute('data-lang') === state.lang);
    }
  }

  function render() {
    var d = state.data;
    if (!d) return;
    var c = d.config || {};
    var chosen = getLangOverride();
    state.lang = chosen || (d.lang === 'en' ? 'en' : 'es');
    markLang();
    document.documentElement.lang = state.lang;
    if (c.accentColor) document.documentElement.style.setProperty('--accent', c.accentColor);

    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = t(nodes[i].getAttribute('data-i18n'));

    $('brand').textContent = c.brand || 'Nook';
    $('unit').textContent = d.label || ('Apto ' + d.id);

    // Mensaje fijo para todos los huéspedes (sin nombres por reserva).
    $('headline').textContent = t('welcomeGeneric', { brand: c.brand || 'Nook Cool Living' });
    $('sub').textContent = d.message || t('sub');
    $('note').hidden = true;

    $('wifiSsid').textContent = d.wifiSsid || '';
    $('wifiPass').textContent = d.wifiPassword || '';

    // Hora de check-out fija (config.checkoutTime, formato HH:MM).
    var parts = String(c.checkoutTime || '11:00').split(':');
    var co = new Date();
    co.setHours(Number(parts[0]) || 11, Number(parts[1]) || 0, 0, 0);
    $('checkout').textContent = fmtTime(co);

    var r = c.recommendation || {};
    $('recoTitle').textContent = tr(r, 'title');
    $('recoName').textContent = r.name || '';
    $('recoDesc').textContent = tr(r, 'description');
    $('recoHours').textContent = tr(r, 'hours');
    var qrs = c.qr || {};
    qr($('recoQr'), r.url, qrs.reco);

    qr($('guideQr'), c.guideUrl, qrs.guide);

    $('foot').innerHTML = '';
    if (c.supportWhatsapp) {
      var strong = document.createElement('strong');
      strong.textContent = c.supportWhatsapp;
      $('foot').appendChild(document.createTextNode(t('support') + ' '));
      $('foot').appendChild(strong);
    }

    renderActivities(c);
    renderApps(c);
  }

  function tickClock() {
    $('clock').textContent = new Date().toLocaleString(locale(), {
      weekday: 'long', hour: 'numeric', minute: '2-digit'
    });
  }

  // ---------- Carrusel de actividades ----------
  var slideIdx = 0, slideTimer = null, slideKey = '';

  function renderActivities(c) {
    var list = c.activities || [];
    var key = JSON.stringify(list) + (c.activitySeconds || '');
    $('activities').style.display = list.length ? '' : 'none';
    if (key === slideKey) { showCaption(list); return; } // no reconstruir: evita parpadeos
    slideKey = key;

    var slides = $('slides'), dots = $('dots');
    slides.innerHTML = '';
    dots.innerHTML = '';
    var loaded = [];
    for (var i = 0; i < list.length; i++) {
      var el = document.createElement('div');
      el.className = 'slide';
      // ?v= obliga al TV a pedir la versión nueva si cambian las fotos
      var src = IMG_BASE + encodeURIComponent(list[i].image) + '?v=' + IMG_VERSION;
      loaded.push(false);
      preload(src, i, el, loaded);
      slides.appendChild(el);
      dots.appendChild(document.createElement('span'));
    }
    slideIdx = 0;
    showSlide(list);
    clearInterval(slideTimer);
    var secs = Number(c.activitySeconds) || 7;
    if (list.length > 1) {
      slideTimer = setInterval(function () {
        // Avanza solo a una foto que ya terminó de cargar; si ninguna está lista, se queda.
        for (var step = 1; step <= list.length; step++) {
          var n = (slideIdx + step) % list.length;
          if (loaded[n]) { slideIdx = n; showSlide(list); return; }
        }
      }, secs * 1000);
    }
  }

  var IMG_VERSION = '3';

  // Carga la foto una vez; si falla, reintenta a los 15 s.
  function preload(src, i, el, loaded) {
    var img = new Image();
    img.onload = function () {
      el.style.backgroundImage = 'url("' + src + '")';
      loaded[i] = true;
    };
    img.onerror = function () { setTimeout(function () { preload(src, i, el, loaded); }, 15000); };
    img.src = src;
  }

  function showSlide(list) {
    var a = list[slideIdx];
    if (!a) return;
    var slides = $('slides').children, dots = $('dots').children;
    for (var i = 0; i < slides.length; i++) {
      var on = i === slideIdx;
      // reinicia la animación de zoom suave en la diapositiva que entra
      if (on) { slides[i].classList.remove('on'); void slides[i].offsetWidth; }
      slides[i].classList.toggle('on', on);
      dots[i].classList.toggle('on', on);
    }
    showCaption(list);
  }

  function showCaption(list) {
    var a = list[slideIdx];
    if (!a) return;
    $('slideName').textContent = a.name;
    $('slideDesc').textContent = a[state.lang] || a.es || '';
  }

  function loadData() {
    if (STATIC) {
      if (!aptId) return Promise.reject(new Error('sin apto'));
      return getJson('config.json?t=' + Date.now()).then(function (c) {
        // Publicación nueva (otro diseño/código): recarga la página completa.
        if (state.build && c.build && c.build !== state.build) { location.reload(); return; }
        state.build = c.build;
        var v = JSON.stringify(c);
        if (v === state.version) return;
        state.version = v;
        state.data = {
          id: aptId, label: 'Apto ' + aptId, lang: c.lang || 'es',
          wifiSsid: c.wifiSsid, wifiPassword: c.wifiPassword, config: c
        };
        render();
      });
    }
    return getJson('/api/apartments/' + aptId).then(function (d) {
      state.data = d;
      state.version = d.version;
      render();
    });
  }

  function poll() {
    if (STATIC) { loadData().catch(function () {}); return; }
    getJson('/api/version').then(function (v) {
      if (v.version !== state.version) return loadData();
      render(); // re-evalúa fecha/hora (p. ej. después del check-out)
    }).catch(function () { /* servidor caído: mantiene lo último mostrado */ });
  }

  var langBtns = document.querySelectorAll('#langSwitch button');
  for (var b = 0; b < langBtns.length; b++) {
    langBtns[b].addEventListener('click', function () { setLang(this.getAttribute('data-lang')); });
  }
  // ---------- Apps de streaming ----------
  var appsKey = '', lastApp = 0;

  function renderApps(c) {
    var list = c.apps || [];
    var key = JSON.stringify(list);
    $('apps').style.display = list.length ? '' : 'none';
    if (key === appsKey) return; // no reconstruir: no perder el foco del control remoto
    appsKey = key;
    var old = document.querySelectorAll('#apps .app');
    for (var i = 0; i < old.length; i++) old[i].parentNode.removeChild(old[i]);
    for (var j = 0; j < list.length; j++) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'app';
      btn.textContent = list[j].name;
      if (list[j].color) btn.style.background = list[j].color;
      if (list[j].text) btn.style.color = list[j].text;
      btn.setAttribute('data-package', list[j].package || '');
      btn.addEventListener('click', function () { launchApp(this.getAttribute('data-package')); });
      $('apps').appendChild(btn);
    }
  }

  // Abre la app en el TV. Fully Kiosk expone fully.startApplication(); un launcher propio
  // puede exponer NookLauncher.open(). Si no hay ninguno, se intenta con un intent de Android.
  function launchApp(pkg) {
    if (!pkg) return;
    try {
      if (window.fully && window.fully.startApplication) return window.fully.startApplication(pkg);
      if (window.NookLauncher && window.NookLauncher.open) return window.NookLauncher.open(pkg);
    } catch (e) { /* sigue con el intent */ }
    if (/Android/i.test(navigator.userAgent)) {
      location.href = 'intent:#Intent;action=android.intent.action.MAIN;' +
        'category=android.intent.category.LEANBACK_LAUNCHER;package=' + pkg + ';end';
    }
  }

  // ---------- Control remoto ----------
  // Fila de apps: izquierda/derecha para moverse, OK para abrir.
  // Arriba: selector de idioma (izquierda = ES, derecha = EN). Abajo: vuelve a las apps.
  function appButtons() { return document.querySelectorAll('#apps .app'); }
  function focusApp(i) {
    var apps = appButtons();
    if (!apps.length) return false;
    lastApp = Math.max(0, Math.min(apps.length - 1, i));
    apps[lastApp].focus();
    return true;
  }
  function focusLang() { document.querySelector('#langSwitch button.on').focus(); }

  document.addEventListener('keydown', function (e) {
    var k = e.key || '';
    var nav = k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown';
    var active = document.activeElement;
    var inLang = active && active.parentNode && active.parentNode.id === 'langSwitch';
    var inApps = active && active.className === 'app';

    if (!inLang && !inApps) {
      if (nav || k === 'Enter') {
        e.preventDefault();
        if (!focusApp(lastApp)) focusLang();
      }
      return;
    }
    if (!nav) return; // OK/Enter: el botón enfocado hace clic solo
    e.preventDefault();

    if (inApps) {
      var apps = appButtons(), idx = Array.prototype.indexOf.call(apps, active);
      if (k === 'ArrowLeft') focusApp(idx - 1);
      else if (k === 'ArrowRight') focusApp(idx + 1);
      else if (k === 'ArrowUp') focusLang();
      return;
    }
    // inLang
    if (k === 'ArrowDown') { if (!focusApp(lastApp)) focusLang(); return; }
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      setLang(k === 'ArrowLeft' ? 'es' : 'en'); // cambia al moverse, sin necesidad de OK
      focusLang();
    }
  });

  tickClock();
  setInterval(tickClock, 15000);
  loadData().catch(function () {
    $('headline').textContent = 'Nook';
    $('sub').textContent = STATIC && !aptId
      ? 'Falta el número de apartamento en la dirección (ej. ?apto=201).'
      : 'Apartamento "' + aptId + '" no configurado.';
  });
  setInterval(poll, POLL_MS);
  setTimeout(function () { location.reload(); }, HARD_RELOAD_MS);
})();
