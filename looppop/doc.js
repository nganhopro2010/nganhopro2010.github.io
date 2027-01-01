// Ngôn ngữ cho các trang để đọc: theo #en / #vi (kể cả #vi-8 = mục 8 tiếng Việt), không có thì theo máy. Nạp trong <head> để không nháy.
// Không có JavaScript: cả hai thứ tiếng cùng hiện, mọi link vẫn dùng được.
(function () {
  "use strict";
  var root = document.documentElement, titles = document.title.split(" | ");
  var first = (navigator.languages && navigator.languages[0]) || navigator.language || "en";
  function lang() { var m = /^#(en|vi)\b/.exec(location.hash); return m ? m[1] : root.className || (/^vi/i.test(first) ? "vi" : "en"); }
  function apply() { var l = lang(); root.className = l; root.lang = l; document.title = titles[l === "vi" ? 1 : 0] || titles[0]; }
  apply();

  addEventListener("DOMContentLoaded", function () {
    var langs = { en: document.querySelector(".to-en"), vi: document.querySelector(".to-vi") };
    var wide = matchMedia("(min-width:901px)");
    var tocs = [].slice.call(document.querySelectorAll(".toc"));
    // Mục đang đọc: tô trong mục lục, và nút đổi ngôn ngữ nhảy tới đúng mục đó ở thứ tiếng kia.
    function mark() {
      var l = root.className, now = null;
      document.querySelectorAll(".text section[id^='" + l + "-']").forEach(function (s) { if (s.getBoundingClientRect().top < 160) now = s.id; });
      tocs.forEach(function (t) { t.querySelectorAll("a").forEach(function (a) { a.classList.toggle("now", a.hash === "#" + now); }); });
      var n = now ? now.slice(2) : "";
      langs.en.hash = "en" + n; langs.vi.hash = "vi" + n;
    }
    function fold() { tocs.forEach(function (t) { t.open = wide.matches; }); }
    // Máy tính: mục lục luôn mở. Điện thoại: gập lại, chọn xong thì tự gập.
    tocs.forEach(function (t) {
      t.querySelector("summary").addEventListener("click", function (e) { if (wide.matches) e.preventDefault(); });
      t.addEventListener("click", function (e) { if (e.target.closest("a") && !wide.matches) t.open = false; });
    });
    fold(); mark(); wide.addEventListener("change", fold);
    var busy = false;
    addEventListener("scroll", function () { if (!busy) { busy = true; requestAnimationFrame(function () { busy = false; mark(); }); } }, { passive: true });
    function jump() {
      apply(); mark();
      var id = location.hash.slice(1), to = id.length > 2 && document.getElementById(id);
      if (to) to.scrollIntoView({ behavior: "instant" }); else if (/^(en|vi)$/.test(id)) scrollTo({ top: 0, behavior: "instant" });
    }
    addEventListener("hashchange", jump);
    if (location.hash) jump();

    var copy = document.querySelectorAll("[data-copy]");
    copy.forEach(function (b) {
      if (!navigator.clipboard) { b.hidden = true; return; }
      b.addEventListener("click", function () {
        navigator.clipboard.writeText(b.dataset.copy).then(function () {
          var old = b.textContent; b.textContent = b.dataset.done; setTimeout(function () { b.textContent = old; }, 1800);
        });
      });
    });
  });
})();
