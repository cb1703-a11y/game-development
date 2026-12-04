// =====================================================================
//  spiel.js  –  Die Spielregeln und alles, was man auf dem Bildschirm sieht
// =====================================================================

// ---------------------------------------------------------------------
//  EINSTELLUNGEN – hier dürft ihr gefahrlos herumprobieren!
// ---------------------------------------------------------------------
const EINSTELLUNGEN = {
  GROESSE: 10,                    // Das Meer ist 10 x 10 Felder groß
  FLOTTE: [5, 4, 3, 3, 2],        // Länge der Schiffe (5 Schiffe)
  ABSTAND: true,                  // true = Schiffe dürfen sich nicht berühren
  NOCHMAL_BEI_TREFFER: true,      // true = wer trifft, darf nochmal schießen
  TOENE: true,                    // Soundeffekte an/aus
};
// WICHTIG: Beide Handys müssen dieselben Einstellungen haben!

const N = EINSTELLUNGEN.GROESSE;

// ---------------------------------------------------------------------
//  Der Spielzustand: alles, was sich das Spiel merken muss
// ---------------------------------------------------------------------
const zustand = {
  phase: 'start',          // start, warten, aufstellen, spiel, ende
  flotte: [],              // meine Schiffe: { laenge, x, y, quer, treffer }
  meinMeer: [],            // meinMeer[y][x] = { schiff: Nummer oder -1, beschossen: true/false }
  gegnerMeer: [],          // gegnerMeer[y][x] = 'leer' | 'wasser' | 'treffer' | 'versenkt'
  ausgewaehlt: -1,         // welches Schiff beim Aufstellen gerade angetippt ist
  ichBereit: false,
  gegnerBereit: false,
  ichDran: false,
  warteAufAntwort: false,  // wir haben geschossen und warten auf das Ergebnis
  spielNummer: 0,          // zählt die Runden – abwechselnd fängt jemand an
  gegnerVersenkt: 0,       // wie viele gegnerische Schiffe wir versenkt haben
};

// Kleine Abkürzung, um Dinge auf der Seite zu finden
const $ = id => document.getElementById(id);

// =====================================================================
//  Schiffe & Meer
// =====================================================================

// Liefert alle Felder, die ein Schiff belegt
function felderVon(schiff) {
  const felder = [];
  for (let i = 0; i < schiff.laenge; i++) {
    felder.push(schiff.quer ? [schiff.x + i, schiff.y] : [schiff.x, schiff.y + i]);
  }
  return felder;
}

// Darf das Schiff hier stehen? (im Meer, nicht auf/neben einem anderen Schiff)
function passt(schiff, nummer) {
  for (const [x, y] of felderVon(schiff)) {
    if (x < 0 || y < 0 || x >= N || y >= N) return false;
    for (let j = 0; j < zustand.flotte.length; j++) {
      if (j === nummer) continue; // sich selbst nicht prüfen
      for (const [ax, ay] of felderVon(zustand.flotte[j])) {
        const abstand = Math.max(Math.abs(ax - x), Math.abs(ay - y));
        if (abstand === 0 || (EINSTELLUNGEN.ABSTAND && abstand === 1)) return false;
      }
    }
  }
  return true;
}

// Alle Schiffe zufällig verteilen
function zufallsFlotte() {
  // Manchmal klappt es nicht auf Anhieb – dann einfach nochmal versuchen
  for (let versuch = 0; versuch < 100; versuch++) {
    zustand.flotte = [];
    let ok = true;
    for (const laenge of EINSTELLUNGEN.FLOTTE) {
      let gesetzt = false;
      for (let i = 0; i < 200 && !gesetzt; i++) {
        const schiff = {
          laenge,
          quer: Math.random() < 0.5,
          x: Math.floor(Math.random() * N),
          y: Math.floor(Math.random() * N),
          treffer: 0,
        };
        if (passt(schiff, -1)) { zustand.flotte.push(schiff); gesetzt = true; }
      }
      if (!gesetzt) { ok = false; break; }
    }
    if (ok) return;
  }
}

// Aus der Flotte das Meer-Raster bauen
function meinMeerBauen() {
  zustand.meinMeer = [];
  for (let y = 0; y < N; y++) {
    zustand.meinMeer.push([]);
    for (let x = 0; x < N; x++) zustand.meinMeer[y].push({ schiff: -1, beschossen: false });
  }
  zustand.flotte.forEach((schiff, nr) => {
    schiff.treffer = 0;
    for (const [x, y] of felderVon(schiff)) zustand.meinMeer[y][x].schiff = nr;
  });
}

function gegnerMeerLeeren() {
  zustand.gegnerMeer = [];
  for (let y = 0; y < N; y++) zustand.gegnerMeer.push(new Array(N).fill('leer'));
}

// =====================================================================
//  Bildschirme wechseln & zeichnen
// =====================================================================

function zeige(phase) {
  zustand.phase = phase;
  document.querySelectorAll('.bildschirm').forEach(b => b.classList.remove('aktiv'));
  $(phase).classList.add('aktiv');
  zeichnen();
}

// Ein Spielfeld aus 100 Kästchen bauen. "wasFuerKlasse" sagt, wie jedes Kästchen aussieht.
function feldZeichnen(element, wasFuerKlasse, beimTippen) {
  // Beim ersten Mal 100 Kästchen anlegen
  if (element.children.length !== N * N) {
    element.innerHTML = '';
    for (let i = 0; i < N * N; i++) {
      const zelle = document.createElement('div');
      const x = i % N, y = Math.floor(i / N);
      zelle.addEventListener('click', () => element._tippen && element._tippen(x, y));
      element.appendChild(zelle);
    }
  }
  element._tippen = beimTippen;
  for (let i = 0; i < N * N; i++) {
    const x = i % N, y = Math.floor(i / N);
    const zelle = element.children[i];
    const neu = zelle.classList.contains('neu') ? ' neu' : '';
    zelle.className = 'zelle ' + wasFuerKlasse(x, y) + neu;
  }
}

function zeichnen() {
  if (zustand.phase === 'aufstellen') {
    feldZeichnen($('feldAufstellen'), (x, y) => {
      const nr = zustand.meinMeer[y][x].schiff;
      if (nr === -1) return '';
      return nr === zustand.ausgewaehlt ? 'schiff ausgewaehlt' : 'schiff';
    }, tippenAufstellen);
    $('knopfDrehen').disabled = zustand.ausgewaehlt === -1 || zustand.ichBereit;
    $('knopfZufall').disabled = zustand.ichBereit;
    $('knopfBereit').disabled = zustand.ichBereit;
    $('knopfBereit').textContent = zustand.ichBereit ? 'Warte auf Gegner …' : 'Bereit!';
    if (!Netz.partnerId) $('aufstellText').textContent = 'Warte auf Mitspieler … du kannst schon aufstellen.';
    else if (zustand.ichBereit) $('aufstellText').textContent = 'Gleich geht\'s los!';
    else if (zustand.gegnerBereit) $('aufstellText').textContent = 'Dein Gegner ist schon bereit!';
    else $('aufstellText').textContent = 'Tippe ein Schiff an, dann ein Feld, um es zu verschieben.';
  }

  if (zustand.phase === 'spiel') {
    const gegnerFeld = $('feldGegner');
    gegnerFeld.classList.toggle('zielbar', zustand.ichDran && !zustand.warteAufAntwort);
    feldZeichnen(gegnerFeld, (x, y) => zustand.gegnerMeer[y][x], tippenSchuss);
    feldZeichnen($('feldMein'), (x, y) => {
      const f = zustand.meinMeer[y][x];
      if (f.schiff === -1) return f.beschossen ? 'wasser' : '';
      const schiff = zustand.flotte[f.schiff];
      if (schiff.treffer === schiff.laenge) return 'versenkt';
      return f.beschossen ? 'schiff treffer' : 'schiff';
    }, null);

    const gesamt = EINSTELLUNGEN.FLOTTE.length;
    const meineUebrig = zustand.flotte.filter(s => s.treffer < s.laenge).length;
    $('gegnerRest').textContent = `(${gesamt - zustand.gegnerVersenkt} von ${gesamt} Schiffen übrig)`;
    $('meinRest').textContent = `(${meineUebrig} von ${gesamt} übrig)`;
    $('zugText').textContent = zustand.ichDran
      ? (zustand.warteAufAntwort ? 'Sonar sucht …' : '🎯 Du bist dran! Tippe aufs gegnerische Meer.')
      : '⏳ Dein Gegner zielt …';
  }
}

// Kurze Meldung unten anzeigen
let meldungTimer;
function meldung(text) {
  const m = $('meldung');
  m.textContent = text;
  m.classList.add('zeigen');
  clearTimeout(meldungTimer);
  meldungTimer = setTimeout(() => m.classList.remove("zeigen"), 1800);
}

function wackeln(element) {
  element.classList.remove('wackeln');
  void element.offsetWidth; // Trick, damit die Animation neu startet
  element.classList.add('wackeln');
}

// Kurze Platsch-Welle auf einem Kästchen
function welle(feld, x, y) {
  const zelle = feld.children[y * N + x];
  if (!zelle) return;
  zelle.classList.add('neu');
  setTimeout(() => zelle.classList.remove('neu'), 650);
}

// =====================================================================
//  Töne (werden direkt im Browser erzeugt, keine Dateien nötig)
// =====================================================================
let audio = null;
function ton(art) {
  if (!EINSTELLUNGEN.TOENE) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.connect(g); g.connect(audio.destination);
    const t = audio.currentTime;
    if (art === 'wasser') {        // Plopp
      o.type = 'sine';
      o.frequency.setValueAtTime(500, t);
      o.frequency.exponentialRampToValueAtTime(120, t + 0.25);
      g.gain.setValueAtTime(0.3, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.start(t); o.stop(t + 0.3);
    } else if (art === 'treffer') { // Bumm
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(160, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.4);
      g.gain.setValueAtTime(0.4, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      o.start(t); o.stop(t + 0.45);
    } else {                       // Ping (Sonar)
      o.type = 'sine';
      o.frequency.setValueAtTime(1200, t);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      o.start(t); o.stop(t + 0.5);
    }
  } catch (e) { /* kein Ton – auch egal */ }
}

// =====================================================================
//  Start: Raum erstellen oder beitreten
// =====================================================================

// 4 Buchstaben, ohne I und O (die verwechselt man leicht mit 1 und 0)
function neuerCode() {
  const zeichen = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 4; i++) code += zeichen[Math.floor(Math.random() * zeichen.length)];
  return code;
}

let raumCode = '';

function raumBetreten(code, binErsteller) {
  raumCode = code;
  zufallsFlotte();
  meinMeerBauen();
  Netz.verbinden(code, {
    nachricht: nachrichtBekommen,
    partner: partnerIstDa,
    status: online => $('lampe').classList.toggle('an', online),
  });
  if (binErsteller) {
    $('raumCode').textContent = code;
    zeige('warten');
  } else {
    zeige('aufstellen');
  }
}

function linkZumRaum() {
  return location.origin + location.pathname + '?raum=' + raumCode;
}

$('knopfNeu').onclick = () => { ton('ping'); raumBetreten(neuerCode(), true); };

$('knopfBeitreten').onclick = () => {
  const code = $('codeEingabe').value.trim().toUpperCase();
  if (code.length !== 4) { wackeln($('codeEingabe')); meldung('Der Code hat 4 Buchstaben.'); return; }
  ton('ping');
  raumBetreten(code, false);
};

$('knopfTeilen').onclick = async () => {
  const link = linkZumRaum();
  // Auf dem iPhone öffnet sich das Teilen-Menü (WhatsApp, Nachrichten, …)
  if (navigator.share) {
    try { await navigator.share({ title: 'Sonar-Duell', text: 'Spiel mit mir Schiffe versenken! Code: ' + raumCode, url: link }); } catch (e) {}
  } else {
    try { await navigator.clipboard.writeText(link); meldung('Link kopiert!'); }
    catch (e) { meldung(link); }
  }
};

// =====================================================================
//  Aufstellen
// =====================================================================

function tippenAufstellen(x, y) {
  if (zustand.ichBereit) return;
  const nr = zustand.meinMeer[y][x].schiff;
  if (nr !== -1) {
    // Ein Schiff angetippt: auswählen (oder abwählen)
    zustand.ausgewaehlt = (nr === zustand.ausgewaehlt) ? -1 : nr;
  } else if (zustand.ausgewaehlt !== -1) {
    // Leeres Feld angetippt: ausgewähltes Schiff dorthin verschieben
    const schiff = zustand.flotte[zustand.ausgewaehlt];
    const probe = { ...schiff, x, y };
    if (passt(probe, zustand.ausgewaehlt)) {
      schiff.x = x; schiff.y = y;
      meinMeerBauen();
    } else {
      wackeln($('feldAufstellen'));
      meldung('Da passt es nicht hin.');
    }
  }
  zeichnen();
}

$('knopfDrehen').onclick = () => {
  const nr = zustand.ausgewaehlt;
  if (nr === -1) return;
  const schiff = zustand.flotte[nr];
  const probe = { ...schiff, quer: !schiff.quer };
  if (passt(probe, nr)) {
    schiff.quer = !schiff.quer;
    meinMeerBauen();
  } else {
    wackeln($('feldAufstellen'));
    meldung('Zum Drehen ist hier kein Platz.');
  }
  zeichnen();
};

$('knopfZufall').onclick = () => {
  zufallsFlotte();
  meinMeerBauen();
  zustand.ausgewaehlt = -1;
  zeichnen();
};

$('knopfBereit').onclick = () => {
  if (!Netz.partnerId) { meldung('Noch kein Mitspieler da.'); return; }
  zustand.ichBereit = true;
  zustand.ausgewaehlt = -1;
  Netz.senden({ t: 'bereit' });
  ton('ping');
  vielleichtLosgehen();
};

// Wenn beide bereit sind, geht's los!
function vielleichtLosgehen() {
  if (!(zustand.ichBereit && zustand.gegnerBereit)) { zeichnen(); return; }
  zustand.ichBereit = false;
  zustand.gegnerBereit = false;
  zustand.warteAufAntwort = false;
  zustand.gegnerVersenkt = 0;
  gegnerMeerLeeren();
  meinMeerBauen();

  // Wer fängt an? Beide Handys rechnen dasselbe aus:
  // In Runde 0 fängt das Handy mit der "kleineren" Erkennungsnummer an,
  // in der nächsten Runde das andere, und so weiter.
  const ichBinKleiner = Netz.meineId < Netz.partnerId;
  zustand.ichDran = (zustand.spielNummer % 2 === 0) ? ichBinKleiner : !ichBinKleiner;
  zustand.spielNummer++;

  zeige('spiel');
  meldung(zustand.ichDran ? 'Du fängst an!' : 'Dein Gegner fängt an.');
}

// =====================================================================
//  Schießen
// =====================================================================

function tippenSchuss(x, y) {
  if (!zustand.ichDran || zustand.warteAufAntwort) { meldung('Warte, bis du dran bist.'); return; }
  if (zustand.gegnerMeer[y][x] !== 'leer') { meldung('Da hast du schon hingeschossen.'); return; }
  zustand.warteAufAntwort = true;
  zustand.gegnerMeer[y][x] = 'zielt';
  ton('ping');
  Netz.senden({ t: 'schuss', x, y });
  zeichnen();
}

// Der Gegner hat auf UNS geschossen: nachschauen, was getroffen wurde
function schussBekommen(x, y) {
  const feld = zustand.meinMeer[y][x];
  if (feld.beschossen) return; // doppelt? ignorieren
  feld.beschossen = true;

  let treffer = false, versenkt = null;
  if (feld.schiff !== -1) {
    treffer = true;
    const schiff = zustand.flotte[feld.schiff];
    schiff.treffer++;
    if (schiff.treffer === schiff.laenge) versenkt = felderVon(schiff);
  }
  const alleWeg = zustand.flotte.every(s => s.treffer === s.laenge);

  // Dem Gegner das Ergebnis schicken
  Netz.senden({ t: 'ergebnis', x, y, treffer, versenkt, alleWeg });

  ton(treffer ? 'treffer' : 'wasser');
  if (alleWeg) { spielEnde(false); return; }

  // Wer ist jetzt dran?
  zustand.ichDran = !(treffer && EINSTELLUNGEN.NOCHMAL_BEI_TREFFER);
  zeichnen();
  welle($('feldMein'), x, y);
}

// Unser Schuss ist ausgewertet worden
function ergebnisBekommen(m) {
  zustand.warteAufAntwort = false;
  zustand.gegnerMeer[m.y][m.x] = m.treffer ? 'treffer' : 'wasser';
  if (m.versenkt) {
    for (const [x, y] of m.versenkt) zustand.gegnerMeer[y][x] = 'versenkt';
    zustand.gegnerVersenkt++;
    meldung('💥 Versenkt!');
  } else if (m.treffer) {
    meldung('🔥 Treffer!');
  }
  ton(m.treffer ? 'treffer' : 'wasser');
  if (m.alleWeg) { spielEnde(true); return; }

  zustand.ichDran = m.treffer && EINSTELLUNGEN.NOCHMAL_BEI_TREFFER;
  zeichnen();
  welle($('feldGegner'), m.x, m.y);
}

function spielEnde(gewonnen) {
  $('endeBild').textContent = gewonnen ? '🏆' : '🌊';
  $('endeText').textContent = gewonnen ? 'Gewonnen!' : 'Verloren!';
  $('endeInfo').textContent = gewonnen
    ? 'Du hast die ganze gegnerische Flotte versenkt.'
    : 'Deine Flotte liegt auf dem Meeresgrund. Revanche?';
  zeige('ende');
}

$('knopfNochmal').onclick = () => {
  zufallsFlotte();
  meinMeerBauen();
  zustand.ausgewaehlt = -1;
  Netz.senden({ t: 'nochmal' });
  zeige('aufstellen');
};

// =====================================================================
//  Nachrichten vom anderen Handy
// =====================================================================

function partnerIstDa() {
  // Ein (neuer) Mitspieler ist da – wir fangen beim Aufstellen an
  zustand.ichBereit = false;
  zustand.gegnerBereit = false;
  zustand.spielNummer = 0;
  ton('ping');
  meldung('Mitspieler ist da! ⚓');
  zeige('aufstellen');
}

function nachrichtBekommen(m) {
  if (m.t === 'bereit') {
    zustand.gegnerBereit = true;
    if (zustand.phase === 'aufstellen') vielleichtLosgehen();
  } else if (m.t === 'schuss') {
    // Falls das "bereit" unterwegs verloren ging: ein Schuss heißt ja, er war bereit
    if (zustand.phase === 'aufstellen' && zustand.ichBereit) {
      zustand.gegnerBereit = true;
      vielleichtLosgehen();
    }
    if (zustand.phase === 'spiel') schussBekommen(m.x, m.y);
  } else if (m.t === 'ergebnis') {
    if (zustand.phase === 'spiel') ergebnisBekommen(m);
  } else if (m.t === 'nochmal') {
    if (zustand.phase === 'ende') meldung('Dein Gegner will nochmal spielen!');
  }
}

// =====================================================================
//  Los geht's!
// =====================================================================

// Wurde ein Link mit ?raum=ABCD geöffnet? Dann direkt beitreten.
const codeAusLink = new URLSearchParams(location.search).get('raum');
if (codeAusLink && codeAusLink.length === 4) {
  raumBetreten(codeAusLink.toUpperCase(), false);
} else {
  zeige('start');
}

// Damit das Spiel als App auf dem Home-Bildschirm auch ohne Netz startet
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
