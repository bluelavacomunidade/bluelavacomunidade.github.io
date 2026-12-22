/* Blue Lava — ligação simples à base de dados (Supabase) para histórias,
   comentários e denúncias. Usado por historias.html e perturbacao.html.
   Tudo o que é enviado fica "pendente" até ser aprovado. */
(function () {
  'use strict';

  var cfg = window.BLUELAVA_STORIES_CONFIG || {};
  var url = String(cfg.supabaseUrl || '').trim().replace(/\/+$/, '');
  var key = String(cfg.supabaseAnonKey || '').trim();

  function isPlaceholder(v) {
    return !v || /YOUR_|COLOCA|PREENCHE|xyzcompany|<|example/i.test(v);
  }
  var configured = !isPlaceholder(url) && !isPlaceholder(key) && /^https?:\/\//.test(url);
  var API = url + '/rest/v1/';

  function headers(extra) {
    var h = { apikey: key };
    if (key.indexOf('eyJ') === 0) h.Authorization = 'Bearer ' + key;
    if (extra) Object.keys(extra).forEach(function (k) { h[k] = extra[k]; });
    return h;
  }

  function get(path) {
    return fetch(API + path, { headers: headers() }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  function post(table, body) {
    return fetch(API + table, {
      method: 'POST',
      headers: headers({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
      body: JSON.stringify(body)
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return true;
    });
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function paragraphs(text) {
    return String(text == null ? '' : text).split(/\r?\n/)
      .map(function (l) { return l.trim(); })
      .filter(Boolean)
      .map(function (l) { return '<p>' + esc(l) + '</p>'; })
      .join('');
  }

  function report(type, id) {
    return post('reports', { target_type: type, target_id: Number(id) });
  }

  var CRISIS = 'Se estás a passar por um momento difícil agora, podes ligar ' +
    '<a href="tel:1411"><strong>1411</strong></a> (24 horas) ou ' +
    '<a href="tel:112"><strong>112</strong></a> em caso de emergência.';

  var CSS = [
    '.bl-comments{margin-top:18px;padding:16px;background:#f7faff;border:1px solid #dbe8ff;border-radius:14px;color:#1f2e45;font-size:.97rem;line-height:1.6}',
    '.bl-comments h3{margin:0 0 6px;font-size:1.1rem;color:#141922}',
    '.bl-note{margin:0 0 12px;color:#5b6774;font-size:.9rem}',
    '.bl-list{list-style:none;margin:0 0 14px;padding:0;display:grid;gap:10px}',
    '.bl-comment{background:#fff;border:1px solid #e3ebf7;border-radius:12px;padding:10px 12px}',
    '.bl-comment-head{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline;margin-bottom:4px}',
    '.bl-comment-name{font-weight:700;color:#141922}',
    '.bl-comment-date{color:#5b6774;font-size:.85rem}',
    '.bl-comment-text p{margin:0 0 .5em;overflow-wrap:anywhere}',
    '.bl-comment-text p:last-child{margin-bottom:0}',
    '.bl-empty,.bl-msg{margin:0 0 12px;color:#5b6774}',
    '.bl-form{display:grid;gap:8px}',
    '.bl-form input[type=text],.bl-form textarea,.bl-form select{width:100%;box-sizing:border-box;font:inherit;padding:10px 12px;border:1px solid #c9d8ee;border-radius:10px;background:#fff;color:#141922}',
    '.bl-form textarea{min-height:96px;resize:vertical}',
    '.bl-form input:focus-visible,.bl-form textarea:focus-visible,.bl-form select:focus-visible{outline:2px solid #4A90E2;outline-offset:1px}',
    '.bl-check{display:flex;gap:8px;align-items:flex-start;font-size:.92rem}',
    '.bl-check input{margin-top:4px;flex:none;width:18px;height:18px}',
    '.bl-check a,.bl-status a,.bl-comments a{color:#1a5eb8;text-decoration:underline}',
    '.bl-btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:10px 20px;border:0;border-radius:999px;background:#4A90E2;color:#fff;font:inherit;font-weight:700;cursor:pointer;justify-self:start}',
    '.bl-btn:hover{background:#3a7fd0}',
    '.bl-btn:disabled{opacity:.6;cursor:wait}',
    '.bl-btn:focus-visible,.bl-link-btn:focus-visible{outline:2px solid #1f4f8f;outline-offset:2px}',
    '.bl-link-btn{background:none;border:0;padding:4px 0;font:inherit;font-size:.85rem;color:#5b6774;text-decoration:underline;cursor:pointer}',
    '.bl-link-btn:disabled{cursor:default;text-decoration:none}',
    '.bl-status{margin:4px 0 0;padding:10px 12px;border-radius:10px;font-size:.93rem}',
    '.bl-status:empty{display:none}',
    '.bl-status.bl-ok{background:#e9f7ef;border:1px solid #b7e2c7;color:#1d5a35}',
    '.bl-status.bl-err{background:#fdecea;border:1px solid #f3c2bb;color:#8a2a1a}',
    '.bl-hp{position:absolute!important;left:-10000px!important;width:1px;height:1px;overflow:hidden}'
  ].join('\n');

  function injectCss() {
    if (document.getElementById('bl-community-css')) return;
    var s = document.createElement('style');
    s.id = 'bl-community-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  var uid = 0;

  function mountComments(el, target, opts) {
    opts = opts || {};
    if (!el) return;
    injectCss();
    if (!configured || opts.offline) {
      el.innerHTML = '<div class="bl-comments"><p class="bl-empty" style="margin:0">Os comentários estarão disponíveis em breve.</p></div>';
      return;
    }
    var id = 'blc' + (++uid);
    var filter = target && target.story_id != null
      ? 'story_id=eq.' + encodeURIComponent(Number(target.story_id))
      : 'condition_slug=eq.' + encodeURIComponent(target.condition_slug);

    el.innerHTML =
      '<div class="bl-comments">' +
        '<h3>Comentários</h3>' +
        '<p class="bl-note">Os comentários são lidos antes de aparecerem. Não incluas nomes de outras pessoas, contactos nem conselhos sobre medicação.</p>' +
        '<ul class="bl-list" aria-live="polite"></ul>' +
        '<p class="bl-msg">A carregar comentários…</p>' +
        '<form class="bl-form" novalidate>' +
          '<input type="text" id="' + id + '-n" name="nickname" maxlength="60" placeholder="Nome ou alcunha (opcional)" aria-label="Nome ou alcunha (opcional)" autocomplete="nickname">' +
          '<textarea id="' + id + '-t" name="comment_text" maxlength="1000" placeholder="Escreve o teu comentário" aria-label="O teu comentário"></textarea>' +
          '<div class="bl-hp" aria-hidden="true"><label>Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>' +
          '<label class="bl-check"><input type="checkbox" name="consent"> <span>Aceito que o meu comentário seja público depois de aprovado. <a href="privacidade.html" target="_blank" rel="noopener">Política de privacidade</a></span></label>' +
          '<button type="submit" class="bl-btn">Enviar comentário</button>' +
          '<div class="bl-status" role="status" aria-live="polite"></div>' +
        '</form>' +
      '</div>';

    var list = el.querySelector('.bl-list');
    var msg = el.querySelector('.bl-msg');
    var form = el.querySelector('form');
    var status = el.querySelector('.bl-status');
    var btn = form.querySelector('button[type=submit]');

    function setStatus(html, ok) {
      status.className = 'bl-status ' + (ok ? 'bl-ok' : 'bl-err');
      status.innerHTML = html;
    }

    get('comments?select=id,nickname,comment_text,created_at&' + filter +
        '&status=eq.approved&order=created_at.asc&limit=100')
      .then(function (rows) {
        if (!rows.length) { msg.textContent = 'Ainda não há comentários. Sê a primeira pessoa.'; return; }
        msg.remove();
        list.innerHTML = rows.map(function (c) {
          return '<li class="bl-comment">' +
            '<div class="bl-comment-head"><span class="bl-comment-name">' + esc(c.nickname || 'Anónimo') + '</span>' +
            '<span class="bl-comment-date">' + esc(fmtDate(c.created_at)) + '</span></div>' +
            '<div class="bl-comment-text">' + paragraphs(c.comment_text) + '</div>' +
            '<button type="button" class="bl-link-btn" data-report="' + esc(c.id) + '">Denunciar</button>' +
            '</li>';
        }).join('');
      })
      .catch(function () {
        msg.textContent = 'Não foi possível carregar os comentários agora. Tenta mais tarde.';
      });

    list.addEventListener('click', function (e) {
      var b = e.target.closest('[data-report]');
      if (!b || b.disabled) return;
      b.disabled = true;
      report('comment', b.getAttribute('data-report'))
        .then(function () { b.textContent = 'Obrigado. Vamos rever.'; })
        .catch(function () { b.disabled = false; b.textContent = 'Não foi possível denunciar. Tenta outra vez.'; });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = form.comment_text.value.trim();
      var nick = form.nickname.value.trim().slice(0, 60);
      if (text.length < 2) { setStatus('Escreve o teu comentário.', false); form.comment_text.focus(); return; }
      if (!form.consent.checked) { setStatus('Para enviar, aceita que o comentário seja público depois de aprovado.', false); form.consent.focus(); return; }
      var done = function () {
        setStatus('Obrigado. O teu comentário vai aparecer depois de ser lido. ' + CRISIS, true);
        form.reset();
      };
      if (form.website.value) { done(); return; }
      var body = { nickname: nick, comment_text: text, consent: true };
      if (target.story_id != null) body.story_id = Number(target.story_id);
      else body.condition_slug = target.condition_slug;
      btn.disabled = true;
      post('comments', body)
        .then(done)
        .catch(function () {
          setStatus('Não foi possível enviar agora. O teu texto continua aqui; tenta outra vez daqui a pouco.', false);
        })
        .then(function () { btn.disabled = false; });
    });
  }

  window.BlueLava = {
    configured: configured,
    get: get,
    post: post,
    esc: esc,
    fmtDate: fmtDate,
    paragraphs: paragraphs,
    report: report,
    mountComments: mountComments,
    CRISIS: CRISIS
  };
})();
