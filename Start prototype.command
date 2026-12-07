#!/bin/bash
# MMTBLACK mobile landing prototype on its own local host: http://localhost:5182
# Double-click in Finder. Keep this Terminal window open while you use the prototype;
# close it (or press Ctrl+C) to stop the server.
cd "$(dirname "$0")" || exit 1

URL="http://localhost:5182/"

# Already running? Just open it.
if lsof -nP -iTCP:5182 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "The prototype is already running at $URL"
  open "$URL"
  exit 0
fi

# First run, or new packages since the last install
if [ ! -d node_modules ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
  echo "Installing packages…"
  npm install || exit 1
fi

echo "Starting the MMTBLACK mobile prototype at $URL"
npx vite --port 5182 --strictPort --open
