#!/bin/sh
# Pandomat: starts a local web server for the app and opens it in the browser (ADR-127).
# macOS opens a .command file in Terminal on double-click; on Linux run: sh "<this file>".
# Serves the folder app/ on http://127.0.0.1:8317/ only, never to the network. The port is fixed:
# the browser keeps progress per address, so another port would start with empty storage.
PORT=8317
URL="http://127.0.0.1:$PORT/"
cd "$(dirname "$0")/app" || exit 1

if ! command -v python3 >/dev/null 2>&1; then
  echo "Python 3 fehlt. Auf dem Mac: im Terminal 'xcode-select --install' ausführen,"
  echo "unter Linux das Paket python3 installieren. Dann diese Datei noch einmal starten."
  echo "(Python 3 is missing; install it, then start this file again.)"
  exit 1
fi

echo ""
echo "  Pandomat läuft: $URL"
echo "  Zum Beenden dieses Fenster schließen (oder Ctrl+C drücken)."
echo ""
(sleep 1; open "$URL" 2>/dev/null || xdg-open "$URL" >/dev/null 2>&1) &
exec python3 -m http.server "$PORT" --bind 127.0.0.1
