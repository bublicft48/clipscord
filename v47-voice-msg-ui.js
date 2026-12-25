(function () {
  var DEFAULT_BARS = '32,54,40,76,92,60,44,84,96,68,50,72,88,62,42,78,90,56,46,70,82,52,38,30'.split(',').map(Number);
  var SPEEDS = '1,1.5,2'.split(',').map(Number);
  var bufferCache = new Map();
  var audioCtx = null;
  var currentSession = null;
  var rafId = 0;

  function getCtx() {
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function injectCss() {
    if (document.getElementById('v47VoiceCss')) return;
    var st = document.createElement('style');
    st.id = 'v47VoiceCss';
    st.textContent =
      '.v47-vm{display:inline-flex;align-items:center;gap:10px;min-width:255px;max-width:340px;padding:9px 12px;border-radius:14px;background:#1e202b;border:1px solid rgba(129,140,248,0.28);color:#f2f3f5;box-sizing:border-box;user-select:none;}' +
      '.v47-vm-play{width:34px;height:34px;border:0;border-radius:50%;background:#5865f2;color:#fff;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;font-size:13px;padding:0;}' +
      '.v47-vm-play:hover{background:#6875f5;}' +
      '.v47-vm-wave{flex:1;height:28px;display:flex;align-items:center;gap:2.5px;cursor:pointer;}' +
      '.v47-vm-bar{flex:1;min-width:2px;border-radius:99px;background:rgba(148,163,184,0.34);}' +
      '.v47-vm-bar.on{background:#818cf8;}' +
      '.v47-vm-time{font-size:11.5px;font-weight:700;color:#cbd5e1;font-variant-numeric:tabular-nums;min-width:34px;text-align:right;flex-shrink:0;}' +
      '.v47-vm-spd{border:1px solid rgba(255,255,255,0.14);border-radius:6px;background:#2a2d3d;color:#e2e8f0;font-size:10.5px;font-weight:800;padding:2px 5px;cursor:pointer;flex-shrink:0;}';
    document.head.appendChild(st);
  }

  function fmt(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    var s = Math.floor(sec);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  function dataUrlToArrayBuffer(src) {
    var comma = src.indexOf(',');
    var b64 = comma !== -1 ? src.slice(comma + 1) : src;
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  function computePeaks(buf, count) {
    var ch = buf.getChannelData(0);
    var step = Math.max(1, Math.floor(ch.length / count));
    var out = new Array(count);
    var maxPeak = 0.01;
    for (var i = 0; i < count; i++) {
      var peak = 0;
      var start = i * step;
      var end = Math.min(ch.length, start + step);
      for (var j = start; j < end; j += 4) {
        var v = Math.abs(ch[j]);
        if (v > peak) peak = v;
      }
      out[i] = peak;
      if (peak > maxPeak) maxPeak = peak;
    }
    return out.map(function (v) { return Math.max(22, Math.round((v / maxPeak) * 100)); });
  }

  function decodeVoice(src) {
    if (bufferCache.has(src)) return bufferCache.get(src);
    var job = (async function () {
      var ctx = getCtx();
      var raw = src.indexOf('data:') === 0 ? dataUrlToArrayBuffer(src) : await (await fetch(src)).arrayBuffer();
      var buf = await ctx.decodeAudioData(raw);
      return { buffer: buf, peaks: computePeaks(buf, DEFAULT_BARS.length) };
    })();
    bufferCache.set(src, job);
    job.catch(function () { bufferCache.delete(src); });
    return job;
  }
  function paintUi(ui, cur, dur, playing) {
    ui.playBtn.textContent = playing ? '⏸' : '▶';
    var ratio = dur > 0 ? Math.max(0, Math.min(1, cur / dur)) : 0;
    var activeCount = Math.round(ratio * ui.bars.length);
    for (var i = 0; i < ui.bars.length; i++) {
      ui.bars[i].classList.toggle('on', i < activeCount);
    }
    ui.timeEl.textContent = fmt(playing || cur > 0 ? cur : dur);
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function getSessionPos(ses) {
    if (!ses) return 0;
    if (!ses.playing) return ses.offset;
    var ctx = getCtx();
    return Math.min(ses.dur, ses.offset + (ctx.currentTime - ses.startedAt) * ses.rate);
  }

  function stopCurrent(resetPos) {
    stopLoop();
    if (!currentSession) return;
    var prev = currentSession;
    var pos = resetPos ? 0 : getSessionPos(prev);
    prev.playing = false;
    prev.offset = pos;
    if (prev.node) {
      prev.node.onended = null;
      try { prev.node.stop(); prev.node.disconnect(); } catch (e) {}
      prev.node = null;
    }
    paintUi(prev.ui, resetPos ? 0 : pos, prev.dur, false);
    if (resetPos) currentSession = null;
  }

  function startPlayback(ui, decoded, offsetSec, rate) {
    var ctx = getCtx();
    var dur = decoded.buffer.duration;
    var safeOffset = Math.max(0, Math.min(Math.max(0, dur - 0.02), offsetSec || 0));
    var node = ctx.createBufferSource();
    node.buffer = decoded.buffer;
    node.playbackRate.value = rate;
    node.connect(ctx.destination);
    var ses = { ui: ui, decoded: decoded, node: node, dur: dur, rate: rate, offset: safeOffset, startedAt: ctx.currentTime, playing: true };
    currentSession = ses;
    node.onended = function () {
      if (currentSession !== ses || !ses.playing) return;
      ses.playing = false;
      ses.offset = 0;
      ses.node = null;
      stopLoop();
      paintUi(ui, 0, dur, false);
    };
    node.start(0, safeOffset);
    stopLoop();
    function tick() {
      if (currentSession !== ses || !ses.playing) return;
      paintUi(ui, getSessionPos(ses), dur, true);
      rafId = requestAnimationFrame(tick);
    }
    rafId = requestAnimationFrame(tick);
  }

  function upgradeAudio(aud) {
    if (!aud || aud.dataset.v47Upgraded === '1') return;
    if (aud.id && (aud.id.indexOf('raud_') === 0 || aud.id === 'screenAud')) return;
    var src = aud.getAttribute('src') || aud.currentSrc || '';
    if (!src) return;
    aud.dataset.v47Upgraded = '1';
    aud.removeAttribute('controls');
    aud.pause();
    aud.muted = true;
    aud.style.display = 'none';
    var host = aud.parentElement;
    if (host) {
      host.style.background = 'transparent';
      host.style.border = '0';
      host.style.padding = '0';
      host.querySelectorAll('span, div').forEach(function (n) {
        if (n.children.length === 0 && /Голосове:/i.test(n.textContent || '')) n.style.display = 'none';
      });
    }
    var box = document.createElement('div');
    box.className = 'v47-vm';
    var playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'v47-vm-play';
    playBtn.textContent = '▶';
    var wave = document.createElement('div');
    wave.className = 'v47-vm-wave';
    var bars = DEFAULT_BARS.map(function (h) {
      var b = document.createElement('span');
      b.className = 'v47-vm-bar';
      b.style.height = Math.max(5, Math.round(h * 0.25)) + 'px';
      wave.appendChild(b);
      return b;
    });
    var timeEl = document.createElement('span');
    timeEl.className = 'v47-vm-time';
    timeEl.textContent = '0:00';
    var spdBtn = document.createElement('button');
    spdBtn.type = 'button';
    spdBtn.className = 'v47-vm-spd';
    spdBtn.textContent = '1x';
    var spdIdx = 0;
    var ui = { src: src, playBtn: playBtn, bars: bars, timeEl: timeEl, dur: 0, offset: 0 };
    decodeVoice(src).then(function (decoded) {
      ui.dur = decoded.buffer.duration;
      for (var i = 0; i < bars.length; i++) bars[i].style.height = Math.max(5, Math.round(decoded.peaks[i] * 0.25)) + 'px';
      if (!currentSession || currentSession.ui !== ui) paintUi(ui, ui.offset, ui.dur, false);
    }).catch(function () {});
    playBtn.onclick = async function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (currentSession && currentSession.ui === ui && currentSession.playing) {
        ui.offset = getSessionPos(currentSession);
        stopCurrent(false);
        return;
      }
      var resumeFrom = (currentSession && currentSession.ui === ui) ? currentSession.offset : ui.offset;
      if (currentSession && currentSession.ui !== ui) {
        currentSession.ui.offset = getSessionPos(currentSession);
        stopCurrent(false);
      }
      try {
        var decoded = await decodeVoice(src);
        ui.dur = decoded.buffer.duration;
        startPlayback(ui, decoded, resumeFrom, SPEEDS[spdIdx]);
      } catch (err) {
        timeEl.textContent = 'ERR';
      }
    };
    wave.onclick = async function (e) {
      e.stopPropagation();
      try {
        var decoded = await decodeVoice(src);
        var r = wave.getBoundingClientRect();
        var ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
        var target = ratio * decoded.buffer.duration;
        ui.dur = decoded.buffer.duration;
        ui.offset = target;
        if (currentSession && currentSession.ui === ui && currentSession.playing) {
          stopCurrent(false);
          startPlayback(ui, decoded, target, SPEEDS[spdIdx]);
        } else {
          paintUi(ui, target, ui.dur, false);
        }
      } catch (err) {}
    };
    spdBtn.onclick = function (e) {
      e.stopPropagation();
      spdIdx = (spdIdx + 1) % SPEEDS.length;
      var rate = SPEEDS[spdIdx];
      spdBtn.textContent = rate + 'x';
      if (currentSession && currentSession.ui === ui && currentSession.playing) {
        var pos = getSessionPos(currentSession);
        var dec = currentSession.decoded;
        stopCurrent(false);
        startPlayback(ui, dec, pos, rate);
      }
    };
    box.appendChild(playBtn);
    box.appendChild(wave);
    box.appendChild(timeEl);
    box.appendChild(spdBtn);
    aud.insertAdjacentElement('afterend', box);
  }

  function scan() {
    injectCss();
    var list = document.getElementById('messagesList');
    if (!list) return;
    list.querySelectorAll('audio').forEach(upgradeAudio);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan);
  else scan();
  setInterval(scan, 450);
})();
