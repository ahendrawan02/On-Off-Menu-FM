#!/usr/bin/env bash
# FoodMaster - Clean Stop Script

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

PID_FILE="$DIR/.server.pid"
STOPPED=0

if [ -f "$PID_FILE" ]; then
    PID=$(cat "$PID_FILE")
    if ps -p "$PID" > /dev/null 2>&1; then
        kill "$PID" 2>/dev/null
        echo "✅ Server FoodMaster (PID $PID) berhasil dimatikan."
        STOPPED=1
    fi
    rm -f "$PID_FILE"
fi

if [ -f "$DIR/.server.port" ]; then
    PORT=$(cat "$DIR/.server.port")
    LSOF_PID=$(lsof -ti :$PORT 2>/dev/null)
    if [ -n "$LSOF_PID" ]; then
        kill -9 $LSOF_PID 2>/dev/null
        echo "✅ Port $PORT berhasil dibebaskan."
        STOPPED=1
    fi
    rm -f "$DIR/.server.port"
fi

# Cek juga jika ada php built-in server router.php lama yang tertinggal di folder ini
REMAINING_PIDS=$(ps aux | grep "php -S.*backend/router.php" | grep -v grep | awk '{print $2}')
if [ -n "$REMAINING_PIDS" ]; then
    for p in $REMAINING_PIDS; do
        kill -9 "$p" 2>/dev/null
        echo "✅ Proses PHP latar belakang ($p) dibersihkan."
        STOPPED=1
    done
fi

if [ $STOPPED -eq 0 ]; then
    echo "Tidak ada server FoodMaster yang sedang berjalan."
fi
