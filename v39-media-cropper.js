(function () {
  function injectStyle() {
    if (document.getElementById('v39CropCss')) return;
    var st = document.createElement('style');
    st.id = 'v39CropCss';
    st.textContent =
      '#v39CropModal{position:fixed;inset:0;z-index:210000;background:rgba(0,0,0,.78);display:flex;align-items:center;justify-content:center;padding:16px;}' +
      '#v39CropCard{width:min(540px,96vw);background:#1b1d24;border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:16px;color:#f2f3f5;display:flex;flex-direction:column;gap:12px;box-shadow:0 18px 48px rgba(0,0,0,.6);}' +
      '#v39CropStage{position:relative;margin:0 auto;overflow:hidden;background:#0d1018;border:2px solid #5865f2;cursor:grab;user-select:none;touch-action:none;}' +
      '#v39CropStage:active{cursor:grabbing;}' +
      '#v39CropStage.avatar{width:240px;height:240px;border-radius:50%;}' +
      '#v39CropStage.banner{width:480px;max-width:100%;height:160px;border-radius:12px;}' +
      '#v39CropImg{position:absolute;left:50%;top:50%;transform-origin:center center;pointer-events:none;user-select:none;max-width:none;max-height:none;}' +
      '.v39-row{display:flex;align-items:center;gap:10px;font-size:12px;color:#cbd5e1;}' +
      '.v39-actions{display:flex;justify-content:flex-end;gap:8px;}' +
      '.v39-btn{padding:8px 14px;border-radius:8px;border:0;font-weight:700;cursor:pointer;font-size:13px;}' +
      '.v39-btn.cancel{background:#3f4148;color:#f2f3f5;}' +
      '.v39-btn.apply{background:#23a559;color:#fff;}';
    document.head.appendChild(st);
  }

  function applyBannerImmediately(dataUrl) {
    localStorage.setItem('v31_profile_banner', dataUrl);
    document.querySelectorAll('.v31-strip-photo').forEach(function (img) {
      img.src = dataUrl;
    });
    var hs = document.querySelectorAll('h1,h2,h3,h4,div');
    for (var j = 0; j < hs.length; j++) {
      if (hs[j].children.length === 0 && (hs[j].textContent || '').trim() === 'Мій обліковий запис') {
        var card = hs[j].nextElementSibling;
        var strip = card && (card.querySelector('#previewBanner, .profile-banner') || card.firstElementChild);
        if (strip) {
          if (getComputedStyle(strip).position === 'static') strip.style.position = 'relative';
          strip.style.overflow = 'hidden';
          var existing = strip.querySelector('.v31-strip-photo');
          if (!existing) {
            existing = document.createElement('img');
            existing.className = 'v31-strip-photo';
            strip.insertBefore(existing, strip.firstChild);
          }
          existing.src = dataUrl;
          existing.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;z-index:0;';
        }
        break;
      }
    }
    var pb = document.getElementById('previewBanner');
    if (pb) {
      pb.style.backgroundImage = 'url("' + dataUrl + '")';
      pb.style.backgroundSize = 'cover';
      pb.style.backgroundPosition = 'center';
    }
  }

  async function applyAvatarImmediately(dataUrl) {
    document.querySelectorAll('#miniAvatar, #bigAvatar, #previewAva').forEach(function (el) {
      el.innerHTML = '<img src="' + dataUrl + '" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">';
    });
    if (typeof currentUser !== 'undefined' && currentUser) {
      currentUser.avatar = dataUrl;
      if (typeof update === 'function' && typeof ref === 'function' && typeof db !== 'undefined') {
        await update(ref(db, 'users/' + currentUser.uid), { avatar: dataUrl }).catch(function () {});
      }
    }
  }

  function openCropper(file, mode) {
    injectStyle();
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var prev = document.getElementById('v39CropModal');
        if (prev) prev.remove();

        var modal = document.createElement('div');
        modal.id = 'v39CropModal';
        modal.innerHTML =
          '<div id="v39CropCard">' +
            '<div style="font-size:15px;font-weight:800;">' +
              (mode === 'avatar' ? 'Кадрування аватарки (перетягни фото мишкою)' : 'Кадрування банера профілю (перетягни фото мишкою)') +
            '</div>' +
            '<div id="v39CropStage" class="' + mode + '"><img id="v39CropImg" alt=""></div>' +
            '<div class="v39-row">' +
              '<span>Масштаб</span>' +
              '<input id="v39Zoom" type="range" min="1" max="3" step="0.02" value="1" style="flex:1;">' +
              '<span id="v39ZoomVal" style="min-width:42px;text-align:right;">100%</span>' +
            '</div>' +
            '<div class="v39-actions">' +
              '<button type="button" class="v39-btn cancel" id="v39Cancel">Скасувати</button>' +
              '<button type="button" class="v39-btn apply" id="v39Apply">Застосувати</button>' +
            '</div>' +
          '</div>';
        document.body.appendChild(modal);

        var stage = modal.querySelector('#v39CropStage');
        var preview = modal.querySelector('#v39CropImg');
        var zoomInp = modal.querySelector('#v39Zoom');
        var zoomVal = modal.querySelector('#v39ZoomVal');
        preview.src = reader.result;

        var sw = stage.clientWidth;
        var sh = stage.clientHeight;
        var baseScale = Math.max(sw / img.width, sh / img.height);
        var zoom = 1;
        var offsetX = 0;
        var offsetY = 0;
        var dragging = false;
        var startX = 0;
        var startY = 0;

        function clamp() {
          var drawW = img.width * baseScale * zoom;
          var drawH = img.height * baseScale * zoom;
          var maxX = Math.max(0, (drawW - sw) / 2);
          var maxY = Math.max(0, (drawH - sh) / 2);
          offsetX = Math.max(-maxX, Math.min(maxX, offsetX));
          offsetY = Math.max(-maxY, Math.min(maxY, offsetY));
        }

        function render() {
          clamp();
          var s = baseScale * zoom;
          preview.style.width = (img.width * s) + 'px';
          preview.style.height = (img.height * s) + 'px';
          preview.style.transform = 'translate(calc(-50% + ' + offsetX + 'px), calc(-50% + ' + offsetY + 'px))';
          zoomVal.textContent = Math.round(zoom * 100) + '%';
        }
        render();

        zoomInp.oninput = function () {
          zoom = parseFloat(zoomInp.value) || 1;
          render();
        };

        stage.addEventListener('wheel', function (e) {
          e.preventDefault();
          zoom = Math.max(1, Math.min(3, +(zoom + (e.deltaY < 0 ? 0.08 : -0.08)).toFixed(2)));
          zoomInp.value = String(zoom);
          render();
        }, { passive: false });

        stage.addEventListener('pointerdown', function (e) {
          dragging = true;
          startX = e.clientX - offsetX;
          startY = e.clientY - offsetY;
          stage.setPointerCapture(e.pointerId);
        });
        stage.addEventListener('pointermove', function (e) {
          if (!dragging) return;
          offsetX = e.clientX - startX;
          offsetY = e.clientY - startY;
          render();
        });
        stage.addEventListener('pointerup', function () {
          dragging = false;
        });

        modal.querySelector('#v39Cancel').onclick = function () {
          modal.remove();
        };

        modal.querySelector('#v39Apply').onclick = async function () {
          var outW = mode === 'avatar' ? 192 : 900;
          var outH = mode === 'avatar' ? 192 : 300;
          var cv = document.createElement('canvas');
          cv.width = outW;
          cv.height = outH;
          var ctx = cv.getContext('2d');
          var s = baseScale * zoom;
          var srcW = sw / s;
          var srcH = sh / s;
          var srcX = (img.width - srcW) / 2 - (offsetX / s);
          var srcY = (img.height - srcH) / 2 - (offsetY / s);
          srcX = Math.max(0, Math.min(img.width - srcW, srcX));
          srcY = Math.max(0, Math.min(img.height - srcH, srcY));
          ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, outW, outH);
          var result = cv.toDataURL('image/jpeg', 0.86);
          if (mode === 'avatar') await applyAvatarImmediately(result);
          else applyBannerImmediately(result);
          modal.remove();
        };
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  document.addEventListener('change', function (e) {
    var inp = e.target;
    if (!inp || inp.tagName !== 'INPUT' || inp.type !== 'file') return;
    var file = inp.files && inp.files[0];
    if (!file || !/^image\//i.test(file.type || '')) return;
    if (inp.closest('#v31PhotoRow')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      inp.value = '';
      openCropper(file, 'banner');
      return;
    }
    var onchangeAttr = (inp.getAttribute('onchange') || '').toLowerCase();
    var idMeta = ((inp.id || '') + ' ' + (inp.name || '')).toLowerCase();
    if (onchangeAttr.indexOf('uploadavatar') !== -1 || /avatar|аватар/.test(idMeta)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      inp.value = '';
      openCropper(file, 'avatar');
    }
  }, true);
})();