(function () {
  let toastTimer = null;
  let callTick = null;
  let callStartedAt = 0;
  function toast(text) {
    let el = document.getElementById("v25Toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "v25Toast";
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.style.display = "block";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.style.display = "none"; }, 1800);
  }
  function fmtDur(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }
  function startCallTimer() {
    const badge = document.getElementById("v25VoiceTimer");
    if (!badge) return;
    if (!callStartedAt) callStartedAt = Date.now();
    badge.style.display = "block";
    badge.textContent = "У войсі " + fmtDur(Math.floor((Date.now() - callStartedAt) / 1000));
    if (!callTick) {
      callTick = setInterval(function () {
        const sec = Math.floor((Date.now() - callStartedAt) / 1000);
        badge.textContent = "У войсі " + fmtDur(sec);
      }, 1000);
    }
  }
  function stopCallTimer() {
    if (callTick) { clearInterval(callTick); callTick = null; }
    callStartedAt = 0;
    const badge = document.getElementById("v25VoiceTimer");
    if (badge) { badge.style.display = "none"; badge.textContent = ""; }
  }
  const origConn = window.connectLiveKitMedia;
  if (typeof origConn === "function") {
    window.connectLiveKitMedia = async function (roomId, labelTitle, callType) {
      await origConn(roomId, labelTitle, callType);
      startCallTimer();
    };
  }
  const origLeave = window.leaveVoice;
  if (typeof origLeave === "function") {
    window.leaveVoice = async function (silent) {
      stopCallTimer();
      await origLeave(silent);
    };
  }
  function markOwnMsgs() {
    const me = (typeof currentUser !== "undefined" && currentUser && currentUser.nick || "").toLowerCase();
    if (!me) return;
    document.querySelectorAll("#messagesList .msg-item").forEach(function (el) {
      const a = el.querySelector(".msg-author");
      const txt = (a && a.textContent || "").toLowerCase();
      el.classList.toggle("v25-own", txt.includes(me));
    });
  }
  function applyFind(query) {
    const q = String(query || "").trim().toLowerCase();
    const items = document.querySelectorAll("#messagesList .msg-item");
    let hits = 0;
    items.forEach(function (el) {
      const body = (el.textContent || "").toLowerCase();
      const ok = !q || body.includes(q);
      el.style.display = ok ? "" : "none";
      if (ok) hits++;
    });
    const cnt = document.getElementById("v25FindCount");
    if (cnt) cnt.textContent = q ? (hits + " / " + items.length) : "";
  }
  window.addEventListener("DOMContentLoaded", function () {
    const chat = document.getElementById("chatScreen");
    const list = document.getElementById("messagesList");
    if (chat && list && !document.getElementById("v25FindBar")) {
      const bar = document.createElement("div");
      bar.id = "v25FindBar";
      bar.innerHTML = "<input id=v25FindInp type=text placeholder=Пошук-у-відкритому-чаті><span id=v25FindCount></span><button id=v25FindClose type=button class=mini-btn style=flex-shrink:0;>✕</button>";
      chat.insertBefore(bar, list);
      const fi = bar.querySelector("#v25FindInp");
      fi.addEventListener("input", function () { applyFind(fi.value); });
      bar.querySelector("#v25FindClose").onclick = function () {
        fi.value = "";
        applyFind("");
        bar.style.display = "none";
      };
    }
    if (chat && list && !document.getElementById("v25JumpDown")) {
      const jump = document.createElement("button");
      jump.id = "v25JumpDown";
      jump.type = "button";
      jump.textContent = "↓ До нових";
      chat.appendChild(jump);
      jump.onclick = function () { list.scrollTop = list.scrollHeight; };
      list.addEventListener("scroll", function () {
        const gap = list.scrollHeight - list.scrollTop - list.clientHeight;
        jump.style.display = gap > 220 ? "block" : "none";
      });
      new MutationObserver(markOwnMsgs).observe(list, { childList: true });
    }
    const dn = document.getElementById("displayName");
    if (dn && dn.parentElement && !document.getElementById("v25VoiceTimer")) {
      const vt = document.createElement("div");
      vt.id = "v25VoiceTimer";
      dn.parentElement.appendChild(vt);
    }
    if (dn) {
      dn.addEventListener("click", function (e) {
        if (!e.shiftKey || typeof currentUser === "undefined" || !currentUser) return;
        e.preventDefault();
        e.stopPropagation();
        const tag = (currentUser.nick || "User") + "#" + (currentUser.uid || "");
        if (navigator.clipboard) navigator.clipboard.writeText(tag).catch(function () {});
        toast("Скопійовано: " + tag);
      }, true);
    }
  });
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
      const bar = document.getElementById("v25FindBar");
      const fi = document.getElementById("v25FindInp");
      if (!bar || !fi) return;
      e.preventDefault();
      bar.style.display = "flex";
      fi.focus();
    } else if (e.key === "Escape") {
      const bar = document.getElementById("v25FindBar");
      const fi = document.getElementById("v25FindInp");
      if (bar && bar.style.display === "flex") {
        fi.value = "";
        applyFind("");
        bar.style.display = "none";
      }
    }
  });
})();