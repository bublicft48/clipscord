(function () {
  function normPhone(raw) {
    const d = String(raw || "").replace(/\D/g, "");
    if (d.length === 10 && d.startsWith("0")) return "+38" + d;
    if (d.length === 12 && d.startsWith("380")) return "+" + d;
    return (d.length >= 10 && d.length <= 15) ? "+" + d : "";
  }
  function findCard() {
    const passInp = document.querySelector("input[type=password]");
    if (!passInp) return null;
    let el = passInp.parentElement;
    while (el && el !== document.body) {
      if (el.querySelector("button") && el.querySelectorAll("input").length >= 2) return el;
      el = el.parentElement;
    }
    return passInp.parentElement;
  }
  function isRegisterMode(card) {
    if (!card) return false;
    const btns = Array.from(card.querySelectorAll("button"));
    return btns.some(function (b) {
      const t = (b.textContent || "").trim().toLowerCase();
      return t === "зареєструватися" || t === "створити акаунт" || t === "register" || t === "sign up";
    });
  }
  function ensureRegFields() {
    const card = findCard();
    if (!card) return;
    let wrap = document.getElementById("v24RegWrap");
    if (!isRegisterMode(card)) {
      if (wrap) wrap.style.display = "none";
      return;
    }
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "v24RegWrap";
      wrap.style.cssText = "display:flex;flex-direction:column;gap:10px;width:100%;margin:4px 0 6px;";
      const lbl1 = document.createElement("div");
      lbl1.className = "field-label";
      lbl1.style.margin = "0";
      lbl1.textContent = "ЕЛЕКТРОННА ПОШТА (ОБОВ\x27ЯЗКОВО)";
      const em = document.createElement("input");
      em.id = "v24RegEmail"; em.type = "email"; em.className = "modal-input";
      em.style.cssText = "width:100%;box-sizing:border-box;margin:0;";
      em.placeholder = "name@gmail.com";
      const lbl2 = document.createElement("div");
      lbl2.className = "field-label";
      lbl2.style.margin = "2px 0 0";
      lbl2.textContent = "НОМЕР ТЕЛЕФОНУ (ОБОВ\x27ЯЗКОВО)";
      const ph = document.createElement("input");
      ph.id = "v24RegPhone"; ph.type = "tel"; ph.className = "modal-input";
      ph.style.cssText = "width:100%;box-sizing:border-box;margin:0;";
      ph.placeholder = "+380 99 123 45 67";
      const err = document.createElement("div");
      err.id = "v24RegErr";
      err.style.cssText = "font-size:12px;color:#f87171;display:none;";
      wrap.appendChild(lbl1); wrap.appendChild(em);
      wrap.appendChild(lbl2); wrap.appendChild(ph);
      wrap.appendChild(err);
      const mainBtn = card.querySelector("button");
      if (mainBtn && mainBtn.parentElement === card) card.insertBefore(wrap, mainBtn);
      else card.appendChild(wrap);
    }
    wrap.style.display = "flex";
  }
  document.addEventListener("click", function (e) {
    const btn = e.target.closest("button");
    if (!btn) { setTimeout(ensureRegFields, 50); return; }
    const t = (btn.textContent || "").trim().toLowerCase();
    if (t !== "зареєструватися" && t !== "створити акаунт" && t !== "sign up") {
      setTimeout(ensureRegFields, 50);
      return;
    }
    ensureRegFields();
    const emEl = document.getElementById("v24RegEmail");
    const phEl = document.getElementById("v24RegPhone");
    const errEl = document.getElementById("v24RegErr");
    if (!emEl || !phEl || emEl.offsetParent === null) return;
    const email = emEl.value.trim();
    const phone = normPhone(phEl.value);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      e.preventDefault(); e.stopImmediatePropagation();
      errEl.style.display = "block"; errEl.textContent = "Вкажи коректну електронну пошту.";
      return;
    }
    if (!phone) {
      e.preventDefault(); e.stopImmediatePropagation();
      errEl.style.display = "block"; errEl.textContent = "Вкажи номер у форматі +380XXXXXXXXX або 0XXXXXXXXX.";
      return;
    }
    errEl.style.display = "none";
    phEl.value = phone;
    localStorage.setItem("v24_pending_reg", JSON.stringify({ email: email, phone: phone }));
  }, true);
  const waitSave = setInterval(async function () {
    const raw = localStorage.getItem("v24_pending_reg");
    if (!raw || typeof currentUser === "undefined" || !currentUser || !currentUser.uid) return;
    try {
      const d = JSON.parse(raw);
      await update(ref(db, "users/" + currentUser.uid), { verifiedEmail: d.email, verifiedPhone: d.phone });
      currentUser.verifiedEmail = d.email;
      currentUser.verifiedPhone = d.phone;
      localStorage.removeItem("v24_pending_reg");
      clearInterval(waitSave);
    } catch (e) {}
  }, 900);
  window.addEventListener("DOMContentLoaded", ensureRegFields);
})();