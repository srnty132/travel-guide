"""Download each photo listed in photos/sources.txt from Wikimedia Commons and save
800px and 1600px JPEG copies next to it. Skips photos that are already saved."""
import io
import os
import sys
import time
import urllib.request

from PIL import Image, ImageOps

UA = 'travel-guide-photo-fetch/1.0 (https://github.com/srnty132/travel-guide)'
failed = []
for line in open('photos/sources.txt', encoding='utf-8'):
    line = line.strip()
    if not line:
        continue
    key, url = line.split('\t')
    if all(os.path.exists(f'photos/{key}-{w}.jpg') for w in (800, 1600)):
        continue
    data = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
            break
        except Exception as err:  # retry on 429 and network errors
            print(key, 'retry', attempt + 1, err)
            time.sleep(5 * (attempt + 1))
    if not data:
        failed.append(key)
        continue
    img = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert('RGB')
    for w, q in ((1600, 80), (800, 76)):
        im = img.copy()
        im.thumbnail((w, w), Image.LANCZOS)
        im.save(f'photos/{key}-{w}.jpg', 'JPEG', quality=q, optimize=True, progressive=True)
    print('saved', key, img.size)
    time.sleep(1)
if failed:
    print('FAILED:', ' '.join(failed))
    sys.exit(1)
