// Lasttest INT-48: Nutzerinnen und Nutzer, die die App offen haben (Raumliste mit Polling alle 15 s),
// ab und zu einen Raum öffnen, buchen und wieder stornieren; Admins rufen selten die Statistik ab.
// Ablauf, Aufruf und Ergebnisse: docs/lasttest.md. Start über loadtest/run.sh (k6 im Docker-Image).
//
// Umgebungsvariablen:
//   BASE_URL      Adresse des Backends (Standard http://backend:8080, also im Compose-Netz)
//   VUS           gleichzeitige virtuelle Nutzer (Standard 10)
//   RAMP, HOLD    Hochlauf und Haltezeit (Standard 30s und 2m); gemessen wird nur die Haltezeit
//   POLL_SECONDS  Abstand zweier Abrufe der Raumliste (Standard 15 wie im Frontend)
//   BOOK_SHARE    Anteil der Zyklen mit Buchung und Storno (Standard 0.1)
//   DETAIL_SHARE  Anteil der Zyklen mit Raumseite (Standard 0.3)

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';
import exec from 'k6/execution';
import encoding from 'k6/encoding';

const API = `${__ENV.BASE_URL || 'http://backend:8080'}/api/v1`;
const VUS = parseInt(__ENV.VUS || '10', 10);
const RAMP = __ENV.RAMP || '30s';
const HOLD = __ENV.HOLD || '2m';
const POLL_SECONDS = parseFloat(__ENV.POLL_SECONDS || '15');
const BOOK_SHARE = parseFloat(__ENV.BOOK_SHARE || '0.1');
const DETAIL_SHARE = parseFloat(__ENV.DETAIL_SHARE || '0.3');
const PASSWORD = 'demo1234'; // Demo-Passwort aus der README, nur in den Profilen dev/demo

// Die 17 Konten aus DemoDataSeeder und TestDataSeeder (INT-103); VU n nutzt Konto (n-1) mod 17.
// Mehrere VUs teilen sich also ein Konto, wie eine Person mit Handy und Laptop.
const ACCOUNTS = [
  'lena', 'max', 'sara', 'tom', 'admin',
  'anna.berger', 'daniel.huber', 'eva.mair', 'florian.gruber', 'julia.hofer', 'markus.wagner',
  'sophie.pichler', 'lukas.moser', 'hannah.steiner', 'jonas.leitner', 'lea.brunner', 'paul.fuchs',
].map((name) => `${name}@demo.mci.local`);

const rampMs = parseDuration(RAMP);

export const options = {
  scenarios: {
    users: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: RAMP, target: VUS },
        { duration: HOLD, target: VUS },
      ],
      gracefulRampDown: '5s',
      gracefulStop: '30s',
    },
  },
  // Die Schwellen erzeugen die Teilmetriken der Haltezeit im Ergebnis; sie brechen den Lauf nicht ab.
  thresholds: {
    'http_req_duration{phase:hold}': ['p(95)<500'],
    'http_req_failed{phase:hold}': ['rate<0.01'],
    'http_reqs{phase:hold}': ['count>0'],
    'iterations': ['count>0'],
    'http_req_duration{phase:hold,name:rooms}': ['p(95)<500'],
    'http_req_duration{phase:hold,name:building_timeline}': ['p(95)<500'],
    'http_req_duration{phase:hold,name:my_bookings}': ['p(95)<500'],
    'http_req_duration{phase:hold,name:notifications}': ['p(95)<500'],
    'http_req_duration{phase:hold,name:room}': ['p(95)<500'],
    'http_req_duration{phase:hold,name:room_timeline}': ['p(95)<500'],
    'http_req_duration{phase:hold,name:room_devices}': ['p(95)<500'],
    'http_req_duration{phase:hold,name:booking_create}': ['p(95)<500'],
    'http_req_duration{phase:hold,name:booking_cancel}': ['p(95)<500'],
    'http_req_duration{phase:hold,name:stats}': ['p(95)<2000'],
    'http_req_duration{name:login}': ['p(95)<1000'],
    checks: ['rate>0.99'],
  },
};

const bookingsCreated = new Counter('bookings_created');
const bookingsConflict = new Counter('bookings_conflict');

// Zustand je VU (jede VU hat ihre eigene Kopie des Moduls)
let token = null;
let role = null;
let buildingIds = [];
let visibleRooms = [];

export default function () {
  if (!token) login();

  const phase = exec.instance.currentTestRunDuration > rampMs ? 'hold' : 'ramp';
  const today = viennaDate(new Date());

  // Raumliste: alle 15 s Räume, Tagesleiste je Gebäude und „Meine Buchungen“ (Check-in-Banner),
  // die Glocke alle 30 s (RoomsPage, CheckinBanner, NotificationBell im Frontend)
  const rooms = get('/rooms?size=100', 'rooms', phase);
  if (rooms.status === 200) visibleRooms = rooms.json('content').map((room) => room.id);
  for (const id of buildingIds) get(`/buildings/${id}/timeline?date=${today}`, 'building_timeline', phase);
  get('/bookings/me', 'my_bookings', phase);
  if (exec.vu.iterationInScenario % 2 === 0) get('/notifications', 'notifications', phase);

  if (visibleRooms.length > 0 && Math.random() < DETAIL_SHARE) {
    const roomId = pick(visibleRooms);
    get(`/rooms/${roomId}`, 'room', phase);
    get(`/rooms/${roomId}/timeline?date=${today}&days=7`, 'room_timeline', phase);
    get(`/rooms/${roomId}/devices`, 'room_devices', phase);
  }

  if (visibleRooms.length > 0 && Math.random() < BOOK_SHARE) bookAndCancel(phase);

  if (role === 'ADMIN' && Math.random() < 0.1) {
    get('/admin/stats', 'stats', phase);
  }

  sleep(POLL_SECONDS * (0.8 + Math.random() * 0.4));
}

function login() {
  const email = ACCOUNTS[(exec.vu.idInTest - 1) % ACCOUNTS.length];
  const res = http.post(`${API}/auth/login`, JSON.stringify({ email, password: PASSWORD }), {
    headers: { 'Content-Type': 'application/json' },
    tags: { name: 'login' },
  });
  if (!check(res, { 'login 200': (r) => r.status === 200 })) {
    sleep(5);
    return;
  }
  token = res.json('accessToken');
  role = JSON.parse(base64UrlDecode(token.split('.')[1])).role;
  const buildings = get('/buildings', 'buildings', 'ramp');
  if (buildings.status === 200) buildingIds = buildings.json().map((b) => b.id);
}

// Buchung an einem zufälligen Werktag der nächsten zwei Wochen, 9 bis 17 Uhr Ortszeit, 30 oder 60 Minuten;
// damit gelten Mindestvorlauf (60 min ohne MCI-Netz), Öffnungszeit (7 bis 22 Uhr) und 30 Tage Vorlauf.
// 409 (Raum belegt oder Limit von 2 parallelen Buchungen je Konto erreicht) ist eine erwartete Antwort.
function bookAndCancel(phase) {
  const start = randomSlot();
  const end = new Date(start.getTime() + (Math.random() < 0.5 ? 30 : 60) * 60_000);
  const res = http.post(
    `${API}/bookings`,
    JSON.stringify({ roomId: pick(visibleRooms), start: start.toISOString(), end: end.toISOString() }),
    {
      headers: { ...auth(), 'Content-Type': 'application/json', 'X-Simulated-Location': 'remote' },
      tags: { name: 'booking_create', phase },
      responseCallback: http.expectedStatuses(201, 409),
    },
  );
  check(res, { 'booking 201 or 409': (r) => r.status === 201 || r.status === 409 });
  if (res.status === 409) {
    bookingsConflict.add(1, { code: res.json('code') || 'unknown' });
    return;
  }
  if (res.status !== 201) return;
  bookingsCreated.add(1);
  sleep(1 + Math.random() * 2);
  const cancel = http.del(`${API}/bookings/${res.json('id')}`, null, {
    headers: auth(),
    tags: { name: 'booking_cancel', phase },
  });
  check(cancel, { 'cancel 204': (r) => r.status === 204 });
}

function get(path, name, phase) {
  const res = http.get(`${API}${path}`, { headers: auth(), tags: { name, phase } });
  check(res, { [`${name} 200`]: (r) => r.status === 200 });
  return res;
}

function auth() {
  return { Authorization: `Bearer ${token}` };
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function randomSlot() {
  for (;;) {
    const offsetDays = 1 + Math.floor(Math.random() * 13);
    const day = new Date(Date.now() + offsetDays * 86_400_000);
    const local = viennaParts(day);
    const weekday = new Date(Date.UTC(local.y, local.m - 1, local.d)).getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    const hour = 9 + Math.floor(Math.random() * 8);
    const minute = 15 * Math.floor(Math.random() * 4);
    const guess = Date.UTC(local.y, local.m - 1, local.d, hour, minute);
    return new Date(guess - viennaOffsetMinutes(new Date(guess)) * 60_000);
  }
}

// Europe/Vienna ohne Intl: MEZ (UTC+1), MESZ (UTC+2) vom letzten Sonntag im März 01:00 UTC bis zum
// letzten Sonntag im Oktober 01:00 UTC
function viennaOffsetMinutes(date) {
  const y = date.getUTCFullYear();
  const lastSunday = (month) => {
    const last = new Date(Date.UTC(y, month + 1, 0, 1));
    return last.getTime() - last.getUTCDay() * 86_400_000;
  };
  const t = date.getTime();
  return t >= lastSunday(2) && t < lastSunday(9) ? 120 : 60;
}

function viennaParts(date) {
  const local = new Date(date.getTime() + viennaOffsetMinutes(date) * 60_000);
  return { y: local.getUTCFullYear(), m: local.getUTCMonth() + 1, d: local.getUTCDate() };
}

function viennaDate(date) {
  const { y, m, d } = viennaParts(date);
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function parseDuration(text) {
  const match = /^(\d+)(ms|s|m)$/.exec(text);
  if (!match) throw new Error(`Dauer nicht lesbar: ${text}`);
  return parseInt(match[1], 10) * { ms: 1, s: 1000, m: 60_000 }[match[2]];
}

function base64UrlDecode(text) {
  return encoding.b64decode(text, 'rawurl', 's');
}
