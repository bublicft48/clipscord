(function () {
  const giphyBase = ['https://', 'api.giphy', '.com/v1/gifs/'].join('');
  const mediaHost = ['https://', 'media.giphy', '.com/media/'].join('');
  const mk = id => mediaHost + id + '/200w.gif';
  const BUILTIN_GIFS = [
    { tags: 'trend meme dance vibe 67', url: mk('3o7aTskHEUdgCQAXde') },
    { tags: 'trend reaction wow mindblown', url: mk('26ufdipQqU2lhNA4g') },
    { tags: 'trend cat meme vibing', url: mk('JIX9t2j0ZTN9S') },
    { tags: 'meme laugh funny reaction', url: mk('10JhviFuU2gWD6') },
    { tags: 'meme ok thumbsup reaction', url: mk('111ebonMs90YLu') },
    { tags: 'meme 67 gaming gg', url: mk('3o6fJ1BM7R2EBRDnxK') },
    { tags: 'cat cute reaction', url: mk('mlvseq9yvZhba') },
    { tags: 'cat shocked meme', url: mk('VbnUQpnihPSIgIXuZv') },
    { tags: 'anime hype gaming', url: mk('arbHBoiUWUgmc') },
    { tags: 'anime dance cute', url: mk('W6dHvprT7oks6BpX5R') },
    { tags: 'gaming win gg', url: mk('yoJC2JaiEMoxIhQhY4') },
    { tags: 'reaction facepalm meme', url: mk('XsUtdIeJ0MWMo') }
  ];
  let debounceTimer = null;

  function loadSavedGifs() {
    try {
      return JSON.parse(localStorage.getItem('clipscord_my_gifs') || '[]')
        .filter(u => /^data:image\/|\.(gif|webp)(\?|$)/i.test(u));
    } catch (e) { return []; }
  }

  function rememberGif(url) {
    if (!/^data:image\/|\.(gif|webp)(\?|$)/i.test(url)) return;
    const list = loadSavedGifs().filter(u => u !== url);
    list.unshift(url);
    localStorage.setItem('clipscord_my_gifs', JSON.stringify(list.slice(0, 40)));
  }

  async function sendGifUrl(url) {
    if (!url || typeof activeChatPath === 'undefined' || !activeChatPath || !currentUser) return;
    rememberGif(url);
    await push(ref(db, activeChatPath + '/messages'), {
      uid: currentUser.uid, author: currentUser.nick, text: '', img: url,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      ts: Date.now()
    }).catch(() => {});
    const box = document.getElementById('gifPicker');
    if (box) box.style.display = 'none';
  }

  function bindTiles(grid, urls) {
    grid.querySelectorAll('.v13-gif-tile').forEach(el => {
      el.onerror = () => { el.style.display = 'none'; };
      el.onclick = () => sendGifUrl(urls[Number(el.dataset.gi)]);
    });
  }

  async function loadGifs(query) {
    const grid = document.getElementById('v13GifGrid');
    if (!grid) return;
    const q = (query || '').trim();
    if (/^https?:\/\/\S+\.(gif|webp)(\?\S*)?$/i.test(q)) {
      grid.innerHTML = `<img class="v13-gif-tile" src="${q}" data-gi="0" style="grid-column:span 2;height:170px;">`;
      bindTiles(grid, [q]);
      return;
    }
    if (q === '__mine__') {
      const mine = loadSavedGifs();
      if (!mine.length) {
        grid.innerHTML = '<div style="grid-column:span 2;color:#9ca3af;font-size:12px;padding:12px;">Поки порожньо — натисни «📁» зверху, щоб додати GIF із ПК.</div>';
        return;
      }
      grid.innerHTML = mine.map((u, i) => `<img class="v13-gif-tile" loading="lazy" src="${u}" data-gi="${i}">`).join('');
      bindTiles(grid, mine);
      return;
    }

    const customKey = (localStorage.getItem('clipscord_giphy_key') || '').trim();
    if (customKey) {
      grid.innerHTML = '<div style="grid-column:span 2;color:#9ca3af;font-size:12px;padding:12px;">Пошук у Giphy...</div>';
      try {
        const ep = q
          ? `${giphyBase}search?api_key=${encodeURIComponent(customKey)}&q=${encodeURIComponent(q)}&limit=18&rating=pg-13`
          : `${giphyBase}trending?api_key=${encodeURIComponent(customKey)}&limit=18&rating=pg-13`;
        const res = await fetch(ep);
        const data = await res.json();
        const items = (data.data || []).map(x => ({
          preview: x.images?.fixed_width_small?.url || x.images?.fixed_width?.url,
          full: x.images?.fixed_width?.url || x.images?.original?.url
        })).filter(x => x.preview && x.full);
        if (items.length) {
          grid.innerHTML = items.map((x, i) => `<img class="v13-gif-tile" loading="lazy" src="${x.preview}" data-gi="${i}">`).join('');
          bindTiles(grid, items.map(x => x.full));
          return;
        }
      } catch (e) {}
    }

    const low = q.toLowerCase();
    const pool = [...loadSavedGifs().map(url => ({ tags: 'mine saved', url })), ...BUILTIN_GIFS];
    const filtered = low ? pool.filter(x => x.tags.includes(low)) : pool;
    const list = filtered.length ? filtered : pool;
    grid.innerHTML = list.map((x, i) => `<img class="v13-gif-tile" loading="lazy" src="${x.url}" data-gi="${i}">`).join('');
    bindTiles(grid, list.map(x => x.url));
  }

  function buildGifPicker() {
    const box = document.getElementById('gifPicker');
    if (!box || box.dataset.v13Ready === 'v4') return box;
    box.dataset.v13Ready = 'v4';
    box.innerHTML =
      '<div style="display:flex;gap:6px;align-items:center;">' +
      '<input id="v13GifInp" class="modal-input" style="flex:1;margin:0;padding:8px 10px;font-size:12.5px;" placeholder="Пошук або посилання .gif...">' +
      '<button id="v13FileBtn" class="mini-btn" title="Додати GIF із комп’ютера" style="width:34px;height:34px;flex-shrink:0;">📁</button>' +
      '<input id="v13FileInp" type="file" accept="image/gif,image/webp" style="display:none;">' +
      '<button id="v13KeyBtn" class="mini-btn" title="Свій ключ Giphy API" style="width:34px;height:34px;flex-shrink:0;">🔑</button>' +
      '</div>' +
      '<div id="v13KeyRow" style="display:none;gap:6px;">' +
      '<input id="v13KeyInp" class="modal-input" style="flex:1;margin:0;padding:6px 8px;font-size:11.5px;" placeholder="Giphy API Key...">' +
      '<button id="v13KeySave" class="v13-gtab active">OK</button>' +
      '</div>' +
      '<div id="v13GifTabs"></div>' +
      '<div id="v13GifGrid"></div>';
    const tabs = [['', 'Тренди'], ['__mine__', 'Мої'], ['meme', 'Меми'], ['anime', 'Аніме'], ['cat', 'Коти'], ['reaction', 'Реакції'], ['gaming', 'Ігри']];
    const tabsEl = box.querySelector('#v13GifTabs');
    tabsEl.innerHTML = tabs.map(([q, lbl], i) => `<button class="v13-gtab ${i === 0 ? 'active' : ''}" data-q="${q}">${lbl}</button>`).join('');
    const inp = box.querySelector('#v13GifInp');
    const fileInp = box.querySelector('#v13FileInp');
    box.querySelector('#v13FileBtn').onclick = () => fileInp.click();
    fileInp.onchange = () => {
      const f = fileInp.files?.[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => { rememberGif(r.result); sendGifUrl(r.result); };
      r.readAsDataURL(f);
      fileInp.value = '';
    };
    const keyRow = box.querySelector('#v13KeyRow');
    const keyInp = box.querySelector('#v13KeyInp');
    keyInp.value = localStorage.getItem('clipscord_giphy_key') || '';
    box.querySelector('#v13KeyBtn').onclick = () => {
      keyRow.style.display = keyRow.style.display === 'flex' ? 'none' : 'flex';
    };
    box.querySelector('#v13KeySave').onclick = () => {
      localStorage.setItem('clipscord_giphy_key', keyInp.value.trim());
      keyRow.style.display = 'none';
      loadGifs(inp.value);
    };
    tabsEl.querySelectorAll('.v13-gtab').forEach(btn => btn.onclick = () => {
      tabsEl.querySelectorAll('.v13-gtab').forEach(x => x.classList.toggle('active', x === btn));
      inp.value = btn.dataset.q === '__mine__' ? '' : btn.dataset.q;
      loadGifs(btn.dataset.q);
    });
    inp.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => loadGifs(inp.value), 220);
    });
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter' && /^https?:\/\//i.test(inp.value.trim())) {
        e.preventDefault();
        sendGifUrl(inp.value.trim());
        inp.value = '';
      }
    });
    return box;
  }

  window.toggleGifPicker = function () {
    const box = buildGifPicker();
    if (!box) return;
    const open = box.style.display !== 'flex';
    box.style.display = open ? 'flex' : 'none';
    if (open) {
      loadGifs(box.querySelector('#v13GifInp')?.value || '');
      setTimeout(() => box.querySelector('#v13GifInp')?.focus(), 40);
    }
  };
})();