/* DNNR Tech — shared behavior for dnnr.us (generated pages include this with `defer`). */
(function () {
  'use strict';

  // Sticky header hairline
  var header = document.querySelector('.site-header');
  if (header) {
    var onScroll = function () { header.classList.toggle('scrolled', window.scrollY > 4); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // Open <details> targeted by the URL hash (privacy app sections)
  function openHashDetails() {
    var el = location.hash && document.getElementById(location.hash.slice(1));
    if (el && el.tagName === 'DETAILS') { el.open = true; el.scrollIntoView(); }
  }
  openHashDetails();
  window.addEventListener('hashchange', openHashDetails);

  // Campaign pass-through: tags every store button with Apple pt/ct/mt and
  // Google Play referrer UTMs. The campaign comes from /apps?ct=<value>, or,
  // with no ct, from where a visit to /apps came from: the in-app browser's
  // User-Agent (Instagram, TikTok) or document.referrer (instagram.com,
  // tiktok.com, youtube.com, or the Android app that opened the link).
  // Kept in sessionStorage so app detail pages opened from the list are tagged
  // too. Unknown source = plain links.
  function detectSource(ua, ref, path) {
    if (!/^\/apps\/?$/.test(path)) return null;
    if (/\bInstagram/i.test(ua)) return 'instagram';
    if (/musical_ly|Bytedance/i.test(ua)) return 'tiktok';
    var m = /^https?:\/\/([^\/?#]+)/i.exec(ref || '');
    if (m) {
      var host = m[1].toLowerCase();
      if (/(^|\.)instagram\.com$/.test(host)) return 'instagram';
      if (/(^|\.)tiktok\.com$/.test(host)) return 'tiktok';
      if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) return 'youtube';
    }
    m = /^android-app:\/\/([^\/?#]+)/i.exec(ref || '');
    if (m) {
      var pkg = m[1].toLowerCase();
      if (pkg === 'com.instagram.android') return 'instagram';
      if (pkg === 'com.zhiliaoapp.musically' || pkg === 'com.ss.android.ugc.trill') return 'tiktok';
      if (pkg === 'com.google.android.youtube') return 'youtube';
    }
    return null;
  }
  // Use only known referral hosts. Keep explicit campaign links authoritative.
  function assistantSource(ref) {
    var host;
    try { host = new URL(ref).hostname; } catch (e) { return null; }
    var sources = {
      'chatgpt.com': 'chatgpt', 'chat.openai.com': 'chatgpt',
      'perplexity.ai': 'perplexity', 'gemini.google.com': 'gemini',
      'claude.ai': 'claude', 'copilot.microsoft.com': 'copilot'
    };
    return sources[host.replace(/^www\./, '')] || null;
  }

  var campaign = (function () {
    var ct = null, auto = false;
    try {
      var q = new URLSearchParams(location.search).get('ct');
      if (q && /^[A-Za-z0-9_-]{1,64}$/.test(q)) { ct = q; sessionStorage.setItem('dnnr_ct', q); sessionStorage.removeItem('dnnr_ct_auto'); }
      else if (assistantSource(document.referrer)) {
        ct = 'ai_search_' + assistantSource(document.referrer);
        auto = true;
        sessionStorage.setItem('dnnr_ct', ct);
        sessionStorage.setItem('dnnr_ct_auto', '1');
      } else {
        ct = sessionStorage.getItem('dnnr_ct');
        auto = sessionStorage.getItem('dnnr_ct_auto') === '1';
        if (!ct) {
          var src = detectSource(navigator.userAgent || '', document.referrer, location.pathname);
          if (src) { ct = 'ula_bio_' + src; auto = true; sessionStorage.setItem('dnnr_ct', ct); sessionStorage.setItem('dnnr_ct_auto', '1'); }
        }
      }
    } catch (e) { return null; }
    if (!ct || !/^[A-Za-z0-9_-]{1,64}$/.test(ct)) return null;
    var platform = 'social';
    ['tiktok', 'instagram', 'youtube', 'threads', 'facebook', 'x'].some(function (p) {
      if (ct.split('_').indexOf(p) >= 0) { platform = p; return true; }
    });
    var ai = /^ai_search_(chatgpt|perplexity|gemini|claude|copilot)$/.exec(ct);
    var medium = ai ? 'referral' : 'social';
    if (ai) platform = ai[1];
    var referrer = 'utm_source%3D' + platform + '%26utm_medium%3D' + medium + '%26utm_campaign%3D' + ct;
    document.querySelectorAll('a[href^="https://apps.apple.com/app/id"], a[href^="https://play.google.com/store/apps/details?id="]').forEach(function (a) {
      var h = a.getAttribute('href');
      if (h.indexOf('apps.apple.com') > 0) {
        a.href = h.replace('/app/id', '/app/apple-store/id') + '?pt=125825893&ct=' + ct + '&mt=8';
      } else {
        a.href = h + '&referrer=' + referrer;
      }
    });
    if (!auto) document.querySelectorAll('a[href^="/apps/"]').forEach(function (a) {
      if (a.getAttribute('href').indexOf('?') < 0) a.href = a.getAttribute('href') + '?ct=' + ct;
    });
    return { ct: ct, platform: platform, medium: medium };
  })();

  // Google Analytics 4. Visitors in the EEA, the UK and Switzerland are counted
  // without analytics cookies (consent mode, denied by default there). Ad
  // storage is off everywhere. A visit with a campaign (above) is attributed to
  // it, and every store button click is sent as a store_click event.
  var GA_ID = 'G-NMF8QQS1ZT';
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
  gtag('consent', 'default', {
    analytics_storage: 'denied',
    region: ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO', 'GB', 'CH']
  });
  gtag('js', new Date());
  gtag('config', GA_ID, campaign ? { campaign_source: campaign.platform, campaign_medium: campaign.medium, campaign_name: campaign.ct } : {});
  var ga = document.createElement('script');
  ga.async = true;
  ga.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
  document.head.appendChild(ga);
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href^="https://apps.apple.com/"], a[href^="https://play.google.com/store/apps/"]') : null;
    if (!a) return;
    var h = a.getAttribute('href'), ios = h.indexOf('apps.apple.com') > 0;
    var id = ios ? /\/id(\d+)/.exec(h) : /[?&]id=([^&]+)/.exec(h);
    gtag('event', 'store_click', {
      store: ios ? 'app_store' : 'google_play',
      app_id: id ? id[1] : '',
      campaign: campaign ? campaign.ct : '(none)'
    });
  });

  // App filter chips (/apps)
  var chips = document.querySelectorAll('.chip[data-filter]');
  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      var f = c.dataset.filter;
      chips.forEach(function (x) { x.setAttribute('aria-pressed', x === c ? 'true' : 'false'); });
      document.querySelectorAll('.app-card').forEach(function (card) {
        card.hidden = f === 'ai' ? card.dataset.ai !== '1' : (f !== 'all' && card.dataset.cat !== f);
      });
    });
  });

  // ---------------- Contact ----------------
  // Same-origin endpoint on dnnr.us / preview hosts; the GitHub Pages mirror posts cross-origin.
  var host = location.hostname;
  var sameOrigin = /(^|\.)dnnr\.us$/.test(host) || /\.pages\.dev$/.test(host) || host === 'localhost' || host === '127.0.0.1';
  var ENDPOINT = sameOrigin ? '/api/contact' : 'https://dnnr.us/api/contact';
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var dialog = document.getElementById('contact-dialog');

  function setTopic(form, topic) {
    var sel = form.querySelector('[name="topic"]');
    if (sel && topic) {
      for (var i = 0; i < sel.options.length; i++) {
        if (sel.options[i].value === topic) { sel.selectedIndex = i; break; }
      }
    }
  }

  function resetForm(form) {
    form.reset();
    form.hidden = false;
    form.querySelectorAll('.field').forEach(function (f) { f.classList.remove('invalid'); var e = f.querySelector('.err'); if (e) e.textContent = ''; });
    var st = form.querySelector('.status'); if (st) st.textContent = '';
    var done = form.parentElement.querySelector('.form-done'); if (done) done.hidden = true;
    form.dataset.opened = String(Date.now());
  }

  document.addEventListener('click', function (ev) {
    var trigger = ev.target.closest('[data-contact]');
    if (!trigger || !dialog || typeof dialog.showModal !== 'function') return; // falls back to href="/contact"
    ev.preventDefault();
    var form = dialog.querySelector('form');
    resetForm(form);
    setTopic(form, trigger.dataset.topic);
    form.dataset.source = trigger.dataset.source || 'unknown';
    form.dataset.button = (trigger.dataset.label || trigger.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 80);
    dialog.showModal();
    setTimeout(function () { var n = form.querySelector('[name="name"]'); if (n) n.focus(); }, 60);
  });

  if (dialog) {
    dialog.addEventListener('click', function (ev) { if (ev.target === dialog) dialog.close(); });
    dialog.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', function () { dialog.close(); }); });
  }

  function fieldError(form, name, msg) {
    var input = form.querySelector('[name="' + name + '"]');
    var field = input && input.closest('.field');
    if (!field) return;
    field.classList.toggle('invalid', !!msg);
    var e = field.querySelector('.err'); if (e) e.textContent = msg || '';
  }

  // Note: form.name is the form's own name attribute, so read inputs by selector.
  function val(form, n) { var el = form.querySelector('[name="' + n + '"]'); return el ? el.value.trim() : ''; }

  function validate(form) {
    var ok = true;
    var name = val(form, 'name'), email = val(form, 'email'), message = val(form, 'message');
    fieldError(form, 'name', name ? '' : 'Please enter your name.'); ok = ok && !!name;
    var emailOk = EMAIL_RE.test(email);
    fieldError(form, 'email', emailOk ? '' : 'Please enter a valid email so we can reply.'); ok = ok && emailOk;
    var msgOk = message.length >= 10;
    fieldError(form, 'message', msgOk ? '' : 'Please tell us a little more (10+ characters).'); ok = ok && msgOk;
    return ok;
  }

  document.querySelectorAll('form.contact-form').forEach(function (form) {
    form.dataset.opened = String(Date.now());
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var status = form.querySelector('.status');
      status.textContent = '';
      if (!validate(form)) return;
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      var label = btn.textContent; btn.textContent = 'Sending…';
      var payload = {
        name: val(form, 'name'),
        email: val(form, 'email'),
        company: val(form, 'company'),
        topic: val(form, 'topic'),
        message: val(form, 'message'),
        website: val(form, 'website'),
        source: form.dataset.source || 'unknown',
        button: form.dataset.button || '',
        page: location.pathname + location.search,
        host: location.host,
        elapsed_ms: Date.now() - Number(form.dataset.opened || Date.now())
      };
      fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, body: j }; }); })
        .then(function (res) {
          if (res.ok && res.body.ok) {
            form.hidden = true;
            var done = form.parentElement.querySelector('.form-done');
            if (done) done.hidden = false;
          } else {
            if (res.body.field) fieldError(form, res.body.field, res.body.error);
            status.textContent = res.body.error || 'Something went wrong. Please try again in a moment.';
          }
        })
        .catch(function () { status.textContent = 'Network error. Please check your connection and try again.'; })
        .finally(function () { btn.disabled = false; btn.textContent = label; });
    });
  });
})();
