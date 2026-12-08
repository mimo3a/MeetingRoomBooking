// KNX Testpanel – Logik im Browser

const el = {
  dot: document.getElementById('dot'),
  conntext: document.getElementById('conntext'),
  sendGa: document.getElementById('send-ga'),
  statusGa: document.getElementById('status-ga'),
  last: document.getElementById('last'),
  bulb: document.getElementById('bulb'),
  bulbtext: document.getElementById('bulbtext'),
  buttons: document.querySelectorAll('button[data-value]'),
};

// Gruppenadressen für die Anzeige laden
async function loadConfig() {
  try {
    const cfg = await (await fetch('/api/config')).json();
    el.sendGa.textContent = cfg.send_ga;
    el.statusGa.textContent = cfg.status_ga;
  } catch (e) {
    console.warn('Konfiguration nicht geladen', e);
  }
}

// Zustand vom Server in die Oberfläche übernehmen
function render(s) {
  if (s.status === null) {
    el.bulb.className = 'unknown';
    el.bulbtext.textContent = 'unbekannt';
  } else {
    el.bulb.className = s.status ? 'on' : '';
    el.bulbtext.textContent = s.status ? 'EIN' : 'AUS';
  }

  el.last.textContent = s.send === null ? '' : 'Zuletzt auf dem Bus: ' + (s.send ? 'EIN' : 'AUS');

  el.dot.className = 'dot' + (s.knxd ? ' ok' : '');
  el.conntext.textContent = s.knxd ? 'knxd verbunden' : 'knxd getrennt';
}

// EIN/AUS an den Server schicken
async function send(value) {
  el.buttons.forEach(b => (b.disabled = true));
  try {
    const r = await fetch('/api/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value }),
    });
    const j = await r.json();
    if (!j.ok) alert('Senden fehlgeschlagen: ' + j.error);
  } catch (e) {
    alert('Keine Verbindung zum Pi');
  } finally {
    el.buttons.forEach(b => (b.disabled = false));
  }
}

// Live-Updates per Server-Sent Events (verbindet sich automatisch neu)
function connectEvents() {
  const es = new EventSource('/events');
  es.onmessage = e => render(JSON.parse(e.data));
  es.onerror = () => {
    el.dot.className = 'dot';
    el.conntext.textContent = 'Pi nicht erreichbar';
  };
}

el.buttons.forEach(b => b.addEventListener('click', () => send(Number(b.dataset.value))));
loadConfig();
connectEvents();
