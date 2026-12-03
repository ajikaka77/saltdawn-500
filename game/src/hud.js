// The heads-up display: speed, lap, position, lap times, boost bar, minimap,
// countdown and the results overlay. Built once into the #hud container, updated in place.
function el(tag, cls) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  return n;
}

function fmt(seconds) {
  if (seconds == null || !Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  const whole = Math.floor(s);
  const frac = Math.floor((s - whole) * 1000);
  return `${m}:${String(whole).padStart(2, '0')}.${String(frac).padStart(3, '0')}`;
}

function stat(label, id) {
  const root = el('div', 'hud__stat');
  const l = el('span', 'hud__label');
  l.textContent = label;
  const v = el('span', 'hud__value');
  v.id = id;
  v.textContent = '--';
  root.append(l, v);
  return { root, value: v };
}

export function createHud(container) {
  container.className = 'hud';
  container.textContent = '';

  const bar = el('header', 'hud__bar');
  const title = el('h1', 'hud__title');
  title.textContent = 'Salt Dawn';
  const stats = el('div', 'hud__stats');
  const speed = stat('Speed', 'hud-speed');
  const lap = stat('Lap', 'hud-lap');
  const pos = stat('Pos', 'hud-pos');
  const best = stat('Best', 'hud-best');
  stats.append(speed.root, lap.root, pos.root, best.root);
  bar.append(title, stats);

  const boost = el('div', 'hud__boost');
  const boostLabel = el('span', 'hud__boost-label');
  boostLabel.textContent = 'Boost';
  const boostTrack = el('div', 'hud__boost-track');
  const boostFill = el('div', 'hud__boost-fill');
  boostTrack.append(boostFill);
  boost.append(boostLabel, boostTrack);

  const lapTimes = el('ol', 'hud__laptimes');

  const minimap = el('canvas', 'hud__minimap');
  minimap.width = 180;
  minimap.height = 180;

  const countdown = el('div', 'hud__countdown');
  const message = el('div', 'hud__message');

  const results = el('div', 'hud__results');
  const inner = el('div', 'hud__results-inner');
  const resultsTitle = el('h2', 'hud__results-title');
  const resultsBody = el('div', 'hud__results-body');
  const resultsHint = el('p', 'hud__results-hint');
  resultsHint.textContent = 'Press R to race again';
  inner.append(resultsTitle, resultsBody, resultsHint);
  results.append(inner);

  const hint = el('footer', 'hud__hint');
  hint.innerHTML = 'Drive: <kbd>WASD</kbd> &middot; Boost: <kbd>Shift</kbd> &middot; 3 laps';

  container.append(bar, boost, lapTimes, minimap, countdown, message, results, hint);

  const mini = minimap.getContext('2d');

  function drawMinimap(track, cars) {
    const w = minimap.width;
    const h = minimap.height;
    const pad = 14;
    mini.clearRect(0, 0, w, h);
    if (!track || track.length < 2) return;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of track) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
    }
    const spanX = maxX - minX || 1;
    const spanZ = maxZ - minZ || 1;
    const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
    const X = (x) => w / 2 + (x - (minX + maxX) / 2) * scale;
    const Y = (z) => h / 2 + (z - (minZ + maxZ) / 2) * scale;

    mini.strokeStyle = 'rgba(255, 243, 223, 0.45)';
    mini.lineWidth = 2;
    mini.beginPath();
    track.forEach((p, i) => (i === 0 ? mini.moveTo(X(p.x), Y(p.z)) : mini.lineTo(X(p.x), Y(p.z))));
    mini.closePath();
    mini.stroke();

    for (const c of cars) {
      mini.beginPath();
      mini.fillStyle = c.isPlayer ? '#ffd98e' : '#e0788f';
      mini.arc(X(c.x), Y(c.z), c.isPlayer ? 4.5 : 3, 0, Math.PI * 2);
      mini.fill();
    }
  }

  function renderLaps(state) {
    lapTimes.replaceChildren();
    state.lapTimes.forEach((sec, i) => {
      const li = el('li', 'hud__laptime');
      li.innerHTML = `<span>L${i + 1}</span><b>${fmt(sec)}</b>`;
      lapTimes.append(li);
    });
    if (state.state === 'racing' && state.currentLap != null) {
      const li = el('li', 'hud__laptime hud__laptime--current');
      li.innerHTML = `<span>L${state.lap}</span><b>${fmt(state.currentLap)}</b>`;
      lapTimes.append(li);
    }
  }

  return {
    update(state) {
      speed.value.textContent = `${state.speedKmh} km/h`;
      lap.value.textContent = `${state.lap}/${state.totalLaps}`;
      pos.value.textContent = `P${state.position}/${state.totalCars}`;
      best.value.textContent = fmt(state.bestLap);
      boostFill.style.width = `${Math.round(state.boost * 100)}%`;
      renderLaps(state);
      if (state.countdown) {
        countdown.textContent = state.countdown.text;
        countdown.classList.add('show');
      } else {
        countdown.classList.remove('show');
      }
      drawMinimap(state.minimap.track, state.minimap.cars);
    },
    setMessage(text) {
      message.textContent = text;
      message.style.opacity = '1';
    },
    showResults(r) {
      resultsTitle.textContent = r.title ?? (r.position === 1 ? 'Victory at dawn' : `Finished P${r.position}/${r.totalCars}`);
      resultsBody.replaceChildren();
      const rows = [
        ['Position', `P${r.position}/${r.totalCars}`],
        ['Total time', fmt(r.totalTime)],
        ['Best lap', fmt(r.bestLap)],
      ];
      for (const [k, v] of rows) {
        const row = el('div', 'hud__results-row');
        const key = el('span', 'hud__results-key');
        key.textContent = k;
        const val = el('b', 'hud__results-value');
        val.textContent = v;
        row.append(key, val);
        resultsBody.append(row);
      }
      const laps = el('div', 'hud__results-laps');
      r.lapTimes.forEach((sec, i) => {
        const li = el('div', 'hud__results-lap');
        li.textContent = `Lap ${i + 1}  ${fmt(sec)}`;
        laps.append(li);
      });
      resultsBody.append(laps);
      results.classList.add('show');
    },
    hideResults() {
      results.classList.remove('show');
    },
  };
}
