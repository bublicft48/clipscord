(function () {
  let pendingPhone = null;
  function normalizePhone(raw) {
    const d = String(raw || "").replace(/\D/g, "");
    if (d.length === 10 && d.startsWith("0")) return "+38" + d;
    if (d.length === 12 && d.startsWith("380")) return "+" + d;
    return (d.length >= 10 && d.length <= 15) ? "+" + d : "";
  }
  function showSt(text, color) {
    const row = document.getElementById("v6ed-phone"); if (!row) return;
    let st = document.getElementById("v22PhoneSt");
    if (!st) { st = document.createElement("div"); st.id = "v22PhoneSt"; st.style.cssText = "width:100%;font-size:12.5px;margin-top:6px;"; row.appendChild(st); }
    st.style.color = color || "#b5bac1"; st.textContent = text;
  }
  function mount() {
    const row = document.getElementById("v6ed-phone");
    const btn = row && row.querySelector("[data-sv=phone]");
    if (!row || !btn || btn.dataset.v22Bound) return;
    btn.dataset.v22Bound = "1"; btn.textContent = "Надіслати код";
    btn.onclick = function (ev) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      const inp = document.getElementById("v6in-phone");
      const phone = normalizePhone(inp && inp.value);
      if (!phone) { showSt("Введи номер у форматі +380XXXXXXXXX або 0XXXXXXXXX.", "#f87171"); return; }
      if (inp) inp.value = phone;
      const code = String(Math.floor(100000 + Math.random() * 900000));
      pendingPhone = { phone: phone, code: code, until: Date.now() + 600000 };
      let bar = document.getElementById("v22PhoneBar");
      if (!bar) {
        bar = document.createElement("div"); bar.id = "v22PhoneBar";
        bar.style.cssText = "display:flex;gap:8px;width:100%;margin-top:6px;flex-wrap:wrap;";
        bar.innerHTML = "<input id=v22PhoneCode class=modal-input maxlength=6 style=flex:1;min-width:140px;margin:0; placeholder=6-значний-код><button id=v22PhoneOk type=button class=call-btn style=width:auto;margin:0;background:#5865f2;>Підтвердити</button>";
        row.appendChild(bar);
        bar.querySelector("#v22PhoneOk").onclick = async function () {
          const typed = bar.querySelector("#v22PhoneCode").value.trim();
          if (!pendingPhone || Date.now() > pendingPhone.until) return showSt("Термін дії коду минув.", "#f87171");
          if (typed !== pendingPhone.code) return showSt("Невірний код.", "#f87171");
          await update(ref(db, "users/" + currentUser.uid), { verifiedPhone: pendingPhone.phone, phoneVerifiedAt: Date.now() });
          currentUser.verifiedPhone = pendingPhone.phone; pendingPhone = null;
          showSt("Номер " + currentUser.verifiedPhone + " підтверджено.", "#4ade80");
          setTimeout(function () { if (window.switchSettingsTab) window.switchSettingsTab("account"); }, 400);
        };
      }
      showSt("Демо-код для " + phone + ": " + code + " (дійсний 10 хв).", "#4ade80");
    };
  }
  new MutationObserver(mount).observe(document.documentElement, { childList: true, subtree: true });
})();