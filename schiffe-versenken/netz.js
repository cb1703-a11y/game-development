// =====================================================================
//  netz.js  –  Die Verbindung zwischen den zwei iPhones
// =====================================================================
//
//  Wie funktioniert das?
//  Beide Handys verbinden sich mit einem kostenlosen, öffentlichen
//  "Briefkasten-Server" (so etwas heißt MQTT-Broker). Jeder Raum-Code
//  ist ein eigenes Fach in diesem Briefkasten. Was ein Handy in das Fach
//  legt, bekommt das andere Handy sofort zugestellt.
//
//  Vorteil: Ihr braucht KEIN Konto und keinen eigenen Server.
//  Nachteil: Der Server ist öffentlich. Also keine Geheimnisse senden!
//  (Für ein Spiel ist das völlig okay.)
//
//  Damit nichts verloren geht, wenn das Handy kurz kein Netz hat:
//  - Wir benutzen ZWEI Briefkästen gleichzeitig (falls einer ausfällt).
//  - Jede wichtige Nachricht bekommt eine Nummer. Der Empfänger
//    antwortet mit "ack" (= "angekommen!"). Kommt kein ack, schicken
//    wir die Nachricht nach kurzer Zeit nochmal.
// =====================================================================

const Netz = (() => {
  // Die öffentlichen Briefkasten-Server. Zum Testen kann man mit
  // ?broker=ws://localhost:8888 in der Adresszeile einen eigenen angeben.
  const urlBroker = new URLSearchParams(location.search).get('broker');
  const BROKER = urlBroker ? [urlBroker] : [
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://broker.emqx.io:8084/mqtt',
  ];

  // Name des Spiels im Briefkasten – damit wir nicht mit anderen Apps mischen.
  const PREFIX = 'sonar-duell-v1/';

  // Jedes Handy bekommt eine zufällige Erkennungsnummer.
  const meineId = Math.random().toString(36).slice(2, 10);

  let clients = [];          // die Verbindungen zu den Briefkästen
  let thema = null;          // das "Fach" für unseren Raum
  let partnerId = null;      // Erkennungsnummer vom Mitspieler
  let zaehler = 0;           // Nummer für die nächste Nachricht
  const offen = new Map();   // Nachrichten, die noch kein "ack" haben
  const gesehen = new Set(); // Nachrichten, die wir schon bekommen haben
  let halloTimer = null;

  // Diese Funktionen setzt spiel.js, damit es Bescheid bekommt.
  let beiNachricht = () => {};
  let beiPartner = () => {};
  let beiStatus = () => {};

  // ----- Mit einem Raum verbinden ------------------------------------
  function verbinden(raumCode, callbacks) {
    beiNachricht = callbacks.nachricht;
    beiPartner = callbacks.partner;
    beiStatus = callbacks.status;
    thema = PREFIX + raumCode;

    BROKER.forEach((adresse, i) => {
      const client = mqtt.connect(adresse, {
        clientId: 'sd_' + meineId + '_' + i,
        clean: true,
        reconnectPeriod: 2000,   // nach 2 Sekunden neu verbinden
        connectTimeout: 8000,
        keepalive: 30,
      });
      client.on('connect', () => {
        client.subscribe(thema);
        meldeStatus();
        sageHallo();             // "Hallo, ist da jemand?"
      });
      client.on('close', meldeStatus);
      client.on('offline', meldeStatus);
      client.on('error', () => {}); // Fehler ignorieren – es wird neu verbunden
      client.on('message', (_t, daten) => empfangen(daten));
      clients.push(client);
    });

    // Solange kein Mitspieler da ist, alle 2 Sekunden "Hallo" rufen.
    halloTimer = setInterval(() => { if (!partnerId) sageHallo(); }, 2000);
  }

  function istOnline() {
    return clients.some(c => c.connected);
  }

  function meldeStatus() {
    beiStatus(istOnline());
  }

  // Etwas in den Briefkasten legen (an ALLE Briefkästen).
  function abschicken(objekt) {
    const text = JSON.stringify(objekt);
    clients.forEach(c => { if (c.connected) c.publish(thema, text); });
  }

  function sageHallo() {
    abschicken({ t: 'hallo', von: meineId, kenne: partnerId });
  }

  // ----- Eine wichtige Nachricht an den Mitspieler senden -------------
  //  Sie wird so lange wiederholt, bis ein "ack" zurückkommt.
  function senden(daten) {
    if (!partnerId) return false;
    const n = ++zaehler;
    const nachricht = { ...daten, von: meineId, an: partnerId, n };
    abschicken(nachricht);
    const timer = setInterval(() => abschicken(nachricht), 1500);
    offen.set(n, timer);
    return true;
  }

  // ----- Etwas ist im Briefkasten angekommen -------------------------
  function empfangen(rohdaten) {
    let m;
    try { m = JSON.parse(rohdaten.toString()); } catch { return; }
    if (!m || m.von === meineId) return;          // eigene Post ignorieren

    // "Hallo" – ein Mitspieler meldet sich
    if (m.t === 'hallo') {
      if (m.von !== partnerId) {
        neuerPartner(m.von);
      }
      // Kennt er uns noch nicht? Dann zurückgrüßen.
      if (m.kenne !== meineId) sageHallo();
      return;
    }

    if (m.an !== meineId) return;                 // nicht für uns
    if (m.von !== partnerId) return;              // von jemand Fremdem

    // "ack" – unsere Nachricht ist angekommen, nicht mehr wiederholen
    if (m.t === 'ack') {
      clearInterval(offen.get(m.ack));
      offen.delete(m.ack);
      return;
    }

    // Sofort "angekommen!" zurückschicken
    abschicken({ t: 'ack', ack: m.n, von: meineId, an: m.von });

    // Haben wir die Nachricht schon? (kommt doppelt über 2 Briefkästen)
    if (gesehen.has(m.n)) return;
    gesehen.add(m.n);

    beiNachricht(m);
  }

  function neuerPartner(id) {
    partnerId = id;
    // Alte, unbeantwortete Nachrichten vergessen
    offen.forEach(timer => clearInterval(timer));
    offen.clear();
    gesehen.clear();
    beiPartner(id);
  }

  return {
    verbinden,
    senden,
    istOnline,
    get meineId() { return meineId; },
    get partnerId() { return partnerId; },
  };
})();
