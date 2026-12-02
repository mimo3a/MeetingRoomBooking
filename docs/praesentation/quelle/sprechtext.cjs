/**
 * Baut den Sprechtext der Abschlusspräsentation (INT-51) als .docx: Zeitplan, je Folie der
 * gesprochene Text, das Demo-Skript Klick für Klick, Hilfe bei Pannen und kurze Antworten auf
 * mögliche Fragen. Inhalt aus `inhalt.cjs`, Aufruf in ../README.md.
 *
 *   NODE_PATH=<ordner>/node_modules node sprechtext.cjs <ziel.docx>
 */
const fs = require('node:fs');
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType,
  AlignmentType, HeadingLevel, LevelFormat, BorderStyle, Footer, PageNumber, TableLayoutType,
} = require('docx');
const { TEILE, DEMO, FRAGEN, REGELN, GRENZEN, zeitplan, mmss } = require('./inhalt.cjs');

const ZIEL = process.argv[2];
if (!ZIEL) throw new Error('Ziel fehlt: node sprechtext.cjs <ziel.docx>');

const SCHRIFT = 'Arial';
const GRAU = '4A5868';
const LINIE = 'D5DBE2';
const FLAECHE = 'F1F3F5';
const GELB = 'FCF1CF';
const BREITE = 9638; // A4 mit 2 cm Rand

/** Uhrzeit am 04.12., wenn die Präsentation um 10:15 beginnt (Sekunden ab Beginn). */
const uhr = (sek) => { const m = 10 * 60 + 15 + Math.floor(sek / 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
/** Spätester Beginn der Demo, bei dem Block G noch im Fenster 10:30 bis 10:35 liegt (Sekunden ab 10:15, Tabelle „Uhr-Regel“). */
const SPAETESTER_DEMO_BEGINN = 17 * 60 + 30;

// ---------------------------------------------------------------- Texte nur für das Dokument

const VORBEREITUNG = [
  'Laptop: Chrome, Zoom 110 bis 125 %, Lesezeichenleiste aus. Internet prüfen, Handy-Hotspot als Reserve bereithalten.',
  `${DEMO.adresse} öffnen und die Seite einmal neu laden, damit der Browser den neuesten Stand der App hat. Die Testkonten melden mit einem Klick an, ohne Passwort (seit 29.11.).`,
  'Tab 2: mit „Admin“ anmelden, den Dialog „Standort“ mit Escape schließen, dann „Verwaltung“ und „Türsystem-Simulator“. In der Auswahl „Raum“ steht „I-0.12 Besprechung“.',
  'Tab 3: mit „Sara“ anmelden, den Dialog „Standort“ mit Escape schließen. Die Raumliste bleibt offen.',
  'Fenster 2 (eigenes Browserfenster, etwa 400 Pixel schmal gezogen): mit „Lena“ anmelden, Standort „Im MCI-Netz von MCI I“.',
  `Ankerbuchung, in Fenster 2 als Lena: Raum „I-0.12 Besprechung“ öffnen, „Zeit wählen“, Beginn ${DEMO.anker}, Ende 11:30, „Buchen“. Den PIN aus der Bestätigung auf einen Zettel schreiben. Diese Buchung wird in der Demo an der Tür eingecheckt.`,
  'Roter Raum, damit die Ampel von Anfang an alle Farben zeigt: an einem Handy mit „Max“ anmelden, Standort „Im MCI-Netz von MCI I“, „I-1.10 Fokus“ vor 10:00 für 10:00 bis 11:30 buchen und zwischen 10:00 und 10:05 auf „Einchecken“ tippen. Am Laptop Tab 4: mit „Max“ anmelden, „Meine Buchungen“, Reiter „Aktuell“ (Reserve für die Geräte).',
  'Konflikt prüfen: In der Raumliste zeigt die Tagesleiste von „I-1.04 Meeting“ ab 11:30 einen gelb schraffierten Block (Reservierung aus den Testdaten, am 4.12. von 11:30 bis 13:30). Fehlt er, etwa bei einer Probe am Abend: mit „Max“ den Raum I-1.04 für eine spätere Zeit am selben Tag buchen und in Block C diese Zeit eintippen.',
  'Tab 1: Anmeldeseite, abgemeldet. Hier beginnt die Demo. Lenas Glocke vorher nicht öffnen, damit die ungelesenen Hinweise sichtbar bleiben.',
  'Folien im Präsentationsmodus auf Folie 1, Browser dahinter. Wechsel zur Demo mit Alt+Tab (Windows) oder Cmd+Tab (Mac).',
];

const UHR = [
  ['vor 10:23', 'nach der Statistik zuerst Block J (Handy) zeigen, dann G und H'],
  ['10:23 bis 10:26', 'wie im Skript nach der Statistik (Block F)'],
  ['10:27 bis 10:29', 'direkt nach „Meine Buchungen“ (Block D), danach H, E, F, J'],
  ['10:30 bis 10:33', 'gleich nach dem Anmelden (Block A): zu Tab 2, PIN eingeben, zurück zu Tab 1; danach B, C, D, H, E, F, J'],
  ['nach 10:33', 'Der Check-in ist verpasst, siehe „Wenn etwas hängt“ (Frist abgelaufen).'],
];

const HAENGT = [
  ['Die App fragt nach einem Zugangspasswort.', 'Der Browser zeigt noch einen alten Stand der App. Seite neu laden; seit 29.11. gibt es die Abfrage nicht mehr.'],
  ['Jemand aus dem Publikum ändert etwas (der QR-Code steht schon auf Folie 11, vor der Demo).', 'Die Testkonten sind für alle dieselben. Storniert jemand während der Demo Lenas Ankerbuchung, ruhig sagen, dass das Publikum dieselben Konten nutzt, und die Geräte in Tab 4 (Max) zeigen. Während der Fragen ist das in Ordnung; für einen weiteren Durchlauf danach die Buchungen von Lena und Max prüfen.'],
  ['Simulator: „Tür bleibt zu. Zu früh: Der PIN gilt erst ab Beginn der Buchung …“', `Die Uhr zeigt noch nicht ${DEMO.anker}. Die Meldung ruhig zeigen: Sie belegt, dass die Tür nicht während der Buchung davor aufgeht. Einen späteren Block vorziehen (J, Handy), dann den PIN noch einmal eingeben.`],
  ['Simulator: „Frist abgelaufen“, oder die Buchung steht nicht mehr unter „Kommend“.', 'Das ist die automatische Freigabe. In Tab 1 die Glocke öffnen und „Buchung freigegeben“ zeigen. Satz dazu: „Wer nicht rechtzeitig eincheckt, verliert den Raum. Genau das soll die App tun.“ Die Geräte dann in Tab 4 zeigen (Max ist in I-1.10 eingecheckt).'],
  ['Simulator: „PIN ungültig“.', 'Vertippt oder falscher Raum in der Auswahl. „I-0.12 Besprechung“ wählen und den PIN vom Zettel neu eingeben.'],
  ['Block C: Um 11:30 erscheint kein Konflikt.', 'Die Reservierung fehlt. Eine Zeit eintippen, zu der die Tagesleiste des Raums einen Block zeigt, oder den roten Raum „I-1.10 Fokus“ für jetzt buchen wollen.'],
  ['„Höchstens 2 Buchungen zur selben Zeit“.', 'Lena hat zur gewählten Zeit schon zwei Buchungen. Einen anderen Vorschlag übernehmen. Das Limit selbst ist eine Regel, die man in einem Satz erklären kann.'],
  ['Der Dialog verlangt 60 Minuten Vorlauf.', 'Der Standort steht auf „Nicht im MCI-Netz“. Oben rechts auf den Standort klicken und „Im MCI-Netz von MCI I“ wählen.'],
  ['Die Liste zeigt nur graue Platzhalter oder „Der Server antwortet gerade nicht“.', 'Einige Sekunden warten, dann die Seite neu laden. Bei Netzproblemen auf den Hotspot wechseln und weitersprechen.'],
];

const AUFRAEUMEN = [
  'Als Lena: die neue Buchung aus Block C stornieren, in „Meine Buchungen“ unter „Aktuell“ aus I-0.12 auschecken.',
  'Als Max: aus I-1.10 auschecken.',
  'Für den nächsten Durchlauf die Schritte der Vorbereitung mit neuen Zeiten wiederholen.',
];

// ---------------------------------------------------------------- Bausteine

const run = (text, o = {}) => new TextRun({ text, font: SCHRIFT, ...o });
const absatz = (text, o = {}) =>
  new Paragraph({ spacing: { after: 120, line: 300 }, ...o.p, children: Array.isArray(text) ? text : [run(text, o.r)] });
const regie = (text) => absatz(text, { r: { italics: true, color: GRAU } });
const h1 = (text, neueSeite = false) => new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: neueSeite, children: [run(text)] });
const h2 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [run(text)] });
const h3 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [run(text)] });

function platzhalter(text) {
  return new Paragraph({
    spacing: { before: 60, after: 160, line: 300 },
    shading: { type: ShadingType.CLEAR, fill: GELB },
    border: { left: { style: BorderStyle.SINGLE, size: 18, color: 'F2B705', space: 8 } },
    children: [run(text.replace(/^PLATZHALTER /, 'Platzhalter '), { bold: false })],
  });
}

const rahmen = { style: BorderStyle.SINGLE, size: 4, color: LINIE };
const raender = { top: rahmen, bottom: rahmen, left: rahmen, right: rahmen };

function zelle(inhalt, breite, { kopf = false, fett = false, grau = false } = {}) {
  const teile = Array.isArray(inhalt) ? inhalt : [inhalt];
  return new TableCell({
    width: { size: breite, type: WidthType.DXA },
    borders: raender,
    shading: kopf ? { type: ShadingType.CLEAR, fill: FLAECHE } : undefined,
    margins: { top: 70, bottom: 70, left: 110, right: 110 },
    children: teile.map(
      (t) => new Paragraph({ spacing: { after: 40, line: 276 }, children: [run(t, { bold: kopf || fett, color: grau ? GRAU : undefined, size: 20 })] }),
    ),
  });
}

function tabelle(breiten, kopf, zeilen, { fettErste = false } = {}) {
  return new Table({
    width: { size: breiten.reduce((a, b) => a + b, 0), type: WidthType.DXA },
    columnWidths: breiten,
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({ tableHeader: true, children: kopf.map((k, i) => zelle(k, breiten[i], { kopf: true })) }),
      ...zeilen.map(
        (z) => new TableRow({ cantSplit: true, children: z.map((t, i) => zelle(t, breiten[i], { fett: fettErste && i === 0 })) }),
      ),
    ],
  });
}

const liste = (texte, ref) =>
  texte.map((t) => new Paragraph({ numbering: { reference: ref, level: 0 }, spacing: { after: 90, line: 290 }, children: [run(t)] }));

const abstand = () => new Paragraph({ spacing: { after: 60 }, children: [] });

// ---------------------------------------------------------------- Inhalt

function bauen() {
  const plan = zeitplan();
  const kern = plan.filter((f) => !f.reserve);
  const gesamt = kern.reduce((s, f) => s + f.sekunden, 0);
  const teilSumme = (i) => kern.filter((f) => f.teil === i).reduce((s, f) => s + f.sekunden, 0);
  const kinder = [];

  kinder.push(
    new Paragraph({ heading: HeadingLevel.TITLE, children: [run('MCI Raumbuchung')] }),
    new Paragraph({ spacing: { after: 60 }, children: [run('Sprechtext zur Abschlusspräsentation', { size: 32, bold: true })] }),
    absatz('Gruppe 3, Freitag, 4. Dezember 2026, 10:15 bis 10:40. Höchstens 20 Minuten Präsentation mit Live-Demo, danach 5 Minuten Fragen und 5 Minuten Benotung. Stand: 29. November 2026.', { r: { color: GRAU } }),
  );

  kinder.push(h1('So liest man dieses Dokument'));
  kinder.push(
    absatz('Jede Folie hat einen Abschnitt mit ihrer Dauer und dem Zeitpunkt, zu dem sie beginnt. Der normale Text ist zum Sprechen gedacht: kurze Sätze, ohne Fachwörter, wo es geht. Der Text muss nicht wörtlich sitzen, die Reihenfolge der Gedanken schon.'),
    regie('Kursive graue Zeilen sind Regie: was auf der Folie zu sehen ist oder was zu tun ist. Sie werden nicht gesprochen.'),
    absatz('Wer spricht, legt das Team selbst fest; das Dokument teilt niemanden ein. Bewertet werden Umsetzbarkeit und Kosten, Benutzerfreundlichkeit und Skalierbarkeit, dazu Ablauf, Struktur, Fokus, verständliche Sprache und Zeitmanagement.'),
  );

  kinder.push(h1('Zeitplan'));
  kinder.push(
    tabelle(
      [900, 4638, 1300, 1400, 1400],
      ['Folie', 'Thema', 'Dauer', 'von', 'bis'],
      kern.map((f) => [String(f.nr), f.titel, mmss(f.sekunden), mmss(f.von), mmss(f.bis)]),
    ),
    abstand(),
    tabelle(
      [4538, 1700, 1700, 1700],
      ['Teil', 'geplant', 'abgestimmt', 'Reserve'],
      [
        ...TEILE.map((t, i) => [t.lang, mmss(teilSumme(i)), `${t.minuten}:00`, mmss(t.minuten * 60 - teilSumme(i))]),
        ['Summe', mmss(gesamt), '20:00', mmss(1200 - gesamt)],
      ],
      { fettErste: true },
    ),
    abstand(),
    absatz(`Geplant sind ${mmss(gesamt)} Minuten. Die ${mmss(1200 - gesamt)} Minuten Reserve fangen den Wechsel zwischen Folien und Browser und kleine Hänger auf.  Die Folien 13 und 14 sind eine Reserve für Fragen und zählen nicht mit.`),
    absatz('Für die Generalprobe: mit Stoppuhr sprechen und die Zeit je Teil notieren. Liegt ein Teil mehr als 20 Sekunden über dem Plan, dort kürzen, nicht bei der Demo.'),
  );

  kinder.push(h1('Sprechtext je Folie', true));
  for (const f of plan) {
    if (f.demo) continue;
    kinder.push(h2(`Folie ${f.nr}: ${f.titel}`));
    kinder.push(
      absatz(
        f.reserve ? 'Nur bei Fragen, nicht Teil der 20 Minuten.' : `Dauer ${mmss(f.sekunden)} Minuten, beginnt bei ${mmss(f.von)}. Teil: ${TEILE[f.teil].lang}.`,
        { r: { bold: true, color: GRAU, size: 20 } },
      ),
      regie(`Auf der Folie: ${f.aufFolie}`),
    );
    for (const t of f.text) kinder.push(t.startsWith('PLATZHALTER') ? platzhalter(t) : absatz(t, { r: { size: 24 }, p: { spacing: { after: 140, line: 330 } } }));
    if (f.nr === 11) kinder.push(regie('Jetzt Folie 12 zeigen („Reserviert für 10 Minuten“), zwei Sekunden stehen lassen, dann in den Browser wechseln.'));
    if (f.nr === 13) {
      kinder.push(tabelle([2200, 3300, 4138], ['Regel', 'Wert', 'Warum'], REGELN, { fettErste: true }), abstand());
      kinder.push(absatz('Was die App noch nicht kann:', { r: { bold: true } }), ...liste(GRENZEN, 'punkte'));
    }
  }

  // ------------------------------------------------ Demo
  const f11 = plan.find((f) => f.demo);
  kinder.push(h1(`Live-Demo (Folie ${f11.nr}, 10 Minuten)`, true));
  kinder.push(
    absatz(`Dauer ${mmss(f11.sekunden)} Minuten, beginnt bei ${mmss(f11.von)}. Gezeigt wird die laufende App auf ${DEMO.adresse} mit den Testkonten Lena (Lehrende), Sara (Studentin), Admin und als Reserve Max.`, { r: { bold: true, color: GRAU, size: 20 } }),
    absatz('Die Geschichte: Lena braucht einen Raum mit Beamer. Sie bucht, stößt auf einen Konflikt und bekommt Vorschläge. Ihre nächste Buchung beginnt gleich; sie checkt mit dem PIN an der Tür ein, das Licht geht an. Danach die Sicht einer Studentin und der Verwaltung, zum Schluss das Handy.'),
  );

  kinder.push(h2('Vorbereitung am Tag, vor 10:15'));
  kinder.push(...liste(VORBEREITUNG, 'schritte'));

  kinder.push(h2('Die Uhr-Regel für den Check-in'));
  kinder.push(
    absatz(`Einchecken geht nur in den ersten fünf Minuten einer Buchung. Die Ankerbuchung beginnt um ${DEMO.anker}, der PIN an der Tür wird also nur von 10:30:00 bis 10:34:59 angenommen. Vorher sagt der Simulator „Zu früh“, danach „Frist abgelaufen“. Deshalb wandert Block G je nachdem, wann die Demo beginnt:`),
    tabelle([2600, 7038], ['Die Demo beginnt um', 'Block G (Check-in) kommt'], UHR, { fettErste: true }),
    abstand(),
    absatz(`Beginnt die Präsentation pünktlich um 10:15, startet die Demo gegen ${uhr(f11.von)} und Block G fällt von selbst auf kurz nach 10:30. Vor dem Klick auf „An Tür eingeben“ auf die Uhr schauen.`),
    absatz(`Verschiebt sich der Beginn der Präsentation voraussichtlich auf nach ${uhr(SPAETESTER_DEMO_BEGINN - f11.von)}, bucht eine Person während der Folien am Handy um: als Lena die Buchung I-0.12 stornieren, für 10:45 neu buchen, den neuen PIN notieren. Die Tabelle gilt dann um 15 Minuten verschoben.`),
    absatz('Für die Generalprobe gilt dieselbe Regel: Ankerbuchung auf den geplanten Beginn der Probe plus 15 Minuten legen.'),
  );

  kinder.push(h2('Klick für Klick'));
  let t = 0;
  for (const b of DEMO.bloecke) {
    kinder.push(h3(`${b.id}  ${b.titel}  (${mmss(t)} bis ${mmss(t + b.dauer)})`));
    kinder.push(regie(`Wo: ${b.wo}. Dauer ${mmss(b.dauer)} Minuten.${b.uhr ? ` Nur zwischen 10:30 und 10:35 möglich, siehe Uhr-Regel.` : ''}`));
    kinder.push(
      tabelle(
        [2750, 2900, 3988],
        ['Klick', 'Zu sehen', 'Sagen'],
        b.schritte.map((s) => [s.klick, s.sehen, s.sagen || '–']),
      ),
      abstand(),
    );
    t += b.dauer;
  }
  kinder.push(
    h3(`Schluss  (${mmss(t)} bis ${mmss(t + DEMO.schluss.dauer)})`),
    regie(`Dauer ${mmss(DEMO.schluss.dauer)} Minuten. ${DEMO.schluss.klick}`),
    absatz(DEMO.schluss.sagen, { r: { size: 24 } }),
    regie(`Ende der Demo bei ${mmss(t + DEMO.schluss.dauer)} von 10:00 Minuten, ${mmss(600 - t - DEMO.schluss.dauer)} Reserve. Danach 5 Minuten Fragen und 5 Minuten Benotung.`),
  );

  kinder.push(h2('Wenn etwas hängt'));
  kinder.push(tabelle([3600, 6038], ['Was passiert', 'Was tun'], HAENGT), abstand());

  kinder.push(h2('Nach der Demo aufräumen'));
  kinder.push(...liste(AUFRAEUMEN, 'punkte'));

  kinder.push(h2('Was am 29.11. geprüft ist und was nicht'));
  kinder.push(
    absatz('Auf der Testinstanz durchgeklickt am Sonntag, 29.11.2026 (alle Gebäude geschlossen): Anmelden mit den Konten Lena, Admin und Sara über das Anmeldeformular, die Schnell-Anmeldung mit einem Klick auf „Lena“ (ohne Passwortabfrage), drei Konten in drei Tabs nebeneinander, Dialog „Standort“, Raumliste und Filter nach Gebäude, Zeit und Ausstattung (MCI I mit Beamer ergibt I-1.04 und I-2.01), Buchungsdialog mit Konflikt und den drei Gruppen von Vorschlägen, Buchung mit Bestätigung und PIN, „Meine Buchungen“ mit PIN und Serie, Stornieren, Sicht der Studentin (8 von 15 Räumen, keine Serie), Statistik, Hinweise in der Glocke (über die Schnittstelle gelesen), Handybreite, Türsystem-Simulator mit den Meldungen „Zu früh“ und „PIN ungültig“.'),
    absatz('Nicht geprüft, weil am Sonntag keine Buchung beginnen kann: der erfolgreiche Check-in am Simulator (Block G), das Gerätepanel mit den Schaltern und das Ereignislog danach (Block H), „Jetzt buchen“ auf der Raumseite, der rote Raum von Max. Die Texte dieser Schritte stammen aus dem Manual und dem Code. Diese Schritte vor der Generalprobe einmal an einem Werktag durchspielen und den Text anpassen, falls ein Wort anders lautet.'),
  );

  // ------------------------------------------------ Fragen
  kinder.push(h1('Mögliche Fragen, kurze Antworten', true));
  kinder.push(tabelle([3600, 6038], ['Frage', 'Antwort in zwei Sätzen'], FRAGEN, { fettErste: true }));

  const doc = new Document({
    creator: 'Gruppe 3',
    title: 'MCI Raumbuchung – Sprechtext zur Abschlusspräsentation',
    styles: {
      default: {
        document: { run: { font: SCHRIFT, size: 22 } },
        title: { run: { font: SCHRIFT, size: 52, bold: true }, paragraph: { spacing: { before: 0, after: 60 } } },
        heading1: { run: { font: SCHRIFT, size: 32, bold: true }, paragraph: { spacing: { before: 420, after: 160 }, keepNext: true } },
        heading2: { run: { font: SCHRIFT, size: 26, bold: true }, paragraph: { spacing: { before: 320, after: 100 }, keepNext: true } },
        heading3: { run: { font: SCHRIFT, size: 22, bold: true }, paragraph: { spacing: { before: 240, after: 80 }, keepNext: true } },
      },
    },
    numbering: {
      config: [
        { reference: 'schritte', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 420, hanging: 420 } } } }] },
        { reference: 'punkte', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 420, hanging: 260 } } } }] },
      ],
    },
    sections: [
      {
        properties: { page: { margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [run('MCI Raumbuchung, Sprechtext, Seite ', { size: 18, color: GRAU }), new TextRun({ children: [PageNumber.CURRENT], font: SCHRIFT, size: 18, color: GRAU })],
              }),
            ],
          }),
        },
        children: kinder,
      },
    ],
  });

  return Packer.toBuffer(doc).then((buf) => {
    fs.writeFileSync(ZIEL, buf);
    console.log(`geschrieben: ${ZIEL}`);
  });
}

void BREITE;
bauen().catch((e) => {
  console.error(e);
  process.exit(1);
});
