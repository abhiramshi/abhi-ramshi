(function () {
  "use strict";

  // ===== Wedding details (change here if anything changes) =====
  var EVENT_START = new Date("2026-12-20T17:00:00+05:30"); // 5:00 PM India time
  var VENUE = "Thankam River Treat Open Auditorium, West Yakkara, Palakkad, Kerala, India";
  var GALLERY = [
    "photo-01.jpg?v=5",
    "photo-02.jpg?v=5",
    "photo-03.jpg?v=5"
  ];
  var WHATSAPP_NUMBER = "919061336390"; // attendance replies go here (country code, no +)
  var SLIDE_MS = 4500;          // time each photo stays
  var RESUME_AFTER_MS = 7000;   // gallery resumes this long after a guest touches it
  var WISH_COOLDOWN_MS = 60000; // one wish per minute per phone

  var $ = function (id) { return document.getElementById(id); };
  var body = document.body;

  // ===== Music =====
  var audio = $("bgMusic");
  var musicBtn = $("musicBtn");
  var wantMusic = false;

  function setMusicUI(playing) {
    musicBtn.classList.toggle("playing", playing);
    musicBtn.setAttribute("aria-pressed", String(playing));
    musicBtn.setAttribute("aria-label", playing ? "Pause music" : "Play music");
  }
  function playMusic() {
    wantMusic = true;
    var p = audio.play();
    if (p && p.then) {
      p.then(function () { setMusicUI(true); })
       .catch(function () { wantMusic = false; setMusicUI(false); }); // browser blocked it
    } else {
      setMusicUI(true);
    }
  }
  function pauseMusic() {
    wantMusic = false;
    audio.pause();
    setMusicUI(false);
  }
  musicBtn.addEventListener("click", function () {
    if (audio.paused) playMusic(); else pauseMusic();
  });
  // Pause when the guest leaves the tab/app, resume when they come back
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { audio.pause(); setMusicUI(false); }
    else if (wantMusic) { playMusic(); }
  });

  // ===== Smooth scroll helper (consistent on iPhone and Android) =====
  function smoothScrollTo(targetY, duration, done) {
    var startY = window.pageYOffset;
    var diff = targetY - startY;
    var start = null;
    function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function step(ts) {
      if (start === null) start = ts;
      var t = Math.min((ts - start) / duration, 1);
      window.scrollTo(0, startY + diff * ease(t));
      if (t < 1) requestAnimationFrame(step);
      else if (done) done();
    }
    requestAnimationFrame(step);
  }

  // ===== 1. Cover: Open button =====
  $("openBtn").addEventListener("click", function () {
    playMusic(); // allowed now, because the guest tapped
    body.classList.add("opening");
    setTimeout(function () {
      body.classList.remove("locked");
      body.classList.add("opened");
      var target = $("save-date").getBoundingClientRect().top + window.pageYOffset;
      smoothScrollTo(target, 1300, function () {
        // Remove the cover so guests can't scroll back up to it.
        // Shift the scroll by the same amount in the same moment, so nothing visibly jumps.
        var cover = $("cover");
        var h = cover.offsetHeight;
        cover.style.display = "none";
        window.scrollTo(0, Math.max(0, window.pageYOffset - h));
      });
    }, 350);
  });
  // Always start at the cover when the page loads
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  window.scrollTo(0, 0);

  // ===== Reveal sections as they scroll into view =====
  var revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.15 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }

  // ===== 4. Gallery slideshow =====
  (function gallery() {
    var slidesEl = $("slides"), dotsEl = $("dots"), slider = $("slider");
    var slides = [], dots = [], current = 0, timer = null, resumeTimer = null;

    GALLERY.forEach(function (src, i) {
      var s = document.createElement("div");
      s.className = "slide";
      s.setAttribute("role", "group");
      s.setAttribute("aria-label", "Photo " + (i + 1) + " of " + GALLERY.length);
      var img = document.createElement("img");
      img.src = src;
      img.alt = "Abhi and Ramshi, photo " + (i + 1);
      img.loading = i === 0 ? "eager" : "lazy";
      img.draggable = false;
      s.appendChild(img);
      slidesEl.appendChild(s); slides.push(s);

      var d = document.createElement("button");
      d.type = "button";
      d.setAttribute("role", "tab");
      d.setAttribute("aria-label", "Show photo " + (i + 1));
      d.addEventListener("click", function () { goTo(i); userTouched(); });
      dotsEl.appendChild(d); dots.push(d);
    });

    // ----- 3D ring: photos sit on a circle that turns -----
    var n = slides.length, step = 360 / n;
    var pos = 0;          // how far the ring has turned (in photos); keeps counting up
    var anim = null, radius = 0;

    function measure() {
      var w = slider.offsetWidth;
      radius = Math.max(w / 2 / Math.tan(Math.PI / Math.max(n, 3)), w * 0.95);
    }
    function render(p) {
      slides.forEach(function (sl, k) {
        var rel = ((k - p) * step) % 360;          // angle of this photo from the front
        if (rel > 180) rel -= 360;
        if (rel <= -180) rel += 360;
        var r = rel * Math.PI / 180, c = Math.cos(r);
        var x = radius * Math.sin(r);
        var z = radius * (c - 1);                   // front photo at depth 0, others further back
        sl.style.transform = "translate3d(" + x.toFixed(1) + "px,0," + z.toFixed(1) + "px) rotateY(" + (rel * 0.5).toFixed(1) + "deg)";
        sl.style.opacity = (0.25 + 0.75 * (c + 1) / 2).toFixed(3);
        sl.style.zIndex = String(Math.round(c * 100) + 100);
      });
    }
    function go(target) {
      var from = pos, start = null, dur = 1000;
      pos = target;
      current = ((Math.round(pos) % n) + n) % n;
      slides.forEach(function (sl, k) { sl.setAttribute("aria-hidden", String(k !== current)); });
      dots.forEach(function (d, k) { d.setAttribute("aria-selected", String(k === current)); });
      if (anim) cancelAnimationFrame(anim);
      function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
      function frame(ts) {
        if (start === null) start = ts;
        var t = Math.min((ts - start) / dur, 1);
        render(from + (pos - from) * ease(t));
        anim = t < 1 ? requestAnimationFrame(frame) : null;
      }
      anim = requestAnimationFrame(frame);
    }
    function goTo(i) {                               // shortest way round to photo i
      var d = ((i - current) % n + n) % n;
      if (d > n / 2) d -= n;
      go(pos + d);
    }
    window.addEventListener("resize", function () { measure(); render(pos); });

    function play() { stop(); timer = setInterval(function () { go(pos + 1); }, SLIDE_MS); }
    function stop() { clearInterval(timer); timer = null; }
    function userTouched() {
      stop();
      clearTimeout(resumeTimer);
      resumeTimer = setTimeout(play, RESUME_AFTER_MS);
    }

    $("prevBtn").addEventListener("click", function () { go(pos - 1); userTouched(); });
    $("nextBtn").addEventListener("click", function () { go(pos + 1); userTouched(); });

    // Swipe on phones
    var startX = null, startY = null;
    slider.addEventListener("touchstart", function (e) {
      startX = e.touches[0].clientX; startY = e.touches[0].clientY; userTouched();
    }, { passive: true });
    slider.addEventListener("touchend", function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      var dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(pos + (dx < 0 ? 1 : -1));
      startX = null;
    });
    // Keyboard arrows
    slider.tabIndex = 0;
    slider.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { go(pos - 1); userTouched(); }
      if (e.key === "ArrowRight") { go(pos + 1); userTouched(); }
    });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop(); else play();
    });

    measure();
    go(0);
    play();
  })();

  // ===== 5. Countdown =====
  (function countdown() {
    var els = {};
    document.querySelectorAll("#countdown [data-unit]").forEach(function (el) { els[el.dataset.unit] = el; });
    function tick() {
      var diff = Math.max(0, EVENT_START.getTime() - Date.now());
      var s = Math.floor(diff / 1000);
      els.days.textContent = Math.floor(s / 86400);
      els.hours.textContent = String(Math.floor((s % 86400) / 3600)).padStart(2, "0");
      els.minutes.textContent = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
      els.seconds.textContent = String(s % 60).padStart(2, "0");
      if (diff === 0) clearInterval(t);
    }
    tick();
    var t = setInterval(tick, 1000);
  })();

  // ===== Calendar: December 2026 =====
  (function calendar() {
    var grid = $("calGrid");
    ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].forEach(function (d) {
      var el = document.createElement("span"); el.className = "dow"; el.textContent = d; grid.appendChild(el);
    });
    var firstDay = new Date(2026, 11, 1).getDay(); // 2 = Tuesday
    var daysInMonth = new Date(2026, 12, 0).getDate(); // 31
    for (var i = 0; i < firstDay; i++) grid.appendChild(document.createElement("span"));
    for (var d = 1; d <= daysInMonth; d++) {
      var el = document.createElement("span");
      el.textContent = d;
      if (d === 20) { el.className = "wedding"; el.setAttribute("aria-label", "20 December, reception day"); }
      grid.appendChild(el);
    }
  })();

  // ===== Add to Calendar (Google Calendar, works on any phone) =====
  (function addToCalendar() {
    var fmt = function (d) { return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); };
    var end = new Date(EVENT_START.getTime() + 5 * 3600 * 1000);
    var url = "https://calendar.google.com/calendar/render?action=TEMPLATE" +
      "&text=" + encodeURIComponent("Wedding Reception of Abhilash & Ramsheena") +
      "&dates=" + fmt(EVENT_START) + "/" + fmt(end) +
      "&details=" + encodeURIComponent("You are warmly invited to the wedding reception of Abhilash U & Ramsheena A R.") +
      "&location=" + encodeURIComponent(VENUE);
    $("addCalendar").href = url;
  })();

  // ===== 6. Map =====
  (function map() {
    var q = encodeURIComponent(VENUE);
    $("mapFrame").src = "https://maps.google.com/maps?q=" + q + "&z=15&output=embed";
    $("openMaps").href = "https://www.google.com/maps/search/?api=1&query=" + q;
    $("getDirections").href = "https://www.google.com/maps/dir/?api=1&destination=" + q;
  })();

  // ===== Supabase connection =====
  // The database library is downloaded in the background, so the Open button,
  // music and gallery never wait for it.
  var cfg = window.WEDDING_CONFIG || {};
  var db = null;
  var dbReady = new Promise(function (resolve) {
    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_KEY) { resolve(null); return; }
    var sc = document.createElement("script");
    sc.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
    sc.async = true;
    sc.onload = function () {
      db = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false }
      });
      resolve(db);
    };
    sc.onerror = function () { resolve(null); };
    document.head.appendChild(sc);
  });

  function hasLink(text) { return /(https?:\/\/|www\.)/i.test(text); }
  function showMsg(el, text, ok) {
    el.textContent = text;
    el.className = "form-msg " + (ok ? "ok" : "err");
  }

  // ===== 7. Guestbook =====
  (function guestbook() {
    var form = $("wishForm"), nameEl = $("wishName"), msgEl = $("wishMessage");
    var submit = $("wishSubmit"), status = $("wishMsg"), list = $("wishList"), counter = $("charCount");
    var PAGE = 20, loaded = 0, moreBtn = null;

    msgEl.addEventListener("input", function () { counter.textContent = msgEl.value.length + " / 500"; });

    function timeAgo(iso) {
      var s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
      if (s < 60) return "just now";
      if (s < 3600) return Math.floor(s / 60) + " min ago";
      if (s < 86400) return Math.floor(s / 3600) + " hr ago";
      return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
    }

    // textContent is used everywhere, so nobody can inject code through a wish
    function wishCard(w) {
      var card = document.createElement("article"); card.className = "wish";
      var head = document.createElement("div"); head.className = "wish-head";
      var n = document.createElement("span"); n.className = "wish-name"; n.textContent = w.name;
      var t = document.createElement("time"); t.className = "wish-time"; t.dateTime = w.created_at; t.textContent = timeAgo(w.created_at);
      var p = document.createElement("p"); p.className = "wish-text"; p.textContent = w.message;
      head.appendChild(n); head.appendChild(t); card.appendChild(head); card.appendChild(p);
      return card;
    }

    function setEmpty(text) {
      list.innerHTML = "";
      var p = document.createElement("p"); p.className = "wishes-empty"; p.textContent = text;
      list.appendChild(p);
    }

    function loadWishes(append) {
      if (!db) { setEmpty("The guestbook is not connected yet."); return; }
      var from = append ? loaded : 0;
      db.from("wishes").select("id, name, message, created_at")
        .order("created_at", { ascending: false })
        .range(from, from + PAGE - 1)
        .then(function (res) {
          if (res.error) { console.error(res.error); setEmpty("Could not load wishes. Please refresh the page."); return; }
          if (!append) { list.innerHTML = ""; loaded = 0; }
          if (moreBtn) { moreBtn.remove(); moreBtn = null; }
          if (!append && res.data.length === 0) { setEmpty("Be the first to send your wishes ♡"); return; }
          res.data.forEach(function (w) { list.appendChild(wishCard(w)); });
          loaded += res.data.length;
          if (res.data.length === PAGE) {
            moreBtn = document.createElement("button");
            moreBtn.type = "button"; moreBtn.className = "btn btn-outline load-more"; moreBtn.textContent = "Show more wishes";
            moreBtn.addEventListener("click", function () { loadWishes(true); });
            list.appendChild(moreBtn);
          }
        });
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = nameEl.value.trim().replace(/\s+/g, " ");
      var message = msgEl.value.trim();

      if (form.website.value) { showMsg(status, "Thank you for your wishes!", true); form.reset(); return; } // spam bot
      if (!name) { showMsg(status, "Please enter your name.", false); nameEl.focus(); return; }
      if (message.length < 2) { showMsg(status, "Please write your wishes.", false); msgEl.focus(); return; }
      if (name.length > 60 || message.length > 500) { showMsg(status, "Your message is too long.", false); return; }
      if (hasLink(name) || hasLink(message)) { showMsg(status, "Please remove website links from your message.", false); return; }

      var last = Number(localStorage.getItem("lastWishAt") || 0);
      var wait = WISH_COOLDOWN_MS - (Date.now() - last);
      if (wait > 0) { showMsg(status, "Please wait " + Math.ceil(wait / 1000) + " seconds before sending another wish.", false); return; }
      submit.disabled = true; submit.textContent = "Sending…"; showMsg(status, "", true);
      dbReady.then(function () {
        if (!db) return { error: "not connected" };
        return db.from("wishes").insert({ name: name, message: message })
          .select("id, name, message, created_at").single();
      }).then(function (res) {
          submit.disabled = false; submit.textContent = "Send Wishes";
          if (res.error) {
            console.error(res.error);
            showMsg(status, "Sorry, your wish could not be sent. Please try again.", false);
            return;
          }
          try { localStorage.setItem("lastWishAt", String(Date.now())); } catch (_) {}
          form.reset(); counter.textContent = "0 / 500";
          showMsg(status, "Thank you! Your wishes have been sent ♡", true);
          var empty = list.querySelector(".wishes-empty"); if (empty) empty.remove();
          list.insertBefore(wishCard(res.data), list.firstChild);
          loaded += 1;
        });
    });

    dbReady.then(function () { loadWishes(false); });
  })();

  // ===== Confirm Attendance =====
  (function rsvp() {
    var dialog = $("rsvpDialog"), form = $("rsvpForm"), status = $("rsvpMsg");
    var submit = $("rsvpSubmit"), waBtn = $("rsvpWhatsApp");

    function resetDialog() {
      status.textContent = "";
      submit.hidden = false; submit.disabled = false;
      waBtn.hidden = true;
    }
    $("rsvpOpen").addEventListener("click", function () {
      resetDialog();
      if (dialog.showModal) dialog.showModal(); else dialog.setAttribute("open", "");
    });
    $("rsvpCancel").addEventListener("click", function () { dialog.close ? dialog.close() : dialog.removeAttribute("open"); });

    // After confirming, the guest taps "Send on WhatsApp" to send a ready-made message.
    // (Opened by the guest's own tap, so phones never block it.)
    function showWhatsApp(name, attending, guests) {
      var text = attending
        ? "Hi! This is " + name + ". I'll be attending Abhi & Ramshi's wedding reception on 20 December" +
          (guests > 1 ? " with " + guests + " people (including me)." : ".")
        : "Hi! This is " + name + ". Sorry, I won't be able to attend Abhi & Ramshi's wedding reception on 20 December. Wishing you both a wonderful day!";
      waBtn.href = "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(text);
      submit.hidden = true;
      waBtn.hidden = false;
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = $("rsvpName").value.trim().replace(/\s+/g, " ");
      var attending = form.querySelector("input[name=attending]:checked").value === "yes";
      var guests = attending ? Number($("rsvpGuests").value) : 0;
      if (!name) { showMsg(status, "Please enter your name.", false); return; }
      if (name.length > 60 || hasLink(name)) { showMsg(status, "Please enter a valid name.", false); return; }

      submit.disabled = true;
      dbReady.then(function () {
        if (!db) return { error: "not connected" };
        return db.from("rsvps").insert({ name: name, attending: attending, guests: Math.max(guests, 1) });
      }).then(function (res) {
        if (res && res.error) console.error(res.error);
        // Even if saving failed, the WhatsApp message still gets the reply to the couple.
        showMsg(status, "Almost done! Tap below to send your reply on WhatsApp.", true);
        showWhatsApp(name, attending, guests);
      });
    });
  })();
})();
