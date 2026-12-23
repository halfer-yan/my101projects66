/* halfer 的工具箱 · 发布页逻辑
 *
 * 同一份页面，两种宿主：
 *   - 局域网（http://192.168.1.12:8080/）  → 实时读取 tools/manifest.json（sync_tools.py 自动生成）
 *   - GitHub Pages（外网镜像）            → 读取 data/tools.json 目录快照，卡片不可点、标「仅局域网」
 * 调试：加 ?env=github 或 ?env=lan 可强制切换宿主模式。
 */
(function () {
  'use strict';

  var GITHUB_ORIGIN = 'https://halfer-yan.github.io/my101projects66/';
  var LAN_HOST = '192.168.1.12:8080';
  var params = new URLSearchParams(location.search);
  var IS_GITHUB_HOST = /(^|\.)github\.io$/i.test(location.hostname);
  var ENV = params.get('env') || (IS_GITHUB_HOST ? 'github' : 'lan');
  var IS_WEB = ENV === 'github';

  var state = {
    items: [],
    tags: [],
    activeTag: '全部',
    keyword: '',
    source: '',
    updated: ''
  };

  function $(sel) { return document.querySelector(sel); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fetchJSON(url) {
    var sep = url.indexOf('?') === -1 ? '?' : '&';
    return fetch(url + sep + 't=' + Date.now(), { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error(url + ' → HTTP ' + res.status);
      return res.json();
    });
  }

  function toolId(t) {
    if (t.id) return t.id;
    var file = String(t.file || '');
    var seg = file.split('/')[0];
    return /\.html?$/i.test(seg) ? seg.replace(/\.html?$/i, '') : seg;
  }

  function normalize(list, meta) {
    var tagMap = (meta && meta.tags) || {};
    var hidden = (meta && meta.web_hidden) || [];
    var pinned = (meta && meta.pinned) || [];
    var linkMap = (meta && meta.web_links) || {};
    var items = (list || []).map(function (t) {
      var id = toolId(t);
      return {
        id: id,
        name: t.name || id,
        icon: t.icon || '🧩',
        desc: t.desc || '',
        file: t.file || ('tools/' + id + '/index.html'),
        link: linkMap[id] || '',
        tags: tagMap[id] || t.tags || []
      };
    }).filter(function (t) {
      return !(IS_WEB && hidden.indexOf(t.id) !== -1);
    });

    // 置顶（pinned）按配置顺序排前，其余保持清单原顺序
    if (pinned.length) {
      items.sort(function (a, b) {
        var ia = pinned.indexOf(a.id), ib = pinned.indexOf(b.id);
        if (ia === -1 && ib === -1) return 0;
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      });
    }
    return items;
  }

  function collectTags(items, meta) {
    var present = {};
    items.forEach(function (t) {
      t.tags.forEach(function (tg) { present[tg] = true; });
    });
    var out = [];
    ((meta && meta.tag_order) || []).forEach(function (tg) {
      if (present[tg]) { out.push(tg); delete present[tg]; }
    });
    Object.keys(present).sort(function (a, b) {
      return a.localeCompare(b, 'zh-Hans-CN');
    }).forEach(function (tg) { out.push(tg); });
    return out;
  }

  // ---------- 刷新外框（环境胶囊 / 快捷入口 / 页脚说明） ----------
  function renderChrome() {
    var pill = $('#env-pill');
    pill.setAttribute('data-env', IS_WEB ? 'github' : 'lan');
    $('#env-text').textContent = IS_WEB ? '外网 · GitHub Pages' : '局域网 · ' + LAN_HOST;

    var quick = $('#quick');
    var foot = $('#foot-note');
    if (IS_WEB) {
      quick.innerHTML = '';
      foot.innerHTML = '本页为外网镜像，仅展示精选工具目录。带 ↗ 的卡片可打开独立产品主页；其余工具运行在家庭局域网 <code>' + LAN_HOST + '</code>，外网暂不可直接打开。';
    } else {
      quick.innerHTML = [
        '<a class="chip accent" href="alist/" target="_blank" rel="noopener">🗂️ NAS 文件管理</a>',
        '<a class="chip" href="nas/" target="_blank" rel="noopener">📁 简易浏览</a>',
        '<a class="chip" href="sys/" target="_blank" rel="noopener">🖥️ 设备信息</a>'
      ].join('');
      foot.innerHTML = '加工具：把含 <code>index.html</code> 的文件夹丢进 SMB <code>downloads</code>，约 3 分钟自动上线并出现在这里。';
      fetch('tunnel-url.txt?t=' + Date.now(), { cache: 'no-store' }).then(function (r) {
        return r.ok ? r.text() : '';
      }).then(function (txt) {
        var url = String(txt || '').trim();
        if (!/^https?:\/\//.test(url)) return;
        var a = document.createElement('a');
        a.className = 'chip accent';
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = '🌐 外网访问';
        quick.insertBefore(a, quick.firstChild);
      }).catch(function () {});
    }
  }

  // ---------- 标签条 ----------
  function renderTags() {
    var all = ['全部'].concat(state.tags);
    $('#tags').innerHTML = all.map(function (tg) {
      var active = tg === state.activeTag;
      return '<button type="button" class="tagbtn' + (active ? ' active' : '') + '" role="tab" aria-selected="' +
        active + '" data-tag="' + esc(tg) + '">' + esc(tg) + '</button>';
    }).join('');
  }

  // ---------- 卡片 ----------
  function cardHTML(t) {
    var tags = t.tags.map(function (x) { return '<span class="tag">' + esc(x) + '</span>'; }).join('');
    var isExt = IS_WEB && !!t.link;
    var mark = isExt
      ? '<span class="go ext" title="打开独立主页" aria-hidden="true">↗</span>'
      : (IS_WEB
        ? '<span class="lock" title="仅局域网可用" aria-hidden="true"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></span>'
        : '<span class="go" aria-hidden="true">↗</span>');
    var top = '<div class="card-top"><span class="icon" aria-hidden="true">' + esc(t.icon) + '</span>' + mark + '</div>';
    var body = top +
      '<h3 class="name">' + esc(t.name) + '</h3>' +
      '<p class="desc">' + esc(t.desc || '暂无简介') + '</p>' +
      (tags ? '<div class="card-tags">' + tags + '</div>' : '');

    if (isExt) {
      return '<a class="card ext" href="' + esc(t.link) + '" target="_blank" rel="noopener" data-id="' + esc(t.id) +
        '" aria-label="' + esc(t.name) + '（打开独立主页）">' + body + '</a>';
    }
    if (IS_WEB) {
      return '<button type="button" class="card" data-id="' + esc(t.id) + '" aria-label="' +
        esc(t.name) + '（仅局域网可用）">' + body + '</button>';
    }
    return '<a class="card" href="tools/' + encodeURI(t.file) + '" data-id="' + esc(t.id) + '">' + body + '</a>';
  }

  function currentList() {
    var kw = state.keyword.trim().toLowerCase();
    return state.items.filter(function (t) {
      if (state.activeTag !== '全部' && t.tags.indexOf(state.activeTag) === -1) return false;
      if (!kw) return true;
      return (t.name + ' ' + t.desc + ' ' + t.tags.join(' ') + ' ' + t.id).toLowerCase().indexOf(kw) !== -1;
    });
  }

  function renderGrid() {
    var grid = $('#grid');
    var list = currentList();
    if (!list.length) {
      grid.innerHTML = '<div class="empty">没有找到匹配的工具。' +
        '<br><button type="button" id="clear-filter">清空筛选</button></div>';
    } else {
      grid.innerHTML = list.map(cardHTML).join('');
    }
    var count = $('#count');
    if (count) {
      count.textContent = list.length === state.items.length
        ? state.items.length + ' 个工具'
        : list.length + ' / ' + state.items.length + ' 个工具';
    }
  }

  function renderMeta() {
    var meta = $('#meta-text');
    if (!state.items.length) { meta.textContent = '暂无工具'; return; }
    meta.textContent = '共 ' + state.items.length + ' 个工具' + (state.updated ? ' · 更新于 ' + state.updated : '');
    if (state.source === 'catalog' && !IS_WEB) {
      meta.textContent += '（目录快照）';
    }
  }

  // ---------- 提示条 ----------
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    // 下一帧再加 show，保证 transition 生效
    requestAnimationFrame(function () { el.classList.add('show'); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('show');
      setTimeout(function () { el.hidden = true; }, 220);
    }, 3400);
  }

  // ---------- 加载 ----------
  function load() {
    var grid = $('#grid');
    grid.innerHTML = '<div class="empty">正在加载工具清单…</div>';
    $('#meta-text').textContent = '正在加载工具清单…';

    var metaP = fetchJSON('data/meta.json').catch(function () { return {}; });
    var catalogP = IS_WEB
      ? fetchJSON('data/tools.json').then(function (d) { return { data: d, source: 'catalog' }; })
      : fetchJSON('tools/manifest.json').then(function (d) { return { data: d, source: 'manifest' }; })
          .catch(function () {
            return fetchJSON('data/tools.json').then(function (d) {
              return { data: d, source: 'catalog' };
            });
          });

    Promise.all([metaP, catalogP]).then(function (res) {
      var meta = res[0] || {};
      var catalog = res[1].data || {};
      state.source = res[1].source;
      state.updated = catalog.updated || '';
      state.items = normalize(catalog.tools || [], meta);
      state.tags = collectTags(state.items, meta);
      // 若当前选中的标签已不存在，回退到「全部」
      if (state.activeTag !== '全部' && state.tags.indexOf(state.activeTag) === -1) {
        state.activeTag = '全部';
      }
      renderMeta();
      renderTags();
      renderGrid();
    }).catch(function (err) {
      $('#meta-text').textContent = '加载失败';
      grid.innerHTML = '<div class="empty err">工具清单加载失败：' + esc(err.message || err) +
        '<br><button type="button" id="retry">重试</button></div>';
    });
  }

  // ---------- 事件 ----------
  function bind() {
    $('#q').addEventListener('input', function (e) {
      state.keyword = e.target.value;
      renderGrid();
    });

    $('#tags').addEventListener('click', function (e) {
      var btn = e.target.closest('.tagbtn');
      if (!btn) return;
      state.activeTag = btn.getAttribute('data-tag') || '全部';
      renderTags();
      renderGrid();
    });

    $('#grid').addEventListener('click', function (e) {
      var retry = e.target.closest('#retry');
      if (retry) { load(); return; }
      var clear = e.target.closest('#clear-filter');
      if (clear) {
        state.keyword = '';
        state.activeTag = '全部';
        $('#q').value = '';
        renderTags();
        renderGrid();
        return;
      }
      var card = e.target.closest('.card[data-id]');
      if (card && IS_WEB && card.tagName !== 'A') {
        var id = card.getAttribute('data-id');
        var name = (state.items.filter(function (t) { return t.id === id; })[0] || {}).name || id;
        toast('「' + name + '」仅家中局域网可用：' + LAN_HOST + '/tools/' + id + '/');
      }
    });

    document.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName || '').toLowerCase();
      var typing = tag === 'input' || tag === 'textarea' || (e.target && e.target.isContentEditable);
      if (e.key === '/' && !typing) {
        e.preventDefault();
        $('#q').focus();
      } else if (e.key === 'Escape' && document.activeElement === $('#q')) {
        if ($('#q').value) {
          $('#q').value = '';
          state.keyword = '';
          renderGrid();
        } else {
          $('#q').blur();
        }
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    renderChrome();
    bind();
    load();
  });
})();
