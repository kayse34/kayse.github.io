(() => {
  "use strict";

  const config = window.KAYSE_CONFIG || {};
  const serverIp = String(config.serverIp || "kayse.sosal.today");
  const ipNode = document.getElementById("server-ip");
  if (ipNode) {
    ipNode.textContent = serverIp;
    ipNode.dataset.tooltip = "Нажми, чтобы скопировать";
    ipNode.setAttribute("aria-label", `Скопировать IP сервера: ${serverIp}`);
  }
  document.title = `KAYSE — ${serverIp}`;

  // Статус Minecraft-сервера: запрос к внешнему MCStatus API раз в 60 секунд.
  const statusIndicator = document.getElementById("status-indicator");
  const statusLabel = document.getElementById("status-label");
  const statusPlayers = document.getElementById("status-players");
  const statusRefresh = document.getElementById("status-refresh");
  const statusChecked = document.getElementById("status-checked");
  const STATUS_UPDATE_SECONDS = 60;
  let secondsUntilUpdate = STATUS_UPDATE_SECONDS;
  let statusRequestInProgress = false;

  function setServerStatus(state, label) {
    if (statusIndicator) {
      statusIndicator.classList.remove("is-loading", "is-online", "is-offline", "is-error");
      statusIndicator.classList.add(state);
    }
    if (statusLabel) statusLabel.textContent = label;
  }

  function updateStatusCountdown() {
    if (statusRefresh) statusRefresh.textContent = `Обновление через ${secondsUntilUpdate} сек.`;
  }

  async function refreshServerStatus() {
    if (statusRequestInProgress || !serverIp) return;
    statusRequestInProgress = true;
    try {
      const endpoint = `https://api.mcstatus.io/v2/status/java/${encodeURIComponent(serverIp)}`;
      const response = await fetch(endpoint, { headers: { Accept: "application/json" }, cache: "no-store" });
      if (!response.ok) throw new Error(`MCStatus API: ${response.status}`);
      const data = await response.json();

      if (data.online) {
        setServerStatus("is-online", "СЕРВЕР ОНЛАЙН");
        const online = Number(data.players?.online);
        const max = Number(data.players?.max);
        statusPlayers.textContent = `${Number.isFinite(online) ? online : 0} / ${Number.isFinite(max) ? max : "—"} ИГРОКОВ`;
      } else {
        setServerStatus("is-offline", "СЕРВЕР ОФЛАЙН");
        statusPlayers.textContent = "0 / — ИГРОКОВ";
      }
      if (statusChecked) {
        statusChecked.textContent = `Проверено: ${new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;
      }
    } catch (error) {
      setServerStatus("is-error", "СТАТУС НЕДОСТУПЕН");
      if (statusPlayers) statusPlayers.textContent = "— / — ИГРОКОВ";
      if (statusChecked) statusChecked.textContent = "Не удалось получить данные";
    } finally {
      statusRequestInProgress = false;
      secondsUntilUpdate = STATUS_UPDATE_SECONDS;
      updateStatusCountdown();
    }
  }

  if (statusIndicator && statusLabel && statusPlayers && statusRefresh && statusChecked) {
    refreshServerStatus();
    window.setInterval(() => {
      secondsUntilUpdate = Math.max(0, secondsUntilUpdate - 1);
      updateStatusCountdown();
      if (secondsUntilUpdate === 0) refreshServerStatus();
    }, 1000);
  }

  // Правила сервера
  const rulesList = document.getElementById("rules-list");
  if (rulesList && Array.isArray(config.rules)) {
    rulesList.replaceChildren();

    config.rules.forEach((group, groupIndex) => {
      const section = document.createElement("section");
      section.className = "rule-group";

      const heading = document.createElement("h2");
      heading.className = "rule-title";
      const number = document.createElement("span");
      number.className = "rule-number";
      number.textContent = `${groupIndex + 1}.`;
      const title = document.createElement("span");
      title.textContent = String(group.title || `Раздел ${groupIndex + 1}`);
      heading.append(number, title);
      section.append(heading);

      (Array.isArray(group.subsections) ? group.subsections : []).forEach((sub, subIndex) => {
        const subsection = document.createElement("div");
        subsection.className = "rule-subsection";

        const subheading = document.createElement("h3");
        subheading.className = "rule-subtitle";
        const subnumber = document.createElement("span");
        subnumber.className = "rule-subnumber-heading";
        subnumber.textContent = `${groupIndex + 1}.${subIndex + 1}.`;
        const subname = document.createElement("span");
        subname.textContent = String(sub.title || `Подраздел ${groupIndex + 1}.${subIndex + 1}`);
        subheading.append(subnumber, subname);
        subsection.append(subheading);

        if (Array.isArray(sub.items) && sub.items.length) {
          const list = document.createElement("ul");
          list.className = "rule-points";
          sub.items.forEach((ruleText) => {
            const item = document.createElement("li");
            item.textContent = String(ruleText);
            list.append(item);
          });
          subsection.append(list);
        }

        section.append(subsection);
      });

      rulesList.append(section);
    });
  }

  // Важные примечания к правилам
  renderTextList("important-notes-list", config.importantNotes, "li");

  // Новости: сначала показываются две самые свежие записи. Остальные можно раскрыть кнопкой.
  const newsList = document.getElementById("news-list");
  const showMoreNews = document.getElementById("show-more-news");
  if (newsList) {
    newsList.replaceChildren();
    const newsItems = (Array.isArray(config.news) ? [...config.news] : []).sort((a, b) => {
      return parseNewsDate(b.date) - parseNewsDate(a.date);
    });
    let showAllNews = false;

    const renderNews = () => {
      newsList.replaceChildren();
      const visibleNews = showAllNews ? newsItems : newsItems.slice(0, 2);
      if (!newsItems.length) {
        const empty = document.createElement("p");
        empty.className = "empty-news";
        empty.textContent = "Пока новостей нет. Новые объявления появятся здесь.";
        newsList.append(empty);
      } else {
        visibleNews.forEach((newsItem) => {
          const article = document.createElement("article");
          article.className = "news-card";

          const date = document.createElement("time");
          date.className = "news-date";
          date.textContent = String(newsItem.date || "Дата не указана");

          const title = document.createElement("h3");
          title.className = "news-title";
          title.textContent = String(newsItem.title || "Без заголовка");

          const body = document.createElement("p");
          body.className = "news-text";
          body.textContent = String(newsItem.text || "");

          article.append(date, title, body);
          newsList.append(article);
        });
      }

      if (showMoreNews) {
        showMoreNews.hidden = newsItems.length <= 2;
        showMoreNews.textContent = showAllNews ? "СКРЫТЬ" : "ПОКАЗАТЬ БОЛЬШЕ";
      }
    };

    if (showMoreNews) {
      showMoreNews.addEventListener("click", () => {
        showAllNews = !showAllNews;
        renderNews();
      });
    }
    renderNews();
  }

  function parseNewsDate(value) {
    const text = String(value || "").trim();
    const match = text.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (match) return new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1])).getTime();
    const parsed = Date.parse(text);
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  // Инструкции для новых игроков и преимущества сервера
  renderTextList("how-to-play-list", config.howToPlay, "li");
  renderTextList("advantages-list", config.advantages, "li");

  function renderTextList(elementId, values, itemTag) {
    const list = document.getElementById(elementId);
    if (!list) return;
    list.replaceChildren();
    if (!Array.isArray(values)) return;

    values.forEach((value) => {
      const item = document.createElement(itemTag);
      if (value && typeof value === "object" && !Array.isArray(value)) {
        const heading = document.createElement("strong");
        heading.className = "info-item-title";
        heading.textContent = String(value.title || "");
        const description = document.createElement("span");
        description.className = "info-item-description";
        description.textContent = String(value.text || "");
        item.append(heading, description);
        item.classList.add("rich-info-item");
      } else {
        item.textContent = String(value);
      }
      list.append(item);
    });
  }

  // Ссылки на сообщества и поддержку проекта
  for (const [id, rawUrl] of [
    ["discord-link", config.discordUrl],
    ["twitch-link", config.twitchUrl],
    ["donation-link", config.donationUrl]
  ]) {
    const link = document.getElementById(id);
    if (!link) continue;
    const url = typeof rawUrl === "string" ? rawUrl.trim() : "";
    if (isSafeUrl(url)) {
      link.href = url;
      link.classList.remove("is-unconfigured");
      link.removeAttribute("aria-disabled");
      link.removeAttribute("tabindex");
      link.removeAttribute("title");
    } else {
      link.href = "#";
      link.classList.add("is-unconfigured");
      link.setAttribute("aria-disabled", "true");
      link.setAttribute("tabindex", "-1");
      link.title = "Добавь ссылку в config.js";
      link.addEventListener("click", (event) => event.preventDefault());
    }
  }

  function isSafeUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" || url.protocol === "http:";
    } catch {
      return false;
    }
  }

  // Копирование IP. При копировании адрес на короткое время становится серым.
  const ipWrap = document.querySelector(".server-ip-wrap");
  const copyTargets = [
    ipWrap,
    document.getElementById("copy-ip")
  ].filter(Boolean);
  const copyLabel = document.getElementById("copy-label");
  const copyStatus = document.getElementById("copy-status");
  let feedbackTimer;

  async function copyServerIp() {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(serverIp);
      } else {
        const field = document.createElement("textarea");
        field.value = serverIp;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.append(field);
        field.select();
        const success = document.execCommand("copy");
        field.remove();
        if (!success) throw new Error("Copy failed");
      }

      if (ipNode) {
        ipNode.classList.add("is-copied");
      }
      if (copyLabel) copyLabel.textContent = "СКОПИРОВАНО";
      if (copyStatus) copyStatus.textContent = "IP скопирован в буфер обмена";

      window.clearTimeout(feedbackTimer);
      feedbackTimer = window.setTimeout(() => {
        if (ipNode) ipNode.classList.remove("is-copied");
        if (copyLabel) copyLabel.textContent = "СКОПИРОВАТЬ IP";
        if (copyStatus) copyStatus.textContent = "";
      }, 850);
    } catch {
      if (copyStatus) copyStatus.textContent = `Не удалось скопировать. Скопируй вручную: ${serverIp}`;
    }
  }

  copyTargets.forEach((target) => {
    target.addEventListener("click", copyServerIp);
  });
})();
