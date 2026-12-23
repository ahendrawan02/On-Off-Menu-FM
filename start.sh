#!/usr/bin/env bash
# FoodMaster - Isolated Start Script

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

# Preferred dedicated port (tidak bertabrakan dengan Laravel 8000, Web 8080, React 3000, Vite 5173)
PORT=8090
PID_FILE="$DIR/.server.pid"

# Cek apakah server sudah berjalan
if [ -f "$PID_FILE" ]; then
    OLD_PID=$(cat "$PID_FILE")
    if ps -p "$OLD_PID" > /dev/null 2>&1; then
        SAVED_PORT=$(cat "$DIR/.server.port" 2>/dev/null || echo "$PORT")
        echo "Server FoodMaster sudah berjalan di PID $OLD_PID pada port $SAVED_PORT."
        echo "Buka: http://127.0.0.1:$SAVED_PORT/index.html"
        open "http://127.0.0.1:$SAVED_PORT/index.html" 2>/dev/null
        exit 0
    else
        rm -f "$PID_FILE"
    fi
fi

# Cari port yang benar-benar kosong mulai dari 8090
while lsof -i :$PORT >/dev/null 2>&1; do
    echo "Port $PORT sedang dipakai, mencoba port $((PORT + 1))..."
    PORT=$((PORT + 1))
done

echo "Menjalankan FoodMaster (Design On Off Menu)..."
echo "Port Terisolasi: $PORT (Aman & Tidak bertabrakan dengan project lain)"

# Jalankan server
php -S 127.0.0.1:$PORT backend/router.php > "$DIR/.server.log" 2>&1 &
SERVER_PID=$!
echo "$SERVER_PID" > "$PID_FILE"
echo "$PORT" > "$DIR/.server.port"

sleep 0.8

if ps -p "$SERVER_PID" > /dev/null 2>&1; then
    echo "✅ Server FoodMaster aktif di: http://127.0.0.1:$PORT/index.html"
    echo "Untuk mematikan kapan saja, jalankan: ./stop.sh"
    open "http://127.0.0.1:$PORT/index.html" 2>/dev/null
else
    echo "❌ Gagal menjalankan server. Cek log di .server.log"
    rm -f "$PID_FILE"
fi
