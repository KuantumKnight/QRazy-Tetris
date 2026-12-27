"""Build the self-contained offline QR and its camera-friendly web counterpart."""
import base64
import gzip
import hashlib
from pathlib import Path
import re
import subprocess
from urllib.parse import quote

from PIL import Image
import zxingcpp as zx

SITE = Path("docs")
PREFIX = "https://kuantumknight.github.io/QRazy-Tetris/#"


def pack():
    source = Path("game.html").read_text(encoding="utf8")
    markup, script = source.split("<script>")
    js = subprocess.check_output(
        ["node", "node_modules/terser/bin/terser", "--toplevel", "-mc", "passes=3"],
        input=script.split("</script>")[0].encode(),
    )
    html = markup.replace("\n", "").encode() + b"<script>" + js.strip() + b"</script>"
    compressed = gzip.compress(html, compresslevel=9, mtime=0)
    fragment = base64.urlsafe_b64encode(compressed).rstrip(b"=").decode()
    url = PREFIX + fragment
    print(f"{len(html)} bytes HTML, {len(compressed)} gzip, {len(url)} total URL")
    if len(url) >= 2000:
        raise ValueError("QR must be under 2,000 bytes")
    return html, url


def offline_url(html):
    # Give the game its own compact skin without invalidating printed web QRs.
    css = b"".join(Path("offline.css").read_bytes().splitlines())
    skin = b"<title>QRazy Tetris</title><style>" + css + b"</style>"
    game = re.sub(b"<style>.*?</style>", skin, html)
    data = base64.b64encode(gzip.compress(game, compresslevel=9, mtime=0)).decode()
    loader = (
        f"<script>new Response(new Blob([Uint8Array.from(atob('{data}'),c=>c.charCodeAt(0))])"
        ".stream().pipeThrough(new DecompressionStream('gzip'))).text().then(h=>{"
        "document.open().write(h);document.close()})</script>"
    )
    url = "data:text/html," + quote(loader, safe="!$&'()*+,;=:@/?")
    if len(url) > 2331:
        raise ValueError(f"Offline URL exceeds QR version 40-M capacity ({len(url)} bytes)")
    return url


def write_qr(name, url):
    code = zx.create_barcode(url, zx.BarcodeFormat.QRCode, ec_level="M")
    bitmap = code.to_image(scale=8)
    png = Image.frombytes("L", bitmap.shape, bytes(bitmap)).convert("1")
    decoded = zx.read_barcode(png.convert("L"))
    assert decoded and decoded.text == url and decoded.ec_level == "M"
    size = code.to_image().shape[0]
    print(f"{name}: {len(url)} bytes, version {decoded.extra['Version']}-M, {size} modules including quiet zone")
    svg = code.to_svg().replace("<svg ", f'<svg viewBox="0 0 {size} {size}" shape-rendering="crispEdges" ')
    (SITE / f"{name}.svg").write_text(svg, encoding="utf8", newline="\n")
    png.save(SITE / f"{name}.png")


def build():
    html, url = pack()
    offline = offline_url(html)
    write_qr("offline", offline)
    write_qr("qr", url)
    payload = url.split("#")[1]
    assert gzip.decompress(base64.urlsafe_b64decode(payload + "==")) == html
    (SITE / "payload.txt").write_text(payload, encoding="ascii")

    # Pin the exact fragment, before decoding or inflating any user-provided input.
    launcher = SITE / "launcher.js"
    content = launcher.read_text(encoding="utf8")
    for key, value in (("expected", payload), ("expectedOffline", offline), ("webPrefix", PREFIX)):
        item = value if key == "webPrefix" else hashlib.sha256(value.encode()).hexdigest()
        content, count = re.subn(rf"const {key} = '.*?'", f"const {key} = '{item}'", content)
        assert count == 1
    launcher.write_text(content, encoding="utf8", newline="\n")
    decoder = Path("node_modules/jsqr")
    vendor = subprocess.check_output(["node", "node_modules/terser/bin/terser", decoder / "dist/jsQR.js", "-mc"])
    (SITE / "jsQR.min.js").write_bytes(b"/*! jsQR 1.4.0, minified. See jsQR.LICENSE.txt */\n" + vendor)
    (SITE / "jsQR.LICENSE.txt").write_bytes((decoder / "LICENSE").read_bytes().rstrip() + b"\n")


if __name__ == "__main__":
    build()
