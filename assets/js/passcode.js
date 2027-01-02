// Passcode Lock Gate Controller
(function setupPasscodeGate() {
  const PASSCODE = '6767';
  const MAX_ATTEMPTS = 3;
  const BASE_LOCKOUT_SECONDS = 30;
  const MAX_LOCKOUT_SECONDS = 900;
  const SESSION_KEY = 'screener_passcode_unlocked';
  const STATE_KEY = 'screener_passcode_state';

  let dashboardInitialized = false;
  let memorySessionUnlocked = false;
  let memoryLockState = { failedAttempts: 0, lockoutCount: 0, lockedUntil: 0 };

  function _setBootStatus(html, isError) {
    const el = document.getElementById('app-boot-status');
    if (!el) return;
    if (!html) {
      el.style.display = 'none';
      el.innerHTML = '';
      el.classList.remove('is-error');
      return;
    }
    el.innerHTML = html;
    el.classList.toggle('is-error', Boolean(isError));
    el.style.display = 'block';
  }

  function bootDashboard() {
    if (dashboardInitialized) return;
    if (SCREENER_DATA) {
      dashboardInitialized = true;
      _setBootStatus('', false);
      init();
      return;
    }
    dashboardInitialized = true;
    _setBootStatus('Loading screener data...', false);
    ensureIndexLoaded()
      .then(() => {
        _setBootStatus('', false);
        init();
      })
      .catch(() => {
        dashboardInitialized = false;
        _setBootStatus(
          'Unable to load screener data.<button type="button" class="boot-retry-btn" id="boot-retry-btn">Retry</button>',
          true
        );
        const retryBtn = document.getElementById('boot-retry-btn');
        if (retryBtn) {
          retryBtn.addEventListener('click', () => bootDashboard());
        }
      });
  }

  function isSessionUnlocked() {
    try {
      return window.sessionStorage.getItem(SESSION_KEY) === '1';
    } catch (_) {
      return memorySessionUnlocked;
    }
  }

  function markSessionUnlocked() {
    memorySessionUnlocked = true;
    try {
      window.sessionStorage.setItem(SESSION_KEY, '1');
    } catch (_) {}
  }

  function loadLockState() {
    try {
      const raw = window.localStorage.getItem(STATE_KEY);
      if (!raw) return { failedAttempts: 0, lockoutCount: 0, lockedUntil: 0 };
      const parsed = JSON.parse(raw);
      return {
        failedAttempts: Number(parsed.failedAttempts) || 0,
        lockoutCount: Number(parsed.lockoutCount) || 0,
        lockedUntil: Number(parsed.lockedUntil) || 0,
      };
    } catch (_) {
      return Object.assign({}, memoryLockState);
    }
  }

  function saveLockState(st) {
    memoryLockState = Object.assign({}, st);
    try {
      window.localStorage.setItem(STATE_KEY, JSON.stringify(st));
    } catch (_) {}
  }

  function clearLockState() {
    memoryLockState = { failedAttempts: 0, lockoutCount: 0, lockedUntil: 0 };
    try {
      window.localStorage.removeItem(STATE_KEY);
    } catch (_) {}
  }

  function formatCountdown(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    return `${mins}:${String(rem).padStart(2, '0')}`;
  }

  function startPasscodeGate() {
    const gate = document.getElementById('passcode-gate');
    if (!gate) {
      document.body.classList.remove('passcode-locked');
      bootDashboard();
      return;
    }

    if (isSessionUnlocked()) {
      gate.remove();
      document.body.classList.remove('passcode-locked');
      bootDashboard();
      return;
    }

    const dotsContainer = document.getElementById('passcode-dots');
    const dots = Array.from(document.querySelectorAll('#passcode-dots .passcode-dot'));
    const statusEl = document.getElementById('passcode-status');
    const keypad = document.getElementById('passcode-keypad');
    const keys = Array.from(keypad.querySelectorAll('.passcode-key'));

    let entered = '';
    let isTransitioning = false;
    let lockoutTimerId = null;
    let state = loadLockState();

    function setStatus(text, tone) {
      statusEl.textContent = text || '';
      statusEl.className = 'passcode-status' + (tone ? ' ' + tone : '');
    }

    function setKeysDisabled(disabled) {
      keys.forEach(btn => { btn.disabled = disabled; });
    }

    function renderDots(mode) {
      dots.forEach((dot, idx) => {
        dot.classList.remove('filled', 'error', 'success');
        if (mode === 'error') {
          dot.classList.add('error');
        } else if (mode === 'success') {
          dot.classList.add('success');
        } else if (idx < entered.length) {
          dot.classList.add('filled');
        }
      });
    }

    function isLockedOut() {
      return state.lockedUntil > Date.now();
    }

    function stopLockoutTimer() {
      if (lockoutTimerId !== null) {
        clearInterval(lockoutTimerId);
        lockoutTimerId = null;
      }
    }

    function startLockoutCountdown() {
      stopLockoutTimer();
      setKeysDisabled(true);

      function tick() {
        const remainingMs = state.lockedUntil - Date.now();
        if (remainingMs <= 0) {
          stopLockoutTimer();
          state.lockedUntil = 0;
          saveLockState(state);
          setKeysDisabled(false);
          setStatus('Lockout ended. You may try again.', '');
          return;
        }
        const label = formatCountdown(remainingMs / 1000);
        setStatus(`Too many failed attempts. Try again in ${label}`, 'lockout');
      }

      tick();
      lockoutTimerId = setInterval(tick, 250);
    }

    function unlockSuccess() {
      isTransitioning = true;
      stopLockoutTimer();
      clearLockState();
      markSessionUnlocked();
      renderDots('success');
      setStatus('Unlocked', 'success');
      window.removeEventListener('keydown', onKeyDown);

      setTimeout(() => {
        document.body.classList.remove('passcode-locked');
        gate.classList.add('passcode-gate-hidden');
        bootDashboard();
        setTimeout(() => {
          if (gate.parentNode) gate.parentNode.removeChild(gate);
        }, 240);
      }, 180);
    }

    function handleWrongPasscode() {
      isTransitioning = true;
      state.failedAttempts = (state.failedAttempts || 0) + 1;

      renderDots('error');
      dotsContainer.classList.remove('shake');
      void dotsContainer.offsetWidth;
      dotsContainer.classList.add('shake');

      if (state.failedAttempts >= MAX_ATTEMPTS) {
        state.lockoutCount = (state.lockoutCount || 0) + 1;
        const durationSec = Math.min(
          BASE_LOCKOUT_SECONDS * Math.pow(2, state.lockoutCount - 1),
          MAX_LOCKOUT_SECONDS
        );
        state.lockedUntil = Date.now() + durationSec * 1000;
        state.failedAttempts = 0;
        saveLockState(state);

        setTimeout(() => {
          entered = '';
          dotsContainer.classList.remove('shake');
          renderDots();
          isTransitioning = false;
          startLockoutCountdown();
        }, 380);
      } else {
        const remaining = MAX_ATTEMPTS - state.failedAttempts;
        saveLockState(state);
        setStatus(
          `Incorrect passcode (${remaining} attempt${remaining === 1 ? '' : 's'} remaining)`,
          'error'
        );
        setTimeout(() => {
          entered = '';
          dotsContainer.classList.remove('shake');
          renderDots();
          isTransitioning = false;
        }, 380);
      }
    }

    function pushDigit(digit) {
      if (isTransitioning || isLockedOut() || entered.length >= PASSCODE.length) return;
      entered += digit;
      renderDots();
      if (entered.length === PASSCODE.length) {
        if (entered === PASSCODE) {
          unlockSuccess();
        } else {
          handleWrongPasscode();
        }
      }
    }

    function popDigit() {
      if (isTransitioning || isLockedOut() || !entered.length) return;
      entered = entered.slice(0, -1);
      renderDots();
    }

    function clearDigits() {
      if (isTransitioning || isLockedOut() || !entered.length) return;
      entered = '';
      renderDots();
    }

    keypad.addEventListener('click', (e) => {
      const btn = e.target.closest('.passcode-key');
      if (!btn || btn.disabled) return;
      if (btn.dataset.digit !== undefined) {
        pushDigit(btn.dataset.digit);
      } else if (btn.dataset.action === 'backspace') {
        popDigit();
      } else if (btn.dataset.action === 'clear') {
        clearDigits();
      }
    });

    function onKeyDown(e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        pushDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        popDigit();
      } else if (e.key === 'Escape' || e.key === 'Delete') {
        e.preventDefault();
        clearDigits();
      }
    }

    window.addEventListener('keydown', onKeyDown);

    // Restore persisted lockout / attempt state on load
    if (isLockedOut()) {
      startLockoutCountdown();
    } else {
      if (state.lockedUntil > 0) {
        state.lockedUntil = 0;
        saveLockState(state);
      }
      if (state.failedAttempts > 0 && state.failedAttempts < MAX_ATTEMPTS) {
        const remaining = MAX_ATTEMPTS - state.failedAttempts;
        setStatus(`${remaining} attempt${remaining === 1 ? '' : 's'} remaining`, 'error');
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startPasscodeGate);
  } else {
    startPasscodeGate();
  }
})();
