import asyncio
import json
import subprocess
import urllib.request
import websockets
import base64
import sys
import os

async def capture(url, output_path, wait_selector='#sectionKelompokMenu', width=1200, height=2600):
    port = 9222
    # Start Chrome in background
    import tempfile
    profile_dir = tempfile.mkdtemp()
    cmd = [
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        f"--remote-debugging-port={port}",
        f"--user-data-dir={profile_dir}",
        "--headless=new",
        "--disable-gpu",
        f"--window-size={width},{height}",
        "about:blank"
    ]
    proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    
    # Wait for port to open
    tabs = None
    for _ in range(20):
        await asyncio.sleep(0.3)
        try:
            tabs_res = urllib.request.urlopen(f"http://127.0.0.1:{port}/json")
            tabs = json.loads(tabs_res.read().decode())
            if tabs:
                break
        except Exception:
            pass

    try:
        ws_url = tabs[0]["webSocketDebuggerUrl"]

        async with websockets.connect(ws_url, max_size=20*1024*1024) as ws:
            msg_id = 1
            async def send_cmd(method, params=None):
                nonlocal msg_id
                cid = msg_id
                msg_id += 1
                req = {"id": cid, "method": method, "params": params or {}}
                await ws.send(json.dumps(req))
                while True:
                    resp = json.loads(await ws.recv())
                    if resp.get("id") == cid:
                        return resp

            await send_cmd("Page.enable")
            await send_cmd("Runtime.enable")
            await send_cmd("Page.navigate", {"url": url})

            # Poll for wait_selector
            for _ in range(30):
                await asyncio.sleep(0.3)
                eval_res = await send_cmd("Runtime.evaluate", {
                    "expression": f"document.querySelector('{wait_selector}') !== null"
                })
                if eval_res.get("result", {}).get("result", {}).get("value") is True:
                    break

            # Click to expand the first manual group (Ayam Penyet Sambal Korek)
            await send_cmd("Runtime.evaluate", {
                "expression": "const btn = document.querySelector('#sectionManualGroup_2001 .chevron-btn'); if (btn) btn.click();"
            })

            # Extra pause for any CSS transition
            await asyncio.sleep(0.6)

            # Capture screenshot
            shot = await send_cmd("Page.captureScreenshot", {"format": "png"})
            b64_data = shot["result"]["data"]
            with open(output_path, "wb") as f:
                f.write(base64.b64decode(b64_data))
            print(f"Captured {output_path} successfully!")
    finally:
        proc.terminate()
        proc.wait()

if __name__ == "__main__":
    url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8090/index.html?outlet_id=2"
    out = sys.argv[2] if len(sys.argv) > 2 else "/Users/andrewhendrawan/.gemini/antigravity/brain/5b0bbd37-e04e-4b41-be95-2fded6970702/preview_gwalk_penyetan_verified.png"
    asyncio.run(capture(url, out))
