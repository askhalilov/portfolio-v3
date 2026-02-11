/*
  Askar Khalilov — Animated portfolio (patched)
  - Manual theme toggle (dark / light blue-white)
  - Accordion carousel in highlight section (auto-cycling)
  - Scroll reveal animations (lightweight)
  - Email chooser + phone copy toast
  Libraries via CDN: GSAP + ScrollTrigger + Lenis
  Data: window.__PROJECTS__ (from ./data/projects.js)
*/

(() => {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  const coarsePointer = window.matchMedia("(pointer: coarse)").matches;

  // Lightweight guard for weaker devices (reduces constant animation load).
  // (deviceMemory is not supported everywhere; we treat missing values as "not low power".)
  const lowPower = (
    (typeof navigator !== "undefined" && typeof navigator.hardwareConcurrency === "number" && navigator.hardwareConcurrency <= 4) ||
    (typeof navigator !== "undefined" && typeof navigator.deviceMemory === "number" && navigator.deviceMemory <= 4)
  );

  if (lowPower) document.documentElement.classList.add('lowPower');

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));

  const state = {
    projects: [],
    cat: "all",
    q: "",
    visible: 12,
    active: null,
    activeIdx: 0,
    featuredTimer: null,
  };

  const CAT_LABEL = {
    ads: "Лендинги для Google Ads",
    custom: "Сайты на заказ",
    crm: "Скрипты / CRM",
    pet: "Pet‑проекты",
  };

  /* ---------------- Theme ---------------- */
  function applyTheme(theme) {
    const t = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", t);
    localStorage.setItem("theme", t);

    // update icon + meta theme-color
    const icon = $("#themeToggle .btn__icon") || $(".js-theme .btn__icon");
    if (icon) icon.textContent = (t === "light") ? "☾" : "☼";

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", t === "light" ? "#f7f7fb" : "#07070a");
  }

  function initTheme() {
    const saved = localStorage.getItem("theme");
    applyTheme(saved || "light");

    $$(".js-theme").forEach((btn) => {
      btn.addEventListener("click", () => {
        const current = document.documentElement.getAttribute("data-theme") || "dark";
        applyTheme(current === "dark" ? "light" : "dark");
      });
    });
  }

  /* ---------------- Toast ---------------- */
  let toastTimer = null;
  function showToast(text) {
    const t = $("#toast");
    if (!t) return;
    t.textContent = text;
    t.classList.add("is-show");
    t.setAttribute("aria-hidden", "false");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      t.classList.remove("is-show");
      t.setAttribute("aria-hidden", "true");
    }, 1600);
  }

  async function copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {
      // Fallback
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        return true;
      } catch (_) {
        return false;
      }
    }
  }

  /* ---------------- Email chooser ---------------- */
  function setEmailSheet(email) {
    const sheet = $("#emailSheet");
    if (!sheet) return;

    const safe = encodeURIComponent(email);
    $("#sheetEmail") && ($("#sheetEmail").textContent = email);

    const mailto = `mailto:${email}`;
    const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${safe}`;
    const outlook = `https://outlook.live.com/mail/0/deeplink/compose?to=${safe}`;
    const mailru = `https://e.mail.ru/compose/?to=${safe}`;

    const aMailto = $("#sheetMailto");
    const aGmail = $("#sheetGmail");
    const aOutlook = $("#sheetOutlook");
    const aMailru = $("#sheetMailru");

    if (aMailto) aMailto.setAttribute("href", mailto);
    if (aGmail) aGmail.setAttribute("href", gmail);
    if (aOutlook) aOutlook.setAttribute("href", outlook);
    if (aMailru) aMailru.setAttribute("href", mailru);

    const copyBtn = $("#sheetCopy");
    if (copyBtn) {
      copyBtn.onclick = async () => {
        const ok = await copyToClipboard(email);
        showToast(ok ? "Email скопирован" : "Не удалось скопировать");
      };
    }
  }

  function openEmailSheet(email) {
    const sheet = $("#emailSheet");
    if (!sheet) return;
    setEmailSheet(email);
    sheet.classList.add("is-open");
    sheet.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeEmailSheet() {
    const sheet = $("#emailSheet");
    if (!sheet) return;
    sheet.classList.remove("is-open");
    sheet.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function initEmail() {
    $$(".js-email").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        const email = btn.getAttribute("data-email") || "luntickov89@gmail.com";
        openEmailSheet(email);
      });
    });

    // close handlers
    $$("[data-sheet-close]").forEach((el) => el.addEventListener("click", closeEmailSheet));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && $("#emailSheet")?.classList.contains("is-open")) closeEmailSheet();
    });
  }

  /* ---------------- Phone copy ---------------- */
  function initPhone() {
    $$(".js-phone").forEach((el) => {
      el.addEventListener("click", async () => {
        const phone = (el.getAttribute("data-phone") || "+79174476510").trim();

        // Mobile: call
        if (coarsePointer) {
          window.location.href = `tel:${phone}`;
          return;
        }

        // Desktop: copy
        const ok = await copyToClipboard(phone);
        showToast(ok ? "Номер телефона скопирован" : "Не удалось скопировать номер");
      });
    });
  }


  /* ---------------- Ticker (marquee) ---------------- */
  function initTicker() {
    // Mobile / low-power: keep ticker static to avoid constant compositor work.
    // (Ticker is purely decorative; on touch it can contribute to jank.)
    if (coarsePointer || lowPower || prefersReduced) return;

    $$(".ticker").forEach((ticker) => {
      const track = ticker.querySelector(".ticker__track");
      const item = track?.querySelector(".ticker__item");
      if (!track || !item) return;

      // ensure at least 2 items
      if (track.children.length < 2) track.appendChild(item.cloneNode(true));

      // step = width of one item (includes padding-right in CSS)
      const step = Math.ceil(item.getBoundingClientRect().width || item.offsetWidth || 0);
      if (!step) return;

      // clone enough to cover viewport + one step (avoid gaps on wide screens)
      const target = Math.max(window.innerWidth, ticker.clientWidth || 0) + step;
      let guard = 0;
      while (track.scrollWidth < target && guard < 12) {
        track.appendChild(item.cloneNode(true));
        guard++;
      }

      track.style.setProperty("--ticker-shift", `${step}px`);
      // speed ~90px/s
      const duration = Math.max(14, Math.round(step / 90));
      track.style.setProperty("--ticker-duration", `${duration}s`);
    });

    // re-measure on resize (cheap)
    window.addEventListener("resize", () => {
      const tickers = $$(".ticker");
      if (!tickers.length) return;
      tickers.forEach((ticker) => {
        const track = ticker.querySelector(".ticker__track");
        const item = track?.querySelector(".ticker__item");
        if (!track || !item) return;
        const step = Math.ceil(item.getBoundingClientRect().width || item.offsetWidth || 0);
        if (!step) return;
        track.style.setProperty("--ticker-shift", `${step}px`);
        const duration = Math.max(14, Math.round(step / 90));
        track.style.setProperty("--ticker-duration", `${duration}s`);
      });
    }, { passive: true });
  }


      /* ---------------- Loader ---------------- */
  function initLoader() {
    const loader = $("#loader");
    const fill = $("#loaderFill");
    if (!loader || !fill) return null;

    const minMs = prefersReduced ? 520 : 2200;   // pleasant, not too fast
    const maxMs = prefersReduced ? 1100 : 5200;   // hard safety cap
    const finishMs = prefersReduced ? 320 : 780; // glide to 100%

    const ease = (t) => 1 - Math.pow(1 - t, 3);

    const start = performance.now();
    let p = 0;
    let done = false;
    let doneAt = 0;

    // Override CSS default.
    fill.style.width = "0%";

    const finish = () => {
      if (done) return;
      done = true;
      doneAt = performance.now();
    };

    const tick = (now) => {
      const elapsed = now - start;

      if (!done) {
        // 0% → 86% smoothly within minMs.
        const t1 = Math.min(1, elapsed / minMs);
        const base = ease(t1) * 0.86;

        // Slow creep to ~94% while boot finishes.
        const creep = Math.min(0.08, Math.max(0, (elapsed - minMs) / 2800) * 0.08);
        p = Math.max(p, Math.min(0.94, base + creep));

        // Never stall forever.
        if (elapsed >= maxMs) finish();
      } else {
        const t2 = Math.min(1, (now - doneAt) / finishMs);
        p = Math.max(p, 0.94 + ease(t2) * 0.06);

        if (t2 >= 1) {
          fill.style.width = "100%";
          loader.classList.add("is-done");
          setTimeout(() => loader.remove(), 700);
          return;
        }
      }

      fill.style.width = `${Math.round(p * 100)}%`;
      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
    return finish;
  }

  /* ---------------- Cursor ---------------- */
  function initCursor() {
    if (!finePointer || prefersReduced || lowPower) return;

    const cursor = $("#cursor");
    const dot = $("#cursorDot");
    const label = $("#cursorLabel");
    if (!cursor || !dot) return;

    let mx = innerWidth / 2, my = innerHeight / 2;
    let x = mx, y = my, dx = mx, dy = my;

    const setLabel = (txt) => { if (label) label.textContent = txt || ""; };

    window.addEventListener("mousemove", (e) => {
      mx = e.clientX; my = e.clientY;
    }, { passive: true });

    window.addEventListener("mousedown", () => cursor.classList.add("is-down"));
    window.addEventListener("mouseup", () => cursor.classList.remove("is-down"));

    function bindHover() {
      const hoverables = $$('[data-cursor], a, button, .projectCard, .workCard');
      hoverables.forEach((el) => {
        // Prevent duplicate listeners on re-render (grid / featured rebind).
        if (el.dataset && el.dataset.cursorBound === "1") return;
        if (el.dataset) el.dataset.cursorBound = "1";
        el.addEventListener("mouseenter", () => {
          cursor.classList.add("is-hover");
          const t = el.getAttribute("data-cursor");
          if (t) setLabel(t);
        });
        el.addEventListener("mouseleave", () => {
          cursor.classList.remove("is-hover");
          setLabel("VIEW");
        });
      });
    }

    bindHover();
    document.addEventListener("cursor:rebind", bindHover);

    (function loop() {
      x += (mx - x) * 0.13;
      y += (my - y) * 0.13;
      dx += (mx - dx) * 0.35;
      dy += (my - dy) * 0.35;
      cursor.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      dot.style.transform = `translate(${dx}px, ${dy}px) translate(-50%, -50%)`;
      requestAnimationFrame(loop);
    })();
  }

  /* ---------------- 3D tilt hover (wow) ---------------- */
  function bindTilt(){
    if (prefersReduced || lowPower) return;
    const mq = window.matchMedia && window.matchMedia('(hover:hover) and (pointer:fine)');
    if (!mq || !mq.matches) return;

    const els = document.querySelectorAll('.projectCard, .workCard');
    els.forEach((el) => {
      if (el.dataset && el.dataset.tiltBound === '1') return;
      if (el.dataset) el.dataset.tiltBound = '1';
      el.classList.add('is-tilt');

      let raf = 0;
      let lastX = 0, lastY = 0;
      const max = 7.5;

      const update = () => {
        raf = 0;
        const rect = el.getBoundingClientRect();
        const px = (lastX - rect.left) / Math.max(1, rect.width);
        const py = (lastY - rect.top) / Math.max(1, rect.height);
        const rx = (0.5 - py) * max;
        const ry = (px - 0.5) * max;
        el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
        el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
      };

      el.addEventListener('pointermove', (e) => {
        lastX = e.clientX;
        lastY = e.clientY;
        if (!raf) raf = requestAnimationFrame(update);
      }, { passive: true });

      el.addEventListener('pointerleave', () => {
        el.style.setProperty('--rx', '0deg');
        el.style.setProperty('--ry', '0deg');
      }, { passive: true });
    });
  }

  /* ---------------- Split text ---------------- */
  function splitText(el) {
    if (!el || el.classList.contains("split")) return;
    const mode = el.getAttribute("data-split");
    if (!mode) return;

    const text = el.textContent || "";
    // Avoid building huge DOM fragments on long paragraphs.
    if (text.length > 120 || lowPower) return;
    el.textContent = "";
    const frag = document.createDocumentFragment();
    for (const ch of text) {
      const span = document.createElement("span");
      span.className = "split__ch";
      span.textContent = ch === " " ? "\u00A0" : ch;
      frag.appendChild(span);
    }
    el.classList.add("split");
    el.appendChild(frag);
  }

  /* ---------------- Blob morph (wave color handled in CSS vars) ---------------- */
  function initBlob() {
    const path = $("#blobPath");
    if (!path || prefersReduced || lowPower || coarsePointer) return;

    // Match the SVG viewBox used in HTML: 0 0 200 200
    const w = 200, h = 200;
    const cx = w / 2, cy = h / 2;
    const points = 12;
    const baseR = 72;

    const n = (t) => Math.sin(t) * 0.5 + Math.sin(t * 0.7) * 0.3 + Math.sin(t * 1.3) * 0.2;
    let t = 0;

    function makePath(time, sk) {
      const k = 1 + sk * 0.22;
      const r = baseR * k;
      const pts = [];
      for (let i = 0; i < points; i++) {
        const a = (Math.PI * 2 * i) / points;
        const wobble = n(time * 0.9 + i * 1.7) * 28 + n(time * 1.6 + i * 0.8) * 18;
        const rr = r + wobble;
        pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
      }

      const closed = (i) => pts[(i + pts.length) % pts.length];
      let d = "";
      for (let i = 0; i < pts.length; i++) {
        const p0 = closed(i - 1), p1 = closed(i), p2 = closed(i + 1), p3 = closed(i + 2);
        const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
        const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
        const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
        const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
        if (i === 0) d += `M ${p1[0].toFixed(2)} ${p1[1].toFixed(2)} `;
        d += `C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2[0].toFixed(2)} ${p2[1].toFixed(2)} `;
      }
      return d + "Z";
    }

    let running = true;
    let inView = true;
    let lastTs = 0;

    // Pause when hero is out of view (big perf win on scroll).
    const hero = document.querySelector("#hero") || document.querySelector(".hero");
    if (hero && "IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        inView = !!entries[0]?.isIntersecting;
      }, { rootMargin: "250px 0px" });
      io.observe(hero);
    }
    document.addEventListener("visibilitychange", () => {
      running = !document.hidden;
    });

    (function loop(ts) {
      // Throttle updates (~30fps on normal devices, ~12fps on low power devices)
      const minDelta = lowPower ? 80 : 33;
      if (running && inView && (ts - lastTs) > minDelta) {
        lastTs = ts;
        t += 0.012;
        const scroll = window.scrollY || 0;
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const sk = Math.min(1, scroll / max);
        path.setAttribute("d", makePath(t, sk));
      }
      requestAnimationFrame(loop);
    })(0);
  }

  
/* ---------------- Smooth scroll (Lenis) ---------------- */
  function initSmoothScroll() {
    // Keep scrolling light and predictable:
    // - Never enable Lenis on touch devices (it can feel heavy and may cause edge-case bugs).
    // - Respect reduced motion and low-power devices.
    if (coarsePointer) return null;
    if (prefersReduced || lowPower || !window.Lenis) return null;
    if (state.__lenis) return state.__lenis;

    // Lenis tuning: keep it LIGHT.
    // - Higher lerp => less inertia (feels closer to native scroll)
    // - Higher wheelMultiplier => less "heavy" scrolling
    const lenis = new window.Lenis({
      lerp: 0.42,
      smoothWheel: true,
      smoothTouch: false,
      wheelMultiplier: 1.65,
      normalizeWheel: false,
    });

    // Drive Lenis with its own RAF loop (keeps the page smooth even if GSAP loads late or fails).
    let rafId = 0;
    const raf = (time) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);
    // Honey drift is handled via CSS animation for better performance.

    state.__lenis = lenis;
    state.__lenisRafId = rafId;

    // Let other modules hook into Lenis scroll updates (extra robustness).
    try {
      document.dispatchEvent(new CustomEvent('lenis:ready', { detail: { lenis } }));
    } catch (_) {}

    return lenis;
  }

  /* ---------------- Section reveals (replay on enter / enterBack) ---------------- */
  function decorateRevealDirections(){
    // Make section headers feel like two columns meeting in the center.
    document.querySelectorAll('.section__head, .hscroll__head, .impactHead').forEach((head) => {
      const title = head.querySelector('h1, h2, h3, .h2, .h3');
      const note = head.querySelector('.sectionNote');
      if (title && !title.hasAttribute('data-reveal')) title.setAttribute('data-reveal', 'left');
      if (note && !note.hasAttribute('data-reveal')) note.setAttribute('data-reveal', 'right');
      if (note && !note.hasAttribute('data-reveal-fx')) note.setAttribute('data-reveal-fx', 'fade');
    });
  }

  function initReveals() {
    // Reveal only explicit blocks ("data-reveal") to avoid hiding whole tall sections.
    const items = [
      ...$$('[data-reveal]'),
    ];
    if (!items.length) return;

    // Mark and set default state via CSS (.reveal)
    items.forEach((el) => {
      el.classList.add('reveal');
      const v = el.getAttribute('data-reveal');
      if (v === null || v === '') el.setAttribute('data-reveal', 'up');
    });

    const show = (el) => {
      if (!el) return;
      el.classList.add('is-in');
      // Mark as seen so we only allow cyclical hiding after the first successful reveal.
      if (el.dataset) el.dataset.revealSeen = '1';
    };

    const hide = (el) => {
      if (!el) return;
      if (el.dataset && el.dataset.revealSeen !== '1') return;
      el.classList.remove('is-in');
    };

    // If IO isn't available, just show everything.
    if (!('IntersectionObserver' in window)) {
      items.forEach(show);
      return;
    }

    // Cyclical reveal: scrolling down shows blocks; scrolling up hides them again
    // when they leave the viewport (so the effect replays on the next pass).
    let lastY = window.scrollY || 0;
    const getDirUp = () => {
      const y = window.scrollY || 0;
      const up = y < lastY;
      lastY = y;
      return up;
    };

    const io = new IntersectionObserver((entries) => {
      const dirUp = getDirUp();
      const vh = window.innerHeight || 0;

      for (const e of entries) {
        const r = e.boundingClientRect;

        if (e.isIntersecting || e.intersectionRatio > 0) {
          show(e.target);
          continue;
        }

        // Cyclical behavior:
        // - scrolling down: hide once the element is well ABOVE the viewport (so it can replay later)
        // - scrolling up: hide once the element is well BELOW the viewport
        if (!dirUp) {
          if (r.bottom <= -Math.max(16, vh * 0.06)) hide(e.target);
        } else {
          if (r.top >= vh + Math.max(16, vh * 0.06)) hide(e.target);
        }
      }
    }, {
      threshold: [0, 0.001, 0.01, 0.06],
      // Trigger slightly earlier so headers (Impact/Certificates) never "miss" the first pass.
      rootMargin: '0px 0px -6% 0px',
    });

    items.forEach((el) => io.observe(el));

    // Fallback: if fast scroll / layout shifts happen, force-show anything already in viewport.
    let rafId = 0;
    const check = () => {
      rafId = 0;
      const dirUp = getDirUp();
      const vh = window.innerHeight || 0;
      for (const el of items) {
        // Show anything in view
        if (!el.classList.contains('is-in')) {
          const r = el.getBoundingClientRect();
          if (r.top < vh * 0.92 && r.bottom > 0) show(el);
        }

        // Hide on scroll-up if it went below the viewport
        // (keeps the reveal cyclical and avoids rare IO misses.)
        // We only hide if it is far below the viewport (so we don't flicker).
        if (el.classList.contains('is-in')) {
          const r2 = el.getBoundingClientRect();
          if (!dirUp) {
            if (r2.bottom <= -Math.max(16, vh * 0.06)) hide(el);
          } else {
            if (r2.top >= vh + Math.max(16, vh * 0.06)) hide(el);
          }
        }
      }
    };
    const schedule = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(check);
    };

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('touchmove', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('load', schedule);

    // If Lenis is enabled later, also hook into its scroll ticks (reduces rare missed reveals).
    document.addEventListener('lenis:ready', (ev) => {
      try {
        const lenis = ev?.detail?.lenis;
        if (lenis && typeof lenis.on === 'function') {
          lenis.on('scroll', schedule);
          schedule();
        }
      } catch (_) {}
    }, { once: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(schedule).catch(() => {});
    }
    // Extra nudges: handle late image/FOIT layout shifts & very fast scroll.
    schedule();
    setTimeout(schedule, 250);
    setTimeout(schedule, 900);
  }

/* ---------------- Animations (GSAP) ---------------- */

  function initAnimations(lenis) {
    if (!window.gsap || !window.ScrollTrigger) return;

    const gsap = window.gsap;
    const ScrollTrigger = window.ScrollTrigger;
    gsap.registerPlugin(ScrollTrigger);

    if (lenis) {
      // Sync ScrollTrigger updates to Lenis scroll events.
      // Keep Lenis' own RAF loop (lighter feel and fewer "heavy" interactions).
      lenis.on("scroll", ScrollTrigger.update);
      ScrollTrigger.refresh();
    }

    // Split texts (avoid huge DOM on long strings)
    $$('[data-split]').forEach((el) => {
      const txt = (el?.textContent || "").trim();
      if (txt.length && txt.length <= 80) splitText(el);
    });

    // Hero intro
    gsap.fromTo('.hero__kicker', { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, ease: "power3.out", delay: 0.2 });
    const titleChars = $$('.hero__title .split__ch');
    if (titleChars.length) {
      gsap.fromTo(titleChars, { yPercent: 60, opacity: 0 }, {
        yPercent: 0,
        opacity: 1,
        duration: 0.8,
        ease: "power3.out",
        stagger: 0.012,
        delay: 0.25,
      });
    }
    // Reveal blocks are handled via IntersectionObserver (initReveals)

    // Stagger cards in grids (light)
    $$('.grid').forEach((grid) => {
      const cards = $$('.projectCard', grid);
      if (!cards.length) return;
      gsap.fromTo(cards, { y: 20, opacity: 0 }, {
        y: 0,
        opacity: 1,
        duration: 0.65,
        ease: "power3.out",
        stagger: 0.04,
        scrollTrigger: { trigger: grid, start: "top 82%" },
      });
    });

    // Stagger logos / impact / awards (buzzworthy-style sections)
    $$(".logoGrid").forEach((grid) => {
      const items = $$(".logo", grid);
      if (!items.length) return;
      gsap.fromTo(items, { y: 18, opacity: 0 }, {
        y: 0, opacity: 1, duration: 0.55, ease: "power3.out", stagger: 0.05,
        scrollTrigger: { trigger: grid, start: "top 82%" },
      });
    });

    $$(".impactGrid").forEach((grid) => {
      const items = $$(".impactCard", grid);
      if (!items.length) return;
      gsap.fromTo(items, { y: 22, opacity: 0 }, {
        y: 0, opacity: 1, duration: 0.6, ease: "power3.out", stagger: 0.06,
        scrollTrigger: { trigger: grid, start: "top 82%" },
      });
    });

    $$(".awards").forEach((grid) => {
      const items = $$(".awardCard", grid);
      if (!items.length) return;
      gsap.fromTo(items, { y: 22, opacity: 0 }, {
        y: 0, opacity: 1, duration: 0.6, ease: "power3.out", stagger: 0.06,
        scrollTrigger: { trigger: grid, start: "top 82%" },
      });
    });

    // Subtle motion for ATTITUDE background words (very light)
    const att = $("#attitude");
    if (att && !prefersReduced) {
      const words = $$(".attitude__word", att);
      if (words.length) {
        words.forEach((w, i) => {
          gsap.to(w, {
            xPercent: i % 2 ? 4 : -4,
            duration: 6 + i * 1.5,
            ease: "sine.inOut",
            yoyo: true,
            repeat: -1,
          });
        });
      }
    }
  }

  /* ---------------- Data ---------------- */
  function getProjects() {
    const raw = window.__PROJECTS__;
    if (Array.isArray(raw)) return raw;
    if (raw && Array.isArray(raw.projects)) return raw.projects;
    return [];
  }

  function normalizeProject(p, idx) {
    const id = p.id || `p${idx + 1}`;
    const images = Array.isArray(p.images) ? p.images : (p.image ? [p.image] : []);
    return {
      id,
      title: p.title || `Проект ${idx + 1}`,
      category: p.category || "ads",
      client: p.client || "",
      year: p.year || "",
      description: p.description || "",
      stack: Array.isArray(p.stack) ? p.stack : [],
      tags: Array.isArray(p.tags) ? p.tags : [],
      url: p.url || "",
      repo: p.repo || "",
      images,
    };
  }

  function escapeHtml(str) {
    return String(str || "").replace(/[&<>"']/g, (m) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[m]));
  }

  function filteredProjects() {
    const q = state.q.trim().toLowerCase();
    return state.projects.filter((p) => {
      if (state.cat !== "all" && p.category !== state.cat) return false;
      if (!q) return true;
      const hay = [p.title, p.client, p.description, ...(p.stack || []), ...(p.tags || [])].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }

  /* ---------------- Portfolio (grid) ---------------- */
  function catChip(cat) {
    const label = CAT_LABEL[cat] || cat;
    return `<span class="chip">${escapeHtml(label)}</span>`;
  }

  function buildProof(p){
    // Small credibility line (no hard numbers in NDA cases)
    const cat = p.category || 'ads';
    const map = {
      ads: ['role: frontend', 'focus: performance', 'result: clear CTA'],
      custom: ['role: frontend', 'focus: integrations', 'result: support/updates'],
      crm: ['role: automation', 'focus: monitoring', 'result: less routine'],
      pet: ['role: pet', 'focus: experiments', 'result: learnings'],
    };
    const chips = (map[cat] || map.ads).slice(0,3)
      .map(t => `<span class="proofChip">${escapeHtml(t)}</span>`)
      .join('');
    return `<div class="projectCard__proof">${chips}</div>`;
  }

  function renderGrid() {
    const grid = $("#grid");
    const more = $("#more");
    if (!grid) return;

    const items = filteredProjects();
    const slice = items.slice(0, state.visible);

    grid.innerHTML = "";

    if (!slice.length) {
      grid.innerHTML = `<div class="panel" style="grid-column:1/-1">
        <b>Ничего не найдено</b>
        <p class="muted" style="margin:8px 0 0">Попробуй другую категорию или запрос.</p>
      </div>`;
    } else {
      for (const p of slice) {
        const img = p.images[0] || "./assets/projects/ads-001-1.png";
        const stack = (p.stack || []).slice(0, 4).map(s => `<span class="chip chip--soft">${escapeHtml(s)}</span>`).join("");
        const meta = [p.client, p.year].filter(Boolean).join(" • ") || "";

        const card = document.createElement("article");
        card.className = "projectCard";
        card.tabIndex = 0;
        card.setAttribute("role", "button");
        card.dataset.id = p.id;
        card.setAttribute("data-cursor", "VIEW");

        card.innerHTML = `
          <div class="projectCard__media">
            <img loading="lazy" src="${escapeHtml(img)}" alt="${escapeHtml(p.title)}" />
          </div>
          <div class="projectCard__body">
            <div class="projectCard__top">
              <h3 class="projectCard__title">${escapeHtml(p.title)}</h3>
              ${catChip(p.category)}
            </div>
            <div class="projectCard__meta">
              <span>${escapeHtml(meta)}</span>
              <span class="muted">${escapeHtml((p.tags || []).slice(0, 2).join(" • "))}</span>
            </div>
            <div class="projectCard__stack">${stack}</div>
            ${buildProof(p)}
          </div>
        `;

        card.addEventListener("click", () => openModal(p.id));
        card.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openModal(p.id);
          }
        });

        grid.appendChild(card);
      }
    }

    if (more) {
      more.style.display = items.length > state.visible ? "inline-flex" : "none";
    }

    document.dispatchEvent(new CustomEvent("cursor:rebind"));
    bindTilt();

    // Finish loader after first paint to keep it smooth and not block rendering
    requestAnimationFrame(() => finishLoader && finishLoader());
  }

  function setCategory(cat, { pulse = false } = {}) {
    state.cat = cat || "all";
    state.visible = 12;

    $$(".tab").forEach((t) => {
      const isActive = (t.dataset.cat || "all") === state.cat;
      t.classList.toggle("is-active", isActive);
      if (pulse && isActive) {
        t.classList.add("is-pulse");
        setTimeout(() => t.classList.remove("is-pulse"), 650);
      }
    });

    renderGrid();
  }

  function goToPortfolioCategory(cat) {
    setCategory(cat, { pulse: true });
    $("#portfolio")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------------- Featured accordion carousel ---------------- */
  function pickFeatured(projects) {
    // 12 items, balanced by category when possible
    const byCat = {
      ads: [], custom: [], crm: [], pet: [],
    };
    projects.forEach(p => { if (byCat[p.category]) byCat[p.category].push(p); });

    const out = [];
    const order = ["ads", "custom", "crm", "pet"]; // natural order
    let i = 0;
    while (out.length < 12 && out.length < projects.length) {
      const c = order[i % order.length];
      const item = byCat[c].shift();
      if (item) out.push(item);
      i++;
      // fallback when some cats are empty
      if (i > 100) break;
    }
    if (out.length < Math.min(12, projects.length)) {
      const rest = projects.filter(p => !out.includes(p));
      out.push(...rest.slice(0, Math.min(12, projects.length) - out.length));
    }
    return out;
  }

  function setActiveFeatured(idx) {
    const track = $("#hTrack");
    if (!track) return;
    const cards = $$(".workCard", track);
    if (!cards.length) return;

    const i = ((idx % cards.length) + cards.length) % cards.length;
    cards.forEach((c, n) => c.classList.toggle("is-active", n === i));

    // keep active in view
    const active = cards[i];
    if (active) {
      const left = active.offsetLeft - 16;
      track.scrollTo({ left, behavior: prefersReduced ? "auto" : "smooth" });
    }

    track.dataset.active = String(i);
  }

  function stopFeaturedAuto() {
    if (state.featuredTimer) {
      clearInterval(state.featuredTimer);
      state.featuredTimer = null;
    }
  }

  function startFeaturedAuto() {
    const track = $("#hTrack");
    if (!track) return;

    stopFeaturedAuto();

    // Touch devices: autoplay causes periodic scrollTo() and jank in mobile webviews.
    // Keep it manual (drag) + stable.
    if (coarsePointer || prefersReduced || lowPower) {
      setActiveFeatured(0);
      return;
    }

    state.featuredTimer = setInterval(() => {
      const cur = parseInt(track.dataset.active || "0", 10) || 0;
      setActiveFeatured(cur + 1);
    }, 2400);
  }

  function enableDragScroll(track) {
    let down = false;
    let startX = 0;
    let startLeft = 0;

    track.addEventListener("pointerdown", (e) => {
      down = true;
      track.setPointerCapture(e.pointerId);
      startX = e.clientX;
      startLeft = track.scrollLeft;
      stopFeaturedAuto();
    });

    track.addEventListener("pointermove", (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      track.scrollLeft = startLeft - dx;
    });

    const end = () => {
      if (!down) return;
      down = false;
      startFeaturedAuto();
    };

    track.addEventListener("pointerup", end);
    track.addEventListener("pointercancel", end);
  }

  function renderFeatured() {
    const track = $("#hTrack");
    if (!track) return;

    const picks = pickFeatured(state.projects);
    track.innerHTML = "";

    picks.forEach((p) => {
      const img = p.images[0] || "./assets/projects/ads-001-1.png";
      const meta = `${CAT_LABEL[p.category] || p.category}${p.year ? ` • ${p.year}` : ""}`;

      const card = document.createElement("article");
      card.className = "workCard";
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.dataset.id = p.id;
      card.dataset.cat = p.category;
      card.setAttribute("data-cursor", "GO");

      card.innerHTML = `
        <div class="workCard__media">
          <img loading="lazy" src="${escapeHtml(img)}" alt="${escapeHtml(p.title)}" />
        </div>
        <div class="workCard__body">
          <div class="workCard__meta">${escapeHtml(meta)}</div>
          <div class="workCard__title">${escapeHtml(p.title)}</div>
        </div>
      `;

      card.addEventListener("click", () => {
        goToPortfolioCategory(p.category);
      });

      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          goToPortfolioCategory(p.category);
        }
      });

      track.appendChild(card);
    });

    // Active + auto cycle
    setActiveFeatured(0);
    startFeaturedAuto();

    // Pause on hover
    track.addEventListener("mouseenter", stopFeaturedAuto);
    track.addEventListener("mouseleave", startFeaturedAuto);

    // Drag scroll
    enableDragScroll(track);

    document.dispatchEvent(new CustomEvent("cursor:rebind"));
    bindTilt();
  }

  /* ---------------- Modal viewer ---------------- */
  function setActiveImage(idx) {
    const p = state.active;
    if (!p) return;
    const imgs = p.images || [];
    if (!imgs.length) return;

    state.activeIdx = (idx + imgs.length) % imgs.length;

    const imgEl = $("#modalImg");
    if (imgEl) imgEl.src = imgs[state.activeIdx];

    $$(".thumb", $("#thumbs")).forEach((t, i) => t.classList.toggle("is-active", i === state.activeIdx));
  }

  function openModal(id) {
    const p = state.projects.find(x => x.id === id);
    if (!p) return;

    state.active = p;
    state.activeIdx = 0;

    const modal = $("#modal");
    if (!modal) return;

    $("#modalCat") && ($("#modalCat").textContent = CAT_LABEL[p.category] || p.category);
    $("#modalTitle") && ($("#modalTitle").textContent = p.title || "");
    $("#modalDesc") && ($("#modalDesc").textContent = p.description || "");

    const tags = [...(p.stack || []), ...(p.tags || [])].slice(0, 14);
    $("#modalTags") && ($("#modalTags").innerHTML = tags.map(t => `<span class="chip chip--soft">${escapeHtml(t)}</span>`).join(""));

    const links = [];
    if (p.url) links.push(`<a class="btn btn--ghost" href="${escapeHtml(p.url)}" target="_blank" rel="noreferrer">Открыть</a>`);
    if (p.repo) links.push(`<a class="btn btn--ghost" href="${escapeHtml(p.repo)}" target="_blank" rel="noreferrer">Repo</a>`);
    $("#modalLinks") && ($("#modalLinks").innerHTML = links.join(""));

    const thumbs = $("#thumbs");
    if (thumbs) {
      thumbs.innerHTML = "";
      (p.images || []).forEach((src, i) => {
        const b = document.createElement("button");
        b.className = "thumb" + (i === 0 ? " is-active" : "");
        b.setAttribute("aria-label", `Скрин ${i + 1}`);
        b.innerHTML = `<img loading="lazy" src="${escapeHtml(src)}" alt="" />`;
        b.addEventListener("click", () => setActiveImage(i));
        thumbs.appendChild(b);
      });
    }

    if (!(p.images || []).length) {
      const imgEl = $("#modalImg");
      if (imgEl) imgEl.src = "./assets/projects/ads-001-1.png";
    } else {
      setActiveImage(0);
    }

    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    document.dispatchEvent(new CustomEvent("cursor:rebind"));
    bindTilt();
  }

  function closeModal() {
    const modal = $("#modal");
    if (!modal) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    state.active = null;
    state.activeIdx = 0;
  }

  /* ---------------- UI ---------------- */
  function initUI() {
    // Year
    const y = $("#year");
    if (y) y.textContent = String(new Date().getFullYear());

    // Tabs
    const tabs = $("#tabs");
    if (tabs) {
      tabs.addEventListener("click", (e) => {
        const btn = e.target.closest(".tab");
        if (!btn) return;
        setCategory(btn.dataset.cat || "all");
      });
    }

    // Search
    const search = $("#search");
    if (search) {
      search.addEventListener("input", (e) => {
        state.q = e.target.value || "";
        state.visible = 12;
        renderGrid();
      });

      // Ctrl/Cmd + K focus
      document.addEventListener("keydown", (e) => {
        const mod = (e.ctrlKey || e.metaKey);
        if (mod && e.key.toLowerCase() === "k") {
          e.preventDefault();
          search.focus();
        }
      });
    }

    // Load more
    const more = $("#more");
    if (more) {
      more.addEventListener("click", () => {
        state.visible += 12;
        renderGrid();
      });
    }

    // Modal controls
    $("#modalClose")?.addEventListener("click", closeModal);
    $("#modalBackdrop")?.addEventListener("click", closeModal);
    $("#prev")?.addEventListener("click", () => setActiveImage(state.activeIdx - 1));
    $("#next")?.addEventListener("click", () => setActiveImage(state.activeIdx + 1));

    document.addEventListener("keydown", (e) => {
      const modalOpen = $("#modal")?.classList.contains("is-open");
      if (!modalOpen) return;
      if (e.key === "Escape") closeModal();
      if (e.key === "ArrowLeft") setActiveImage(state.activeIdx - 1);
      if (e.key === "ArrowRight") setActiveImage(state.activeIdx + 1);
    });

    // Burger
    const burger = $("#burger");
    const mobile = $("#mobile");
    const setMobile = (open) => {
      if (!burger || !mobile) return;
      burger.classList.toggle("is-open", open);
      burger.setAttribute("aria-expanded", open ? "true" : "false");
      mobile.classList.toggle("is-open", open);
      mobile.setAttribute("aria-hidden", open ? "false" : "true");
    };
    setMobile(false);

    burger?.addEventListener("click", () => {
      setMobile(!burger.classList.contains("is-open"));
    });
    $$(".mobile__link").forEach(a => a.addEventListener("click", () => setMobile(false)));
  }



  /* ---------------- Brand: scroll to top ---------------- */
  const brand = $(".brand");
  if (brand) {
    brand.addEventListener("click", (e) => {
      // If it's already at top, keep default hash behaviour minimal.
      e.preventDefault();
      if (state.__lenis) {
        state.__lenis.scrollTo(0, { duration: 1.0 });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }

      // Close mobile menu if open
      const burger = $("#burger");
      const mobile = $("#mobile");
      if (burger && mobile) {
        burger.classList.remove("is-open");
        burger.setAttribute("aria-expanded", "false");
        mobile.classList.remove("is-open");
        mobile.setAttribute("aria-hidden", "true");
      }
      history.replaceState(null, "", "#top");
    });
  }

  /* ---------------- Rules (Attitude) ---------------- */
function initRules() {
  const items = $$(".rules__item");
  if (!items.length) return;

  const closeItem = (item) => {
    item.classList.remove("is-open");
    const panel = $(".rules__panel", item);
    if (panel) panel.style.maxHeight = "0px";
  };

  const openItem = (item) => {
    item.classList.add("is-open");
    const panel = $(".rules__panel", item);
    if (panel) panel.style.maxHeight = panel.scrollHeight + "px";
  };

  const syncHeights = () => {
    items.forEach((it) => {
      const panel = $(".rules__panel", it);
      if (!panel) return;
      panel.style.maxHeight = it.classList.contains("is-open") ? panel.scrollHeight + "px" : "0px";
    });
  };

  // init heights
  syncHeights();

  // If images inside panels load later, re-measure open panel height
  items.forEach((it) => {
    const panel = $(".rules__panel", it);
    if (!panel) return;
    $$("img", panel).forEach((img) => {
      img.addEventListener("load", () => {
        if (it.classList.contains("is-open")) panel.style.maxHeight = panel.scrollHeight + "px";
      });
    });
  });

  const hoverMQ = window.matchMedia && window.matchMedia("(hover:hover) and (pointer:fine)");
  const hoverMode = !!(hoverMQ && hoverMQ.matches);

  // Desktop: open on hover (no click)
  if (hoverMode) {
    items.forEach((it) => {
      const btn = $(".rules__btn", it);
      if (btn) btn.removeAttribute("aria-disabled");
      it.addEventListener("mouseenter", () => {
        items.forEach((x) => x !== it && closeItem(x));
        openItem(it);
      });
      if (btn) btn.addEventListener('focus', () => {
        items.forEach((x) => x !== it && closeItem(x));
        openItem(it);
      });
    });

    // keep one open by default
    const first = items[0];
    if (first && !first.classList.contains("is-open")) openItem(first);

    // Re-sync on resize (font/layout changes)
    window.addEventListener("resize", () => syncHeights(), { passive: true });
    return;
  }

  // Mobile/touch: toggle on click (single-open accordion)
  items.forEach((it) => {
    const btn = $(".rules__btn", it);
    if (!btn) return;
    btn.removeAttribute("aria-disabled");
    btn.addEventListener("click", () => {
      const willOpen = !it.classList.contains("is-open");
      items.forEach((x) => closeItem(x));
      if (willOpen) openItem(it);
    });
  });

  window.addEventListener("resize", () => syncHeights(), { passive: true });
}
/* ---------------- Attitude UI fragments ---------------- */
  function initAttitudeFragments() {
    if (prefersReduced || lowPower) return;

    
    $$(".uiStepBar").forEach((bar) => {
      const steps = $$(".uiStepBar__step", bar);
      if (!steps.length) return;

      // Disable interaction — steps are purely illustrative
      steps.forEach((s) => {
        s.setAttribute("tabindex", "-1");
        s.setAttribute("aria-hidden", "true");
        s.addEventListener("click", (e) => e.preventDefault());
      });

      let idx = 0;
      const setActive = (i) => {
        idx = i;
        steps.forEach((s, k) => s.classList.toggle("is-active", k === idx));
      };

      // Auto-cycle highlight (no cursors)
      const timer = setInterval(() => setActive((idx + 1) % steps.length), 1300);

      // Pause when out of view (cheap observer)
      const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          // keep running while visible
        });
        // if all not intersecting: clear
        if (entries.every((e) => !e.isIntersecting)) {
          clearInterval(timer);
          io.disconnect();
        }
      }, { threshold: 0.01 });

      io.observe(bar);
    });
}
  /* ---------------- Counters (Impact) ---------------- */
  function initCounters() {
    const nums = $$("[data-count]");
    if (!nums.length) return;

    const animateOne = (el) => {
      const target = Number(el.getAttribute("data-count") || "0");
      if (!Number.isFinite(target)) return;

      // avoid double run
      if (el.getAttribute("data-counted") === "1") return;
      el.setAttribute("data-counted", "1");

      if (window.gsap) {
        const obj = { v: 0 };
        window.gsap.to(obj, {
          v: target,
          duration: prefersReduced ? 0.4 : 1.15,
          ease: "power3.out",
          onUpdate: () => {
            const v = Math.round(obj.v);
            el.textContent = String(v) + (target >= 100 ? "+" : "");
          },
        });
      } else {
        // fallback
        el.textContent = String(target);
      }
    };

    const section = $("#impact") || nums[0].closest("section") || nums[0];
    if (window.ScrollTrigger && window.gsap) {
      window.ScrollTrigger.create({
        trigger: section,
        start: "top 78%",
        once: true,
        onEnter: () => nums.forEach(animateOne),
      });
    } else {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            nums.forEach(animateOne);
            io.disconnect();
          }
        });
      }, { threshold: 0.25 });
      io.observe(section);
    }
  }

  /* ---------------- Testimonials ---------------- */
  function initTestimonials() {
    const track = $("#testiTrack");
    const viewport = $("#testiViewport");
    if (!track || !viewport) return;

    const cards = $$(".testi__card", track);
    if (!cards.length) return;

    let idx = 0;
    let timer = null;

    const set = (n) => {
      idx = (n + cards.length) % cards.length;
      track.style.transform = `translateX(${-idx * 100}%)`;
    };

    const next = () => set(idx + 1);
    const prev = () => set(idx - 1);

    $(".testi__nav--next")?.addEventListener("click", next);
    $(".testi__nav--prev")?.addEventListener("click", prev);

    // autoplay (light)
    if (!prefersReduced) {
      const start = () => {
        stop();
        timer = window.setInterval(next, 5200);
      };
      const stop = () => {
        if (timer) window.clearInterval(timer);
        timer = null;
      };
      start();
      viewport.addEventListener("mouseenter", stop);
      viewport.addEventListener("mouseleave", start);
      viewport.addEventListener("touchstart", stop, { passive: true });
    }

    set(0);
  }

  /* ---------------- Lazy-load motion libs ---------------- */
  function loadScriptOnce(src, timeoutMs = 3500) {
    return new Promise((resolve, reject) => {
      // Already loaded?
      if ([...document.scripts].some(s => s.src && s.src.includes(src))) {
        resolve();
        return;
      }

      const s = document.createElement("script");
      s.src = src;
      s.async = true;

      let done = false;
      const cleanup = () => {
        if (done) return;
        done = true;
        try { clearTimeout(t); } catch {}
        s.onload = null;
        s.onerror = null;
      };

      const t = setTimeout(() => {
        cleanup();
        try { s.remove(); } catch {}
        reject(new Error(`Timeout loading ${src}`));
      }, timeoutMs);

      s.onload = () => { cleanup(); resolve(); };
      s.onerror = () => { cleanup(); reject(new Error(`Failed to load ${src}`)); };

      document.head.appendChild(s);
    });
  }

  async function loadFirst(urls) {
    let lastErr = null;
    for (const url of urls) {
      try {
        await loadScriptOnce(url);
        return;
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error("Failed to load scripts");
  }

  async function initMotionEnhancements() {
    // Mobile: keep it native. GSAP/ScrollTrigger can fight iOS scroll and cause jank.
    if (coarsePointer) return;
    if (prefersReduced || lowPower) return;
    if (state.__motionLoaded) return;

    // If user is offline, don't stall.
    if (navigator && navigator.onLine === false) return;

    try {
      // GSAP
      if (!window.gsap) {
        await loadFirst([
          "https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js",
          "https://unpkg.com/gsap@3.12.5/dist/gsap.min.js",
        ]);
      }

      // ScrollTrigger
      if (!window.ScrollTrigger) {
        await loadFirst([
          "https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js",
          "https://unpkg.com/gsap@3.12.5/dist/ScrollTrigger.min.js",
        ]);
      }

      // Lenis
      if (!window.Lenis) {
        await loadFirst([
          "https://cdn.jsdelivr.net/npm/@studio-freight/lenis@1.0.42/dist/lenis.min.js",
          "https://unpkg.com/@studio-freight/lenis@1.0.42/dist/lenis.min.js",
        ]);
      }

      state.__motionLoaded = true;
      const lenis = initSmoothScroll();
      initAnimations(lenis);
      // counters already have IO fallback; if GSAP loaded, refresh triggers
      if (window.ScrollTrigger) window.ScrollTrigger.refresh?.();
    } catch (e) {
      // Motion libs are optional — the site should remain usable.
      console.warn("Motion libs failed to load:", e);
    }
  }

  /* ---------------- Boot ---------------- */
  function boot() {
    const finishLoader = initLoader();

    const safe = (fn, label) => {
      try { return fn(); }
      catch (e) { console.error(`[boot] ${label || "err"}`, e); return undefined; }
    };

    safe(() => initTheme(), "theme");
    safe(() => initEmail(), "email");
    safe(() => initPhone(), "phone");
    safe(() => initTicker(), "ticker");

    const projects = safe(() => getProjects(), "projects") || [];
    state.projects = (projects || []).map((p) => safe(() => normalizeProject(p), "normalize") || null).filter(Boolean);

    safe(() => renderFeatured(), "renderFeatured");
    safe(() => renderGrid(), "renderGrid");

    safe(() => initUI(), "ui");
    safe(() => initCursor(), "cursor");
    safe(() => initBlob(), "blob");
    safe(() => initRules(), "rules");
    safe(() => initAttitudeFragments(), "attitudeFragments");
    safe(() => decorateRevealDirections(), "revealDirections");
    safe(() => initReveals(), "reveals");
    safe(() => initCounters(), "counters");

    // Finish loader after initial render (after first paint)
    requestAnimationFrame(() => { try { finishLoader && finishLoader({ minMs: 2600 }); } catch (_) {} });

    // Load heavier motion libs after first paint / idle to avoid long initial loading.
    const schedule = window.requestIdleCallback || ((fn) => setTimeout(fn, 650));
    schedule(() => safe(() => initMotionEnhancements(), "motion"));

    document.dispatchEvent(new CustomEvent("cursor:rebind"));
    bindTilt();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
