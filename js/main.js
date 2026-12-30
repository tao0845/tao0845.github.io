(function () {
  // 1. Theme toggle
  var toggleBtn = document.getElementById('theme-toggle');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', function () {
      var current = document.documentElement.getAttribute('data-theme') || 'dark';
      var next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('noir-theme', next);
    });
  }

  // 2. Mobile menu toggle
  var menuBtn = document.getElementById('menu-toggle');
  var siteNav = document.getElementById('site-nav');
  if (menuBtn && siteNav) {
    menuBtn.addEventListener('click', function () {
      siteNav.classList.toggle('is-open');
    });
  }

  // 3. Reading progress bar
  var progressBar = document.getElementById('reading-progress');
  if (progressBar) {
    window.addEventListener('scroll', function () {
      var docHeight = document.documentElement.scrollHeight - window.innerHeight;
      var pct = docHeight > 0 ? Math.min(100, Math.max(0, (window.scrollY / docHeight) * 100)) : 0;
      progressBar.style.width = pct + '%';
    }, { passive: true });
  }

  // 4. Image lightbox
  var lightbox = document.getElementById('lightbox');
  var lightboxImg = document.getElementById('lightbox-img');
  if (lightbox && lightboxImg) {
    document.querySelectorAll('.prose img:not(.inline-emoji)').forEach(function (img) {
      img.addEventListener('click', function () {
        lightboxImg.src = img.src;
        lightboxImg.alt = img.alt || '';
        lightbox.classList.add('is-open');
        lightbox.setAttribute('aria-hidden', 'false');
      });
    });

    lightbox.addEventListener('click', function () {
      lightbox.classList.remove('is-open');
      lightbox.setAttribute('aria-hidden', 'true');
    });
  }

  // 5. Copy button for code blocks
  document.querySelectorAll('.prose pre').forEach(function (pre) {
    var btn = document.createElement('button');
    btn.className = 'code-copy-btn';
    btn.type = 'button';
    btn.textContent = 'Copy';
    btn.addEventListener('click', function () {
      var code = pre.querySelector('code') ? pre.querySelector('code').innerText : pre.innerText;
      navigator.clipboard.writeText(code).then(function () {
        btn.textContent = 'Copied';
        setTimeout(function () { btn.textContent = 'Copy'; }, 1500);
      });
    });
    pre.appendChild(btn);
  });

  // 6. Instant Search (powered by /search.xml from hexo-generator-searchdb)
  var searchModal = document.getElementById('search-modal');
  var searchOpen = document.getElementById('search-open');
  var searchBackdrop = document.getElementById('search-backdrop');
  var searchInput = document.getElementById('search-input');
  var searchResults = document.getElementById('search-results');
  var searchData = null;

  function loadSearchData() {
    if (searchData) return Promise.resolve(searchData);
    return fetch('/search.xml')
      .then(function (r) { return r.text(); })
      .then(function (text) {
        var xml = new DOMParser().parseFromString(text, 'text/xml');
        var entries = Array.from(xml.querySelectorAll('entry'));
        searchData = entries.map(function (entry) {
          var title = (entry.querySelector('title') && entry.querySelector('title').textContent) || '';
          var url = (entry.querySelector('url') && entry.querySelector('url').textContent) || '';
          var content = (entry.querySelector('content') && entry.querySelector('content').textContent) || '';
          var cleanContent = content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
          return { title: title, url: url, content: cleanContent };
        });
        return searchData;
      })
      .catch(function () {
        searchData = [];
        return searchData;
      });
  }

  function openSearch() {
    if (!searchModal) return;
    searchModal.classList.add('is-open');
    searchModal.setAttribute('aria-hidden', 'false');
    if (searchInput) {
      searchInput.value = '';
      searchInput.focus();
    }
    if (searchResults) {
      searchResults.innerHTML = '<div class="search-empty">输入关键词开始搜索</div>';
    }
    loadSearchData();
  }

  function closeSearch() {
    if (!searchModal) return;
    searchModal.classList.remove('is-open');
    searchModal.setAttribute('aria-hidden', 'true');
  }

  if (searchOpen) searchOpen.addEventListener('click', openSearch);
  if (searchBackdrop) searchBackdrop.addEventListener('click', closeSearch);

  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearch();
    } else if (e.key === 'Escape') {
      closeSearch();
      if (lightbox) {
        lightbox.classList.remove('is-open');
        lightbox.setAttribute('aria-hidden', 'true');
      }
    }
  });

  if (searchInput && searchResults) {
    searchInput.addEventListener('input', function () {
      var q = searchInput.value.trim().toLowerCase();
      if (!q) {
        searchResults.innerHTML = '<div class="search-empty">输入关键词开始搜索</div>';
        return;
      }
      loadSearchData().then(function (items) {
        var matches = items.filter(function (it) {
          return it.title.toLowerCase().indexOf(q) !== -1 || it.content.toLowerCase().indexOf(q) !== -1;
        }).slice(0, 12);

        if (!matches.length) {
          searchResults.innerHTML = '<div class="search-empty">没有找到相关文章</div>';
          return;
        }

        searchResults.innerHTML = matches.map(function (it) {
          var idx = it.content.toLowerCase().indexOf(q);
          var start = Math.max(0, idx - 30);
          var snippet = it.content.slice(start, start + 110);
          if (start > 0) snippet = '…' + snippet;
          if (start + 110 < it.content.length) snippet += '…';
          var safeTitle = it.title.replace(/</g, '&lt;').replace(/>/g, '&gt;');
          var safeSnippet = snippet.replace(/</g, '&lt;').replace(/>/g, '&gt;');
          return '<a class="search-item" href="' + it.url + '">' +
            '<div class="search-item-title">' + safeTitle + '</div>' +
            '<div class="search-item-snippet">' + safeSnippet + '</div>' +
          '</a>';
        }).join('');
      });
    });
  }

  // 7. Pure-Static XSS-Safe Comment Section (strictly DOM API + textContent, zero innerHTML)
  var commentSection = document.getElementById('comments');
  if (commentSection) {
    var postKey = commentSection.getAttribute('data-post-key') || window.location.pathname;
    var storageKey = 'noir-comments:' + postKey;
    var authorStorageKey = 'noir-comment-author';
    var formEl = document.getElementById('comment-form');
    var authorInput = document.getElementById('comment-author');
    var contentInput = document.getElementById('comment-content');
    var hintEl = document.getElementById('comment-hint');
    var listEl = document.getElementById('comment-list');
    var countEl = document.getElementById('comments-count');

    function sanitizeText(str, maxLen) {
      return String(str || '')
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E]/g, '')
        .trim()
        .slice(0, maxLen);
    }

    function readComments() {
      try {
        var raw = localStorage.getItem(storageKey);
        if (!raw) return [];
        var parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed
          .filter(function (item) {
            return item && typeof item === 'object' &&
              typeof item.id === 'string' &&
              typeof item.author === 'string' &&
              typeof item.content === 'string' &&
              typeof item.time === 'number';
          })
          .map(function (item) {
            return {
              id: sanitizeText(item.id, 40),
              author: sanitizeText(item.author, 24),
              content: sanitizeText(item.content, 1000),
              time: item.time
            };
          });
      } catch (e) {
        return [];
      }
    }

    function saveComments(items) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(items));
      } catch (e) {}
    }

    function formatTime(ts) {
      var d = new Date(ts);
      if (isNaN(d.getTime())) return '';
      var pad = function (n) { return n < 10 ? '0' + n : '' + n; };
      return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
        ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    }

    function setHint(msg, isError) {
      if (!hintEl) return;
      hintEl.textContent = msg;
      hintEl.classList.toggle('is-error', !!isError);
    }

    function renderComments() {
      var items = readComments();
      if (countEl) countEl.textContent = items.length + ' 条';
      while (listEl.firstChild) listEl.removeChild(listEl.firstChild);

      if (!items.length) {
        var empty = document.createElement('div');
        empty.className = 'comment-empty';
        empty.textContent = '还没有评论，来写第一条吧。';
        listEl.appendChild(empty);
        return;
      }

      items.forEach(function (item) {
        var card = document.createElement('div');
        card.className = 'comment-item';

        var head = document.createElement('div');
        head.className = 'comment-item-head';

        var authorWrap = document.createElement('div');
        authorWrap.className = 'comment-author-wrap';

        var avatar = document.createElement('span');
        avatar.className = 'comment-avatar';
        avatar.textContent = (item.author.charAt(0) || '?').toUpperCase();

        var authorSpan = document.createElement('span');
        authorSpan.className = 'comment-author';
        authorSpan.textContent = item.author;

        authorWrap.appendChild(avatar);
        authorWrap.appendChild(authorSpan);

        var metaRight = document.createElement('div');
        metaRight.className = 'comment-meta-right';

        var timeSpan = document.createElement('time');
        timeSpan.className = 'comment-time';
        timeSpan.textContent = formatTime(item.time);

        var delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'comment-del-btn';
        delBtn.textContent = '删除';
        delBtn.addEventListener('click', function () {
          var next = readComments().filter(function (c) { return c.id !== item.id; });
          saveComments(next);
          renderComments();
        });

        metaRight.appendChild(timeSpan);
        metaRight.appendChild(delBtn);

        head.appendChild(authorWrap);
        head.appendChild(metaRight);

        var body = document.createElement('p');
        body.className = 'comment-body';
        body.textContent = item.content;

        card.appendChild(head);
        card.appendChild(body);
        listEl.appendChild(card);
      });
    }

    try {
      var savedAuthor = localStorage.getItem(authorStorageKey);
      if (savedAuthor && authorInput) {
        authorInput.value = sanitizeText(savedAuthor, 24);
      }
    } catch (e) {}

    if (formEl) {
      formEl.addEventListener('submit', function (e) {
        e.preventDefault();
        var author = sanitizeText(authorInput ? authorInput.value : '', 24);
        var content = sanitizeText(contentInput ? contentInput.value : '', 1000);

        if (!author) {
          setHint('请先输入你的 ID / 昵称', true);
          if (authorInput) authorInput.focus();
          return;
        }
        if (!content) {
          setHint('评论内容不能为空', true);
          if (contentInput) contentInput.focus();
          return;
        }

        var items = readComments();
        items.unshift({
          id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
          author: author,
          content: content,
          time: Date.now()
        });
        saveComments(items);

        try {
          localStorage.setItem(authorStorageKey, author);
        } catch (err) {}

        if (contentInput) contentInput.value = '';
        setHint('发表成功（仅保存在当前浏览器本地）', false);
        renderComments();
      });
    }

    renderComments();
  }
})();
