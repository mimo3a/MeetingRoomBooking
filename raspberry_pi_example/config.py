"""
Einstellungen der KNX-Weboberfläche.

Jeder Wert kann per Umgebungsvariable überschrieben werden, z. B.:
    SEND_GA=1/1/1 STATUS_GA=1/1/2 python3 app.py
"""

import os
import socket

# Verbindung zu knxd: "local:/run/knx" (Unix-Socket) oder "ip:localhost"
KNXD_URL = os.environ.get("KNXD_URL", "local:/run/knx")

# IP-Adresse
IP_ADDRESS = socket.gethostbyname(socket.gethostname() + ".local")

# Gruppenadresse, auf die EIN/AUS gesendet wird
SEND_GA = os.environ.get("SEND_GA", "1/1/1")

# Gruppenadresse, deren Zustand die Glühbirne anzeigt
STATUS_GA = os.environ.get("STATUS_GA", "1/1/2")

# Port der Weboberfläche
HTTP_PORT = int(os.environ.get("HTTP_PORT", "8080"))

# Pfad zum Kommandozeilenwerkzeug aus dem Paket knxd-tools
KNXTOOL = os.environ.get("KNXTOOL", "knxtool")
