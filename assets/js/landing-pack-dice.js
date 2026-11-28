/**
 * Landing pack picker. Opens after a census choice, names the pack, then
 * starts the shift. One pack still settles on that pack. Skill starts do not
 * use this dialog.
 */
(function () {
    const CATALOG_URL = 'game/events/scenarios/unit-pack-catalog.json';
    const dialog = document.getElementById('pack-dice-dialog');
    const titleEl = document.getElementById('pack-dice-title');
    const ledeEl = document.getElementById('pack-dice-lede');
    const stageEl = document.getElementById('pack-dice-stage');
    const pipsEl = document.getElementById('pack-dice-pips');
    const nameEl = document.getElementById('pack-dice-name');
    const statusEl = document.getElementById('pack-dice-status');
    const listEl = document.getElementById('pack-dice-list');
    const summaryEl = document.getElementById('pack-dice-packs-summary');
    const pauseBtn = document.getElementById('pack-dice-pause');
    const startBtn = document.getElementById('pack-dice-start');
    const backBtn = document.getElementById('pack-dice-back');
    const liveEl = document.getElementById('pack-dice-live');

    if (!dialog || !listEl || !pauseBtn || !startBtn || !backBtn) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const SHIFT_LABEL = { night: 'Night shift', day: 'Day shift' };
    const MODE_LABEL = {
        full: 'Full load',
        minus1: 'No admission',
        admitStart: 'Admission — start of shift',
        admitMiddle: 'Admission — middle of shift'
    };
    const PIP_DOTS = {
        1: [4],
        2: [0, 8],
        3: [0, 4, 8],
        4: [0, 2, 6, 8],
        5: [0, 2, 4, 6, 8],
        6: [0, 2, 3, 5, 6, 8]
    };

    let catalogPacks = null;
    let packs = [];
    let currentIndex = 0;
    let landed = false;
    let paused = false;
    let navigating = false;
    let rollTimer = 0;
    let countdownTimer = 0;
    let pipTimer = 0;
    let hrefForPack = null;
    let onBack = null;

    function escapeHtml(value) {
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function prefersReducedMotion() {
        return motionQuery.matches;
    }

    function clearTimers() {
        clearTimeout(rollTimer);
        clearTimeout(countdownTimer);
        clearInterval(pipTimer);
        rollTimer = 0;
        countdownTimer = 0;
        pipTimer = 0;
    }

    function currentPack() {
        return packs[currentIndex] || null;
    }

    function currentTitle() {
        return currentPack()?.title || 'Assignment pack';
    }

    function ensureTitles(list) {
        const seen = new Set();
        return list.map((pack, index) => {
            let title = String(pack.title || '').trim();
            if (!title) {
                title = pack.id ? `Assignment ${pack.id}` : `Assignment ${index + 1}`;
            }
            let unique = title;
            let n = 2;
            while (seen.has(unique)) {
                unique = `${title} (${n})`;
                n += 1;
            }
            seen.add(unique);
            return { ...pack, title: unique };
        });
    }

    function renderPips(face) {
        if (!pipsEl) return;
        const on = new Set(PIP_DOTS[face] || PIP_DOTS[1]);
        pipsEl.innerHTML = '';
        for (let i = 0; i < 9; i += 1) {
            const dot = document.createElement('span');
            dot.className = on.has(i) ? 'pack-die__dot is-on' : 'pack-die__dot';
            pipsEl.appendChild(dot);
        }
    }

    function spinPips() {
        clearInterval(pipTimer);
        let face = 1;
        pipTimer = setInterval(() => {
            face = face % 6 + 1;
            renderPips(face);
        }, 140);
    }

    function renderSelection() {
        const title = currentTitle();
        if (nameEl) nameEl.textContent = title;
        if (!prefersReducedMotion() || landed || paused) {
            renderPips((currentIndex % 6) + 1);
        }
        const options = listEl.querySelectorAll('[role="option"]');
        options.forEach((option, index) => {
            const on = index === currentIndex;
            option.classList.toggle('is-current', on);
            option.classList.toggle('is-landed', on && (landed || paused));
            option.setAttribute('aria-selected', on ? 'true' : 'false');
            option.tabIndex = on ? 0 : -1;
        });
        const current = listEl.querySelector('.is-current');
        if (current && listEl.closest('details')?.open) {
            current.scrollIntoView({ block: 'nearest' });
        }
        if (current) listEl.setAttribute('aria-activedescendant', current.id);
    }

    function renderList() {
        listEl.innerHTML = '';
        packs.forEach((pack, index) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'pack-dice-option';
            btn.id = `pack-dice-opt-${index}`;
            btn.setAttribute('role', 'option');
            const blurb = pack.blurb
                ? `<span class="pack-dice-option__blurb">${escapeHtml(pack.blurb)}</span>`
                : '';
            const census = pack.census
                ? `<span class="pack-dice-option__census">${escapeHtml(String(pack.census))} patients</span>`
                : '';
            btn.innerHTML = `<span class="pack-dice-option__title">${escapeHtml(pack.title)}</span>${blurb}${census}`;
            btn.addEventListener('click', () => selectPack(index));
            listEl.appendChild(btn);
        });
        if (summaryEl) summaryEl.textContent = `All packs (${packs.length})`;
        renderSelection();
    }

    function syncButtons() {
        const canStart = !navigating && packs.length > 0 && (landed || paused || packs.length === 1);
        startBtn.disabled = !canStart;
        pauseBtn.disabled = navigating || packs.length === 0;
        pauseBtn.textContent = paused ? 'Resume' : 'Pause';
        pauseBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
    }

    function announce(text) {
        if (!liveEl) return;
        liveEl.textContent = '';
        liveEl.textContent = text;
    }

    function startCountdown() {
        clearTimeout(countdownTimer);
        let left = 2;
        const title = currentTitle();
        if (statusEl) statusEl.textContent = `This shift: ${title} — starting in ${left}s`;
        const tick = () => {
            if (paused || navigating || !dialog.open) return;
            left -= 1;
            if (left <= 0) {
                go();
                return;
            }
            if (statusEl) statusEl.textContent = `This shift: ${title} — starting in ${left}s`;
            countdownTimer = setTimeout(tick, 1000);
        };
        countdownTimer = setTimeout(tick, 1000);
    }

    function finishLand() {
        clearInterval(pipTimer);
        pipTimer = 0;
        clearTimeout(rollTimer);
        rollTimer = 0;
        landed = true;
        paused = false;
        dialog.classList.remove('is-paused');
        stageEl?.classList.remove('is-rolling');
        stageEl?.classList.add('is-settled');
        renderSelection();
        const title = currentTitle();
        if (statusEl) statusEl.textContent = `This shift: ${title}`;
        announce(title);
        syncButtons();
        if (currentPack()?.url) startCountdown();
    }

    function buildSchedule(count, from, to) {
        const distance = (to - from + count) % count;
        let steps = count + distance;
        const intervals = [];
        for (let i = 0; i < steps; i += 1) intervals.push(180);
        while (intervals.reduce((sum, ms) => sum + ms, 0) < 2800) {
            for (let i = 0; i < count; i += 1) intervals.push(160);
            steps += count;
        }
        const ease = [280, 360, 460, 560];
        const easeStart = Math.max(0, intervals.length - ease.length);
        for (let i = 0; i < ease.length && easeStart + i < intervals.length; i += 1) {
            intervals[easeStart + i] = ease[i];
        }
        return intervals;
    }

    function startRoll() {
        clearTimers();
        paused = false;
        landed = false;
        dialog.classList.remove('is-paused');
        stageEl?.classList.remove('is-settled');
        if (statusEl) statusEl.textContent = 'Rolling…';
        announce('Choosing a pack…');
        const count = packs.length;
        if (!count) {
            syncButtons();
            return;
        }
        if (prefersReducedMotion()) {
            currentIndex = count === 1 ? 0 : Math.floor(Math.random() * count);
            finishLand();
            return;
        }
        if (count === 1) {
            currentIndex = 0;
            stageEl?.classList.add('is-rolling');
            renderSelection();
            spinPips();
            syncButtons();
            rollTimer = setTimeout(() => finishLand(), 1400);
            return;
        }
        const targetIndex = Math.floor(Math.random() * count);
        const from = (targetIndex + 1) % count;
        currentIndex = from;
        const intervals = buildSchedule(count, from, targetIndex);
        stageEl?.classList.add('is-rolling');
        renderSelection();
        syncButtons();
        let step = 0;
        const tick = () => {
            if (paused || navigating || !dialog.open) return;
            currentIndex = (currentIndex + 1) % count;
            renderSelection();
            step += 1;
            if (step >= intervals.length) {
                finishLand();
                return;
            }
            rollTimer = setTimeout(tick, intervals[step]);
        };
        rollTimer = setTimeout(tick, intervals[0] || 180);
    }

    function selectPack(index) {
        if (navigating || index < 0 || index >= packs.length) return;
        clearTimers();
        currentIndex = index;
        finishLand();
    }

    function moveSelection(delta, edge) {
        if (!packs.length || navigating) return;
        if (edge === 'start') {
            selectPack(0);
            return;
        }
        if (edge === 'end') {
            selectPack(packs.length - 1);
            return;
        }
        const next = (currentIndex + delta + packs.length) % packs.length;
        selectPack(next);
    }

    function pauseOrResume() {
        if (navigating || !packs.length) return;
        if (paused) {
            startRoll();
            return;
        }
        paused = true;
        clearTimers();
        landed = true;
        dialog.classList.add('is-paused');
        stageEl?.classList.remove('is-rolling');
        stageEl?.classList.add('is-settled');
        const title = currentTitle();
        if (statusEl) statusEl.textContent = `Paused — ${title}`;
        if (nameEl) nameEl.textContent = title;
        renderSelection();
        syncButtons();
    }

    function go() {
        if (navigating) return;
        const pack = currentPack();
        if (!pack?.url || typeof hrefForPack !== 'function') return;
        const href = hrefForPack(pack.url);
        if (!href) return;
        navigating = true;
        clearTimers();
        syncButtons();
        window.location.href = href;
    }

    function close() {
        clearTimers();
        paused = false;
        landed = false;
        navigating = false;
        dialog.classList.remove('is-paused');
        stageEl?.classList.remove('is-rolling', 'is-settled');
        if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    }

    function back() {
        const resume = onBack;
        close();
        if (typeof resume === 'function') resume();
    }

    async function loadCatalog() {
        if (catalogPacks) return catalogPacks;
        const response = await fetch(CATALOG_URL, { cache: 'no-cache' });
        if (!response.ok) throw new Error(`catalog ${response.status}`);
        const data = await response.json();
        catalogPacks = Array.isArray(data.packs) ? data.packs : [];
        return catalogPacks;
    }

    function packsForDepartment(department, area, workload, shift) {
        const wantedArea = area ? String(area) : '';
        const wantedWorkload = workload ? String(workload) : '';
        const wantedShift = shift ? String(shift) : '';
        return (catalogPacks || []).filter((pack) => (
            pack
            && pack.selectable === true
            && pack.role === 'unit-assignment'
            && pack.department === department
            && pack.url
            && (!wantedArea || pack.area === wantedArea)
            && (!wantedWorkload || pack.workload === wantedWorkload)
            && (!wantedShift || !pack.shift || pack.shift === wantedShift)
        ));
    }

    async function open(options) {
        const opts = options || {};
        hrefForPack = typeof opts.hrefForPack === 'function' ? opts.hrefForPack : null;
        onBack = typeof opts.onBack === 'function' ? opts.onBack : null;
        navigating = false;
        const department = String(opts.department || '');
        const departmentLabel = String(opts.departmentLabel || 'Unit');
        if (titleEl) titleEl.textContent = `${departmentLabel} — choosing a pack`;
        if (ledeEl) {
            const shiftLabel = SHIFT_LABEL[opts.shift] || 'Shift';
            const modeLabel = opts.areaLabel || MODE_LABEL[opts.mode] || 'Full load';
            ledeEl.textContent = `${shiftLabel} · ${modeLabel}`;
        }
        let matched = [];
        try {
            await loadCatalog();
            matched = packsForDepartment(department, opts.area, opts.workload, opts.shift);
        } catch (err) {
            console.warn('Pack catalog unavailable; using the unit tile pack.', err);
            catalogPacks = null;
            matched = [];
        }
        if (!matched.length && opts.fallbackUrl) {
            matched = [{
                id: 'tile-fallback',
                title: opts.fallbackTitle || `${departmentLabel} assignment`,
                url: opts.fallbackUrl,
                department,
                role: 'unit-assignment',
                selectable: true
            }];
        }
        packs = ensureTitles(matched);
        currentIndex = 0;
        renderList();
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
        if (!packs.length || !packs[0].url) {
            clearTimers();
            landed = false;
            if (statusEl) statusEl.textContent = 'No pack is available.';
            if (nameEl) nameEl.textContent = '';
            syncButtons();
            return;
        }
        startRoll();
    }

    pauseBtn.addEventListener('click', () => pauseOrResume());
    startBtn.addEventListener('click', () => go());
    backBtn.addEventListener('click', () => back());
    dialog.addEventListener('cancel', (event) => {
        event.preventDefault();
        back();
    });
    dialog.addEventListener('keydown', (event) => {
        const target = event.target;
        const nativeAction = target?.closest?.('#pack-dice-pause, #pack-dice-start, #pack-dice-back, #pack-dice-list, summary');
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            moveSelection(1);
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            moveSelection(-1);
        } else if (event.key === 'Home') {
            event.preventDefault();
            moveSelection(0, 'start');
        } else if (event.key === 'End') {
            event.preventDefault();
            moveSelection(0, 'end');
        } else if ((event.key === ' ' || event.key === 'p' || event.key === 'P') && !nativeAction) {
            event.preventDefault();
            pauseOrResume();
        } else if (event.key === 'Enter' && !nativeAction && !startBtn.disabled) {
            event.preventDefault();
            go();
        }
    });
    window.addEventListener('pagehide', () => clearTimers());
    if (typeof motionQuery.addEventListener === 'function') {
        motionQuery.addEventListener('change', () => {
            if (!dialog.open || navigating) return;
            if (prefersReducedMotion()) {
                clearTimers();
                finishLand();
            }
        });
    }

    window.RNLandingPackDice = { open, close };
})();
