(function () {
  let rawPending = null;
  document.addEventListener("change", function (e) {
    const f = e.target && e.target.files && e.target.files[0];
    if (!f || !/^image\/(png|jpeg|webp)$/i.test(f.type) || f.size > 4 * 1024 * 1024) { rawPending = null; return; }
    const r = new FileReader();
    r.onload = function () { rawPending = String(r.result || ""); };
    r.readAsDataURL(f);
  }, true);
  const origToBlob = HTMLCanvasElement.prototype.toBlob;
  HTMLCanvasElement.prototype.toBlob = function (cb, type, quality) {
    return origToBlob.call(this, cb, type, 0.94);
  };
  const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
  HTMLCanvasElement.prototype.toDataURL = function (type, quality) {
    if (rawPending && this.width >= 150 && this.height >= 100) {
      const out = rawPending;
      rawPending = null;
      return out;
    }
    if (type === "image/jpeg" || type === "image/webp") {
      return origToDataURL.call(this, type, 0.94);
    }
    return origToDataURL.call(this, type, quality);
  };
  let scale = 1, ox = 0, oy = 0, dragging = false, sx = 0, sy = 0;
  function openHqViewer(src) {
    let ov = document.getElementById("v23ImgViewer");
    if (!ov) {
      ov = document.createElement("div");
      ov.id = "v23ImgViewer";
      ov.style.cssText = "display:none;position:fixed;inset:0;z-index:99990;background:rgba(10,11,15,0.95);align-items:center;justify-content:center;overflow:hidden;cursor:zoom-in;";
      ov.innerHTML = "<img id=v23ImgEl style=width:88vw;height:86vh;max-width:94vw;max-height:90vh;object-fit:contain;user-select:none;><div id=v23ZoomHud style=position:fixed;bottom:18px;left:50%;transform:translateX(-50%);background:#1b1d24;color:#f2f3f5;padding:6px 14px;border-radius:99px;font-size:12px;border:1px solid rgba(255,255,255,0.14);>100%</div>";
      document.body.appendChild(ov);
      const img = ov.querySelector("#v23ImgEl");
      const hud = ov.querySelector("#v23ZoomHud");
      const apply = function () {
        img.style.transform = "translate(" + ox + "px," + oy + "px) scale(" + scale + ")";
        hud.textContent = Math.round(scale * 100) + "%  (" + (img.naturalWidth || 0) + "x" + (img.naturalHeight || 0) + ")";
        ov.style.cursor = scale > 1 ? (dragging ? "grabbing" : "grab") : "zoom-in";
      };
      img.addEventListener("load", apply);
      ov.addEventListener("wheel", function (e) {
        e.preventDefault();
        const step = e.deltaY < 0 ? 0.25 : -0.25;
        scale = Math.max(1, Math.min(4, +(scale + step).toFixed(2)));
        if (scale === 1) { ox = 0; oy = 0; }
        apply();
      }, { passive: false });
      img.addEventListener("mousedown", function (e) {
        if (scale <= 1) return;
        e.preventDefault();
        dragging = true; sx = e.clientX - ox; sy = e.clientY - oy;
        apply();
      });
      window.addEventListener("mousemove", function (e) {
        if (!dragging) return;
        ox = e.clientX - sx; oy = e.clientY - sy;
        apply();
      });
      window.addEventListener("mouseup", function () {
        if (!dragging) return;
        dragging = false; apply();
      });
      ov.addEventListener("click", function (e) {
        if (e.target === ov) ov.style.display = "none";
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && ov.style.display === "flex") ov.style.display = "none";
      });
    }
    scale = 1; ox = 0; oy = 0; dragging = false;
    const img = ov.querySelector("#v23ImgEl");
    img.src = src;
    img.style.transform = "translate(0px,0px) scale(1)";
    ov.style.display = "flex";
  }
  document.addEventListener("click", function (e) {
    const im = e.target.closest("#messagesList .msg-text img, #messagesList .chat-img");
    if (!im || !im.src) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    openHqViewer(im.currentSrc || im.src);
  }, true);
})();