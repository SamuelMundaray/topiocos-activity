(() => {
  const STORAGE_KEY = "lol_meta_custom_tiers_v1";
  const { fallbackPatch, tierLevels, champions: baseChampions } = window.LOL_META_DATA;

  const state = {
    ddragonVersion: fallbackPatch,
    ddragonMap: {},
    role: "all",
    search: "",
    sort: "meta",
    starFilter: "all",
    customMode: false,
    customStars: loadCustomStars(),
    selectedChampionId: null,
    draggedChampionId: null
  };

  // DOM refs
  const els = {
    patchVersion: document.getElementById("patch-version"),
    kpiTotal: document.getElementById("kpi-total"),
    kpiBestWr: document.getElementById("kpi-best-wr"),
    kpiBestWrSub: document.getElementById("kpi-best-wr-sub"),
    kpiTopPresence: document.getElementById("kpi-top-presence"),
    kpiTopPresenceSub: document.getElementById("kpi-top-presence-sub"),
    tierList: document.getElementById("tier-list"),
    emptyState: document.getElementById("empty-state"),
    roleTabs: document.querySelectorAll(".role-tab"),
    searchInput: document.getElementById("search-input"),
    sortSelect: document.getElementById("sort-select"),
    starFilter: document.getElementById("star-filter"),
    toggleCustomBtn: document.getElementById("toggle-custom-mode"),
    customModeLabel: document.getElementById("custom-mode-label"),
    editorHint: document.getElementById("editor-hint"),
    editorActions: document.getElementById("editor-actions"),
    btnExport: document.getElementById("btn-export"),
    btnReset: document.getElementById("btn-reset"),
    btnClearFilters: document.getElementById("btn-clear-filters"),
    modal: document.getElementById("champion-modal"),
    modalClose: document.getElementById("modal-close"),
    modalHero: document.getElementById("modal-hero"),
    modalAvatar: document.getElementById("modal-avatar"),
    modalRole: document.getElementById("modal-role"),
    modalStars: document.getElementById("modal-stars"),
    modalName: document.getElementById("modal-champ-name"),
    modalTitle: document.getElementById("modal-champ-title"),
    modalWr: document.getElementById("modal-wr"),
    modalPr: document.getElementById("modal-pr"),
    modalBr: document.getElementById("modal-br"),
    modalDiff: document.getElementById("modal-diff"),
    modalReason: document.getElementById("modal-reason"),
    modalSpike: document.getElementById("modal-spike"),
    modalTags: document.getElementById("modal-tags"),
    modalRune: document.getElementById("modal-rune"),
    modalBuild: document.getElementById("modal-build"),
    modalCounters: document.getElementById("modal-counters"),
    modalStarButtons: document.getElementById("modal-star-buttons"),
    toast: document.getElementById("toast")
  };

  let toastTimer = null;

  function loadCustomStars() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveCustomStars() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.customStars));
    } catch {
      // Ignorar si almacenamiento está bloqueado
    }
  }

  function getChampionsWithStars() {
    return baseChampions.map((champ, index) => {
      const customStar = state.customStars[champ.id];
      const stars = typeof customStar === "number" && customStar >= 1 && customStar <= 5
        ? customStar
        : champ.stars;
      const ddInfo = state.ddragonMap[champ.id];
      return {
        ...champ,
        originalIndex: index,
        stars,
        title: ddInfo?.title ? capitalizeFirst(ddInfo.title) : champ.title
      };
    });
  }

  function capitalizeFirst(text) {
    if (!text) return "";
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  function getChampIconUrl(id) {
    return `https://ddragon.leagueoflegends.com/cdn/${state.ddragonVersion}/img/champion/${id}.png`;
  }

  function getChampSplashUrl(id) {
    return `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${id}_0.jpg`;
  }

  function formatStarsText(stars) {
    return "★".repeat(stars) + "☆".repeat(5 - stars);
  }

  function renderStarsMarkup(stars) {
    let html = "";
    for (let i = 1; i <= 5; i += 1) {
      if (i <= stars) {
        html += '<span class="star-filled" aria-hidden="true">★</span>';
      } else {
        html += '<span class="star-empty" aria-hidden="true">☆</span>';
      }
    }
    return html;
  }

  function getFilteredChampions() {
    const query = state.search.trim().toLowerCase();
    const list = getChampionsWithStars().filter((champ) => {
      if (state.role !== "all" && champ.role !== state.role) return false;
      if (state.starFilter !== "all" && champ.stars !== Number(state.starFilter)) return false;
      if (query) {
        const haystack = [
          champ.name,
          champ.title,
          champ.role,
          ...(champ.tags || [])
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      switch (state.sort) {
        case "winRate":
          return b.winRate - a.winRate;
        case "pickRate":
          return b.pickRate - a.pickRate;
        case "banRate":
          return b.banRate - a.banRate;
        case "name":
          return a.name.localeCompare(b.name, "es");
        case "meta":
        default:
          return b.winRate * 0.7 + b.pickRate * 0.3 - (a.winRate * 0.7 + a.pickRate * 0.3);
      }
    });

    return list;
  }

  function updateKPIs(filtered) {
    const all = getChampionsWithStars();
    const source = filtered.length > 0 ? filtered : all;

    els.kpiTotal.textContent = String(filtered.length);

    const fiveStarPool = source.filter((c) => c.stars === 5);
    const wrPool = fiveStarPool.length > 0 ? fiveStarPool : source;
    const bestWrChamp = wrPool.reduce((best, curr) => (curr.winRate > best.winRate ? curr : best), wrPool[0]);

    if (bestWrChamp) {
      els.kpiBestWr.textContent = `${bestWrChamp.name} (${bestWrChamp.winRate.toFixed(1)}%)`;
      els.kpiBestWrSub.textContent = `${bestWrChamp.role} · ${formatStarsText(bestWrChamp.stars)}`;
    } else {
      els.kpiBestWr.textContent = "—";
      els.kpiBestWrSub.textContent = "Sin datos";
    }

    const topPresenceChamp = source.reduce((best, curr) => {
      const currPres = curr.pickRate + curr.banRate;
      const bestPres = best.pickRate + best.banRate;
      return currPres > bestPres ? curr : best;
    }, source[0]);

    if (topPresenceChamp) {
      const presence = (topPresenceChamp.pickRate + topPresenceChamp.banRate).toFixed(1);
      els.kpiTopPresence.textContent = `${topPresenceChamp.name} (${presence}%)`;
      els.kpiTopPresenceSub.textContent = `Pick ${topPresenceChamp.pickRate}% · Ban ${topPresenceChamp.banRate}%`;
    } else {
      els.kpiTopPresence.textContent = "—";
      els.kpiTopPresenceSub.textContent = "Pick + Ban Rate";
    }
  }

  function createChampionCard(champ) {
    const card = document.createElement("div");
    card.className = "champ-card";
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `${champ.name}, ${champ.role}, ${champ.stars} estrellas, Win Rate ${champ.winRate}%`);
    card.dataset.id = champ.id;
    card.draggable = state.customMode;

    const wrClass = champ.winRate >= 51.2 ? "wr-pill--high" : champ.winRate >= 49.5 ? "wr-pill--mid" : "wr-pill--low";
    const initials = champ.name.slice(0, 2).toUpperCase();

    card.innerHTML = `
      <div class="champ-top">
        <div class="champ-avatar">
          <img src="${getChampIconUrl(champ.id)}" alt="${champ.name}" loading="lazy" />
        </div>
        <div class="champ-meta">
          <h3 class="champ-name">${champ.name}</h3>
          <span class="champ-role">${champ.role}</span>
        </div>
      </div>
      <div class="champ-stats">
        <span class="wr-pill ${wrClass}">${champ.winRate.toFixed(1)}% WR</span>
        <span class="pr-text">${champ.pickRate.toFixed(1)}% PR</span>
      </div>
      <div class="quick-move" aria-label="Mover nivel de estrellas">
        <button type="button" class="quick-move-btn" data-move="up" ${champ.stars >= 5 ? "disabled" : ""} title="Subir 1 estrella">▲ Subir</button>
        <button type="button" class="quick-move-btn" data-move="down" ${champ.stars <= 1 ? "disabled" : ""} title="Bajar 1 estrella">▼ Bajar</button>
      </div>
    `;

    const img = card.querySelector("img");
    img.addEventListener("error", () => {
      const avatar = card.querySelector(".champ-avatar");
      avatar.innerHTML = `<span class="champ-fallback">${initials}</span>`;
    });

    card.addEventListener("click", (event) => {
      const moveBtn = event.target.closest(".quick-move-btn");
      if (moveBtn) {
        event.stopPropagation();
        const dir = moveBtn.dataset.move;
        const nextStars = dir === "up" ? Math.min(5, champ.stars + 1) : Math.max(1, champ.stars - 1);
        moveChampionToTier(champ.id, nextStars);
        return;
      }
      openChampionModal(champ.id);
    });

    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        if (event.target.closest(".quick-move-btn")) return;
        event.preventDefault();
        openChampionModal(champ.id);
      }
    });

    if (state.customMode) {
      card.addEventListener("dragstart", (event) => {
        state.draggedChampionId = champ.id;
        card.classList.add("is-dragging");
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", champ.id);
        }
      });

      card.addEventListener("dragend", () => {
        state.draggedChampionId = null;
        card.classList.remove("is-dragging");
        document.querySelectorAll(".tier-row.is-drop-target").forEach((row) => {
          row.classList.remove("is-drop-target");
        });
      });
    }

    return card;
  }

  function renderTierList() {
    const filtered = getFilteredChampions();
    updateKPIs(filtered);

    els.tierList.innerHTML = "";

    const visibleTiers = tierLevels.filter(
      (tier) => state.starFilter === "all" || Number(state.starFilter) === tier.stars
    );

    const hasAnyChampion = filtered.length > 0 || state.customMode;
    els.emptyState.hidden = hasAnyChampion;
    els.tierList.hidden = !hasAnyChampion;

    if (!hasAnyChampion) return;

    visibleTiers.forEach((tier) => {
      const row = document.createElement("article");
      row.className = "tier-row";
      row.dataset.stars = String(tier.stars);

      const tierChamps = filtered.filter((c) => c.stars === tier.stars);

      row.innerHTML = `
        <header class="tier-header">
          <div class="tier-stars" aria-label="${tier.stars} de 5 estrellas">
            ${renderStarsMarkup(tier.stars)}
          </div>
          <h2 class="tier-title">${tier.title}</h2>
          <p class="tier-subtitle">${tier.subtitle}</p>
          <span class="tier-count">${tierChamps.length} ${tierChamps.length === 1 ? "campeón" : "campeones"}</span>
        </header>
        <div class="tier-grid"></div>
      `;

      const grid = row.querySelector(".tier-grid");
      if (tierChamps.length === 0) {
        const emptyMsg = document.createElement("div");
        emptyMsg.className = "tier-empty-msg";
        emptyMsg.textContent = state.customMode
          ? "Arrastra un campeón aquí para asignarlo a este nivel de estrellas."
          : "No hay campeones en este nivel con los filtros actuales.";
        grid.appendChild(emptyMsg);
      } else {
        tierChamps.forEach((champ) => {
          grid.appendChild(createChampionCard(champ));
        });
      }

      if (state.customMode) {
        row.addEventListener("dragover", (event) => {
          event.preventDefault();
          if (event.dataTransfer) {
            event.dataTransfer.dropEffect = "move";
          }
          row.classList.add("is-drop-target");
        });

        row.addEventListener("dragleave", (event) => {
          if (!row.contains(event.relatedTarget)) {
            row.classList.remove("is-drop-target");
          }
        });

        row.addEventListener("drop", (event) => {
          event.preventDefault();
          row.classList.remove("is-drop-target");
          const droppedId = event.dataTransfer?.getData("text/plain") || state.draggedChampionId;
          if (droppedId) {
            moveChampionToTier(droppedId, tier.stars);
          }
        });
      }

      els.tierList.appendChild(row);
    });
  }

  function moveChampionToTier(champId, newStars) {
    const targetChamp = baseChampions.find((c) => c.id === champId);
    if (!targetChamp) return;

    if (newStars === targetChamp.stars) {
      delete state.customStars[champId];
    } else {
      state.customStars[champId] = newStars;
    }
    saveCustomStars();
    renderTierList();

    if (state.selectedChampionId === champId && !els.modal.hidden) {
      openChampionModal(champId);
    }

    showToast(`${targetChamp.name} movido a ${newStars} ${newStars === 1 ? "estrella" : "estrellas"}.`);
  }

  function openChampionModal(champId) {
    const champ = getChampionsWithStars().find((c) => c.id === champId);
    if (!champ) return;

    state.selectedChampionId = champId;

    els.modalHero.style.backgroundImage = `url("${getChampSplashUrl(champ.id)}")`;
    els.modalAvatar.src = getChampIconUrl(champ.id);
    els.modalAvatar.alt = champ.name;
    els.modalAvatar.onerror = () => {
      els.modalAvatar.removeAttribute("src");
    };

    els.modalRole.textContent = champ.role;
    els.modalStars.textContent = `${formatStarsText(champ.stars)} (${champ.stars}★)`;
    els.modalName.textContent = champ.name;
    els.modalTitle.textContent = champ.title;

    els.modalWr.textContent = `${champ.winRate.toFixed(1)}%`;
    els.modalPr.textContent = `${champ.pickRate.toFixed(1)}%`;
    els.modalBr.textContent = `${champ.banRate.toFixed(1)}%`;
    els.modalDiff.textContent = champ.difficulty;

    els.modalReason.textContent = champ.reason;
    els.modalSpike.textContent = champ.spike;
    els.modalRune.textContent = champ.rune;
    els.modalBuild.textContent = champ.build;
    els.modalCounters.textContent = champ.counters;

    els.modalTags.innerHTML = "";
    (champ.tags || []).forEach((tag) => {
      const span = document.createElement("span");
      span.className = "tag-chip";
      span.textContent = tag;
      els.modalTags.appendChild(span);
    });

    els.modalStarButtons.innerHTML = "";
    for (let s = 5; s >= 1; s -= 1) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `modal-star-btn${champ.stars === s ? " is-current" : ""}`;
      btn.textContent = `${s}★`;
      btn.addEventListener("click", () => {
        if (!state.customMode) {
          setCustomMode(true);
        }
        moveChampionToTier(champ.id, s);
      });
      els.modalStarButtons.appendChild(btn);
    }

    els.modal.hidden = false;
    document.body.style.overflow = "hidden";
    els.modalClose.focus();
  }

  function closeChampionModal() {
    els.modal.hidden = true;
    document.body.style.overflow = "";
    state.selectedChampionId = null;
  }

  function setCustomMode(enabled) {
    state.customMode = enabled;
    document.body.classList.toggle("custom-mode", enabled);
    els.toggleCustomBtn.setAttribute("aria-pressed", String(enabled));
    els.customModeLabel.textContent = enabled ? "Modo Personalizado Activo" : "Personalizar Tier List";
    els.editorHint.textContent = enabled
      ? "Arrastra tarjetas entre niveles o usa ▲/▼ para mover campeones. Tus cambios se guardan automáticamente."
      : "Haz clic en cualquier campeón para ver su análisis del meta, o activa el modo personalizable para mover campeones entre estrellas.";
    els.editorActions.hidden = !enabled;
    renderTierList();
  }

  function exportSummary() {
    const champs = getChampionsWithStars();
    const lines = [`LoL Meta Tier List — Parche ${els.patchVersion.textContent}`];
    tierLevels.forEach((tier) => {
      const names = champs
        .filter((c) => c.stars === tier.stars && (state.role === "all" || c.role === state.role))
        .map((c) => `${c.name} (${c.role})`)
        .join(", ");
      lines.push(`${formatStarsText(tier.stars)} [${tier.stars}★]: ${names || "—"}`);
    });

    const text = lines.join("\n");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast("Resumen copiado al portapapeles."),
        () => showToast("No se pudo copiar automáticamente.")
      );
    } else {
      showToast("Tu navegador no permite copiar automáticamente.");
    }
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 2600);
  }

  async function syncDataDragon() {
    try {
      const verRes = await fetch("https://ddragon.leagueoflegends.com/api/versions.json");
      if (!verRes.ok) return;
      const versions = await verRes.json();
      if (Array.isArray(versions) && versions.length > 0) {
        state.ddragonVersion = versions[0];
        const shortPatch = versions[0].split(".").slice(0, 2).join(".");
        els.patchVersion.textContent = shortPatch;
      }

      const champRes = await fetch(
        `https://ddragon.leagueoflegends.com/cdn/${state.ddragonVersion}/data/es_MX/champion.json`
      );
      if (champRes.ok) {
        const champPayload = await champRes.json();
        if (champPayload && champPayload.data) {
          state.ddragonMap = champPayload.data;
        }
      }
      renderTierList();
    } catch {
      // Si el usuario está sin conexión, mantiene la versión y textos locales sin errores.
    }
  }

  function bindEvents() {
    els.roleTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        els.roleTabs.forEach((t) => {
          t.classList.remove("is-active");
          t.setAttribute("aria-selected", "false");
        });
        tab.classList.add("is-active");
        tab.setAttribute("aria-selected", "true");
        state.role = tab.dataset.role;
        renderTierList();
      });
    });

    els.searchInput.addEventListener("input", (event) => {
      state.search = event.target.value;
      renderTierList();
    });

    els.sortSelect.addEventListener("change", (event) => {
      state.sort = event.target.value;
      renderTierList();
    });

    els.starFilter.addEventListener("change", (event) => {
      state.starFilter = event.target.value;
      renderTierList();
    });

    els.toggleCustomBtn.addEventListener("click", () => {
      setCustomMode(!state.customMode);
    });

    els.btnExport.addEventListener("click", exportSummary);

    els.btnReset.addEventListener("click", () => {
      state.customStars = {};
      saveCustomStars();
      renderTierList();
      showToast("Tier list restablecida al meta oficial.");
    });

    els.btnClearFilters.addEventListener("click", () => {
      state.role = "all";
      state.search = "";
      state.starFilter = "all";
      state.sort = "meta";
      els.searchInput.value = "";
      els.starFilter.value = "all";
      els.sortSelect.value = "meta";
      els.roleTabs.forEach((t) => {
        const active = t.dataset.role === "all";
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", String(active));
      });
      renderTierList();
    });

    els.modalClose.addEventListener("click", closeChampionModal);
    els.modal.addEventListener("click", (event) => {
      if (event.target === els.modal) {
        closeChampionModal();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !els.modal.hidden) {
        closeChampionModal();
      }
    });
  }

  function init() {
    els.patchVersion.textContent = fallbackPatch.split(".").slice(0, 2).join(".");
    bindEvents();
    renderTierList();
    syncDataDragon();
  }

  init();
})();
