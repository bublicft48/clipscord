(function () {
  let testStream = null, testCtx = null, testRaf = 0;

  function stopMicTest() {
    if (testRaf) { cancelAnimationFrame(testRaf); testRaf = 0; }
    if (testStream) { testStream.getTracks().forEach(t => t.stop()); testStream = null; }
    if (testCtx) { testCtx.close().catch(() => {}); testCtx = null; }
    const fill = document.getElementById('v19MeterFill');
    if (fill) fill.style.width = '0%';
    const btn = document.getElementById('v19MicTestBtn');
    if (btn) btn.textContent = 'Перевірити мікрофон';
  }

  function applySinkToAudios(sinkId) {
    if (!sinkId) return;
    document.querySelectorAll('audio').forEach(a => {
      if (typeof a.setSinkId === 'function') a.setSinkId(sinkId).catch(() => {});
    });
  }

  async function fillDeviceSelects(box) {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    const devs = await navigator.mediaDevices.enumerateDevices().catch(() => []);
    const fill = (sel, kind, key, fallback) => {
      const list = devs.filter(d => d.kind === kind);
      const saved = localStorage.getItem(key) || '';
      sel.innerHTML = list.length
        ? list.map((d, i) => `<option value="${d.deviceId}" ${d.deviceId === saved ? 'selected' : ''}>${d.label || (fallback + ' ' + (i + 1))}</option>`).join('')
        : `<option value="">${fallback} (за замовчуванням)</option>`;
    };
    fill(box.querySelector('#v19MicSel'), 'audioinput', 'v19_mic_id', 'Мікрофон');
    fill(box.querySelector('#v19OutSel'), 'audiooutput', 'v19_out_id', 'Навушники / динаміки');
    fill(box.querySelector('#v19CamSel'), 'videoinput', 'v19_cam_id', 'Камера');
  }

  function mountVoiceDevices() {
    const pane = document.getElementById('spane-voice') || document.getElementById('spane-account');
    if (!pane || document.getElementById('v19DevBox')) return;
    const box = document.createElement('div');
    box.id = 'v19DevBox';
    box.className = 'v19-dev-box';
    box.innerHTML =
      '<div class="field-label" style="margin:0;">ПРИСТРОЇ ГОЛОСУ ТА ВІДЕО</div>' +
      '<select id="v19MicSel" class="modern-select"></select>' +
      '<select id="v19OutSel" class="modern-select"></select>' +
      '<select id="v19CamSel" class="modern-select"></select>' +
      '<button id="v19MicTestBtn" class="upload-btn" style="width:auto;align-self:flex-start;">Перевірити мікрофон</button>' +
      '<div class="v19-meter-track"><div id="v19MeterFill"></div></div>';
    pane.appendChild(box);
    fillDeviceSelects(box);

    box.querySelector('#v19MicSel').onchange = e => localStorage.setItem('v19_mic_id', e.target.value);
    box.querySelector('#v19CamSel').onchange = e => localStorage.setItem('v19_cam_id', e.target.value);
    box.querySelector('#v19OutSel').onchange = e => {
      localStorage.setItem('v19_out_id', e.target.value);
      applySinkToAudios(e.target.value);
    };
    box.querySelector('#v19MicTestBtn').onclick = async () => {
      if (testStream) { stopMicTest(); return; }
      try {
        const micId = localStorage.getItem('v19_mic_id');
        testStream = await navigator.mediaDevices.getUserMedia({
          audio: micId ? { deviceId: { exact: micId } } : true
        });
        testCtx = new (window.AudioContext || window.webkitAudioContext)();
        const src = testCtx.createMediaStreamSource(testStream);
        const an = testCtx.createAnalyser();
        an.fftSize = 256;
        src.connect(an);
        const data = new Uint8Array(an.frequencyBinCount);
        box.querySelector('#v19MicTestBtn').textContent = 'Зупинити перевірку';
        const tick = () => {
          if (!testStream) return;
          an.getByteFrequencyData(data);
          const avg = data.reduce((s, v) => s + v, 0) / data.length;
          const fill = document.getElementById('v19MeterFill');
          if (fill) fill.style.width = Math.min(100, Math.round(avg * 1.9)) + '%';
          testRaf = requestAnimationFrame(tick);
        };
        tick();
      } catch (e) {
        stopMicTest();
      }
    };
  }

  function appendLinkEmbeds() {
    document.querySelectorAll('#messagesList .msg-item').forEach(el => {
      if (el.dataset.v19Emb) return;
      const body = el.querySelector('.msg-text');
      if (!body) return;
      const m = (body.textContent || '').match(/https?:\/\/[^\s<>"]+/i);
      if (!m) return;
      el.dataset.v19Emb = '1';
      try {
        const parsed = new URL(m[0]);
        if (/\.(gif|webp|png|jpg|jpeg)$/i.test(parsed.pathname)) return;
        const card = document.createElement('div');
        card.className = 'v19-embed';
        card.innerHTML = `<span class="v19-embed-host">${parsed.hostname}</span><span class="v19-embed-url">${parsed.href}</span>`;
        card.onclick = () => window.open(parsed.href, '_blank');
        body.appendChild(card);
      } catch (e) {}
    });
  }

  const origOpen = window.openSettings;
  window.openSettings = function () {
    if (origOpen) origOpen();
    mountVoiceDevices();
  };
  const origClose = window.closeSettings;
  window.closeSettings = function () {
    stopMicTest();
    if (origClose) origClose();
  };

  window.addEventListener('DOMContentLoaded', () => {
    const list = document.getElementById('messagesList');
    if (list) new MutationObserver(appendLinkEmbeds).observe(list, { childList: true });
    applySinkToAudios(localStorage.getItem('v19_out_id') || '');
  });
})();