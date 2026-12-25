(function () {
  function cleanDuplicates() {
    document.querySelectorAll("button, div, span").forEach(function (el) {
      if (el.id === "v25JumpDown" || el.children.length > 1) return;
      const t = (el.textContent || "").trim();
      if (t.indexOf("До останніх") !== -1 || (t.indexOf("До нових") !== -1 && el.id !== "v25JumpDown")) {
        el.classList.add("v26-dup-hidden");
      }
    });
    const seenTitles = {};
    document.querySelectorAll(".main-area > .top-bar button").forEach(function (btn) {
      const key = (btn.getAttribute("title") || "").trim().toLowerCase();
      if (!key) return;
      if (seenTitles[key]) btn.classList.add("v26-dup-hidden");
      else seenTitles[key] = true;
    });
  }
  window.addEventListener("DOMContentLoaded", function () {
    cleanDuplicates();
    const chat = document.getElementById("chatScreen");
    if (chat) {
      new MutationObserver(cleanDuplicates).observe(chat, { childList: true });
    }
  });
})();