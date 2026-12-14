(() => {
  const cfg = window.LUMORI_CONFIG || {};
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => [...document.querySelectorAll(sel)];
  const toast = $("#toast");
  let toastTimer;

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
  }

  // Основная конфигурация
  const ip = cfg.serverIp || "mc.lumori.su";
  $("#server-ip") && ($("#server-ip").textContent = ip);
  $("#server-ip-bottom").textContent = ip;
  if (cfg.version) $("#server-version").textContent = cfg.version;

  const menuToggle = $(".menu-toggle");
  const header = $(".topbar");
  const compact = matchMedia("(max-width: 920px)");
  function setMenu(open) {
    menuToggle.setAttribute("aria-expanded", String(open));
  }
  menuToggle.addEventListener("click", () => setMenu(menuToggle.getAttribute("aria-expanded") !== "true"));
  header.querySelectorAll("a").forEach(link => link.addEventListener("click", () => setMenu(false)));
  document.addEventListener("click", event => {
    if (!header.contains(event.target)) setMenu(false);
  });
  header.addEventListener("focusout", event => {
    if (!header.contains(event.relatedTarget)) setMenu(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
      setMenu(false);
      menuToggle.focus();
    }
  });
  compact.addEventListener("change", () => setMenu(false));
  const measureHeader = () => {
    const gap = header.offsetHeight + parseFloat(getComputedStyle(header).top) + 16;
    document.documentElement.style.setProperty("--header-gap", gap + "px");
  };
  measureHeader();
  if ("ResizeObserver" in window) new ResizeObserver(measureHeader).observe(header);

  async function copyText(value) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      const area = document.createElement("textarea");
      area.value = value;
      area.style.position = "fixed";
      area.style.opacity = "0";
      const focused = document.activeElement;
      (focused?.closest("dialog[open]") || document.body).appendChild(area);
      try {
        area.select();
        return document.execCommand("copy");
      } catch {
        return false;
      } finally {
        area.remove();
        focused?.focus({ preventScroll: true });
      }
    }
  }

  async function copyIp() {
    showToast(await copyText(ip) ? `IP ${ip} скопирован` : `Не удалось скопировать IP ${ip}`);
  }
  $("#copy-ip")?.addEventListener("click", copyIp);
  $("#copy-ip-bottom")?.addEventListener("click", copyIp);

  const playDialog = $("#play-dialog");
  const editions = $$("[data-edition]");
  const playStages = $$("[data-play-step]");
  const playCopyStatus = $("#play-copy-status");
  const playPort = $("#play-port");
  $("#play-ip").textContent = ip;
  const playSteps = $$(".play-step");
  const playPrev = $("#play-prev");
  const playNext = $("#play-next");
  const nextLabels = ["К коду", "К входу", "Готово"];
  let playStep = 0;

  function showPlayStep(step) {
    playStep = step;
    playSteps.forEach((panel, index) => { panel.hidden = index !== step; });
    playStages.forEach((stage, index) => {
      if (index === step) stage.setAttribute("aria-current", "step");
      else stage.removeAttribute("aria-current");
    });
    playPrev.hidden = step === 0;
    const last = step === playSteps.length - 1;
    playNext.querySelector("span").textContent = nextLabels[step];
    playNext.querySelector("svg").classList.toggle("is-hidden", last);
    playCopyStatus.textContent = "";
    playDialog.scrollTop = 0;
    playDialog.querySelector(".play-steps").scrollTop = 0;
    playSteps[step].querySelector("h3").focus({ preventScroll: true });
  }

  playPrev.addEventListener("click", () => showPlayStep(playStep - 1));
  playStages.forEach((stage, index) => stage.addEventListener("click", () => showPlayStep(index)));
  playNext.addEventListener("click", () => {
    if (playStep === playSteps.length - 1) playDialog.close();
    else showPlayStep(playStep + 1);
  });
  $(".header-play-btn").addEventListener("click", (event) => {
    if (typeof playDialog.showModal !== "function") return;
    event.preventDefault();
    playDialog.showModal();
    showPlayStep(0);
  });

  editions.forEach((button) => {
    button.addEventListener("click", () => {
      const bedrock = button.dataset.edition === "bedrock";
      editions.forEach(edition => edition.setAttribute("aria-pressed", String(edition === button)));
      $("#play-java-route").hidden = bedrock;
      $("#play-bedrock-route").hidden = !bedrock;
      $("#play-port-field").hidden = !bedrock;
      playCopyStatus.textContent = "";
    });
  });

  $("#play-copy-ip").addEventListener("click", async () => {
    playCopyStatus.textContent = await copyText(ip) ? "IP-адрес скопирован" : "Не удалось скопировать IP-адрес";
  });
  $("#play-copy-port").addEventListener("click", async () => {
    playCopyStatus.textContent = await copyText(playPort.textContent) ? "Порт скопирован" : "Не удалось скопировать порт";
  });

  // Ссылка на магазин задаётся в config.js.
  $$('[data-link="shop"]').forEach((link) => {
    if (cfg.shopUrl) {
      link.href = cfg.shopUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    } else {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        showToast("Ссылка на магазин будет добавлена перед запуском");
      });
    }
  });

  // Соцсети
  const icons = {
    discord: "◈",
    boosty: "B",
    donation: "♡",
    twitch: "◒",
    youtube: "▶",
    telegram: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M21.5 4.5L18.6 19c-.22 1.03-.8 1.28-1.63.8l-4.5-3.32l-2.17 2.1c-.24.24-.45.45-.9.45l.32-4.58l8.34-7.54c.36-.32-.08-.5-.56-.18L7.2 13.18l-4.42-1.38c-.96-.3-.98-.96.2-1.42L20.24 3.7c.8-.3 1.5.18 1.26.8Z"/></svg>'
  };
  const socialGrid = $("#social-grid");
  (cfg.socials || []).forEach((social) => {
    const card = document.createElement(social.url ? "a" : "button");
    card.className = "social-card";
    if (card.tagName === "BUTTON") card.type = "button";
    if (social.url) {
      card.href = social.url;
      card.target = "_blank";
      card.rel = "noopener noreferrer";
    } else {
      card.addEventListener("click", () => showToast(`Ссылка «${social.label}» будет добавлена позже`));
    }
    card.innerHTML = `
      <span class="social-icon" aria-hidden="true">${icons[social.id] || "·"}</span>
      <span class="social-copy"><strong>${social.label}</strong><span>${social.hint || "Lumori"}</span></span>
      <svg class="social-arrow chevron chevron-external" aria-hidden="true" viewBox="0 0 24 24"><path d="M9 5 16 12 9 19"/></svg>`;
    socialGrid?.appendChild(card);
  });

  // Twitch live status через DecAPI — без ключей Twitch.
  // Ответ "offline" означает, что стрим сейчас не идёт.
  const streamers = cfg.streamers || {};
  function setStatus(id, state, label) {
    const el = $(id);
    if (!el) return;
    el.classList.remove("checking", "online", "offline", "error");
    el.classList.add(state);
    const text = el.querySelector("span");
    if (text) text.textContent = label;
  }

  async function checkChannel(key, statusId, cardId) {
    const streamer = streamers[key];
    if (!streamer?.channel) {
      setStatus(statusId, "error", "Нет канала");
      return;
    }
    const card = $(cardId);
    if (card && streamer.twitchUrl) card.href = streamer.twitchUrl;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(`https://decapi.me/twitch/uptime/${encodeURIComponent(streamer.channel)}`, {
        signal: controller.signal,
        cache: "no-store"
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const raw = (await response.text()).trim();
      const normalized = raw.toLowerCase();
      const offline = normalized.includes("offline") || normalized.includes("not live") || normalized.includes("not online");
      if (offline) {
        setStatus(statusId, "offline", "Не в эфире");
      } else {
        // DecAPI возвращает длительность аптайма, когда канал в эфире.
        setStatus(statusId, "online", "Сейчас в эфире");
      }
    } catch (error) {
      console.warn(`Не удалось проверить Twitch ${streamer.channel}:`, error);
      setStatus(statusId, "error", "Статус недоступен");
    } finally {
      clearTimeout(timeout);
    }
  }

  function refreshLiveStatus() {
    checkChannel("dami", "#dami-status", "#dami-live-card");
    checkChannel("marsik", "#marsik-status", "#marsik-live-card");
  }
  refreshLiveStatus();
  setInterval(() => { if (!document.hidden) refreshLiveStatus(); }, 60_000);


  // Проверяем указанный Minecraft-сервер через публичный API из браузера.
  const playerForms = new Intl.PluralRules("ru");
  const playerNames = { one: "игрок", few: "игрока", many: "игроков" };
  async function checkServerStatus() {
    const status = $("#server-status");
    const text = $("#server-status-text");
    if (!status || !text) return;

    const setServerStatus = (state, label) => {
      status.classList.remove("server-online", "server-offline", "server-error");
      status.classList.add(`server-${state}`);
      text.textContent = label;
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);

    try {
      const statusIp = cfg.serverStatusIp || "mc.lumori.su";
      const response = await fetch(`https://api.mcstatus.io/v2/status/java/${encodeURIComponent(statusIp)}`, {
        signal: controller.signal,
        cache: "no-store"
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();

      if (data.online === true) {
        const players = data.players?.online;
        setServerStatus("online", Number.isInteger(players) && players >= 0
          ? `${players} ${playerNames[playerForms.select(players)]} онлайн`
          : "Сервер онлайн");
      } else if (data.online === false) {
        setServerStatus("offline", "Сервер офлайн");
      } else {
        throw new Error("Некорректный ответ API");
      }
    } catch (error) {
      console.warn("Не удалось проверить Minecraft-сервер:", error);
      setServerStatus("error", "Статус недоступен");
    } finally {
      clearTimeout(timeout);
    }
  }

  checkServerStatus();
  setInterval(() => { if (!document.hidden) checkServerStatus(); }, 60_000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      refreshLiveStatus();
      checkServerStatus();
    }
  });

  // Ненавязчивое появление блоков при скролле.
  const revealItems = $$(".reveal");
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    revealItems.forEach((el) => observer.observe(el));
  } else {
    revealItems.forEach((el) => el.classList.add("visible"));
  }

  // Переключение между главной страницей и справочником.
  const serverFeeds = $$(".server-feed");
  const rulesFeed = $("#rules-feed");
  const feedButtons = $$('[data-feed]');
  const guidePanels = $$("#guide-article .docs-panel");
  const rulesContent = $("#rules-content");
  const topicSelect = $("#docs-topic-select");

  // Keep rules.md readable without JavaScript; with JavaScript, show one chapter
  // at a time and let readers expand only the individual rules they need.
  if (rulesContent) {
    const nodes = Array.from(rulesContent.childNodes);
    const panels = [];
    const introduction = [];
    let panel = null;
    let detail = null;
    nodes.forEach((node) => {
      if (node.nodeType === 1 && node.matches("h2.rules-main-title")) {
        panel = document.createElement("article");
        panel.className = "docs-panel docs-rule-panel";
        panel.id = node.id;
        node.removeAttribute("id");
        panels.push(panel);
        panel.append(node);
        detail = null;
      } else if (!panel) {
        introduction.push(node);
      } else if (node.nodeType === 1 && node.matches("h3.rule-item-title")) {
        detail = document.createElement("details");
        detail.className = "docs-rule-detail";
        const summary = document.createElement("summary");
        summary.textContent = node.textContent;
        detail.append(summary);
        panel.append(detail);
      } else if (node.nodeType === 1 && node.matches("hr")) {
        node.remove();
      } else {
        (detail || panel).append(node);
      }
    });
    if (panels.length) {
      const intro = document.createElement("div");
      intro.className = "docs-introduction";
      intro.append(...introduction);
      panels[0].insertBefore(intro, panels[0].firstChild.nextSibling);
      rulesContent.replaceChildren(...panels);
    }
  }
  const rulePanels = $$("#rules-content .docs-rule-panel");

  if (topicSelect) {
    $$(".docs-sidebar-group").forEach((group) => {
      const optionGroup = document.createElement("optgroup");
      optionGroup.label = group.querySelector("strong")?.textContent || "Разделы";
      group.querySelectorAll("a").forEach((link) => {
        const option = document.createElement("option");
        option.value = link.getAttribute("href");
        option.textContent = link.textContent;
        optionGroup.append(option);
      });
      topicSelect.append(optionGroup);
    });
    topicSelect.addEventListener("change", () => { location.hash = topicSelect.value; });
  }

  function openFeed(type, instant = false) {
    const showServer = type === "server";
    const selectedId = location.hash.slice(1);
    const guideId = selectedId.startsWith("guide-") ? selectedId : "guide-mods";
    const rulesId = selectedId.startsWith("rules-") ? selectedId : "rules-1";
    serverFeeds.forEach((feed) => {
      feed.style.display = showServer ? "" : "none";
    });
    if (rulesFeed) {
      rulesFeed.style.display = showServer ? "none" : "block";
      if (!showServer) {
        rulesFeed.querySelectorAll(".reveal").forEach((el) => el.classList.add("visible"));
      }
    }
    const guide = $("#guide-article");
    const rules = $("#rules");
    if (guide) guide.hidden = type !== "guide";
    if (rules) rules.hidden = type !== "rules";
    guidePanels.forEach((panel) => { panel.hidden = panel.id !== guideId; });
    rulePanels.forEach((panel) => { panel.hidden = panel.id !== rulesId; });

    setMenu(false);
    $$(".topbar [data-feed]").forEach(link => {
      if (link.dataset.feed === type) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    // The chosen article always begins directly below the compact header.
    window.scrollTo({ top: 0, behavior: instant || matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    $$(".docs-sidebar a").forEach((link) => {
      const active = link.getAttribute("href") === `#${type === "guide" ? guideId : rulesId}` && !showServer;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    if (topicSelect && !showServer) topicSelect.value = `#${type === "guide" ? guideId : rulesId}`;
  }

  feedButtons.forEach((button) => {
    button.addEventListener("click", (event) => {
      const type = button.dataset.feed;
      if (!type) return;
      event.preventDefault();
      const target = button.getAttribute("href");
      if (target && location.hash !== target) history.pushState(null, "", target);
      openFeed(type);
    });
  });

  function openFeedFromUrl() {
    openFeed(location.hash.startsWith("#guide") ? "guide" : location.hash.startsWith("#rules") ? "rules" : "server", true);
  }
  window.addEventListener("popstate", openFeedFromUrl);
  window.addEventListener("hashchange", openFeedFromUrl);
  window.addEventListener("load", openFeedFromUrl, { once: true });
  openFeedFromUrl();

  $("#year").textContent = new Date().getFullYear();
})();


// Список изображений создаётся из содержимого папки assets/gallery при публикации.
(async () => {
  const gallery = document.querySelector('.about-gallery');
  if (!gallery) return;
  const frame = gallery.querySelector('.gallery-photo-wrap');
  const zoom = frame.querySelector('.gallery-zoom');
  const viewer = document.querySelector('.gallery-viewer');
  const viewerStage = viewer.querySelector('.gallery-viewer-stage');
  const viewerCounter = viewer.querySelector('.gallery-viewer-counter');
  const viewerPrevious = viewer.querySelector('.gallery-viewer-prev');
  const viewerNext = viewer.querySelector('.gallery-viewer-next');
  const status = gallery.querySelector('.gallery-status');
  const counter = gallery.querySelector('.gallery-counter');
  const dots = gallery.querySelector('.gallery-dots');
  const previousButton = gallery.querySelector('.gallery-prev');
  const nextButton = gallery.querySelector('.gallery-next');
  const indicator = document.createElement('span');
  indicator.className = 'gallery-active-indicator';
  indicator.setAttribute('aria-hidden', 'true');
  indicator.hidden = true;

  let images = [];
  let preview;
  let shown = -1;
  let selected = -1;
  let request = 0;
  let loading = false;
  let visible = false;
  let timer;
  let finishSlide;
  let indicatorMotion;
  let firstVisible = 0;
  let fullRequest = 0;
  const controls = gallery.querySelector('.gallery-controls');
  const dotButtons = [];
  const pendingImages = new Map();
  const slideOptions = { duration: 500, easing: 'cubic-bezier(.33,0,.25,1)' };
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const compactViewport = window.matchMedia('(max-width: 920px)');

  function updateIndicator(animate = false) {
    const button = dotButtons[shown];
    if (!button) return;
    // Keep an odd-sized window around the current slide on narrow screens.
    const available = controls.clientWidth - 2 * previousButton.offsetWidth - 16;
    const count = dotButtons.length * 26 <= available ? dotButtons.length : Math.min(5, dotButtons.length);
    const first = Math.max(0, Math.min(shown - Math.floor(count / 2), dotButtons.length - count));
    const focused = document.activeElement;
    dotButtons.forEach((dot, i) => { dot.hidden = i < first || i >= first + count; });
    if (dotButtons.includes(focused) && focused.hidden) button.focus({ preventScroll: true });
    const size = 8;
    const left = button.offsetLeft + (button.offsetWidth - size) / 2;
    const top = button.offsetTop + button.offsetHeight / 2;
    const current = getComputedStyle(indicator);
    // When the window shifts, the active dot may stay in the middle.
    // Start the stretch at the previous slide's position in the new window.
    const delta = Math.sign(first - firstVisible);
    firstVisible = first;
    const oldLeft = delta ? left - delta * button.offsetWidth : Number.parseFloat(current.left);
    const oldTop = Number.parseFloat(current.top);
    const oldWidth = Number.parseFloat(current.width);
    indicatorMotion?.cancel();
    indicator.style.left = `${left}px`;
    indicator.style.top = `${top}px`;

    if (animate && !indicator.hidden && oldTop === top && oldLeft !== left) {
      const start = Math.min(oldLeft, left);
      const end = Math.max(oldLeft + oldWidth, left + size);
      indicatorMotion = indicator.animate([
        { left: `${oldLeft}px`, width: `${oldWidth}px` },
        { left: `${start}px`, width: `${end - start}px`, offset: .5 },
        { left: `${left}px`, width: `${size}px` }
      ], slideOptions);
    }
    indicator.hidden = false;
    dotButtons.forEach((dot, i) => {
      dot.classList.toggle('active', i === shown);
      if (i === shown) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
  }

  function scheduleAuto() {
    window.clearTimeout(timer);
    if (!loading && !viewer.open && visible && !document.hidden && images.length > 1 && !compactViewport.matches) {
      timer = window.setTimeout(() => move(1), 5000);
    }
  }

  function loadImage(src) {
    if (pendingImages.has(src)) return pendingImages.get(src);
    const image = new Image();
    image.decoding = 'async';
    let timeout;
    const expiry = new Promise((_, reject) => {
      timeout = window.setTimeout(() => {
        image.removeAttribute('src');
        reject(new Error('Image loading timed out'));
      }, 12000);
    });
    image.src = src;
    const result = Promise.race([image.decode(), expiry]).then(() => image).finally(() => {
      window.clearTimeout(timeout);
      pendingImages.delete(src);
    });
    pendingImages.set(src, result);
    return result;
  }

  function thumbnail(src) {
    return /\.(?:avif|jpe?g|png|webp)$/i.test(src)
      ? src.replace('assets/gallery/', 'assets/gallery/previews/') + '.webp'
      : src;
  }

  // Keep the decoded thumbnail visible until the full image is ready.
  async function showOriginal() {
    const src = images[shown];
    if (!viewer.open || !preview || preview.getAttribute('src') === src) return;
    const id = ++fullRequest;
    const current = preview;
    status.hidden = false;
    status.textContent = 'Загрузка оригинала…';
    try {
      const original = await loadImage(src);
      await Promise.allSettled(current.getAnimations().map(animation => animation.finished));
      if (id !== fullRequest || !viewer.open || current !== preview) return;
      original.alt = current.alt;
      original.className = 'gallery-preview';
      current.replaceWith(original);
      preview = original;
      status.hidden = true;
    } catch {
      if (id === fullRequest) status.textContent = 'Оригинал недоступен. Показано превью.';
    }
  }

  function showFrame(next, target, direction) {
    finishSlide?.();
    const previous = preview;
    preview = next;
    preview.className = 'gallery-preview';
    preview.alt = `Скриншот сервера Lumori ${target + 1}`;
    frame.prepend(preview);
    shown = target;
    viewerCounter.textContent = counter.textContent = `${target + 1} / ${images.length}`;
    zoom.disabled = false;

    const animate = previous && !reducedMotion.matches && typeof next.animate === 'function';
    updateIndicator(animate);
    if (!animate) {
      previous?.remove();
      return;
    }
    previous.setAttribute('aria-hidden', 'true');
    const from = direction > 0 ? '100%' : '-100%';
    const to = direction > 0 ? '-100%' : '100%';
    const options = { ...slideOptions, fill: 'both' };
    const outgoing = previous.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${to})` }], options);
    const incoming = next.animate([{ transform: `translateX(${from})` }, { transform: 'translateX(0)' }], options);
    finishSlide = () => {
      previous.remove();
      outgoing.cancel();
      incoming.cancel();
      finishSlide = undefined;
    };
    incoming.onfinish = finishSlide;
  }

  async function selectImage(target, direction) {
    if (loading && target === selected) return;
    selected = target;
    const currentRequest = ++request;
    fullRequest++;
    if (target === shown) {
      loading = false;
      status.hidden = true;
      showOriginal();
      scheduleAuto();
      return;
    }

    loading = true;
    scheduleAuto();
    status.hidden = false;
    status.textContent = `Загрузка скриншота ${target + 1} из ${images.length}…`;
    try {
      const src = images[target];
      const small = thumbnail(src);
      let next;
      try {
        next = await loadImage(small);
      } catch (error) {
        if (small === src || currentRequest !== request) throw error;
        next = await loadImage(src);
      }
      if (currentRequest !== request) return;
      showFrame(next, target, direction);
      status.hidden = true;
      showOriginal();
    } catch {
      if (currentRequest !== request) return;
      status.textContent = 'Не удалось загрузить скриншот. Попробуйте выбрать его снова или переключиться на другой.';
    } finally {
      if (currentRequest === request) {
        loading = false;
        scheduleAuto();
      }
    }
  }

  function move(direction) {
    if (images.length < 2) return;
    selectImage((selected + direction + images.length) % images.length, direction);
  }

  previousButton.addEventListener('click', () => move(-1));
  nextButton.addEventListener('click', () => move(1));
  viewerPrevious.addEventListener('click', () => move(-1));
  viewerNext.addEventListener('click', () => move(1));

  let lastSwipe = -Infinity;
  zoom.addEventListener('click', (event) => {
    if (event.detail && performance.now() - lastSwipe < 400) return;
    if (!preview || typeof viewer.showModal !== 'function') return;
    finishSlide?.();
    viewerStage.append(frame);
    viewer.showModal();
    if (!loading) showOriginal();
    scheduleAuto();
  });
  viewer.addEventListener('close', () => {
    fullRequest++;
    if (!loading) status.hidden = true;
    finishSlide?.();
    gallery.insertBefore(frame, gallery.querySelector('.gallery-controls'));
    zoom.focus({ preventScroll: true });
    scheduleAuto();
  });
  viewer.addEventListener('click', (event) => {
    if (event.target === viewer) viewer.close();
  });

  function navigateWithArrows(event) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? -1 : 1);
  }
  gallery.addEventListener('keydown', navigateWithArrows);
  viewer.addEventListener('keydown', navigateWithArrows);

  let touchStart;
  frame.addEventListener('touchstart', event => { touchStart = event.changedTouches[0]; }, { passive: true });
  frame.addEventListener('touchcancel', () => { touchStart = undefined; }, { passive: true });
  frame.addEventListener('touchend', event => {
    if (!touchStart) return;
    const touch = event.changedTouches[0];
    const delta = touch.clientX - touchStart.clientX;
    if (Math.abs(delta) > 45 && Math.abs(delta) > Math.abs(touch.clientY - touchStart.clientY)) {
      lastSwipe = performance.now();
      move(delta > 0 ? -1 : 1);
    }
    touchStart = undefined;
  }, { passive: true });

  if ('ResizeObserver' in window) {
    new ResizeObserver(() => updateIndicator()).observe(controls);
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      scheduleAuto();
    }, { threshold: 0.25 });
    observer.observe(gallery);
  } else {
    visible = true;
  }
  document.addEventListener('visibilitychange', scheduleAuto);
  compactViewport.addEventListener('change', scheduleAuto);

  try {
    const response = await fetch('assets/gallery/index.json', { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const manifest = await response.json();
    if (!Array.isArray(manifest)) throw new Error('Некорректный список галереи');
    images = [...new Set(manifest.filter(path => typeof path === 'string' && path.startsWith('assets/gallery/')))];
    if (!images.length) {
      status.textContent = 'Нет изображений';
      return;
    }
    images.forEach((_, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'gallery-dot';
      button.setAttribute('aria-label', `Изображение ${i + 1}`);
      button.addEventListener('click', () => selectImage(i, i > selected ? 1 : -1));
      dotButtons.push(button);
    });
    dots.append(...dotButtons, indicator);
    previousButton.disabled = nextButton.disabled = images.length < 2;
    viewerPrevious.disabled = viewerNext.disabled = images.length < 2;
    selectImage(0, 1);
  } catch (error) {
    console.warn('Не удалось загрузить галерею:', error);
    status.textContent = 'Галерея недоступна';
  }
})();

// Календарный счётчик: полные годы, затем полные месяцы и оставшиеся дни.
(() => {
  const start = new Date(2026, 9, 2); // 2 октября 2026, местная дата посетителя
  const ids = ['years', 'months', 'days'];
  const forms = [
    ['год', 'года', 'лет'],
    ['месяц', 'месяца', 'месяцев'],
    ['день', 'дня', 'дней']
  ];
  const word = (value, variants) => {
    const n = Math.abs(value) % 100, last = n % 10;
    return variants[n >= 11 && n <= 14 ? 2 : last === 1 ? 0 : last >= 2 && last <= 4 ? 1 : 2];
  };
  function renderServerAge() {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let years = 0, months = 0, days = 0;
    if (today >= start) {
      let cursor = new Date(start);
      // Календарные годовщины и месяцы без приближённых 30-дневных интервалов.
      const anniversary = (year, month) => {
        const lastDay = new Date(year, month + 1, 0).getDate();
        return new Date(year, month, Math.min(start.getDate(), lastDay));
      };
      years = today.getFullYear() - start.getFullYear();
      if (anniversary(start.getFullYear() + years, start.getMonth()) > today) years--;
      cursor = anniversary(start.getFullYear() + years, start.getMonth());
      while (months < 11) {
        const next = anniversary(cursor.getFullYear(), cursor.getMonth() + 1);
        if (next > today) break;
        cursor = next;
        months++;
      }
      days = Math.round((Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - Date.UTC(cursor.getFullYear(), cursor.getMonth(), cursor.getDate())) / 86400000);
    }
    document.querySelector(".server-age-clock").hidden = !years && !months && !days;
    [years, months, days].forEach((value, index) => {
      const number = document.getElementById('server-age-' + ids[index]);
      const label = document.getElementById('server-age-' + ids[index] + '-label');
      if (number) {
        number.textContent = String(value);
        number.parentElement.hidden = value === 0;
      }
      if (label) label.textContent = word(value, forms[index]);
    });
  }
  renderServerAge();
  window.setInterval(() => { if (!document.hidden) renderServerAge(); }, 60_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) renderServerAge(); });
})();
