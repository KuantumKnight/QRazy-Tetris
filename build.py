"""Build the QR and the fallback for visits without a scan."""
import base64
import gzip
import hashlib
from pathlib import Path
import re
import subprocess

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


def build():
    html, url = pack()
    code = zx.create_barcode(url, zx.BarcodeFormat.QRCode, ec_level="M")
    bitmap = code.to_image(scale=8)
    png = Image.frombytes("L", bitmap.shape, bytes(bitmap)).convert("1")
    decoded = zx.read_barcode(png.convert("L"))
    assert decoded and decoded.text == url and decoded.ec_level == "M"
    payload = decoded.text.split("#")[1]
    assert gzip.decompress(base64.urlsafe_b64decode(payload + "==")) == html
    size = code.to_image().shape[0]
    print(f"QR version {decoded.extra['Version']}, {size} modules including quiet zone")
    svg = code.to_svg().replace("<svg ", f'<svg viewBox="0 0 {size} {size}" shape-rendering="crispEdges" ')
    (SITE / "qr.svg").write_text(svg, encoding="utf8", newline="\n")
    png.save(SITE / "qr.png")
    (SITE / "payload.txt").write_text(payload, encoding="ascii")

    # Pin the exact fragment, before decoding or inflating any user-provided input.
    digest = hashlib.sha256(payload.encode()).hexdigest()
    launcher = SITE / "launcher.js"
    content = launcher.read_text(encoding="utf8")
    content, count = re.subn(r"const expected = '.*?'", f"const expected = '{digest}'", content)
    assert count == 1
    launcher.write_text(content, encoding="utf8", newline="\n")


if __name__ == "__main__":
    build()
