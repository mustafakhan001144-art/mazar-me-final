"""Lossless build-time encoding. Keep source HTML and every decoded pixel intact."""
import base64
import html
import io
import re
import sys
from pathlib import Path
from PIL import Image

def encode(match):
    original = base64.b64decode(html.unescape(match[1]), validate=True)
    with Image.open(io.BytesIO(original)) as image:
        if image.format != 'PNG' or image.is_animated or 'icc_profile' in image.info:
            return match[0]
        pixels = image.convert('RGBA')
    encoded = io.BytesIO()
    pixels.save(encoded, 'WEBP', lossless=True, exact=True, method=6)
    if encoded.tell() >= len(original):
        return match[0]
    with Image.open(io.BytesIO(encoded.getvalue())) as check:
        if check.size != pixels.size or check.convert('RGBA').tobytes() != pixels.tobytes():
            raise ValueError('Lossless verification failed')
    return 'data:image/webp;base64,' + base64.b64encode(encoded.getvalue()).decode('ascii')

page = Path(sys.argv[1])
source = page.read_text(encoding='utf8')
output = re.sub(r'data:image/png;base64,((?:[A-Za-z0-9+/=]|&#43;){10000,})(?=["\x27])', encode, source)
page.write_text(output,encoding='utf8')
