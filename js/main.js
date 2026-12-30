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
})();
