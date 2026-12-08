"""
Anbindung an den KNX-Bus über knxd (mit knxtool aus knxd-tools).

- KnxClient.start()  startet das dauerhafte Mitlesen des Busverkehrs
- KnxClient.send()   schreibt einen 1-Bit-Wert (0/1) auf eine Gruppenadresse
"""

import re
import subprocess
import threading
import time

# Beispielzeile von "knxtool groupsocketlisten":
#   Write from 1.1.5 to 1/1/2: 01
LINE_RE = re.compile(r"(Write|Response) from (\S+) to (\S+?):\s*([0-9A-Fa-f ]+)\s*$")


def parse_bool(hexpart):
    """Wandelt die Nutzdaten eines Telegramms in 0/1 um (DPT 1.x)."""
    tokens = hexpart.split()
    if not tokens:
        return None
    return int(tokens[-1], 16) & 0x01


class KnxClient:
    def __init__(self, state, knxd_url, send_ga, status_ga, knxtool="knxtool"):
        self.state = state
        self.knxd_url = knxd_url
        self.send_ga = send_ga
        self.status_ga = status_ga
        self.knxtool = knxtool

    # -- öffentlich ---------------------------------------------------------

    def start(self):
        threading.Thread(target=self._listen_forever, daemon=True).start()

    def send(self, value):
        """Sendet 0 oder 1 auf send_ga. Gibt (ok, Fehlermeldung) zurück."""
        try:
            result = subprocess.run(
                [self.knxtool, "groupswrite", self.knxd_url, self.send_ga, str(value)],
                capture_output=True, text=True, timeout=10)
        except FileNotFoundError:
            return False, f"'{self.knxtool}' nicht gefunden"
        except subprocess.TimeoutExpired:
            return False, "Zeitüberschreitung beim Senden"

        if result.returncode == 0:
            self.state.update(send=value)
            return True, ""
        return False, (result.stderr or result.stdout).strip()

    # -- intern -------------------------------------------------------------

    def _request_status(self):
        """Fragt beim Start den aktuellen Zustand der Status-GA ab."""
        time.sleep(1)
        try:
            subprocess.run([self.knxtool, "groupread", self.knxd_url, self.status_ga],
                           capture_output=True, timeout=10)
        except Exception as exc:
            print("Statusabfrage fehlgeschlagen:", exc, flush=True)

    def _handle_line(self, line):
        m = LINE_RE.search(line)
        if not m:
            if line:
                print("knxtool:", line, flush=True)
            return
        ga, value = m.group(3), parse_bool(m.group(4))
        if value is None:
            return
        if ga == self.status_ga:
            self.state.update(status=value)
        if ga == self.send_ga:
            self.state.update(send=value)

    def _listen_forever(self):
        """Liest dauerhaft mit und verbindet sich bei Abbruch neu."""
        while True:
            try:
                proc = subprocess.Popen(
                    [self.knxtool, "groupsocketlisten", self.knxd_url],
                    stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                    text=True, bufsize=1)
            except FileNotFoundError:
                print(f"'{self.knxtool}' nicht gefunden – ist knxd-tools installiert?",
                      flush=True)
                self.state.update(knxd=False)
                time.sleep(10)
                continue

            self.state.update(knxd=True)
            threading.Thread(target=self._request_status, daemon=True).start()

            for line in proc.stdout:
                self._handle_line(line.strip())

            proc.wait()
            print("Verbindung zu knxd verloren, neuer Versuch in 5 s …", flush=True)
            self.state.update(knxd=False)
            time.sleep(5)
