"""
Gemeinsamer Zustand der Anwendung.

Der KNX-Teil schreibt hinein, der Webserver liest daraus und wird
über Änderungen benachrichtigt (für die Live-Updates im Browser).
"""

import threading


class State:
    def __init__(self):
        self._data = {"status": None, "send": None, "knxd": False}
        self._version = 0
        self._cond = threading.Condition()

    def update(self, **changes):
        """Werte ändern und alle wartenden Browser-Verbindungen wecken."""
        with self._cond:
            self._data.update(changes)
            self._version += 1
            self._cond.notify_all()

    def snapshot(self):
        """Liefert (Version, Kopie der Daten)."""
        with self._cond:
            return self._version, dict(self._data)

    def wait_for_change(self, seen_version, timeout):
        """
        Wartet, bis sich der Zustand gegenüber seen_version geändert hat.
        Gibt (geändert?, Version, Daten) zurück.
        """
        with self._cond:
            self._cond.wait_for(lambda: self._version != seen_version, timeout=timeout)
            changed = self._version != seen_version
            return changed, self._version, dict(self._data)
