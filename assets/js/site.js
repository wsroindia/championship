/* WSRO India — site script. Data comes live from the WSRO Championship Manager (Apps Script). */
(function () {
  'use strict';
  var CFG = window.WSRO_CONFIG || {};
  var API = CFG.API_URL || '';
  var $ = function (q, r) { return (r || document).querySelector(q); };
  var $$ = function (q, r) { return Array.prototype.slice.call((r || document).querySelectorAll(q)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var qs = function (k) { return new URLSearchParams(location.search).get(k) || ''; };
  var page = document.body.getAttribute('data-page');

  /* ---------- icons ---------- */
  var I = {
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s7-6.2 7-12a7 7 0 10-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.6"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.6 13.4l-7.2 7.2a2 2 0 01-2.8 0L3 13V3h10l7.6 7.6a2 2 0 010 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>'
  };

  /* ---------- API ---------- */
  function apiGet(action, params, cacheMin) {
    if (!API) return Promise.reject(new Error('NO_API'));
    var url = API + '?api=' + action + Object.keys(params || {}).map(function (k) { return '&' + k + '=' + encodeURIComponent(params[k]); }).join('');
    var key = 'wsro_' + action + JSON.stringify(params || {});
    if (cacheMin) {
      try { var c = JSON.parse(sessionStorage.getItem(key) || 'null'); if (c && Date.now() - c.t < cacheMin * 60000) return Promise.resolve(c.d); } catch (e) {}
    }
    return fetch(url).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.ok) throw new Error(j.error || 'Something went wrong');
      if (cacheMin) try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), d: j.data })); } catch (e) {}
      return j.data;
    });
  }
  function apiPost(body) {
    if (!API) return Promise.reject(new Error('The website is not connected yet. Please call us to register.'));
    return fetch(API, { method: 'POST', body: JSON.stringify(body) }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.ok) throw new Error(j.error || 'Something went wrong');
      return j.data;
    });
  }
  var siteP = null;
  function site() { return siteP || (siteP = apiGet('site', {}, 5)); }

  /* ---------- formatting ---------- */
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function d(s) { if (!s) return null; var p = String(s).slice(0, 10).split('-'); return p.length === 3 ? { y: +p[0], m: +p[1] - 1, d: +p[2] } : null; }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtDate(s) { var x = d(s); return x ? p2(x.d) + '/' + p2(x.m + 1) + '/' + x.y : ''; }
  function fmtRange(a, b) {
    var x = d(a), y = d(b);
    if (!x) return 'Date to be announced';
    if (!y || a === b) return fmtDate(a);
    return fmtDate(a) + ' – ' + fmtDate(b);
  }
  function inr(n) { return '₹' + (Number(n) || 0).toLocaleString('en-IN'); }
  function team(c) { return c.minMembers === c.maxMembers ? c.minMembers + (c.minMembers === 1 ? ' member' : ' members') : c.minMembers + '–' + c.maxMembers + ' members'; }
  function feeFrom(ev) {
    var fees = (ev.categories || []).map(function (c) { return c.fee; });
    if (!fees.length) return '';
    var min = Math.min.apply(null, fees), max = Math.max.apply(null, fees);
    return max === 0 ? 'Free' : min === max ? inr(min) : min === 0 ? 'Free – ' + inr(max) : inr(min) + ' – ' + inr(max);
  }
  function statusChip(ev) {
    if (ev.registrationOpen) return '<span class="status open">Registration open</span>';
    if (ev.status === 'Registration Closed') return '<span class="status closed">Registration closed</span>';
    if (ev.status === 'Registration Open') return '<span class="status">Registration opens soon</span>';
    return '<span class="status">' + esc(ev.status || 'Upcoming') + '</span>';
  }

  /* ---------- shared UI ---------- */
  var CT = null;
  function applyContent(c) {
    $$('[data-c]').forEach(function (el) { var v = c[el.getAttribute('data-c')]; if (v) el.textContent = v; });
    $$('[data-c-tel]').forEach(function (el) { var v = c[el.getAttribute('data-c-tel')]; if (v) { el.href = 'tel:' + v.replace(/[^\d+]/g, ''); if (!el.children.length) el.textContent = v; } });
    $$('[data-c-mail]').forEach(function (el) { var v = c[el.getAttribute('data-c-mail')]; if (v) { el.href = 'mailto:' + v; if (!el.children.length) el.textContent = v; } });
    $$('[data-c-href]').forEach(function (el) { var v = c[el.getAttribute('data-c-href')]; if (v) el.href = v; else if (el.hasAttribute('data-hide-empty')) el.classList.add('hide'); });
    if (CT) {
      $$('[data-contacts="phones"]').forEach(function (el) { el.innerHTML = CT.phones.map(function (x) { return '<a href="tel:' + esc(x.number.replace(/[^\d+]/g, '')) + '">' + esc(x.number) + (x.label && el.hasAttribute('data-labels') ? ' <small>' + esc(x.label) + '</small>' : '') + '</a>'; }).join(''); });
      $$('[data-contacts="emails"]').forEach(function (el) { el.innerHTML = CT.emails.map(function (x) { return '<a href="mailto:' + esc(x.email) + '">' + esc(x.email) + (x.label && el.hasAttribute('data-labels') ? ' <small>' + esc(x.label) + '</small>' : '') + '</a>'; }).join(''); });
    }
    if (c.WHATSAPP) $$('.wa').forEach(function (a) { a.href = 'https://wa.me/' + c.WHATSAPP.replace(/\D/g, '') + '?text=' + encodeURIComponent('Hello WSRO, I have a query.'); });
    if (c.ANNOUNCEMENT) {
      var bar = $('#ann');
      if (bar) { bar.innerHTML = c.ANNOUNCEMENT_LINK ? '<a href="' + esc(c.ANNOUNCEMENT_LINK) + '">' + esc(c.ANNOUNCEMENT) + ' →</a>' : esc(c.ANNOUNCEMENT); bar.classList.remove('hide'); }
    }
  }
  function popup(s) {
    if (!s.popupImage || page !== 'home') return;
    try { if (sessionStorage.getItem('wsro_pop')) return; sessionStorage.setItem('wsro_pop', '1'); } catch (e) {}
    var link = s.content.POPUP_LINK;
    var p = document.createElement('div'); p.className = 'popup open';
    p.innerHTML = '<div class="box">' + (link ? '<a href="' + esc(link) + '">' : '') + '<img src="' + esc(s.popupImage) + '" alt="WSRO announcement">' + (link ? '</a>' : '') + '<button class="x" aria-label="Close">×</button></div>';
    document.body.appendChild(p);
    var close = function () { p.remove(); };
    p.addEventListener('click', function (e) { if (e.target === p || e.target.classList.contains('x')) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }
  function header() {
    var h = $('.site-header'), tt = $('.to-top');
    var onS = function () { var y = window.scrollY > 10; h && h.classList.toggle('scrolled', y); tt && tt.classList.toggle('show', window.scrollY > 600); };
    window.addEventListener('scroll', onS, { passive: true }); onS();
    var b = $('.burger'), m = $('.menu');
    if (b) b.addEventListener('click', function () { var o = m.classList.toggle('open'); b.setAttribute('aria-expanded', o); });
    if (tt) tt.addEventListener('click', function () { window.scrollTo({ top: 0 }); });
    $$('.menu a[data-nav]').forEach(function (a) { if (a.getAttribute('data-nav') === page) a.classList.add('active'); });
  }
  function reveal(root) {
    var els = $$('.rv:not(.in)', root);
    if (!('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (en) { en.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }); }, { threshold: .12 });
    els.forEach(function (e) { io.observe(e); });
  }
  function video() {
    $$('[data-yt]').forEach(function (v) {
      v.addEventListener('click', function () {
        var id = v.getAttribute('data-yt');
        v.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + esc(id) + '?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen title="WSRO video"></iframe>';
      }, { once: true });
    });
  }

  /* ---------- event cards ---------- */
  function eventCard(ev) {
    var tcls = ev.type;
    var media = ev.posterThumb ? '<img src="' + esc(ev.posterThumb) + '" alt="' + esc(ev.title) + '" loading="lazy">'
      : '<div class="ph"><small>WSRO ' + esc(ev.type) + '</small><b>' + esc(ev.city || ev.title) + '</b></div>';
    var href = 'event.html?id=' + encodeURIComponent(ev.id);
    var fee = feeFrom(ev);
    return '<article class="ev-card rv"><a class="ev-media" href="' + href + '">' + media + '<span class="ev-type t-' + esc(tcls) + '">' + esc(ev.type) + '</span></a>' +
      '<div class="ev-body"><div>' + statusChip(ev) + '</div><h3><a href="' + href + '" style="color:inherit">' + esc(ev.title) + '</a></h3>' +
      '<div class="ev-meta"><span>' + I.cal + fmtRange(ev.startDate, ev.endDate) + '</span>' +
      (ev.venue || ev.city ? '<span>' + I.pin + esc([ev.venue, ev.city].filter(Boolean).join(', ')) + '</span>' : '') +
      (ev.registrationOpen && ev.regCloses ? '<span>' + I.clock + 'Register by ' + fmtDate(ev.regCloses) + '</span>' : '') +
      (ev.categories.length ? '<span>' + I.tag + ev.categories.length + ' competition categories</span>' : '') + '</div>' +
      '<div class="ev-foot"><div class="fee">' + (fee ? fee + '<small>per team</small>' : '<small>Fees on event page</small>') + '</div>' +
      (ev.registrationOpen && !isOff('PAGE_REGISTER') ? '<a class="btn btn-red btn-sm" href="register.html?event=' + encodeURIComponent(ev.id) + '">Register ' + I.arrow + '</a>' : '<a class="btn btn-ghost btn-sm" href="' + href + '">Details</a>') +
      '</div></div></article>';
  }
  function emptyEvents(msg) {
    return '<div class="empty"><div class="big">🏁</div><h3>' + (msg || 'New season events are coming soon') + '</h3><p class="muted">The 2026 season is complete. Regional dates for the next season will be announced here. Follow us or get in touch to be the first to know.</p>' +
      '<a class="btn btn-blue btn-sm" href="contact.html">Notify me</a></div>';
  }
  function renderEvents(box, events, filterBar) {
    if (!box) return;
    var cur = 'All';
    var draw = function () {
      var list = events.filter(function (e) { return cur === 'All' || e.type === cur; });
      list.sort(function (a, b) { return (b.registrationOpen - a.registrationOpen) || (b.featured - a.featured) || String(a.startDate).localeCompare(String(b.startDate)); });
      var lim = +box.getAttribute('data-limit') || 0;
      if (lim) list = list.slice(0, lim);
      box.innerHTML = list.length ? list.map(eventCard).join('') : emptyEvents(cur === 'All' ? '' : 'No ' + cur + ' events right now');
      reveal(box);
    };
    if (filterBar) {
      var types = ['All'].concat(['Regional', 'National', 'International', 'Startup'].filter(function (t) { return events.some(function (e) { return e.type === t; }); }));
      if (types.length > 2) {
        filterBar.innerHTML = types.map(function (t) { return '<button class="chip' + (t === cur ? ' on' : '') + '" data-t="' + t + '">' + (t === 'All' ? 'All events' : t) + '</button>'; }).join('');
        $$('.chip', filterBar).forEach(function (b) { b.addEventListener('click', function () { cur = b.getAttribute('data-t'); $$('.chip', filterBar).forEach(function (x) { x.classList.toggle('on', x === b); }); draw(); }); });
      }
    }
    draw();
  }

  /* ---------- team / sponsors / gallery preview ---------- */
  function initials(n) { return String(n).replace(/^(mr|mrs|ms|dr)\.?\s+/i, '').split(/\s+/).map(function (w) { return w[0]; }).slice(0, 2).join('').toUpperCase(); }
  function renderTeam(list) {
    var box = $('#team'); if (!box || !list.length) return;
    var rows = {}; list.forEach(function (m) { (rows[m.row || 1] = rows[m.row || 1] || []).push(m); });
    box.innerHTML = Object.keys(rows).sort(function (a, b) { return a - b; }).map(function (r) {
      return '<div class="team-row">' + rows[r].map(function (m) {
        return '<div class="member rv"><div class="av">' + (m.photo ? '<img src="' + esc(m.photo) + '" alt="' + esc(m.name) + '" loading="lazy">' : initials(m.name)) + '</div><h3>' + esc(m.name) + '</h3><p>' + esc(m.role) + '</p></div>';
      }).join('') + '</div>';
    }).join('');
    reveal(box);
  }
  function logoTile(s) {
    var inner = s.logo ? '<img src="' + esc(s.logo) + '" alt="' + esc(s.name || 'Partner') + '" loading="lazy">' : '<span>' + esc(s.name) + '</span>';
    return s.url ? '<a class="logo-tile" href="' + esc(s.url) + '" target="_blank" rel="noopener" title="' + esc(s.name) + '">' + inner + '</a>' : '<div class="logo-tile" title="' + esc(s.name) + '">' + inner + '</div>';
  }
  function renderSponsors(list) {
    $$('[data-sponsors]').forEach(function (box) {
      var sec = box.closest('[data-section]');
      if (!list.length) { if (sec) sec.classList.add('hide'); return; }
      if (sec) sec.classList.remove('hide');
      if (box.getAttribute('data-sponsors') === 'marquee') {
        var tiles = list.map(logoTile).join(''), rep = list.length < 6 ? tiles + tiles + tiles : tiles;
        box.innerHTML = '<div class="track-m">' + rep + rep + '</div>';
      } else {
        var tiers = {}; list.forEach(function (s) { (tiers[s.tier || 'Partners'] = tiers[s.tier || 'Partners'] || []).push(s); });
        box.innerHTML = Object.keys(tiers).map(function (t) { return '<h3 class="center" style="margin:28px 0 16px">' + esc(t) + '</h3><div class="logos">' + tiers[t].map(logoTile).join('') + '</div>'; }).join('');
      }
    });
  }
  function renderGalleryPreview(albums) {
    var box = $('#galPrev'); if (!box) return;
    var sec = box.closest('[data-section]');
    var photos = []; albums.forEach(function (a) { (a.preview || []).forEach(function (p) { photos.push(p); }); });
    if (!photos.length) { if (sec) sec.classList.add('hide'); return; }
    if (sec) sec.classList.remove('hide');
    box.innerHTML = photos.slice(0, 7).map(function (p) { return '<a href="gallery.html" class="rv"><img src="' + esc(p.thumb) + '" alt="' + esc(p.caption || 'WSRO event photo') + '" loading="lazy"></a>'; }).join('');
    reveal(box);
  }

  /* ---------- lightbox ---------- */
  var LB = { list: [], i: 0, el: null };
  function lightbox(list, i) {
    LB.list = list; LB.i = i;
    if (!LB.el) {
      LB.el = document.createElement('div'); LB.el.className = 'lightbox';
      LB.el.innerHTML = '<button class="lb-btn lb-close" aria-label="Close">×</button><button class="lb-btn lb-prev" aria-label="Previous">‹</button><img alt=""><div class="lb-vid"></div><p></p><button class="lb-btn lb-next" aria-label="Next">›</button>';
      document.body.appendChild(LB.el);
      var mv = function (n) { LB.i = (LB.i + n + LB.list.length) % LB.list.length; show(); };
      var closeLb = function () { LB.el.classList.remove('open'); $('.lb-vid', LB.el).innerHTML = ''; };
      $('.lb-close', LB.el).onclick = closeLb;
      $('.lb-prev', LB.el).onclick = function () { mv(-1); };
      $('.lb-next', LB.el).onclick = function () { mv(1); };
      LB.el.addEventListener('click', function (e) { if (e.target === LB.el) closeLb(); });
      document.addEventListener('keydown', function (e) { if (!LB.el.classList.contains('open')) return; if (e.key === 'Escape') closeLb(); if (e.key === 'ArrowLeft') mv(-1); if (e.key === 'ArrowRight') mv(1); });
    }
    var show = function () {
      var p = LB.list[LB.i], im = $('img', LB.el), vb = $('.lb-vid', LB.el);
      if (p.video) { im.style.display = 'none'; vb.style.display = 'block'; vb.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + esc(p.video) + '?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen title="Video"></iframe>'; }
      else { vb.style.display = 'none'; vb.innerHTML = ''; im.style.display = ''; im.src = p.full; }
      $('p', LB.el).textContent = p.caption || '';
      $$('.lb-prev,.lb-next', LB.el).forEach(function (b) { b.style.display = LB.list.length > 1 ? '' : 'none'; });
    };
    show(); LB.el.classList.add('open');
  }

  /* ---------- forms (contact / sponsor / workshop) ---------- */
  function enquiryForms() {
    $$('form[data-enquiry]').forEach(function (f) {
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var btn = $('button[type=submit]', f), msg = $('.form-msg', f), data = { action: 'enquiry', type: f.getAttribute('data-enquiry') };
        $$('input,select,textarea', f).forEach(function (i) { if (i.name) data[i.name] = i.value; });
        btn.disabled = true; var t = btn.innerHTML; btn.innerHTML = '<span class="spinner"></span> Sending…';
        apiPost(data).then(function () {
          msg.className = 'form-msg alert ok'; msg.textContent = 'Thank you! Your message has reached the WSRO team. We usually reply within one working day.'; f.reset();
        }).catch(function (err) {
          msg.className = 'form-msg alert err'; msg.textContent = err.message;
        }).then(function () { btn.disabled = false; btn.innerHTML = t; });
      });
    });
  }


  /* ---------- page on/off (from the dashboard) ---------- */
  var PAGE_OF = { 'about.html': 'PAGE_ABOUT', 'competitions.html': 'PAGE_COMPETITIONS', 'national.html': 'PAGE_NATIONAL', 'workshop.html': 'PAGE_WORKSHOP',
    'shop.html': 'PAGE_SHOP', 'product.html': 'PAGE_SHOP', 'checkout.html': 'PAGE_SHOP', 'gallery.html': 'PAGE_GALLERY', 'sponsors.html': 'PAGE_SPONSORS',
    'verify.html': 'PAGE_VERIFY', 'register.html': 'PAGE_REGISTER', 'contact.html': 'PAGE_CONTACT' };
  var OFF = {};
  var COMPS = {};
  function compOpen(t) { return COMPS[t] !== false; }
  function isOff(key) { return !!OFF[key]; }
  function applyPages(c) {
    Object.keys(c).forEach(function (k) { if (/^PAGE_/.test(k) && String(c[k]).toLowerCase() === 'no') OFF[k] = true; });
    if (!Object.keys(OFF).length) return;
    $$('a[href]').forEach(function (a) {
      var f = (a.getAttribute('href') || '').split(/[?#]/)[0].replace(/^\//, '');
      if (PAGE_OF[f] && OFF[PAGE_OF[f]]) { var w = a.closest('[data-pg-wrap]') || a.closest('li') || a; w.classList.add('hide'); }
    });
    $$('form[action]').forEach(function (f) { var t = f.getAttribute('action'); if (PAGE_OF[t] && OFF[PAGE_OF[t]]) { var w = f.closest('[data-pg-wrap]') || f; w.classList.add('hide'); } });
    $$('[data-page-sec]').forEach(function (el) { if (OFF[el.getAttribute('data-page-sec')]) el.classList.add('hide'); });
    var here = location.pathname.split('/').pop() || 'index.html';
    if (PAGE_OF[here] && OFF[PAGE_OF[here]]) {
      var m = document.querySelector('main');
      m.innerHTML = '<section style="padding:120px 0"><div class="wrap center"><div style="font-size:3.4rem">🚧</div><h1 style="font-size:2.2rem">This page is not available right now</h1><p class="muted">Please check back soon, or contact us for help.</p><div class="dl" style="justify-content:center;margin-top:18px"><a class="btn btn-red" href="index.html">Go to home</a></div></div></section>';
      page = 'off';
    }
  }

  /* ---------- cart ---------- */
  var CART_KEY = 'wsro_cart';
  function cartGet() { try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch (e) { return []; } }
  function cartSet(c) { try { localStorage.setItem(CART_KEY, JSON.stringify(c)); } catch (e) {} cartBadge(); }
  function cartAdd(id, qty) { var c = cartGet(), it = c.filter(function (x) { return x.id === id; })[0]; if (it) it.qty = Math.min(50, it.qty + (qty || 1)); else c.push({ id: id, qty: qty || 1 }); cartSet(c); }
  function cartCount() { return cartGet().reduce(function (a, x) { return a + x.qty; }, 0); }
  function cartBadge() { $$('.cart-n').forEach(function (b) { var n = cartCount(); b.textContent = n; b.classList.toggle('hide', !n); }); }
  function toastMsg(t) {
    var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = t; document.body.appendChild(el);
    setTimeout(function () { el.classList.add('show'); }, 10); setTimeout(function () { el.classList.remove('show'); setTimeout(function () { el.remove(); }, 300); }, 2600);
  }
  function productCard(p) {
    var href = 'product.html?id=' + encodeURIComponent(p.id);
    return '<article class="pr-card rv"><a class="pr-media" href="' + href + '">' + (p.thumb ? '<img src="' + esc(p.thumb) + '" alt="' + esc(p.name) + '" loading="lazy">' : '<img src="assets/img/kit-robot.svg" alt="" class="ph-img">') +
      '<span class="pr-cat">' + esc(p.category || 'Kit') + '</span>' + (p.bloxio ? '<span class="pr-blox">Bloxio ready</span>' : '') + (!p.inStock ? '<span class="pr-out">Out of stock</span>' : '') + '</a>' +
      '<div class="pr-body"><h3><a href="' + href + '">' + esc(p.name) + '</a></h3><p>' + esc(p.tagline || '') + '</p>' +
      '<div class="pr-meta">' + (p.projects.length ? '<span>🧪 ' + p.projects.length + ' projects</span>' : '') + (p.age ? '<span>👦 Age ' + esc(p.age) + '</span>' : '') + '</div>' +
      '<div class="pr-foot"><div class="pr-price">' + (p.price ? inr(p.price) + (p.mrp ? ' <s>' + inr(p.mrp) + '</s>' : '') : '<small>Price on request</small>') + '</div>' +
      (p.price && p.inStock ? '<button class="btn btn-red btn-sm" data-add="' + esc(p.id) + '">Add to cart</button>' : '<a class="btn btn-ghost btn-sm" href="' + href + '">' + (p.price ? 'View' : 'Enquire') + '</a>') + '</div></div></article>';
  }
  function bindAdd(root) {
    $$('[data-add]', root).forEach(function (b) { b.onclick = function (e) { e.preventDefault(); cartAdd(b.getAttribute('data-add'), 1); toastMsg('Added to cart · <a href="checkout.html">Checkout →</a>'); }; });
  }
  function renderProducts(box, list, lim) {
    if (!box) return;
    var sec = box.closest('[data-section]');
    if (!list.length) { if (sec) sec.classList.add('hide'); else box.innerHTML = '<div class="empty"><div class="big">🧰</div><h3>Kits coming soon</h3></div>'; return; }
    if (sec && !isOff('PAGE_SHOP')) sec.classList.remove('hide');
    box.innerHTML = (lim ? list.slice(0, lim) : list).map(productCard).join('');
    bindAdd(box); reveal(box);
  }

  /* ---------- pages ---------- */
  var P = {};

  P.home = function (s) {
    renderEvents($('#events'), s.events, $('#evFilter'));
    renderGalleryPreview(s.albums);
    renderProducts($('#homeKits'), s.products || [], 3);
    var feat = s.events.filter(function (e) { return e.registrationOpen; })[0] || s.events.filter(function (e) { return e.featured; })[0];
    if (feat && $('#heroBadge')) {
      $('#heroBadge').innerHTML = '<b>' + (feat.registrationOpen ? 'OPEN' : 'NEW') + '</b><a href="event.html?id=' + encodeURIComponent(feat.id) + '" style="color:inherit">' + esc(feat.title) + ' · ' + fmtRange(feat.startDate, feat.endDate) + ' →</a>';
    }
  };


  P.shop = function (s) {
    var list = s.products || [], bar = $('#shopFilter'), box = $('#products'), cur = 'All';
    if (s.content.SHOP_NOTE) $$('[data-shop-note]').forEach(function (e) { e.textContent = s.content.SHOP_NOTE; });
    var cats = ['All'].concat(list.map(function (p) { return p.category; }).filter(function (c, i, a) { return c && a.indexOf(c) === i; }));
    var draw = function () { renderProducts(box, list.filter(function (p) { return cur === 'All' || p.category === cur; })); };
    if (cats.length > 2) {
      bar.innerHTML = cats.map(function (c) { return '<button class="chip' + (c === cur ? ' on' : '') + '" data-c="' + esc(c) + '">' + (c === 'All' ? 'All products' : esc(c)) + '</button>'; }).join('');
      $$('.chip', bar).forEach(function (b) { b.onclick = function () { cur = b.getAttribute('data-c'); $$('.chip', bar).forEach(function (x) { x.classList.toggle('on', x === b); }); draw(); }; });
    }
    draw();
  };

  P.product = function (s) {
    var p = (s.products || []).filter(function (x) { return x.id === qs('id'); })[0], box = $('#prBox');
    if (!p) { box.innerHTML = '<div class="empty"><div class="big">🧰</div><h3>Product not found</h3><a class="btn btn-blue btn-sm" href="shop.html">Back to shop</a></div>'; return; }
    document.title = p.name + ' | WSRO Shop';
    $('#evTitle').textContent = p.name; $('#evCrumb').textContent = p.name; $('#evSub').textContent = p.tagline || '';
    var imgs = p.images.length ? p.images : ['assets/img/kit-robot.svg'];
    var wa = (s.content.WHATSAPP || '919904463224').replace(/\D/g, '');
    var buy = p.price && p.inStock
      ? '<div class="qty"><button type="button" data-q="-1" aria-label="Less">−</button><input id="qty" value="1" inputmode="numeric" aria-label="Quantity"><button type="button" data-q="1" aria-label="More">+</button></div><button class="btn btn-red" id="addC">Add to cart</button><button class="btn btn-blue" id="buyN">Buy now</button>'
      : '<a class="btn btn-red" target="_blank" rel="noopener" href="https://wa.me/' + wa + '?text=' + encodeURIComponent('Hello WSRO, I would like to know the price of the ' + p.name + '.') + '">Enquire on WhatsApp</a><a class="btn btn-ghost" href="contact.html">Contact us</a>';
    box.innerHTML = '<div class="pd"><div class="pd-gal"><div class="pd-main"><img id="pdImg" src="' + esc(imgs[0]) + '" alt="' + esc(p.name) + '"></div>' +
      (imgs.length > 1 ? '<div class="pd-thumbs">' + imgs.map(function (u, i) { return '<button data-im="' + i + '" class="' + (i ? '' : 'on') + '"><img src="' + esc(u) + '" alt=""></button>'; }).join('') + '</div>' : '') + '</div>' +
      '<div class="pd-info"><div class="row-tags"><span class="tag">' + esc(p.category) + '</span>' + (p.bloxio ? '<span class="tag green">Codable in Bloxio</span>' : '') + (p.age ? '<span class="tag red">Age ' + esc(p.age) + '</span>' : '') + '</div>' +
      '<h2>' + esc(p.name) + '</h2><p class="muted" style="font-size:1.05rem">' + esc(p.description || p.tagline || '') + '</p>' +
      '<div class="pd-price">' + (p.price ? inr(p.price) + (p.mrp ? ' <s>' + inr(p.mrp) + '</s> <span class="save">Save ' + inr(p.mrp - p.price) + '</span>' : '') : 'Price on request') + '</div>' +
      (p.price ? '<div class="muted" style="font-size:.9rem;margin-top:-8px">Inclusive of all taxes · ' + esc(s.content.SHOP_NOTE || '') + '</div>' : '') +
      '<div class="pd-buy">' + (p.inStock ? buy : '<span class="tag red" style="font-size:.9rem;padding:8px 14px">Out of stock</span><a class="btn btn-ghost" href="contact.html">Notify me</a>') + '</div>' +
      (p.highlights.length ? '<ul class="ticks" style="margin-top:22px">' + p.highlights.map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ul>' : '') +
      (p.bloxio ? '<div class="blox-mini"><div><b>Code it with Bloxio</b><span>Drag-and-drop blocks, Python or Arduino C++, with every kit project built in.</span></div><a class="btn btn-light btn-sm" target="_blank" rel="noopener" href="' + esc(s.content.BLOXIO_URL || '#') + '">Open Bloxio</a></div>' : '') +
      (p.manual ? '<a class="btn btn-ghost btn-sm" style="margin-top:14px" target="_blank" rel="noopener" href="' + esc(p.manual) + '">User manual &amp; code</a>' : '') + '</div></div>' +
      (p.inBox.length || p.projects.length ? '<div class="pd-more">' +
        (p.inBox.length ? '<div class="card"><h3>📦 What\'s in the box</h3><ul class="box-list">' + p.inBox.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '') +
        (p.projects.length ? '<div class="card"><h3>🧪 ' + p.projects.length + ' projects you can build</h3><ol class="proj-list">' + p.projects.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol></div>' : '') + '</div>' : '');
    $$('[data-im]', box).forEach(function (b) { b.onclick = function () { $('#pdImg').src = imgs[+b.getAttribute('data-im')]; $$('[data-im]', box).forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    $$('[data-q]', box).forEach(function (b) { b.onclick = function () { var q = $('#qty'); q.value = Math.max(1, Math.min(50, (parseInt(q.value, 10) || 1) + +b.getAttribute('data-q'))); }; });
    var qty = function () { return Math.max(1, Math.min(50, parseInt(($('#qty') || {}).value, 10) || 1)); };
    if ($('#addC')) $('#addC').onclick = function () { cartAdd(p.id, qty()); toastMsg('Added to cart · <a href="checkout.html">Checkout →</a>'); };
    if ($('#buyN')) $('#buyN').onclick = function () { cartAdd(p.id, qty()); location.href = 'checkout.html'; };
    var others = (s.products || []).filter(function (x) { return x.id !== p.id; });
    renderProducts($('#related'), others, 3);
  };

  P.checkout = function (s) {
    var box = $('#coBox'), prods = {}; (s.products || []).forEach(function (p) { prods[p.id] = p; });
    var c = s.content, form = {};
    var draw = function () {
      var cart = cartGet().filter(function (x) { return prods[x.id] && prods[x.id].price && prods[x.id].inStock; });
      cartSet(cart);
      if (!cart.length) { box.innerHTML = '<div class="empty" style="background:#fff"><div class="big">🛒</div><h3>Your cart is empty</h3><p class="muted">Add a robotics kit to get started.</p><a class="btn btn-red btn-sm" href="shop.html">Go to shop</a></div>'; return; }
      var sub = cart.reduce(function (a, x) { return a + prods[x.id].price * x.qty; }, 0);
      var fee = Number(c.SHOP_SHIPPING_FEE) || 0, free = Number(c.SHOP_FREE_SHIPPING_ABOVE) || 0, ship = free && sub >= free ? 0 : fee;
      var fld = function (n, l, t, extra) { return '<div class="field"><label for="c_' + n + '">' + l + ' <span class="req">*</span></label><input id="c_' + n + '" name="' + n + '" type="' + (t || 'text') + '" value="' + esc(form[n] || '') + '" required' + (extra || '') + '></div>'; };
      box.innerHTML = '<div class="co"><form class="form form-card" id="coForm"><h3>Delivery details</h3>' +
        '<div class="row2">' + fld('name', 'Full name') + fld('phone', 'Mobile', 'tel', ' pattern="[0-9+ ]{10,15}"') + '</div>' + fld('email', 'Email', 'email') +
        '<div class="field"><label for="c_address">Address <span class="req">*</span></label><textarea id="c_address" name="address" required style="min-height:90px" placeholder="House / flat, street, area, landmark">' + esc(form.address || '') + '</textarea></div>' +
        '<div class="row3">' + fld('city', 'City') + '<div class="field"><label for="c_state">State <span class="req">*</span></label><select id="c_state" name="state" required><option value="">Select</option>' + STATES.filter(function (x) { return x !== 'Outside India'; }).map(function (x) { return '<option' + (x === form.state ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div>' + fld('pincode', 'PIN code', 'text', ' pattern="[0-9]{6}" inputmode="numeric" maxlength="6"') + '</div>' +
        '<input class="hp" name="website" tabindex="-1" autocomplete="off"><label style="display:flex;gap:10px;font-size:.9rem"><input type="checkbox" id="coAgree" required style="margin-top:4px"> <span>I agree to the <a href="terms.html" target="_blank">Terms</a> and <a href="refund.html" target="_blank">Refund Policy</a>.</span></label>' +
        '<div id="coMsg"></div><button class="btn btn-red" id="coPay">Pay ' + inr(sub + ship) + ' securely</button><p class="muted" style="font-size:.82rem;margin:0">🔒 Payments by Razorpay — UPI, cards, net banking and wallets.</p></form>' +
        '<aside class="form-card co-sum"><h3>Order summary</h3>' + cart.map(function (x, i) {
          var p = prods[x.id];
          return '<div class="co-item"><img src="' + esc(p.thumb || 'assets/img/kit-robot.svg') + '" alt=""><div><b>' + esc(p.name) + '</b><span>' + inr(p.price) + '</span><div class="qty sm"><button type="button" data-cq="' + i + '" data-d="-1">−</button><input value="' + x.qty + '" readonly><button type="button" data-cq="' + i + '" data-d="1">+</button></div></div><button type="button" class="co-rm" data-rm="' + i + '" aria-label="Remove">×</button></div>';
        }).join('') +
        '<div class="review" style="margin-top:12px"><div><span>Subtotal</span><b>' + inr(sub) + '</b></div><div><span>Delivery</span><b>' + (ship ? inr(ship) : 'Free') + '</b></div>' +
        (ship && free ? '<div style="border:0;padding:0"><span class="muted" style="font-size:.84rem">Free delivery on orders of ' + inr(free) + ' or more</span></div>' : '') +
        '<div class="total"><span>Total</span><span>' + inr(sub + ship) + '</span></div></div><p class="muted" style="font-size:.86rem">' + esc(c.SHOP_NOTE || '') + '</p></aside></div>';
      var save = function () { $$('#coForm input, #coForm select, #coForm textarea').forEach(function (i) { if (i.name) form[i.name] = i.value.trim(); }); };
      $$('[data-cq]', box).forEach(function (b) { b.onclick = function () { save(); var cc = cartGet(), it = cc[+b.getAttribute('data-cq')]; it.qty = Math.max(1, Math.min(50, it.qty + +b.getAttribute('data-d'))); cartSet(cc); draw(); }; });
      $$('[data-rm]', box).forEach(function (b) { b.onclick = function () { save(); var cc = cartGet(); cc.splice(+b.getAttribute('data-rm'), 1); cartSet(cc); draw(); }; });
      $('#coForm').onsubmit = function (e) {
        e.preventDefault(); save();
        var btn = $('#coPay'), lbl = btn.innerHTML, msg = function (t) { $('#coMsg').innerHTML = t ? '<div class="alert err">' + t + '</div>' : ''; };
        btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Please wait…'; msg('');
        var done = function () { btn.disabled = false; btn.innerHTML = lbl; };
        var body = { action: 'order', items: cartGet() }; Object.keys(form).forEach(function (k) { body[k] = form[k]; });
        apiPost(body).then(function (out) {
          return loadRzp().then(function () {
            var rz = out.razorpay;
            var r = new window.Razorpay({ key: rz.key, amount: rz.amount, currency: rz.currency, name: rz.name, description: rz.description, order_id: rz.orderId, prefill: rz.prefill, theme: { color: '#EE3A35' },
              handler: function (resp) {
                btn.innerHTML = '<span class="spinner"></span> Confirming…';
                apiPost({ action: 'confirmOrder', orderId: out.orderId, razorpay_order_id: resp.razorpay_order_id, razorpay_payment_id: resp.razorpay_payment_id, razorpay_signature: resp.razorpay_signature })
                  .then(function (cf) {
                    cartSet([]);
                    box.innerHTML = '<div class="form-card"><div class="success"><div class="tick">✓</div><h2>Order placed!</h2><p class="muted">A confirmation has been emailed to ' + esc(form.email) + '.</p><div class="regid">' + esc(out.orderId) + '</div>' +
                      '<p>Total paid: <b>' + inr(out.total) + '</b> · Payment ID ' + esc(cf.paymentId || '') + '</p><p class="muted">' + esc(c.SHOP_NOTE || '') + '</p><div class="dl" style="justify-content:center"><button class="btn btn-ghost" onclick="print()">Print</button><a class="btn btn-blue" href="shop.html">Continue shopping</a></div></div></div>';
                  }).catch(function (err) { done(); msg(esc(err.message) + ' Your Order ID is <b>' + esc(out.orderId) + '</b>.'); });
              },
              modal: { ondismiss: function () { done(); msg('Payment was not completed. You can try again.'); } } });
            r.open();
          });
        }).catch(function (err) { done(); msg(esc(err.message)); });
      };
    };
    draw();
  };

  var COMP_INFO = {
    Regional: { icon: '📍', title: 'Regional Rounds', text: 'Compete in your city. Pick a venue, then your category.', id: 'regional' },
    National: { icon: '🏆', title: 'National Championship', text: 'Regional winners plus open national categories.', id: 'national' },
    International: { icon: '🌍', title: 'International', text: 'Represent India at international venues.', id: 'international' },
    Startup: { icon: '🚀', title: 'Startup Challenge', text: 'Pitch your startup to mentors, investors and industry.', id: 'startup' }
  };
  var MEDAL = { 1: '🥇', 2: '🥈', 3: '🥉' };
  function resultsHtml(list) {
    return list.map(function (r) {
      return '<details class="res rv"><summary><span><b>' + esc(r.title) + '</b><small>' + esc([r.type, r.city, fmtDate(r.date)].filter(Boolean).join(' · ')) + '</small></span><span class="tag">' + r.categories.length + ' categories</span></summary><div class="res-grid">' +
        r.categories.map(function (c) {
          return '<div class="res-cat"><h4>' + esc(c.name) + '</h4>' + c.winners.map(function (w) {
            return '<div class="res-row"><span class="medal">' + (MEDAL[w.position] || w.position) + '</span><span><b>' + esc(w.team || w.teamCode) + '</b><small>' + esc([w.institute, w.city].filter(Boolean).join(', ')) + '</small></span></div>';
          }).join('') + '</div>';
        }).join('') + '</div></details>';
    }).join('');
  }
  function renderResults(s) {
    var box = $('#results'); if (!box) return;
    var sec = box.closest('[data-section]');
    if (!s.results || !s.results.length) { if (sec) sec.classList.add('hide'); return; }
    if (sec) sec.classList.remove('hide');
    box.innerHTML = resultsHtml(s.results); reveal(box);
    var first = box.querySelector('details'); if (first) first.open = true;
  }
  P.competitions = function (s) {
    renderResults(s);
    var note = s.content.COMP_LOCK_NOTE || 'Opening soon.';
    var by = function (t) { return s.events.filter(function (e) { return e.type === t; }); };
    $('#compCards').innerHTML = ['Regional', 'National', 'International', 'Startup'].map(function (t) {
      var i = COMP_INFO[t], open = compOpen(t), n = by(t).length, live = by(t).some(function (e) { return e.registrationOpen; });
      return '<a class="comp-card rv' + (open ? '' : ' locked') + '" href="#' + i.id + '"><span class="cc-ico">' + i.icon + '</span><b>' + i.title + '</b><p>' + i.text + '</p>' +
        '<span class="cc-state">' + (!open ? '🔒 Locked · opening soon' : live ? '<i class="dot"></i> Registration open' : n ? n + (n === 1 ? ' event' : ' events') : 'Coming soon') + '</span></a>';
    }).join('');
    ['Regional', 'National', 'International', 'Startup'].forEach(function (t) {
      var box = $('#ev-' + COMP_INFO[t].id); if (!box) return;
      if (!compOpen(t)) { box.innerHTML = '<div class="empty lock-panel"><div class="big">🔒</div><h3>' + COMP_INFO[t].title + ' is locked</h3><p class="muted">' + esc(note) + '</p></div>'; return; }
      var list = by(t);
      if (!list.length) { box.innerHTML = emptyEvents(t === 'Regional' ? 'Regional venues will be announced soon' : COMP_INFO[t].title + ' details coming soon'); return; }
      renderEvents(box, list);
    });
    reveal(document);
  };

  P.national = function (s) {
    var nat = s.events.filter(function (e) { return e.type === 'National'; });
    var reg = s.events.filter(function (e) { return e.type === 'Regional'; });
    var intl = s.events.filter(function (e) { return e.type === 'International' || e.type === 'Startup'; });
    var box = $('#natMain');
    if (s.comps && !compOpen('National')) {
      box.innerHTML = '<div class="empty lock-panel"><div class="big">🔒</div><h3>National Championship is locked</h3><p class="muted">' + esc(s.content.COMP_LOCK_NOTE || 'Opening soon.') + '</p></div>';
    } else if (nat.length) {
      var n = nat[0];
      box.innerHTML = eventDetail(n, true);
      if (nat.length > 1) box.innerHTML += '<div class="ev-grid" style="margin-top:28px">' + nat.slice(1).map(eventCard).join('') + '</div>';
    } else {
      box.innerHTML = '<div class="empty" style="background:#fff"><div class="big">🏆</div><h3>National Championship details coming soon</h3><p class="muted">Dates, venue, rulebook and registration for the next WSRO National Championship will be published here. Teams qualify through the regional rounds below.</p></div>';
    }
    renderEvents($('#regEvents'), reg);
    if (!reg.length) $('#regEvents').innerHTML = emptyEvents('Regional rounds will be announced soon');
    var ib = $('#intlEvents');
    if (intl.length) { ib.innerHTML = intl.map(eventCard).join(''); $('#intlSec').classList.remove('hide'); }
    reveal(document);
  };

  function eventDetail(ev, compact) {
    var cats = ev.categories || [];
    var rows = cats.map(function (c) {
      return '<tr><td><b>' + esc(c.name) + '</b>' + (c.notes ? '<div class="muted" style="font-size:.84rem">' + esc(c.notes) + '</div>' : '') + '</td><td>' + esc(c.ageGroup || '—') + '</td><td>' + team(c) + '</td><td><b>' + (c.fee ? inr(c.fee) : 'Free') + '</b></td><td>' +
        (c.full ? '<span class="tag red">Full</span>' : c.seatsLeft != null ? '<span class="tag green">' + c.seatsLeft + ' left</span>' : '<span class="tag">Open</span>') + '</td></tr>';
    }).join('');
    var dl = (ev.rulebook ? '<a class="btn btn-ghost btn-sm" href="' + esc(ev.rulebook) + '" target="_blank" rel="noopener">' + I.dl + 'Rulebook</a>' : '') +
             (ev.trackManual ? '<a class="btn btn-ghost btn-sm" href="' + esc(ev.trackManual) + '" target="_blank" rel="noopener">' + I.dl + 'Track manual</a>' : '');
    var reg = ev.registrationOpen && !isOff('PAGE_REGISTER') ? '<a class="btn btn-red" href="register.html?event=' + encodeURIComponent(ev.id) + '" style="width:100%">Register your team ' + I.arrow + '</a>'
      : '<div class="alert" style="background:var(--bg)">' + (ev.status === 'Registration Closed' ? 'Registration for this event is closed.' : 'Registration will open soon' + (ev.regOpens ? ' on <b>' + fmtDate(ev.regOpens) + '</b>' : '') + '.') + '</div>';
    return '<div class="ev-hero"><div>' +
      (ev.poster ? '<div class="poster"><img src="' + esc(ev.poster) + '" alt="' + esc(ev.title) + '"></div>' : '') +
      (ev.description ? '<div style="margin-top:26px;white-space:pre-line;color:var(--ink-2)">' + esc(ev.description) + '</div>' : '') +
      '<h2 style="font-size:1.5rem;margin-top:30px">Categories & fees</h2>' +
      (cats.length ? '<div class="table-wrap"><table class="t"><thead><tr><th>Category</th><th>Age group</th><th>Team size</th><th>Fee / team</th><th>Seats</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<p class="muted">Categories will be announced soon.</p>') +
      '</div><aside class="ev-side"><div class="form-card">' + statusChip(ev) + '<h2 style="font-size:1.45rem;margin:12px 0 0">' + esc(ev.title) + '</h2>' +
      '<div class="facts"><div><i>📅</i><span><small>Event date</small>' + fmtRange(ev.startDate, ev.endDate) + '</span></div>' +
      (ev.venue || ev.city ? '<div><i>📍</i><span><small>Venue</small>' + esc([ev.venue, ev.city, ev.state].filter(Boolean).join(', ')) + '</span></div>' : '') +
      (ev.regCloses ? '<div><i>⏰</i><span><small>Registration closes</small>' + fmtDate(ev.regCloses) + '</span></div>' : '') +
      '<div><i>🏷️</i><span><small>Fees</small>' + (feeFrom(ev) || 'To be announced') + ' per team</span></div></div>' + reg +
      (dl ? '<div class="dl" style="margin-top:14px">' + dl + '</div>' : '') + '</div></aside></div>';
  }

  P.event = function () {
    var id = qs('id'), box = $('#evBox');
    if (!id) { box.innerHTML = emptyEvents('Event not found'); return; }
    apiGet('event', { id: id }, 2).then(function (ev) {
      document.title = ev.title + ' | WSRO India';
      $('#evTitle').textContent = ev.title; $('#evCrumb').textContent = ev.title;
      $('#evSub').textContent = [ev.type, ev.city, fmtRange(ev.startDate, ev.endDate)].filter(Boolean).join(' · ');
      box.innerHTML = eventDetail(ev);
      site().then(function (s) {
        var r = (s.results || []).filter(function (x) { return x.id === ev.id; });
        if (r.length) { box.insertAdjacentHTML('beforeend', '<h2 style="font-size:1.5rem;margin-top:40px">Winners</h2>' + resultsHtml(r)); var d = box.querySelector('details.res'); if (d) d.open = true; reveal(box); }
      }).catch(function () {});
    }).catch(function () { box.innerHTML = emptyEvents('This event is not available'); });
  };

  P.gallery = function () {
    var box = $('#gallery'), bar = $('#albums');
    box.innerHTML = '<div class="center muted" style="padding:40px"><span class="spinner dark"></span></div>';
    apiGet('gallery', {}, 5).then(function (albums) {
      if (!albums.length) { box.innerHTML = '<div class="empty"><div class="big">📸</div><h3>Photos coming soon</h3><p class="muted">Pictures from the National Championship and regional rounds will appear here.</p></div>'; return; }
      var cur = qs('album') || albums[0].name;
      if (!albums.some(function (a) { return a.name === cur; })) cur = albums[0].name;
      var draw = function () {
        bar.innerHTML = albums.map(function (a) { return '<button class="chip' + (a.name === cur ? ' on' : '') + '" data-a="' + esc(a.name) + '">' + esc(a.name) + ' <span class="muted">(' + a.photos.length + ')</span></button>'; }).join('');
        var al = albums.filter(function (a) { return a.name === cur; })[0];
        var vids = al.photos.filter(function (p) { return p.video; }), pics = al.photos.filter(function (p) { return !p.video; });
        box.innerHTML = (vids.length ? '<div class="vid-grid">' + vids.map(function (p, i) { return '<a class="vid-card" href="https://www.youtube.com/watch?v=' + esc(p.video) + '" data-v="' + i + '"><img src="' + esc(p.thumb) + '" alt="' + esc(p.caption || al.name) + '" loading="lazy"><span class="vplay">' + '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></span>' + (p.caption ? '<b>' + esc(p.caption) + '</b>' : '') + '</a>'; }).join('') + '</div>' : '') +
          (pics.length ? '<div class="masonry">' + pics.map(function (p, i) { return '<a href="' + esc(p.full) + '" data-i="' + i + '"><img src="' + esc(p.thumb) + '" alt="' + esc(p.caption || al.name) + '" loading="lazy">' + (p.caption ? '<span>' + esc(p.caption) + '</span>' : '') + '</a>'; }).join('') + '</div>' : '');
        $$('.chip', bar).forEach(function (b) { b.onclick = function () { cur = b.getAttribute('data-a'); draw(); }; });
        $$('.masonry a', box).forEach(function (a) { a.onclick = function (e) { e.preventDefault(); lightbox(pics, +a.getAttribute('data-i')); }; });
        $$('.vid-card', box).forEach(function (a) { a.onclick = function (e) { e.preventDefault(); lightbox(vids, +a.getAttribute('data-v')); }; });
      };
      draw();
    }).catch(function () { box.innerHTML = '<div class="empty"><div class="big">📸</div><h3>Photos coming soon</h3></div>'; });
  };

  P.verify = function () {
    var f = $('#vForm'), out = $('#vOut'), inp = $('#vId');
    if (qs('id')) inp.value = qs('id');
    var run = function () {
      var id = inp.value.trim(); if (!id) return;
      out.innerHTML = '<div class="center" style="padding:30px"><span class="spinner dark"></span></div>';
      apiGet('verify', { id: id }).then(function (list) {
        if (!list.length) { out.innerHTML = '<div class="cert"><div class="cert-top" style="background:linear-gradient(90deg,#FEE2E2,#fff)"><div class="ok" style="background:#DC2626">!</div><div><b>No certificate found</b><div class="muted">Check the ID printed at the bottom of your certificate and try again, or contact us.</div></div></div></div>'; return; }
        out.innerHTML = list.map(function (c) {
          return '<div class="cert"><div class="cert-top"><div class="ok">✓</div><div><b>Verified — genuine WSRO certificate</b><div class="muted">' + esc(c.certId) + '</div></div></div><dl>' +
            '<div><dt>Awarded to</dt><dd>' + esc(c.name) + '</dd></div><div><dt>Certificate</dt><dd>' + esc(c.type) + (c.position ? ' · ' + esc(c.position) : '') + '</dd></div>' +
            '<div><dt>Category</dt><dd>' + esc(c.category || '—') + '</dd></div><div><dt>Team code</dt><dd>' + esc(c.teamCode || '—') + '</dd></div>' +
            '<div><dt>Event</dt><dd>' + esc(c.event) + '</dd></div><div><dt>Level · Year</dt><dd>' + esc([c.level, c.year].filter(Boolean).join(' · ')) + '</dd></div></dl>' +
            '<div style="padding:0 22px 22px"><button class="btn btn-blue btn-sm" data-pdf="' + esc(c.certId) + '">' + I.dl + 'Download certificate (PDF)</button></div></div>';
        }).join('');
        $$('[data-pdf]', out).forEach(function (b) {
          b.onclick = function () {
            var t = b.innerHTML; b.disabled = true; b.innerHTML = '<span class="spinner"></span> Preparing PDF… (up to 30 s)';
            apiPost({ action: 'certPdf', certId: b.getAttribute('data-pdf') }).then(function (f) {
              var bin = atob(f.b64), arr = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
              var url = URL.createObjectURL(new Blob([arr], { type: 'application/pdf' })), a = document.createElement('a');
              a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
            }).catch(function (e) { alert(e.message); }).then(function () { b.disabled = false; b.innerHTML = t; });
          };
        });
      }).catch(function (e) { out.innerHTML = '<div class="alert err" style="margin-top:20px">' + esc(e.message === 'NO_API' ? 'Verification is not available right now. Please email support@wsro.in.' : e.message) + '</div>'; });
    };
    f.addEventListener('submit', function (e) { e.preventDefault(); history.replaceState(null, '', '?id=' + encodeURIComponent(inp.value.trim())); run(); });
    if (inp.value) run();
  };

  /* ---------- registration ---------- */
  var STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Outside India'];
  var SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '24', '26', '28', '30', '32', '34', '36', '38', '40', '42', '44'];

  P.register = function () {
    var box = $('#regBox'), id = qs('event');
    var R = { step: 1, cat: null, team: {}, members: [], ev: null, out: null, st: {}, pitch: null };
    var isSt = function () { return R.ev && R.ev.type === 'Startup'; };
    var fld = function (name, label, req, type, val, extra) {
      return '<div class="field"><label for="f_' + name + '">' + label + (req ? ' <span class="req">*</span>' : '') + '</label>' +
        (type === 'state' ? '<select id="f_' + name + '" name="' + name + '"' + (req ? ' required' : '') + '><option value="">Select state</option>' + STATES.map(function (s) { return '<option' + (s === val ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>'
          : '<input id="f_' + name + '" name="' + name + '" type="' + (type || 'text') + '" value="' + esc(val) + '"' + (req ? ' required' : '') + (extra || '') + '>') + '</div>';
    };
    // per-event form rules from the dashboard: R = compulsory, O = optional, H = hidden
    var DEF = { institute: 'R', city: 'R', state: 'R', coachOrg: 'O', mAge: 'R', mPhone: 'O', mEmail: 'O', mInstitute: 'O', mSize: 'R', regId: 'R', founded: 'O', website: 'O', achievements: 'O', pitch: 'R', pitchVideo: 'O' };
    var FR = function (k) { var f = (R.ev && R.ev.fields) || {}; return f[k] || DEF[k]; };
    var F = function (k, name, label, type, val, extra) { var r = FR(k); return r === 'H' ? '' : fld(name, label + (r === 'O' && !/optional/i.test(label) ? ' <small class="muted">(optional)</small>' : ''), r === 'R', type, val, extra); };
    var bar = function () {
      return '<div class="steps-bar">' + (isSt() ? ['Category', 'Startup details', 'Team & pitch', 'Review & pay'] : ['Category', 'Team & coach', 'Members', 'Review & pay']).map(function (t, i) { return '<div class="' + (R.step === i + 1 ? 'on' : R.step > i + 1 ? 'done' : '') + '">' + (i + 1) + '. ' + t + '</div>'; }).join('') + '</div>';
    };
    var isNat = function () { return R.ev.type === 'National' || R.ev.type === 'International'; };
    var draw = function () {
      var ev = R.ev, h = '<div class="form-card">' + bar();
      if (R.step === 1) {
        h += '<h3>Choose your competition category</h3><p class="muted">Fees are per team. Each category has its own age group and team size.</p><div class="cat-pick">' +
          ev.categories.map(function (c, i) {
            return '<div class="cat-opt' + (R.cat === c ? ' on' : '') + (c.full ? ' full' : '') + '" data-c="' + i + '"><b>' + esc(c.name) + '</b><small>Age: ' + esc(c.ageGroup || 'All') + '</small><small>Team: ' + team(c) + '</small>' +
              (c.full ? '<small class="muted">Category full</small>' : c.seatsLeft != null ? '<small style="color:#15803D">' + c.seatsLeft + ' seats left</small>' : '') + '<div class="p">' + (c.fee ? inr(c.fee) : 'Free') + '</div></div>';
          }).join('') + '</div><div style="margin-top:24px;text-align:right"><button class="btn btn-red" id="n1"' + (R.cat ? '' : ' disabled') + '>Continue ' + I.arrow + '</button></div>';
      } else if (R.step === 2 && isSt()) {
        var q = R.st, t2 = R.team, sel = function (n, l, opts, v) { return '<div class="field"><label for="f_' + n + '">' + l + ' <span class="req">*</span></label><select id="f_' + n + '" name="' + n + '" required><option value="">Select</option>' + opts.map(function (o) { return '<option' + (o === v ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></div>'; };
        var area = function (n, l, req, v, ph) { return '<div class="field"><label for="f_' + n + '">' + l + (req ? ' <span class="req">*</span>' : '') + '</label><textarea id="f_' + n + '" name="' + n + '"' + (req ? ' required' : '') + ' maxlength="1500" placeholder="' + (ph || '') + '" style="min-height:96px">' + esc(v) + '</textarea></div>'; };
        h += '<form class="form" id="f2s"><h3>About your startup</h3><div class="row2">' + fld('brandName', 'Startup / brand name', 1, 'text', q.brandName) + fld('registeredName', 'Registered company name', 1, 'text', q.registeredName) + '</div>' +
          '<div class="row3">' + sel('regType', 'Registration type', ['DPIIT Startup India', 'Company (CIN)', 'LLP (LLPIN)', 'Udyam / MSME', 'Partnership / Proprietorship', 'Not registered yet'], q.regType) + F('regId', 'regId', 'Registration ID / number', 'text', q.regId, ' placeholder="e.g. DIPP12345"').replace(' required', '') + F('founded', 'founded', 'Year founded', 'number', q.founded, ' min="2000" max="2035"') + '</div>' +
          '<div class="row3">' + sel('startupType', 'Type of startup', ['EdTech', 'Robotics & Automation', 'AI / Software', 'IoT & Hardware', 'AgriTech', 'HealthTech', 'CleanTech / Energy', 'FinTech', 'Social Impact', 'Other'], q.startupType) + sel('stage', 'Stage', ['Idea', 'Prototype', 'MVP / Pilot', 'Early revenue', 'Growing'], q.stage) + F('website', 'website', 'Website / app link', 'url', q.website) + '</div>' +
          '<div class="row2">' + F('city', 'city', 'City', 'text', t2.city) + F('state', 'state', 'State', 'state', t2.state) + '</div>' +
          area('about', 'What does your startup do?', 1, q.about, 'One or two lines, like you would tell a mentor') + '<div class="row2">' + area('problem', 'Problem you solve', 1, q.problem) + area('solution', 'Your solution / product', 1, q.solution) + '</div>' +
          (FR('achievements') === 'H' ? '' : area('achievements', 'Traction, awards or users so far', FR('achievements') === 'R', q.achievements)) +
          '<h3 style="margin-top:10px">Founder / contact person</h3><div class="row3">' + fld('coachName', 'Full name', 1, 'text', t2.coachName) + fld('coachPhone', 'Mobile', 1, 'tel', t2.coachPhone, ' pattern="[0-9+ ]{10,15}"') + fld('coachEmail', 'Email', 1, 'email', t2.coachEmail) + '</div>' +
          '<input class="hp" name="website2" tabindex="-1" autocomplete="off"><div style="display:flex;justify-content:space-between;margin-top:8px"><button type="button" class="btn btn-ghost" id="b2">Back</button><button class="btn btn-red">Continue ' + I.arrow + '</button></div></form>';
      } else if (R.step === 3 && isSt()) {
        var c2 = R.cat;
        while (R.members.length < c2.minMembers) R.members.push({});
        if (R.members.length > c2.maxMembers) R.members.length = c2.maxMembers;
        h += '<form class="form" id="f3"><h3>Team</h3><p class="muted" style="margin-top:-8px">' + team(c2) + ' including the founder.</p>' +
          R.members.map(function (m, i) {
            return '<div class="mem"><h4>Member ' + (i + 1) + (i >= c2.minMembers ? '<button type="button" class="btn btn-ghost btn-sm" data-rm="' + i + '">Remove</button>' : '') + '</h4><div class="row2">' +
              fld('m' + i + '_name', 'Full name', 1, 'text', m.name) + fld('m' + i + '_role', 'Role (e.g. Founder & CEO)', 1, 'text', m.role) + '</div><div class="row3" style="margin-top:12px">' +
              F('mEmail', 'm' + i + '_email', 'Email', 'email', m.email) + F('mPhone', 'm' + i + '_phone', 'Mobile', 'tel', m.phone) + F('mAge', 'm' + i + '_age', 'Age', 'number', m.age, ' min="8" max="80"') + '</div></div>';
          }).join('') + (R.members.length < c2.maxMembers ? '<button type="button" class="btn btn-ghost btn-sm" id="addM" style="justify-self:start">+ Add member</button>' : '') +
          (FR('pitch') === 'H' && FR('pitchVideo') === 'H' ? '' : '<h3 style="margin-top:10px">Pitch</h3>') +
          (FR('pitch') === 'H' ? '' : '<div class="field"><label>Pitch presentation (PDF or PowerPoint, max 10 MB) ' + (FR('pitch') === 'R' ? '<span class="req">*</span>' : '<small class="muted">(optional)</small>') + '</label><input type="file" id="pitchF" accept=".pdf,.ppt,.pptx,.key"' + (R.pitch || FR('pitch') !== 'R' ? '' : ' required') + '>' +
          (R.pitch ? '<small class="muted">Attached: ' + esc(R.pitch.name) + ' — choose another file to replace it</small>' : '') + '</div>') +
          F('pitchVideo', 'pitchVideo', 'Pitch video link (YouTube / Drive)', 'url', R.st.pitchVideo) +
          '<div style="display:flex;justify-content:space-between;margin-top:8px"><button type="button" class="btn btn-ghost" id="b3">Back</button><button class="btn btn-red">Review ' + I.arrow + '</button></div></form>';
      } else if (R.step === 2) {
        var t = R.team;
        h += '<form class="form" id="f2"><h3>Team details</h3><div class="row2">' + fld('teamName', 'Team name', 1, 'text', t.teamName, ' maxlength="60"') + F('institute', 'institute', 'School / institute', 'text', t.institute) + '</div>' +
          '<div class="row2">' + F('city', 'city', 'City', 'text', t.city) + F('state', 'state', 'State', 'state', t.state) + '</div>' +
          '<h3 style="margin-top:10px">Coach / mentor</h3><p class="muted" style="margin-top:-8px">The receipt, team code and certificates are sent to the coach.</p><div class="row2">' + fld('coachName', 'Coach name', 1, 'text', t.coachName) + F('coachOrg', 'coachOrg', 'Coach organisation', 'text', t.coachOrg) + '</div>' +
          '<div class="row2">' + fld('coachPhone', 'Coach mobile', 1, 'tel', t.coachPhone, ' pattern="[0-9+ ]{10,15}"') + fld('coachEmail', 'Coach email', 1, 'email', t.coachEmail) + '</div>' +
          '<input class="hp" name="website" tabindex="-1" autocomplete="off"><div style="display:flex;justify-content:space-between;margin-top:8px"><button type="button" class="btn btn-ghost" id="b2">Back</button><button class="btn btn-red">Continue ' + I.arrow + '</button></div></form>';
      } else if (R.step === 3) {
        var c = R.cat;
        while (R.members.length < c.minMembers) R.members.push({});
        if (R.members.length > c.maxMembers) R.members.length = c.maxMembers;
        h += '<form class="form" id="f3"><h3>Team members</h3><p class="muted" style="margin-top:-8px">' + esc(c.name) + ' · ' + team(c) + ' · age ' + esc(c.ageGroup || 'as per rulebook') + '</p>' +
          R.members.map(function (m, i) {
            return '<div class="mem"><h4>Member ' + (i + 1) + (i >= c.minMembers ? '<button type="button" class="btn btn-ghost btn-sm" data-rm="' + i + '">Remove</button>' : '') + '</h4><div class="row3">' +
              fld('m' + i + '_name', 'Full name', 1, 'text', m.name) + F('mAge', 'm' + i + '_age', 'Age', 'number', m.age, ' min="3" max="40"') + F('mPhone', 'm' + i + '_phone', 'Mobile', 'tel', m.phone) + '</div>' +
              '<div class="row' + (isNat() && FR('mSize') !== 'H' ? '3' : '2') + '" style="margin-top:12px">' + F('mEmail', 'm' + i + '_email', 'Email', 'email', m.email) + F('mInstitute', 'm' + i + '_institute', 'School (if different)', 'text', m.institute) +
              (isNat() && FR('mSize') !== 'H' ? '<div class="field"><label>T-shirt size ' + (FR('mSize') === 'R' ? '<span class="req">*</span>' : '<small class="muted">(optional)</small>') + '</label><select name="m' + i + '_size"' + (FR('mSize') === 'R' ? ' required' : '') + '><option value="">Select</option>' + SIZES.map(function (z) { return '<option' + (z === m.size ? ' selected' : '') + '>' + z + '</option>'; }).join('') + '</select></div>' : '') + '</div></div>';
          }).join('') +
          (R.members.length < c.maxMembers ? '<button type="button" class="btn btn-ghost btn-sm" id="addM" style="justify-self:start">+ Add member</button>' : '') +
          '<div style="display:flex;justify-content:space-between;margin-top:8px"><button type="button" class="btn btn-ghost" id="b3">Back</button><button class="btn btn-red">Review ' + I.arrow + '</button></div></form>';
      } else if (R.step === 4) {
        var tt = R.team;
        h += '<h3>Review & pay</h3><div class="review">' +
          '<div><span>Event</span><b>' + esc(ev.title) + '</b></div><div><span>Category</span><b>' + esc(R.cat.name) + '</b></div>' +
          (isSt() ? '<div><span>Startup</span><b>' + esc(R.st.brandName) + ' · ' + esc(R.st.registeredName) + '</b></div><div><span>Type · stage</span><b>' + esc(R.st.startupType) + ' · ' + esc(R.st.stage) + '</b></div><div><span>Founder</span><b>' + esc(tt.coachName) + ' · ' + esc(tt.coachPhone) + '</b></div><div><span>Pitch deck</span><b>' + esc(R.pitch ? R.pitch.name : '') + '</b></div>'
            : '<div><span>Team</span><b>' + esc(tt.teamName) + ' · ' + esc(tt.institute) + '</b></div><div><span>Coach</span><b>' + esc(tt.coachName) + ' · ' + esc(tt.coachPhone) + '</b></div>') +
          '<div><span>Members</span><b>' + R.members.map(function (m) { return esc(m.name); }).join(', ') + '</b></div>' +
          '<div class="total"><span>Total</span><span>' + (R.cat.fee ? inr(R.cat.fee) : 'Free') + '</span></div></div>' +
          '<label style="display:flex;gap:10px;align-items:flex-start;margin:16px 0;font-size:.92rem"><input type="checkbox" id="agree" style="margin-top:4px"> <span>I confirm the details are correct and I agree to the <a href="terms.html" target="_blank">Terms</a> and <a href="refund.html" target="_blank">Refund Policy</a>.</span></label>' +
          '<div id="payMsg"></div><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><button class="btn btn-ghost" id="b4">Back</button><button class="btn btn-red" id="pay">' +
          (R.cat.fee ? 'Pay ' + inr(R.cat.fee) + ' securely' : 'Submit registration') + ' ' + I.arrow + '</button></div>' +
          (R.cat.fee ? '<p class="muted center" style="font-size:.82rem;margin-top:14px">🔒 Payments by Razorpay — UPI, cards, net banking and wallets.</p>' : '');
      } else if (R.step === 5) {
        h = '<div class="form-card"><div class="success"><div class="tick">✓</div><h2>' + (R.out.offline ? 'Registration received!' : 'Registration confirmed!') + '</h2><p class="muted">Keep this Registration ID. A receipt has been emailed to ' + esc(R.team.coachEmail) + '.</p>' + (R.out.offline ? '<div class="alert" style="background:#FEF3C7;color:#92400E;margin-bottom:10px">Payment pending: ' + esc(R.out.offline) + '</div>' : '') +
          '<div class="regid">' + esc(R.out.regId) + '</div><div class="review" style="text-align:left;max-width:460px;margin:0 auto">' +
          '<div><span>Event</span><b>' + esc(ev.title) + '</b></div><div><span>Category</span><b>' + esc(R.cat.name) + '</b></div><div><span>Team</span><b>' + esc(R.team.teamName) + '</b></div>' +
          '<div><span>Amount</span><b>' + (R.cat.fee ? inr(R.cat.fee) + (R.out.offline ? ' (pending)' : ' paid') : 'Free') + '</b></div>' + (R.out.paymentId ? '<div><span>Payment ID</span><b>' + esc(R.out.paymentId) + '</b></div>' : '') + '</div>' +
          '<p class="muted" style="margin-top:18px">Your official WSRO team code will be shared with the coach before the event.</p><div class="no-print" style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">' +
          '<button class="btn btn-ghost" onclick="print()">Print receipt</button><a class="btn btn-blue" href="register.html?event=' + encodeURIComponent(ev.id) + '">Register another team</a></div></div>';
      }
      box.innerHTML = h + '</div>';
      window.scrollTo({ top: box.getBoundingClientRect().top + window.scrollY - 110 });
      bind();
    };
      var alertField = function (id, msg) { var el = document.getElementById(id); if (el) { el.setCustomValidity(msg); el.reportValidity(); el.oninput = function () { el.setCustomValidity(''); }; } };
    var collect = function (form) { var o = {}; $$('input,select', form).forEach(function (i) { if (i.name) o[i.name] = i.value.trim(); }); return o; };
    var bind = function () {
      if (R.step === 1) {
        $$('.cat-opt', box).forEach(function (el) { el.onclick = function () { R.cat = R.ev.categories[+el.getAttribute('data-c')]; draw(); }; });
        $('#n1').onclick = function () { R.step = 2; draw(); };
      }
      if (R.step === 2 && isSt()) {
        var saveS = function () { var o = collect($('#f2s')); ['brandName', 'registeredName', 'regType', 'regId', 'founded', 'startupType', 'stage', 'website', 'about', 'problem', 'solution', 'achievements'].forEach(function (k) { R.st[k] = o[k] || ''; });
          R.team = { teamName: o.brandName, institute: o.registeredName, city: o.city, state: o.state, coachName: o.coachName, coachOrg: o.registeredName, coachPhone: o.coachPhone, coachEmail: o.coachEmail, website: o.website2 || '' }; };
        $('#b2').onclick = function () { saveS(); R.step = 1; draw(); };
        $('#f2s').onsubmit = function (e) { e.preventDefault(); saveS(); if (FR('regId') === 'R' && R.st.regType !== 'Not registered yet' && !R.st.regId) { alertField('f_regId', 'Enter your registration ID'); return; } R.step = 3; draw(); };
      }
      else if (R.step === 2) {
        $('#b2').onclick = function () { R.team = collect($('#f2')); R.step = 1; draw(); };
        $('#f2').onsubmit = function (e) { e.preventDefault(); R.team = collect(this); if (!R.team.coachOrg) R.team.coachOrg = R.team.institute; R.step = 3; draw(); };
      }
      if (R.step === 3) {
        var save = function () { var o = collect($('#f3')); if (isSt()) R.st.pitchVideo = o.pitchVideo || ''; R.members = R.members.map(function (m, i) { return { name: o['m' + i + '_name'], role: o['m' + i + '_role'] || '', age: o['m' + i + '_age'], phone: o['m' + i + '_phone'], email: o['m' + i + '_email'], institute: o['m' + i + '_institute'], size: o['m' + i + '_size'] || '' }; }); };
        if ($('#pitchF')) $('#pitchF').onchange = function () {
          var f = this.files[0]; if (!f) return;
          if (f.size > 10 * 1024 * 1024) { this.value = ''; alert('Pitch deck must be 10 MB or smaller.'); return; }
          var rd = new FileReader(); rd.onload = function () { R.pitch = { name: f.name, mime: f.type || 'application/octet-stream', b64: String(rd.result).split(',')[1] }; }; rd.readAsDataURL(f);
        };
        $('#b3').onclick = function () { save(); R.step = 2; draw(); };
        if ($('#addM')) $('#addM').onclick = function () { save(); R.members.push({}); draw(); };
        $$('[data-rm]', box).forEach(function (b) { b.onclick = function () { save(); R.members.splice(+b.getAttribute('data-rm'), 1); draw(); }; });
        $('#f3').onsubmit = function (e) { e.preventDefault(); save(); if (isSt() && FR('pitch') === 'R' && !R.pitch) { alert('Please attach your pitch presentation.'); return; } R.step = 4; draw(); };
      }
      if (R.step === 4) {
        $('#b4').onclick = function () { R.step = 3; draw(); };
        $('#pay').onclick = pay;
      }
    };
    var setMsg = function (t, ok) { $('#payMsg').innerHTML = t ? '<div class="alert ' + (ok ? 'ok' : 'err') + '" style="margin-bottom:14px">' + t + '</div>' : ''; };
    var pay = function () {
      if (!$('#agree').checked) return setMsg('Please tick the box to confirm the details and accept the terms.');
      var btn = $('#pay'), label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Please wait…'; setMsg('');
      var done = function () { btn.disabled = false; btn.innerHTML = label; };
      var start = R.out && R.out.razorpay ? Promise.resolve(R.out) : apiPost({
        action: 'register', eventId: R.ev.id, categoryCode: R.cat.code, teamName: R.team.teamName, institute: R.team.institute, city: R.team.city, state: R.team.state,
        coachName: R.team.coachName, coachOrg: R.team.coachOrg, coachPhone: R.team.coachPhone, coachEmail: R.team.coachEmail, website: R.team.website || '', members: R.members,
        startup: isSt() ? R.st : undefined, pitch: isSt() ? R.pitch : undefined
      });
      start.then(function (out) {
        R.out = out;
        if (!out.razorpay) { R.step = 5; draw(); return; }
        return loadRzp().then(function () {
          var rz = out.razorpay;
          var rzp = new window.Razorpay({
            key: rz.key, amount: rz.amount, currency: rz.currency, name: rz.name, description: rz.description, order_id: rz.orderId, prefill: rz.prefill,
            notes: { reg_id: out.regId }, theme: { color: '#EE3A35' },
            handler: function (resp) {
              btn.innerHTML = '<span class="spinner"></span> Confirming payment…';
              apiPost({ action: 'confirmPayment', regId: out.regId, razorpay_order_id: resp.razorpay_order_id, razorpay_payment_id: resp.razorpay_payment_id, razorpay_signature: resp.razorpay_signature })
                .then(function (c) { R.out.paymentId = c.paymentId; R.step = 5; draw(); })
                .catch(function (e) { done(); setMsg(esc(e.message) + ' Your Registration ID is <b>' + esc(out.regId) + '</b>.'); });
            },
            modal: { ondismiss: function () { done(); setMsg('Payment was not completed. You can try again — your details are saved.'); } }
          });
          rzp.on('payment.failed', function (r) { apiPost({ action: 'paymentFailed', regId: out.regId, reason: r.error && r.error.description }).catch(function () {}); });
          rzp.open();
        });
      }).catch(function (e) { done(); setMsg(esc(e.message)); });
    };
    if (!id) { box.innerHTML = '<div class="form-card"><h3>Choose an event</h3><div id="pickEv" class="ev-grid" style="margin-top:18px"></div></div>'; site().then(function (s) { renderEvents($('#pickEv'), s.events.filter(function (e) { return e.registrationOpen; })); }).catch(function () { $('#pickEv').innerHTML = emptyEvents(); }); return; }
    apiGet('event', { id: id }).then(function (ev) {
      R.ev = ev;
      $('#evTitle').textContent = 'Register — ' + ev.title;
      $('#evSub').textContent = [ev.city, fmtRange(ev.startDate, ev.endDate)].filter(Boolean).join(' · ');
      if (!ev.registrationOpen) { box.innerHTML = '<div class="form-card center"><h3>Registration is not open</h3><p class="muted">' + (ev.status === 'Registration Closed' ? 'Registration for this event has closed.' : 'Registration opens soon.') + '</p><a class="btn btn-blue" href="event.html?id=' + encodeURIComponent(ev.id) + '">View event</a></div>'; return; }
      if (ev.categories.length === 1) R.cat = ev.categories[0];
      draw();
    }).catch(function () { box.innerHTML = '<div class="form-card center"><h3>Event not found</h3><a class="btn btn-blue" href="competitions.html">See all events</a></div>'; });
  };
  var rzpP = null;
  function loadRzp() {
    return rzpP || (rzpP = new Promise(function (res, rej) {
      if (window.Razorpay) return res();
      var s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = res;
      s.onerror = function () { rzpP = null; rej(new Error('Could not load the payment window. Check your internet connection and try again.')); };
      document.head.appendChild(s);
    }));
  }


  /* ---------- theme, floating robots, cursor ---------- */
  function theme() {
    var root = document.documentElement;
    $$('.theme-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = root.getAttribute('data-site-theme') === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-site-theme', t); try { localStorage.setItem('wsro_site_theme', t); } catch (e) {}
      });
    });
  }
  function bots() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var d = document.createElement('div'); d.className = 'float-bots'; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = '<div class="fb drone"><svg viewBox="0 0 160 90"><g class="prop"><ellipse cx="22" cy="14" rx="20" ry="4"/></g><g class="prop p2"><ellipse cx="138" cy="14" rx="20" ry="4"/></g>' +
      '<path d="M22 16v10M138 16v10" stroke="#0B1736" stroke-width="4"/><path d="M22 26h116" stroke="#0B1736" stroke-width="6" stroke-linecap="round"/>' +
      '<rect x="52" y="22" width="56" height="30" rx="12" fill="#EE3A35"/><rect x="60" y="30" width="40" height="12" rx="6" fill="#0B1736"/><circle cx="72" cy="36" r="4" fill="#3BE0C2"/><circle cx="88" cy="36" r="4" fill="#3BE0C2"/>' +
      '<path d="M66 52l-8 14M94 52l8 14" stroke="#0B1736" stroke-width="4" stroke-linecap="round"/><circle cx="80" cy="60" r="7" fill="#2447C9"/><circle cx="80" cy="60" r="3" fill="#fff"/></svg></div>' +
      '<div class="fb bot"><img src="assets/img/kit-robot.svg" alt=""></div>' +
      '<div class="fb drone d2"><svg viewBox="0 0 160 90"><g class="prop"><ellipse cx="22" cy="14" rx="20" ry="4"/></g><g class="prop p2"><ellipse cx="138" cy="14" rx="20" ry="4"/></g><path d="M22 16v10M138 16v10" stroke="#0B1736" stroke-width="4"/><path d="M22 26h116" stroke="#0B1736" stroke-width="6" stroke-linecap="round"/><rect x="52" y="22" width="56" height="30" rx="12" fill="#2447C9"/><rect x="60" y="30" width="40" height="12" rx="6" fill="#0B1736"/><circle cx="72" cy="36" r="4" fill="#F5B729"/><circle cx="88" cy="36" r="4" fill="#F5B729"/></svg></div>';
    document.body.appendChild(d);
  }
  function cursor() {
    if (!window.matchMedia('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var dot = document.createElement('div'), ring = document.createElement('div');
    dot.className = 'cur-dot'; ring.className = 'cur-ring'; document.body.appendChild(ring); document.body.appendChild(dot);
    var x = -100, y = -100, rx = x, ry = y, on = false;
    document.addEventListener('mousemove', function (e) { x = e.clientX; y = e.clientY; if (!on) { on = true; document.body.classList.add('has-cur'); } dot.style.transform = 'translate(' + x + 'px,' + y + 'px)'; });
    document.addEventListener('mouseleave', function () { on = false; document.body.classList.remove('has-cur'); });
    document.addEventListener('mouseover', function (e) { ring.classList.toggle('big', !!e.target.closest('a,button,.chip,.cat-opt,input,select,textarea,label')); });
    document.addEventListener('mousedown', function () { ring.classList.add('press'); });
    document.addEventListener('mouseup', function () { ring.classList.remove('press'); });
    (function loop() { rx += (x - rx) * .18; ry += (y - ry) * .18; ring.style.transform = 'translate(' + rx + 'px,' + ry + 'px)'; requestAnimationFrame(loop); })();
  }


  /* ---------- Cash prize claim (private link from email) ---------- */
  P.claim = function () {
    var box = $('#cBox'), t = qs('t'), D = null, pick = '', file = null;
    var card = function (h) { box.innerHTML = '<div class="claim-card">' + h + '</div>'; };
    var fail = function (m) { card('<div class="claim-done"><div class="tick" style="background:var(--red-l);color:var(--red)">!</div><h2>Link not valid</h2><p class="muted">' + esc(m) + '</p></div>'); };
    if (!t) return fail('Please open the link from the email WSRO sent to the registered coach email.');
    apiGet('claim', { t: t }).then(function (d) { D = d; draw(); }).catch(function (e) { fail(e.message); });
    function inr2(n) { return n ? '₹' + Number(n).toLocaleString('en-IN') : ''; }
    function draw(msg) {
      var open = D.wins.filter(function (w) { return !w.done; });
      if (!pick && open.length) pick = open[0].team;
      var head = '<div class="claim-hi"><div class="medal">🏆</div><div><h2>Congratulations' + (D.coach ? ', ' + esc(D.coach) : '') + '!</h2><p>' + esc(D.event) + '</p></div></div>';
      if (!open.length) {
        return card(head + '<div class="claim-done"><div class="tick">✓</div><h2>All done</h2><p class="muted">Bank details have been received for every winning team on this link. The prize amount will be credited to the account given.</p>' +
          D.wins.map(function (w) { return '<p style="margin:4px 0"><b>' + esc(w.team) + '</b> · ' + esc(w.category) + ' — submitted ' + esc(fmtDT(w.doneAt)) + '</p>'; }).join('') +
          '<p class="muted" style="margin-top:14px">Need a correction? Write to ' + esc(D.support) + '</p></div>');
      }
      if (!D.sid) return verify(head);
      var h = head + '<div class="claim-sec">1 · Select winning team code</div><div class="team-pick">' + D.wins.map(function (w) {
        return '<div class="team-opt' + (w.done ? ' done' : '') + (pick === w.team ? ' on' : '') + '" data-team="' + esc(w.team) + '"><span class="pos">' + esc(w.position) + '</span><b>' + esc(w.team) + '</b><small>' + esc(w.category) + (w.teamName ? ' · ' + esc(w.teamName) : '') + '</small>' +
          (w.done ? '<div class="ok">✓ Already submitted</div>' : (w.amount ? '<div class="amt">' + inr2(w.amount) + '</div>' : '')) + '</div>';
      }).join('') + '</div><p class="muted" style="font-size:.85rem;margin-top:8px">Only one form per team. A team code that has already been submitted cannot be submitted again.</p>' +
      '<form id="cf" novalidate><div class="claim-sec">2 · Verified email</div><div class="claim-grid"><div class="field full"><input id="cEmail" type="email" value="' + esc(D.email) + '" readonly style="background:var(--bg)"><div class="hint good">✓ Verified with the code sent to this email</div></div></div>' +
      '<div class="claim-sec">3 · Bank account details</div><div class="claim-grid">' +
      '<div class="field"><label>IFSC code <span class="req">*</span></label><input id="cIfsc" maxlength="11" placeholder="e.g. SBIN0001234" style="text-transform:uppercase"><div class="hint" id="cIfscH">Bank and branch fill in automatically.</div></div>' +
      '<div class="field"><label>Name of bank <span class="req">*</span></label><input id="cBank" placeholder="e.g. SBI, ICICI, HDFC"></div>' +
      '<div class="field full"><label>Branch name <span class="req">*</span></label><input id="cBranch"></div>' +
      '<div class="field full"><label>Name of account holder (as per passbook) <span class="req">*</span></label><input id="cHolder"></div>' +
      '<div class="field"><label>Account number <span class="req">*</span></label><input id="cAcc" inputmode="numeric" autocomplete="off"></div>' +
      '<div class="field"><label>Confirm account number <span class="req">*</span></label><input id="cAcc2" inputmode="numeric" autocomplete="off"><div class="hint" id="cAccH"></div></div>' +
      '<div class="field"><label>Account holder contact number <span class="req">*</span></label><input id="cPhone" inputmode="tel" placeholder="10-digit mobile"></div></div>' +
      '<div class="claim-sec">4 · Passbook photo</div><label class="drop" id="cDrop"><input type="file" id="cFile" accept="image/*,application/pdf" hidden><div id="cDropIn"><div class="big">📷</div><b>Upload a clear photo of the passbook details page</b><div class="muted" style="font-size:.85rem">JPG, PNG or PDF · max 10 MB · tap to take a photo on mobile</div></div></label>' +
      '<label class="claim-agree"><input type="checkbox" id="cAgree"><span>I confirm these details are correct and the prize for the selected team may be credited to this account. Only one member per team is submitting.</span></label>' +
      (msg ? '<div class="claim-err">' + esc(msg) + '</div>' : '') +
      '<button class="btn btn-red btn-lg" id="cGo" style="margin-top:20px;width:100%">Submit details ' + I.arrow + '</button></form>';
      card(h);
      $$('.team-opt').forEach(function (el) { el.onclick = function () { if (el.classList.contains('done')) return; pick = el.getAttribute('data-team'); $$('.team-opt').forEach(function (x) { x.classList.toggle('on', x === el); }); }; });
      var ifsc = $('#cIfsc');
      ifsc.oninput = function () {
        var v = ifsc.value.toUpperCase().replace(/\s/g, ''); ifsc.value = v; var hn = $('#cIfscH');
        if (v.length < 11) { hn.className = 'hint'; hn.textContent = 'Bank and branch fill in automatically.'; return; }
        if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(v)) { hn.className = 'hint bad'; hn.textContent = 'This does not look like an IFSC code.'; return; }
        hn.className = 'hint'; hn.textContent = 'Looking up…';
        fetch('https://ifsc.razorpay.com/' + v).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (b) {
          if (b.BANK) $('#cBank').value = b.BANK; if (b.BRANCH) $('#cBranch').value = b.BRANCH + (b.CITY ? ', ' + b.CITY : '');
          hn.className = 'hint good'; hn.textContent = '✓ ' + (b.BANK || '') + ' — ' + (b.BRANCH || '');
        }).catch(function () { hn.className = 'hint'; hn.textContent = 'Could not look up this IFSC — please type the bank and branch.'; });
      };
      var acc = function () { var a = $('#cAcc').value.replace(/\s/g, ''), b = $('#cAcc2').value.replace(/\s/g, ''), hn = $('#cAccH'); if (!b) { hn.textContent = ''; return; } hn.className = 'hint ' + (a === b ? 'good' : 'bad'); hn.textContent = a === b ? '✓ Account numbers match' : 'Account numbers do not match'; };
      $('#cAcc').oninput = acc; $('#cAcc2').oninput = acc;
      var drop = $('#cDrop'), fi = $('#cFile');
      ['dragover', 'dragenter'].forEach(function (e) { drop.addEventListener(e, function (ev) { ev.preventDefault(); drop.classList.add('over'); }); });
      ['dragleave', 'drop'].forEach(function (e) { drop.addEventListener(e, function (ev) { ev.preventDefault(); drop.classList.remove('over'); if (e === 'drop' && ev.dataTransfer.files[0]) take(ev.dataTransfer.files[0]); }); });
      fi.onchange = function () { if (fi.files[0]) take(fi.files[0]); };
      if (file) show();
      $('#cf').onsubmit = function (e) { e.preventDefault(); send(); };
    }
    function show() { $('#cDropIn').innerHTML = (file.mime === 'application/pdf' ? '<div class="big">📄</div>' : '<img src="data:' + file.mime + ';base64,' + file.b64 + '" alt="Passbook">') + '<b>' + esc(file.name) + '</b><div class="muted" style="font-size:.85rem">Tap to change</div>'; }
    function take(f) {
      if (f.size > 10 * 1024 * 1024) return alert('File is larger than 10 MB');
      var rd = new FileReader();
      if (f.type === 'application/pdf') { rd.onload = function () { file = { name: f.name, mime: f.type, b64: String(rd.result).split(',')[1] }; show(); }; return rd.readAsDataURL(f); }
      if (!/^image\//.test(f.type)) return alert('Please upload a photo or PDF');
      rd.onload = function () {
        var img = new Image();
        img.onload = function () {
          var k = Math.min(1, 1800 / Math.max(img.width, img.height)), c = document.createElement('canvas');
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          file = { name: f.name.replace(/\.\w+$/, '') + '.jpg', mime: 'image/jpeg', b64: c.toDataURL('image/jpeg', .85).split(',')[1] }; show();
        };
        img.onerror = function () { file = { name: f.name, mime: f.type || 'image/jpeg', b64: String(rd.result).split(',')[1] }; show(); };
        img.src = rd.result;
      };
      rd.readAsDataURL(f);
    }
    function send() {
      var v = function (id) { return ($('#' + id).value || '').trim(); }, err = '';
      if (!pick) err = 'Please select your winning team code.';
      else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('cEmail'))) err = 'Please enter the registered email.';
      else if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(v('cIfsc'))) err = 'Please check the IFSC code.';
      else if (!v('cBank') || !v('cBranch') || !v('cHolder')) err = 'Please fill bank name, branch and account holder name.';
      else if (!/^\d{6,20}$/.test(v('cAcc').replace(/\s/g, ''))) err = 'Account number should be 6–20 digits.';
      else if (v('cAcc').replace(/\s/g, '') !== v('cAcc2').replace(/\s/g, '')) err = 'Account numbers do not match.';
      else if (!/^\+?\d{10,13}$/.test(v('cPhone').replace(/[\s-]/g, ''))) err = 'Please enter a valid contact number.';
      else if (!file) err = 'Please upload the passbook photo.';
      else if (!$('#cAgree').checked) err = 'Please tick the confirmation.';
      var old = $('.claim-err'); if (old) old.remove();
      if (err) { var d = document.createElement('div'); d.className = 'claim-err'; d.textContent = err; $('#cGo').before(d); return; }
      var btn = $('#cGo'); btn.disabled = true; btn.innerHTML = '<span class="spin" style="width:18px;height:18px;border-width:2px"></span> Submitting…';
      apiPost({ action: 'claimSubmit', t: t, sid: D.sid, team: pick, email: v('cEmail'), ifsc: v('cIfsc'), bank: v('cBank'), branch: v('cBranch'), holder: v('cHolder'),
        account: v('cAcc'), phone: v('cPhone'), file: file, agree: true }).then(function () {
        D.wins.forEach(function (w) { if (w.team === pick) { w.done = true; w.doneAt = ''; } });
        var left = D.wins.filter(function (w) { return !w.done; }).length, done = pick; pick = ''; file = null;
        card('<div class="claim-done"><div class="tick">✓</div><h2>Details received for ' + esc(done) + '</h2><p class="muted">Thank you! A confirmation has been emailed. The prize amount will be credited to this account.</p>' +
          (left ? '<button class="btn btn-red" id="cNext" style="margin-top:14px">Fill the form for your other winning team (' + left + ' left)</button>' : '') + '</div>');
        if (left) $('#cNext').onclick = function () { draw(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
      }).catch(function (e) {
        if (/verification has expired/i.test(e.message)) { D.sid = ''; draw(); return; }
        btn.disabled = false; btn.innerHTML = 'Submit details ' + I.arrow; var d = document.createElement('div'); d.className = 'claim-err'; d.textContent = e.message; btn.before(d);
      });
    }
    function verify(head) {
      card(head + '<div class="claim-sec">Step 1 · Verify your registered email</div>' +
        '<p class="muted" style="margin:0 0 14px">For safety, we send a 6-digit code to the email used at registration (' + esc(D.emailHint) + '). Only that inbox can open this form.</p>' +
        '<div class="claim-grid"><div class="field full"><label>Registered email <span class="req">*</span></label><input id="vEmail" type="email" autocomplete="email" placeholder="' + esc(D.emailHint) + '" value="' + esc(D.email || '') + '"></div></div>' +
        '<button class="btn btn-red" id="vSend" style="margin-top:14px">Send code</button>' +
        '<div id="vStep2" class="' + (D.codeSent ? '' : 'hide') + '" style="margin-top:22px"><div class="claim-grid"><div class="field full"><label>6-digit code from your email <span class="req">*</span></label>' +
        '<input id="vCode" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="••••••" style="font:800 1.6rem var(--font-h);letter-spacing:.5em;text-align:center"><div class="hint">Check spam / promotions if it is not in the inbox. Valid for 10 minutes.</div></div></div>' +
        '<button class="btn btn-red" id="vGo" style="margin-top:14px;width:100%">Verify &amp; open form ' + I.arrow + '</button></div><div id="vMsg"></div>');
      var msg = function (m, ok) { $('#vMsg').innerHTML = m ? '<div class="claim-err"' + (ok ? ' style="background:#E8F7EE;color:#15803d"' : '') + '>' + esc(m) + '</div>' : ''; };
      $('#vSend').onclick = function () {
        var e = $('#vEmail').value.trim(), b = this; if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return msg('Please enter the registered email.');
        b.disabled = true; b.textContent = 'Sending…'; msg('');
        apiPost({ action: 'claimOtp', t: t, email: e }).then(function () {
          D.email = e; D.codeSent = true; $('#vStep2').classList.remove('hide'); msg('Code sent to ' + D.emailHint + '.', true); $('#vCode').focus();
          var n = 60; b.textContent = 'Resend in 60s'; var iv = setInterval(function () { n--; if (n <= 0) { clearInterval(iv); b.disabled = false; b.textContent = 'Resend code'; } else b.textContent = 'Resend in ' + n + 's'; }, 1000);
        }).catch(function (er) { b.disabled = false; b.textContent = 'Send code'; msg(er.message); });
      };
      $('#vGo').onclick = function () {
        var code = $('#vCode').value.replace(/\D/g, ''), b = $('#vGo'); if (b.disabled) return; if (code.length !== 6) return msg('Enter the 6-digit code.');
        b.disabled = true; msg('');
        apiPost({ action: 'claimVerify', t: t, code: code }).then(function (r) { D.sid = r.sid; draw(); window.scrollTo({ top: 0, behavior: 'smooth' }); })
          .catch(function (er) { b.disabled = false; msg(er.message); });
      };
      $('#vCode').oninput = function () { this.value = this.value.replace(/\D/g, '').slice(0, 6); if (this.value.length === 6) $('#vGo').click(); };
    }
    function fmtDT(s) { return fmtDate(s) + (String(s).length > 11 ? ' ' + String(s).slice(11, 16) : ''); }
  };

  /* ---------- boot ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    header(); theme(); reveal(document); video(); enquiryForms(); cartBadge();
    var y = $('#year'); if (y) y.textContent = new Date().getFullYear();
    if (page === 'claim') P.claim();
    var needsSite = ['home', 'competitions', 'national', 'about', 'sponsors', 'workshop', 'contact', 'gallery', 'verify', 'event', 'register', 'legal'];
    site().then(function (s) {
      CT = s.contacts || null; COMPS = {}; (s.comps || []).forEach(function (x) { COMPS[x.type] = x.open; });
      applyPages(s.content); applyContent(s.content); popup(s); renderTeam(s.team); renderSponsors(s.sponsors);
      if (s.brochure) $$('[data-brochure]').forEach(function (a) { a.href = s.brochure; a.classList.remove('hide'); });
      if (P[page] && ['event', 'gallery', 'verify', 'register'].indexOf(page) < 0) P[page](s);
      else if (page !== 'off' && ['event', 'gallery', 'verify', 'register'].indexOf(page) >= 0) P[page]();
    }).catch(function () {
      renderSponsors([]);
      if (['home', 'competitions'].indexOf(page) >= 0 && $('#events')) $('#events').innerHTML = emptyEvents();
      if (page === 'national') P.national({ events: [] });
      if (['event', 'gallery', 'verify', 'register'].indexOf(page) >= 0) P[page]();
      if (page === 'shop' || page === 'product' || page === 'checkout') { var bx = $('#products') || $('#prBox') || $('#coBox'); if (bx) bx.innerHTML = '<div class="empty"><div class="big">🧰</div><h3>The shop is loading slowly</h3><p class="muted">Please refresh, or call us to order.</p></div>'; }
      var gp = $('#galPrev'); if (gp && gp.closest('[data-section]')) gp.closest('[data-section]').classList.add('hide');
    });
    void needsSite;
  });
})();
