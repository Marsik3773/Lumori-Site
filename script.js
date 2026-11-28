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
  const playTitle = $("#play-dialog-title");
  const editions = $("#play-editions");
  const playGuide = $("#play-guide");
  const playCopyStatus = $("#play-copy-status");
  const playPort = $("#play-port");
  $("#play-ip").textContent = ip;
  const playSteps = $$(".play-step");
  const playPrev = $("#play-prev");
  const playNext = $("#play-next");
  let playStep = 0;

  function showPlayStep(step) {
    playStep = step;
    playSteps.forEach((panel, index) => { panel.hidden = index !== step; });
    $("#play-progress").textContent = `Шаг ${step + 1} из ${playSteps.length}`;
    playPrev.disabled = step === 0;
    const last = step === playSteps.length - 1;
    playNext.textContent = last ? "Готово" : "Далее →";
    playNext.setAttribute("aria-label", last ? "Закрыть инструкцию" : "Следующий шаг");
    playCopyStatus.textContent = "";
    playDialog.scrollTop = 0;
    playSteps[step].querySelector("h3").focus({ preventScroll: true });
  }

  playPrev.addEventListener("click", () => showPlayStep(playStep - 1));
  playNext.addEventListener("click", () => {
    if (playStep === playSteps.length - 1) playDialog.close();
    else showPlayStep(playStep + 1);
  });


  function chooseEdition() {
    editions.hidden = false;
    playGuide.hidden = true;
    playTitle.textContent = "Начать играть с нами";
    editions.querySelector("button").focus();
  }

  $(".header-play-btn").addEventListener("click", (event) => {
    if (typeof playDialog.showModal !== "function") return;
    event.preventDefault();
    playDialog.showModal();
    chooseEdition();
  });

  $$("[data-edition]").forEach((button) => {
    button.addEventListener("click", () => {
      const bedrock = button.dataset.edition === "bedrock";
      playTitle.textContent = bedrock ? "Minecraft: Bedrock Edition" : "Minecraft: Java Edition";
      $("#play-versions").textContent = bedrock
        ? "Поддерживаемые версии 26.40–26.66"
        : "Поддерживаемые версии 1.21.11–26.3. Основная версия сервера 26.3.";
      $("#play-java-route").hidden = bedrock;
      $("#play-bedrock-route").hidden = !bedrock;
      $("#play-port-field").hidden = !bedrock;
      editions.hidden = true;
      playGuide.hidden = false;
      showPlayStep(0);
    });
  });

  $(".play-back").addEventListener("click", chooseEdition);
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
    telegram: "➤"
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
      <span class="social-arrow" aria-hidden="true">↗</span>`;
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
          ? `Сервер онлайн · Игроков: ${players}`
          : "Сервер онлайн · Число игроков недоступно");
      } else if (data.online === false) {
        setServerStatus("offline", "Сервер офлайн");
      } else {
        throw new Error("Некорректный ответ API");
      }
    } catch (error) {
      console.warn("Не удалось проверить Minecraft-сервер:", error);
      setServerStatus("error", "Статус сервера недоступен");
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

    if (showServer) {
      window.scrollTo({ top: 0, behavior: instant ? "instant" : "smooth" });
    } else {
      const target = window.matchMedia("(max-width: 800px)").matches
        ? $(".docs-sidebar")
        : document.getElementById(type === "guide" ? guideId : rulesId);
      target?.scrollIntoView({ behavior: instant ? "instant" : "smooth", block: "start" });
    }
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
  let images = [];
  const gallery = document.querySelector('.about-gallery');
  const lightbox = document.querySelector('#gallery-lightbox');
  if (!gallery || !lightbox) return;
  let preview = gallery.querySelector('#gallery-preview');
  const openButton = gallery.querySelector('.gallery-open');
  const full = lightbox.querySelector('#lightbox-image');
  const dots = gallery.querySelector('.gallery-dots');
  const indicator = document.createElement('span');
  indicator.className = 'gallery-active-indicator';
  indicator.setAttribute('aria-hidden', 'true');
  let index = 0, shownIndex = 0, timer = null, visible = false;
  let requestId = 0;
  let finishSlide;
  let indicatorMotion;
  let neighbors = new Map();
  let previousFocus = null, previousOverflow = '';
  const intervalMs = 3000;
  const slideOptions = { duration: 380, easing: 'cubic-bezier(.22,.68,.2,1)' };
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const compactViewport = window.matchMedia('(max-width: 920px)');

  preview.loading = 'eager';

  function render() {
    if (!images.length) return;
    const src = images[shownIndex];
    if (preview.getAttribute('src') !== src) preview.src = src;
    preview.alt = `Скриншот сервера Lumori ${shownIndex + 1}`;
    gallery.querySelector('.gallery-counter').textContent = `${shownIndex + 1} / ${images.length}`;
  }

  function renderFull() {
    full.src = images[index];
    full.alt = `Скриншот сервера Lumori ${index + 1}`;
    lightbox.querySelector('.lightbox-counter').textContent = `${index + 1} / ${images.length}`;
  }

  function buildDots() {
    images.forEach((_, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'gallery-dot' + (i === index ? ' active' : '');
      button.setAttribute('aria-label', `Изображение ${i + 1}`);
      if (i === index) button.setAttribute('aria-current', 'true');
      button.addEventListener('click', () => {
        selectImage(i, i > index ? 1 : -1);
        restartAuto();
      });
      dots.append(button);
    });
    dots.append(indicator);
    setIndicator(index);
  }
  function setIndicator(target, animate = false) {
    const button = dots.querySelectorAll('.gallery-dot')[target];
    if (button) {
      const nextLeft = button.offsetLeft + (button.offsetWidth - 8) / 2;
      const nextTop = button.offsetTop + button.offsetHeight / 2;
      const previous = getComputedStyle(indicator);
      const left = Number.parseFloat(previous.left);
      const top = Number.parseFloat(previous.top);
      const width = Number.parseFloat(previous.width);
      indicatorMotion?.cancel();
      indicator.style.left = `${nextLeft}px`;
      indicator.style.top = `${nextTop}px`;
      if (animate && [left, top, width].every(Number.isFinite)) {
        const frames = [{ left: `${left}px`, top: `${top}px`, width: `${width}px` }];
        if (top === nextTop && left !== nextLeft) {
          const start = Math.min(left, nextLeft);
          const end = Math.max(left + width, nextLeft + 8);
          frames.push({ left: `${start}px`, top: `${top}px`, width: `${end - start}px`, offset: .5 });
        }
        frames.push({ left: `${nextLeft}px`, top: `${nextTop}px`, width: '8px' });
        indicatorMotion = indicator.animate(frames, slideOptions);
      }
    }
    dots.querySelectorAll('.gallery-dot').forEach((dot, i) => {
      dot.classList.toggle('active', i === target);
      if (i === target) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
  }
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(() => setIndicator(shownIndex));
    observer.observe(dots);
  }
  function stopAuto() { if (timer !== null) clearInterval(timer); timer = null; }
  function startAuto() {
    stopAuto();
    if (!visible || document.hidden || !lightbox.hidden || images.length < 2 || compactViewport.matches) return;
    timer = window.setInterval(() => move(1), intervalMs);
  }
  function restartAuto() { startAuto(); }

  function normalizeIndex(position) {
    return (position + images.length) % images.length;
  }

  function preloadNeighbors() {
    const adjacent = new Map();
    for (const direction of [-1, 1]) {
      const src = images[normalizeIndex(index + direction)];
      if (!src || src === images[index] || adjacent.has(src)) continue;
      const image = neighbors.get(src) || new Image();
      if (!image.getAttribute('src')) {
        image.fetchPriority = 'low';
        image.src = src;
      }
      adjacent.set(src, image);
    }
    neighbors = adjacent;
  }

  function showFrame(next, target, direction) {
    finishSlide?.();
    const previous = preview;
    previous.removeAttribute('id');
    next.id = 'gallery-preview';
    preview = next;
    openButton.insertBefore(next, previous);
    shownIndex = target;
    render();

    const animate = lightbox.hidden && !reducedMotion.matches && typeof next.animate === 'function';
    setIndicator(target, animate);
    if (!animate) {
      previous.remove();
      return;
    }
    previous.className = 'gallery-outgoing';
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
    if (!images.length || target === index) return;
    index = target;
    const request = ++requestId;
    if (!lightbox.hidden) renderFull();
    if (target === shownIndex) {
      preloadNeighbors();
      return;
    }

    const src = images[target];
    const next = neighbors.get(src) || new Image();
    neighbors.delete(src);
    next.fetchPriority = 'high';
    if (!next.getAttribute('src')) next.src = src;
    preloadNeighbors();
    try {
      if (!next.complete || !next.naturalWidth) await next.decode();
      if (request === requestId) showFrame(next, target, direction);
    } catch {
      if (request === requestId) {
        index = shownIndex;
        if (!lightbox.hidden) renderFull();
        preloadNeighbors();
      }
    }
  }

  function move(direction) {
    if (images.length > 1) selectImage(normalizeIndex(index + direction), direction);
  }
  gallery.querySelector('.gallery-prev').addEventListener('click', () => { move(-1); restartAuto(); });
  gallery.querySelector('.gallery-next').addEventListener('click', () => { move(1); restartAuto(); });
  openButton.addEventListener('click', () => {
    if (!images.length) return;
    previousFocus = document.activeElement;
    previousOverflow = document.body.style.overflow;
    stopAuto();
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    renderFull();
    lightbox.querySelector('.lightbox-close').focus();
  });
  function close() {
    lightbox.hidden = true;
    full.removeAttribute('src');
    document.body.style.overflow = previousOverflow;
    previousFocus?.focus();
    startAuto();
  }
  lightbox.querySelector('.lightbox-close').addEventListener('click', close);
  lightbox.querySelector('.lightbox-prev').addEventListener('click', () => move(-1));
  lightbox.querySelector('.lightbox-next').addEventListener('click', () => move(1));
  lightbox.addEventListener('click', e => { if (e.target === lightbox) close(); });
  document.addEventListener('keydown', e => {
    if (lightbox.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
  });
  for (const element of [gallery, lightbox]) {
    let touchX = null;
    element.addEventListener('touchstart', e => { touchX = e.changedTouches[0].screenX; }, { passive: true });
    element.addEventListener('touchend', e => {
      if (touchX === null) return;
      const delta = e.changedTouches[0].screenX - touchX;
      if (Math.abs(delta) > 45) { move(delta > 0 ? -1 : 1); if (element === gallery) restartAuto(); }
      touchX = null;
    }, { passive: true });
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible) startAuto(); else stopAuto();
    }, { threshold: 0.25 });
    observer.observe(gallery);
  } else { visible = true; startAuto(); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopAuto(); else startAuto(); });
  if (compactViewport.addEventListener) compactViewport.addEventListener('change', restartAuto);
  else compactViewport.addListener(restartAuto);
  try {
    const response = await fetch('assets/gallery/index.json', { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const manifest = await response.json();
    if (!Array.isArray(manifest)) throw new Error('Некорректный список галереи');
    images = [...new Set(manifest.filter((path) => typeof path === 'string' && path.startsWith('assets/gallery/')))];
    if (images.length) {
      buildDots();
      openButton.disabled = false;
      render();
      preloadNeighbors();
      startAuto();
    } else {
      gallery.querySelector('.gallery-counter').textContent = 'Нет изображений';
    }
  } catch (error) {
    console.warn('Не удалось загрузить галерею:', error);
    gallery.querySelector('.gallery-counter').textContent = 'Галерея недоступна';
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
    [years, months, days].forEach((value, index) => {
      const number = document.getElementById('server-age-' + ids[index]);
      const label = document.getElementById('server-age-' + ids[index] + '-label');
      if (number) number.textContent = String(value);
      if (label) label.textContent = word(value, forms[index]);
    });
  }
  renderServerAge();
  window.setInterval(() => { if (!document.hidden) renderServerAge(); }, 60_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) renderServerAge(); });
})();
