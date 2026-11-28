/**
 * Department picker — census / admission start options before entering the game.
 * Modes: full | minus1 | admitStart | admitMiddle
 * Shift kind: night (moon) | day (sun) — remaps pack times in-game when needed.
 */
(function () {
    const dialog = document.getElementById('census-choice-dialog');
    const edDialog = document.getElementById('ed-area-dialog');
    const subacuteDialog = document.getElementById('subacute-workload-dialog');
    const ltacDialog = document.getElementById('ltac-workload-dialog');
    const titleEl = document.getElementById('census-choice-title');
    const blurbEl = document.getElementById('census-choice-blurb');
    const btnCancel = document.getElementById('census-choice-cancel');
    const modeButtons = dialog
        ? dialog.querySelectorAll('[data-census]')
        : [];
    const shiftButtons = document.querySelectorAll('.census-choice-shift__btn[data-shift]');
    const areaButtons = edDialog
        ? edDialog.querySelectorAll('[data-ed-area]')
        : [];

    if (!dialog || !modeButtons.length) return;

    let pendingHref = '';
    let pendingTile = null;
    let pendingDialog = dialog;
    let selectedShift = 'night';

    const SHIFT_STARTS = { day: '0700', night: '1900' };

    function setShift(kind) {
        selectedShift = kind === 'day' ? 'day' : 'night';
        shiftButtons.forEach((btn) => {
            const isOn = btn.getAttribute('data-shift') === selectedShift;
            btn.classList.toggle('is-selected', isOn);
            btn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
        });
        document.querySelectorAll('[data-workload-shift]').forEach((panel) => {
            panel.hidden = panel.getAttribute('data-workload-shift') !== selectedShift;
        });
    }

    function showDialog(target) {
        pendingDialog = target;
        if (typeof target.showModal === 'function') {
            target.showModal();
        } else {
            target.setAttribute('open', '');
        }
    }

    function openChoice(tile) {
        const dept = tile.querySelector('.unit-tile__dept')?.textContent?.trim() || 'Unit';
        const base = Number(tile.getAttribute('data-census-full')) || 0;
        const startN = Math.max(0, base - 1);
        pendingTile = tile;
        pendingHref = tile.getAttribute('data-href') || '';
        setShift('night');
        const department = tile.getAttribute('data-department');
        if (department === 'ed' && edDialog) {
            showDialog(edDialog);
            return;
        }
        if (department === 'subacute' && subacuteDialog) {
            showDialog(subacuteDialog);
            return;
        }
        if (department === 'ltac' && ltacDialog) {
            showDialog(ltacDialog);
            return;
        }
        if (titleEl) titleEl.textContent = `${dept} assignment`;
        if (blurbEl) {
            blurbEl.textContent = base
                ? `Full census is ${base}. Lighter starts use ${startN} patient${startN === 1 ? '' : 's'} until (or unless) an admission arrives.`
                : 'Choose full census, a lighter start with no admit, or when a new admission should arrive.';
        }
        showDialog(dialog);
    }

    function closeDialog(target) {
        if (!target) return;
        if (typeof target.close === 'function') {
            target.close();
        } else {
            target.removeAttribute('open');
        }
    }

    function closeChoice() {
        pendingHref = '';
        pendingTile = null;
        closeDialog(dialog);
        closeDialog(edDialog);
        closeDialog(subacuteDialog);
        closeDialog(ltacDialog);
    }

    function hideChoice() {
        closeDialog(pendingDialog);
    }

    function showChoiceAgain() {
        showDialog(pendingDialog || dialog);
    }

    function scenarioFromHref(href) {
        try {
            return new URL(href, window.location.href).searchParams.get('scenario') || '';
        } catch {
            return '';
        }
    }

    function hrefWithChoices(mode) {
        if (!pendingHref) return '';
        try {
            const url = new URL(pendingHref, window.location.href);
            if (!mode || mode === 'full') {
                url.searchParams.delete('census');
            } else {
                url.searchParams.set('census', mode);
            }
            url.searchParams.set('shift', selectedShift);
            url.searchParams.set('shift-starts', SHIFT_STARTS[selectedShift]);
            return url.pathname + url.search + url.hash;
        } catch {
            const parts = [];
            if (mode && mode !== 'full') parts.push(`census=${encodeURIComponent(mode)}`);
            parts.push(`shift=${encodeURIComponent(selectedShift)}`);
            parts.push(`shift-starts=${encodeURIComponent(SHIFT_STARTS[selectedShift])}`);
            const join = pendingHref.includes('?') ? '&' : '?';
            return `${pendingHref}${join}${parts.join('&')}`;
        }
    }

    function hrefWithChoicesForScenario(mode, scenarioUrl) {
        const href = hrefWithChoices(mode);
        if (!href || !scenarioUrl) return href;
        try {
            const url = new URL(href, window.location.href);
            url.searchParams.set('scenario', scenarioUrl);
            return url.pathname + url.search + url.hash;
        } catch {
            return href;
        }
    }

    function areaLabel(btn) {
        for (const node of btn.childNodes) {
            if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
                return node.textContent.trim();
            }
        }
        return 'Emergency area';
    }

    function openDice(extra) {
        const href = hrefWithChoices(extra.mode || 'full');
        if (!href) return;
        const dice = window.RNLandingPackDice;
        if (dice && typeof dice.open === 'function') {
            const tile = pendingTile;
            const department = tile?.getAttribute('data-department') || '';
            const departmentLabel = tile?.querySelector('.unit-tile__dept')?.textContent?.trim() || 'Unit';
            hideChoice();
            dice.open({
                department,
                departmentLabel,
                mode: extra.mode || 'full',
                area: extra.area || '',
                areaLabel: extra.areaLabel || '',
                workload: extra.workload || '',
                shift: selectedShift,
                fallbackUrl: scenarioFromHref(pendingHref),
                fallbackTitle: extra.fallbackTitle || `${departmentLabel} assignment`,
                hrefForPack: (scenarioUrl) => hrefWithChoicesForScenario(extra.mode || 'full', scenarioUrl),
                onBack: () => {
                    dice.close();
                    showChoiceAgain();
                }
            });
            return;
        }
        closeChoice();
        window.location.href = href;
    }

    function navigateWithCensus(mode) {
        openDice({ mode });
    }

    function navigateWithArea(btn) {
        pendingHref = btn.getAttribute('data-ed-href') || pendingHref;
        const label = areaLabel(btn);
        openDice({
            mode: 'full',
            area: btn.getAttribute('data-ed-area') || '',
            areaLabel: label,
            fallbackTitle: `Emergency — ${label}`
        });
    }

    function navigateWithWorkload(btn) {
        pendingHref = btn.getAttribute('data-workload-href') || pendingHref;
        const label = areaLabel(btn);
        openDice({
            mode: 'full',
            workload: btn.getAttribute('data-workload') || '',
            areaLabel: label,
            fallbackTitle: label
        });
    }

    document.querySelectorAll('.unit-tile[data-href]').forEach((tile) => {
        tile.addEventListener('click', (e) => {
            e.preventDefault();
            openChoice(tile);
        });
        tile.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openChoice(tile);
            }
        });
    });

    modeButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            navigateWithCensus(btn.getAttribute('data-census') || 'full');
        });
    });

    shiftButtons.forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            setShift(btn.getAttribute('data-shift') || 'night');
        });
    });

    areaButtons.forEach((btn) => {
        btn.addEventListener('click', () => navigateWithArea(btn));
    });

    document.querySelectorAll('[data-workload]').forEach((btn) => {
        btn.addEventListener('click', () => navigateWithWorkload(btn));
    });

    btnCancel?.addEventListener('click', () => closeChoice());
    document.getElementById('ed-area-cancel')?.addEventListener('click', () => closeChoice());
    document.getElementById('subacute-workload-cancel')?.addEventListener('click', () => closeChoice());
    document.getElementById('ltac-workload-cancel')?.addEventListener('click', () => closeChoice());
    subacuteDialog?.addEventListener('cancel', () => {
        pendingHref = '';
        pendingTile = null;
    });
    ltacDialog?.addEventListener('cancel', () => {
        pendingHref = '';
        pendingTile = null;
    });
    dialog.addEventListener('cancel', () => {
        pendingHref = '';
        pendingTile = null;
    });
    edDialog?.addEventListener('cancel', () => {
        pendingHref = '';
        pendingTile = null;
    });
})();
