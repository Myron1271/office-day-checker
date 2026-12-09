(function () {
  'use strict';

  const STORAGE_KEY = 'officeDayTracker.v1';
  const RATE_CENTS = 249; // thuiswerkvergoeding per dag: € 2,49
  const euro = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' });
  const MONTHS = ['januari', 'februari', 'maart', 'april', 'mei', 'juni',
    'juli', 'augustus', 'september', 'oktober', 'november', 'december'];

  // Data shape: { "2026-12": { days: [3, 5, 10], locked: false }, ... }
  let data = load();

  const today = new Date();
  let viewYear = today.getFullYear();
  let viewMonth = today.getMonth(); // 0-11

  const el = {
    app: document.querySelector('.app'),
    grid: document.getElementById('grid'),
    monthLabel: document.getElementById('monthLabel'),
    prevBtn: document.getElementById('prevBtn'),
    nextBtn: document.getElementById('nextBtn'),
    prevLabel: document.getElementById('prevLabel'),
    nextLabel: document.getElementById('nextLabel'),
    todayBtn: document.getElementById('todayBtn'),
    lockBtn: document.getElementById('lockBtn'),
    lockBanner: document.getElementById('lockBanner'),
    officeCount: document.getElementById('officeCount'),
    workdayCount: document.getElementById('workdayCount'),
    lockStatus: document.getElementById('lockStatus'),
    allowanceAmount: document.getElementById('allowanceAmount'),
    allowanceRate: document.getElementById('allowanceRate')
  };

  // ---------- Storage ----------
  function load() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      alert('Opslaan is mislukt. Controleer of je browser lokale opslag toestaat.');
    }
  }

  function monthKey(y, m) {
    return y + '-' + String(m + 1).padStart(2, '0');
  }

  function getMonth(key) {
    return data[key] || { days: [], locked: false };
  }

  function setMonth(key, month) {
    if (month.days.length === 0 && !month.locked) {
      delete data[key];
    } else {
      data[key] = month;
    }
    save();
  }

  // ---------- Helpers ----------
  function isWeekend(y, m, d) {
    const wd = new Date(y, m, d).getDay();
    return wd === 0 || wd === 6;
  }

  function countWorkdays(y, m) {
    const total = new Date(y, m + 1, 0).getDate();
    let n = 0;
    for (let d = 1; d <= total; d++) if (!isWeekend(y, m, d)) n++;
    return n;
  }

  // ---------- Render ----------
  function render() {
    const key = monthKey(viewYear, viewMonth);
    const month = getMonth(key);
    const selected = new Set(month.days);

    el.monthLabel.textContent = MONTHS[viewMonth] + ' ' + viewYear;
    el.prevLabel.textContent = MONTHS[(viewMonth + 11) % 12];
    el.nextLabel.textContent = MONTHS[(viewMonth + 1) % 12];
    // visibility i.p.v. hidden: de knop houdt zijn plek, zodat niets verspringt
    el.todayBtn.style.visibility = (viewYear === today.getFullYear() && viewMonth === today.getMonth()) ? 'hidden' : 'visible';

    const firstWeekday = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7; // ma = 0
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrev = new Date(viewYear, viewMonth, 0).getDate();
    const cells = 42; // altijd 6 weken, zodat de knoppen eronder nooit verspringen

    const frag = document.createDocumentFragment();
    for (let i = 0; i < cells; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'day';
      const d = i - firstWeekday + 1;

      if (d < 1 || d > daysInMonth) {
        btn.classList.add('other');
        btn.textContent = d < 1 ? daysInPrev + d : d - daysInMonth;
        btn.disabled = true;
        btn.tabIndex = -1;
        btn.setAttribute('aria-hidden', 'true');
      } else {
        btn.textContent = d;
        btn.dataset.day = d;
        if (isWeekend(viewYear, viewMonth, d)) btn.classList.add('weekend');
        if (d === today.getDate() && viewMonth === today.getMonth() && viewYear === today.getFullYear()) {
          btn.classList.add('today');
        }
        const on = selected.has(d);
        if (on) btn.classList.add('office');
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        btn.setAttribute('aria-label', d + ' ' + MONTHS[viewMonth] + (on ? ', thuiswerkdag' : ''));
      }
      frag.appendChild(btn);
    }
    el.grid.replaceChildren(frag);

    el.app.classList.toggle('is-locked', month.locked);
    el.lockBanner.textContent = month.locked ? '🔒 Deze maand is vergrendeld' : 'Tik op een dag om hem te markeren';
    el.lockBtn.textContent = month.locked ? '🔓 Maand ontgrendelen' : '🔒 Maand vergrendelen';
    el.lockStatus.textContent = month.locked ? 'Vergrendeld' : 'Open';
    el.officeCount.textContent = month.days.length;
    el.workdayCount.textContent = countWorkdays(viewYear, viewMonth);
    // Rekenen in centen voorkomt afrondingsfouten
    el.allowanceAmount.textContent = euro.format(month.days.length * RATE_CENTS / 100);
    el.allowanceRate.textContent = '(' + month.days.length + ' × ' + euro.format(RATE_CENTS / 100) + ')';
  }

  // ---------- Actions ----------
  function toggleDay(d) {
    const key = monthKey(viewYear, viewMonth);
    const month = getMonth(key);
    if (month.locked) return;
    const idx = month.days.indexOf(d);
    if (idx === -1) month.days.push(d); else month.days.splice(idx, 1);
    month.days.sort(function (a, b) { return a - b; });
    setMonth(key, month);
    render();
  }

  function toggleLock() {
    const key = monthKey(viewYear, viewMonth);
    const month = getMonth(key);
    if (!month.locked) {
      const ok = confirm('Wil je ' + MONTHS[viewMonth] + ' ' + viewYear +
        ' vergrendelen? Je kunt de maand altijd weer ontgrendelen.');
      if (!ok) return;
    }
    month.locked = !month.locked;
    setMonth(key, month);
    render();
  }

  function shiftMonth(delta) {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    viewYear = dt.getFullYear();
    viewMonth = dt.getMonth();
    render();
  }

  // ---------- Events ----------
  el.grid.addEventListener('click', function (e) {
    const btn = e.target.closest('.day');
    if (!btn || !btn.dataset.day) return;
    toggleDay(Number(btn.dataset.day));
  });
  el.prevBtn.addEventListener('click', function () { shiftMonth(-1); });
  el.nextBtn.addEventListener('click', function () { shiftMonth(1); });
  el.todayBtn.addEventListener('click', function () {
    viewYear = today.getFullYear();
    viewMonth = today.getMonth();
    render();
  });
  el.lockBtn.addEventListener('click', toggleLock);

  // Sync if the app is open in another tab
  window.addEventListener('storage', function (e) {
    if (e.key === STORAGE_KEY) { data = load(); render(); }
  });

  render();

  // Offline-ondersteuning (werkt alleen via http/https, niet bij openen als bestand)
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    // Is er een nieuwe versie geïnstalleerd, herlaad dan één keer zodat je die meteen ziet
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (hadController && !reloaded) { reloaded = true; location.reload(); }
    });
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
})();
