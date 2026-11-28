/**
 * Landing settings. Test mode default comes from config/test.json.
 * A saved on/off value in localStorage overrides that default for this browser.
 */
(function () {
    const KEY = 'rngame.testModeOverride';
    const openBtn = document.getElementById('landing-settings-open');
    const dialog = document.getElementById('landing-settings-dialog');
    const toggle = document.getElementById('landing-settings-test-toggle');
    const defaultEl = document.getElementById('landing-settings-test-default');
    const overrideEl = document.getElementById('landing-settings-test-override');
    const useDefaultBtn = document.getElementById('landing-settings-use-default');
    const closeBtn = document.getElementById('landing-settings-close');

    if (!openBtn || !dialog || !toggle) return;

    let fileDefault = false;
    let fileKnown = false;

    function readOverride() {
        try {
            const value = localStorage.getItem(KEY);
            if (value === 'on' || value === 'off') return value;
        } catch {
            /* private mode */
        }
        return null;
    }

    function writeOverride(value) {
        try {
            if (value === 'on' || value === 'off') localStorage.setItem(KEY, value);
            else localStorage.removeItem(KEY);
        } catch {
            /* ignore */
        }
    }

    function effectiveOn() {
        const override = readOverride();
        if (override === 'on') return true;
        if (override === 'off') return false;
        return fileDefault;
    }

    function paint() {
        const override = readOverride();
        const on = effectiveOn();
        toggle.setAttribute('aria-pressed', on ? 'true' : 'false');
        toggle.textContent = on ? 'On' : 'Off';
        toggle.classList.toggle('is-on', on);
        if (defaultEl) {
            defaultEl.textContent = fileKnown
                ? `Default from config/test.json: ${fileDefault ? 'On' : 'Off'}. Saved in this browser.`
                : 'Default from config/test.json could not be read. Saved in this browser.';
        }
        const overriding = override === 'on' || override === 'off';
        if (overrideEl) overrideEl.hidden = !overriding;
        if (useDefaultBtn) useDefaultBtn.hidden = !overriding;
    }

    function setFromToggle(on) {
        if (fileKnown && on === fileDefault) writeOverride(null);
        else writeOverride(on ? 'on' : 'off');
        paint();
    }

    async function loadDefault() {
        try {
            const response = await fetch('config/test.json', { cache: 'no-cache' });
            if (response.ok) {
                const data = await response.json();
                fileDefault = data?.testIncidents === true;
                fileKnown = true;
            }
        } catch {
            fileKnown = false;
        }
        paint();
    }

    function show() {
        paint();
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
    }

    function hide() {
        if (typeof dialog.close === 'function') dialog.close();
        else dialog.removeAttribute('open');
    }

    openBtn.addEventListener('click', () => show());
    closeBtn?.addEventListener('click', () => hide());
    toggle.addEventListener('click', () => setFromToggle(toggle.getAttribute('aria-pressed') !== 'true'));
    useDefaultBtn?.addEventListener('click', () => {
        writeOverride(null);
        paint();
    });
    dialog.addEventListener('cancel', () => {
        /* native close */
    });

    loadDefault();
})();
