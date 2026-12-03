// Salt Dawn 500 - HUD module
// DOM HUD: speed km/h big, LAP x/3, P/8, lap times, boost bar, canvas minimap with 8 dots + finish mark, 3-2-1-GO countdown, RACE COMPLETE results panel

import * as THREE from 'three';

export function initHUD() {
  const hudEl = document.getElementById('hud');

  const hud = {
    speedEl: document.createElement('div'),
    lapEl: document.createElement('div'),
    positionEl: document.createElement('div'),
    lapTimesEl: document.createElement('div'),
    boostEl: document.createElement('div'),
    minimapEl: document.createElement('div'),
    countdownEl: document.createElement('div'),
    resultsEl: document.createElement('div'),
    countdown: null,
    countdownTime: 0,
    lapTimes: [],
    lastLapTime: 0,
    lapStartTime: 0,
    laps: 0,
    position: 1,
  };

  // Create and append speed element
  hud.speedEl.className = 'hud-speed';
  hud.speedEl.textContent = '0';
  hudEl.appendChild(hud.speedEl);

  // Create and append lap info elements
  hud.lapEl.className = 'hud-lap';
  hud.lapEl.textContent = 'LAP 1/3';
  hudEl.appendChild(hud.lapEl);

  hud.positionEl.className = 'hud-position';
  hud.positionEl.textContent = 'P/1';
  hudEl.appendChild(hud.positionEl);

  // Create and append lap times element
  hud.lapTimesEl.className = 'hud-lap-times';
  hudEl.appendChild(hud.lapTimesEl);

  // Create and append boost bar element
  hud.boostEl.className = 'hud-boost';
  hudEl.appendChild(hud.boostEl);

  // Create and append minimap element
  hud.minimapEl.className = 'hud-minimap';
  const minimapCanvas = document.createElement('canvas');
  minimapCanvas.width = 200;
  minimapCanvas.height = 200;
  minimapCanvas.id = 'hud-minimap-canvas';
  hud.minimapEl.appendChild(minimapCanvas);
  const minimapCtx = minimapCanvas.getContext('2d');
  hudEl.appendChild(hud.minimapEl);

  // Create and append countdown element
  hud.countdownEl.className = 'hud-countdown';
  hudEl.appendChild(hud.countdownEl);

  // Create and append results element
  hud.resultsEl.className = 'hud-results';
  hudEl.appendChild(hud.resultsEl);

  // Draw minimap background
  function drawMinimap(car, track) {
    minimapCtx.fillStyle = '#1a1a2e';
    minimapCtx.fillRect(0, 0, 200, 200);

    // Draw track outline (simplified)
    minimapCtx.strokeStyle = '#444';
    minimapCtx.lineWidth = 2;
    minimapCtx.beginPath();
    const segments = 100;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const point = track.curve.getPointAt(t);
      const screenX = 100 + (point.x / 100) * 80;
      const screenY = 100 + (point.z / 100) * 80;
      if (i === 0) {
        minimapCtx.moveTo(screenX, screenY);
      } else {
        minimapCtx.lineTo(screenX, screenY);
      }
    }
    minimapCtx.closePath();
    minimapCtx.stroke();

    // Draw finish line
    const startPoint = track.curve.getPointAt(0);
    const startTangent = track.curve.getTangentAt(0);
    const startNormal = new THREE.Vector3(-startTangent.z, 0, startTangent.x).normalize();
    const finishX = 100 + (startPoint.x / 100) * 80;
    const finishY = 100 + (startPoint.z / 100) * 80;
    minimapCtx.fillStyle = '#00ff00';
    minimapCtx.fillRect(finishX - 10, finishY - 2, 20, 4);

    // Draw 8 dots (other cars)
    minimapCtx.fillStyle = '#00ffff';
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const radius = 30 + (i % 4) * 10;
      const dotX = 100 + Math.cos(angle) * radius;
      const dotY = 100 + Math.sin(angle) * radius;
      minimapCtx.beginPath();
      minimapCtx.arc(dotX, dotY, 3, 0, Math.PI * 2);
      minimapCtx.fill();
    }

    // Draw car
    const carX = 100 + (car.group.position.x / 100) * 80;
    const carZ = 100 + (car.group.position.z / 100) * 80;
    minimapCtx.fillStyle = '#ff5533';
    minimapCtx.beginPath();
    minimapCtx.arc(carX, carZ, 5, 0, Math.PI * 2);
    minimapCtx.fill();
  }

  // Update HUD
  function update(car, track, totalTime) {
    // Speed (km/h)
    const speedKmh = Math.abs(car.speed * 3.6).toFixed(0);
    if (hud.speedEl) {
      hud.speedEl.textContent = speedKmh;
    }

    // Lap info
    if (hud.lapEl) {
      const lap = Math.floor(car.progress) + 1;
      const totalLaps = 3;
      hud.lapEl.textContent = `LAP ${lap}/${totalLaps}`;
    }

    if (hud.positionEl) {
      hud.positionEl.textContent = `P/${Math.min(hud.position, 8)}`;
    }

    // Lap times
    if (hud.lapTimesEl) {
      let html = '';
      for (let i = 0; i < hud.lapTimes.length; i++) {
        const time = hud.lapTimes[i];
        html += `<div>Lap ${i + 1}: ${formatTime(time)}</div>`;
      }
      if (hud.lastLapTime > 0 && hud.laps > hud.lapTimes.length) {
        html += `<div>Last: ${formatTime(hud.lastLapTime)}</div>`;
      }
      hud.lapTimesEl.innerHTML = html;
    }

    // Boost bar
    if (hud.boostEl) {
      const boostPercent = (car.boost / car.maxBoost) * 100;
      hud.boostEl.style.width = `${boostPercent}%`;
    }

    // Minimap
    drawMinimap(car, track);

    // Countdown
    if (hud.countdownTime > 0) {
      hud.countdownTime -= 1;
      if (hud.countdownTime <= 3 && hud.countdownTime > 0) {
        if (hud.countdownEl) {
          hud.countdownEl.textContent = hud.countdownTime.toString();
        }
      } else if (hud.countdownTime === 0) {
        if (hud.countdownEl) {
          hud.countdownEl.textContent = 'GO!';
        }
        hud.countdownTime = -1;
      }
    }

    // Results panel
    if (hud.resultsEl) {
      if (hud.laps >= 3) {
        hud.resultsEl.style.display = 'block';
        hud.resultsEl.innerHTML = `
          <div>RACE COMPLETE</div>
          <div>Position: ${Math.min(hud.position, 8)}</div>
          <div>Total Time: ${formatTime(totalTime)}</div>
          <div>Best Lap: ${formatTime(Math.min(...hud.lapTimes))}</div>
        `;
      }
    }
  }

  function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = (seconds % 60).toFixed(2);
    return `${mins}:${secs.padStart(5, '0')}`;
  }

  function startCountdown() {
    hud.countdownTime = 3;
    if (hud.countdownEl) {
      hud.countdownEl.style.display = 'block';
      hud.countdownEl.textContent = '3';
    }
  }

  function resetLap() {
    hud.laps++;
    hud.lapTimes.push(hud.lastLapTime);
    hud.lastLapTime = 0;
    hud.lapStartTime = performance.now();
  }

  function setLapTime(t) {
    hud.lastLapTime = t;
    if (hud.lapTimesEl && t) hud.lapTimesEl.textContent = 'LAST ' + formatTime(t);
  }

  function setPosition(n) {
    if (hud.positionEl) hud.positionEl.textContent = 'P/' + n;
  }

  return {
    update,
    startCountdown,
    resetLap,
    setLapTime,
    setPosition,
  };
}
