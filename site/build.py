#!/usr/bin/env python3
"""Build one single-file offline presentation site from a project folder.

    python3 build.py projects/example/project.json
    python3 build.py projects/example/project.json -o /tmp/demo.html --template template.html

Everything in project.json that names a file (images, logos, audio, the
analysis fragment) is read from disk, base64-inlined and written into the
output, so the result is one .html that opens offline from a USB stick, an
email attachment or a phone. Nothing is fetched from the internet.

Only Python 3 standard library is needed.
"""
import argparse
import base64
import json
import mimetypes
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))

# The colours the shipped template is drawn with. build.py rewrites these to
# the project's own colours, including the matching rgba() tints.
BASE_COLOURS = {
    'red': '#8e1a2b',
    'gold': '#d9a95b',
    'cream': '#f6e9d2',
    'bg': '#12060a',
    'bg2': '#2a0c14',
    'accent': '#25b9a6',
    'light': '#f4dc95',
}

MIME = {
    '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
    '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml',
    '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
}


# Optional lighter build: CP_MAX_EDGE / CP_QUALITY shrink every embedded
# photograph at build time (the files on disk are never touched). Layout,
# captions and markup are unaffected; only the inlined pixels change.
MAX_EDGE = int(os.environ.get('CP_MAX_EDGE') or 0)
QUALITY = int(os.environ.get('CP_QUALITY') or 0)

# Optional split build for static hosts (GitHub Pages and friends): instead of
# inlining every file as a data URI, write them into an assets folder and
# reference them by relative path. Nothing is re-encoded unless MAX_EDGE or
# QUALITY say so.
ASSETS_DIR = os.environ.get('CP_ASSETS_DIR') or ''
# Optional output format for photographs in the split build: CP_FORMAT=webp
# writes .webp files instead of re-encoded JPEGs. Alpha images stay PNG.
FORMAT = (os.environ.get('CP_FORMAT') or '').lower()
# Extra responsive widths, e.g. CP_WIDTHS=880. Each photograph is also written
# as <name>-880.webp and the html gets a srcset pointing at both.
WIDTHS = [int(x) for x in (os.environ.get('CP_WIDTHS') or '').replace(' ', '').split(',') if x]
AVIF = (os.environ.get('CP_AVIF') or '') not in ('', '0')
AVIF_Q = int(os.environ.get('CP_AVIF_Q') or 55)
_AVIF_SET = {}
_WIDTH_MAP = {}
_seen_assets = {}
_blob_names = {}


def _save_avif(im, name):
    import io
    try:
        o = io.BytesIO()
        im.convert('RGB').save(o, 'AVIF', quality=AVIF_Q, speed=8)
        fn = name[:-5] + '.avif'
        with open(os.path.join(ASSETS_DIR, fn), 'wb') as fh:
            fh.write(o.getvalue())
        return fn
    except Exception as e:
        sys.stderr.write('avif skipped for %s (%s)\n' % (name, e))
        return None


def write_asset(blob, path):
    import hashlib
    digest = hashlib.sha1(blob).hexdigest()
    if digest in _blob_names:
        return 'assets/' + _blob_names[digest]
    name = os.path.basename(path)
    base, ext = os.path.splitext(name)
    n = _seen_assets.get(name)
    if n is None:
        _seen_assets[name] = 1
    else:
        n += 1
        _seen_assets[name] = n
        name = '%s-%d%s' % (base, n, ext)
    os.makedirs(ASSETS_DIR, exist_ok=True)
    with open(os.path.join(ASSETS_DIR, name), 'wb') as f:
        f.write(blob)
    _blob_names[digest] = name
    return 'assets/' + name


def data_uri(path):
    ext = os.path.splitext(path)[1].lower()
    mime = MIME.get(ext) or mimetypes.guess_type(path)[0] or 'application/octet-stream'
    out_ext = ''
    with open(path, 'rb') as f:
        blob = f.read()
    if (MAX_EDGE or QUALITY) and ext in ('.jpg', '.jpeg', '.png', '.webp'):
        try:
            import io
            from PIL import Image
            im = Image.open(io.BytesIO(blob))
            alpha = im.mode in ('RGBA', 'LA') or (im.mode == 'P' and 'transparency' in im.info)
            if alpha:
                out = io.BytesIO()
                if FORMAT == 'webp':
                    im.save(out, 'WEBP', lossless=True, quality=100, method=4)
                    blob, mime, out_ext = out.getvalue(), 'image/webp', '.webp'
                else:
                    im.save(out, 'PNG', optimize=True)
                    blob, mime = out.getvalue(), 'image/png'
            else:
                im = im.convert('RGB')
                w, h = im.size
                if MAX_EDGE and max(w, h) > MAX_EDGE:
                    s = MAX_EDGE / float(max(w, h))
                    im = im.resize((max(1, round(w * s)), max(1, round(h * s))), Image.LANCZOS)
                out = io.BytesIO()
                if FORMAT == 'webp':
                    im.save(out, 'WEBP', quality=QUALITY or 82, method=6)
                    blob, mime, out_ext = out.getvalue(), 'image/webp', '.webp'
                else:
                    im.save(out, 'JPEG', quality=QUALITY or 85, optimize=True, progressive=True)
                    blob, mime = out.getvalue(), 'image/jpeg'
        except Exception as e:
            sys.stderr.write('recompress skipped for %s (%s)\n' % (path, e))
    if ASSETS_DIR:
        name = write_asset(blob, (os.path.splitext(path)[0] + out_ext) if out_ext else path)
        if AVIF and out_ext == '.webp':
            try:
                import io
                from PIL import Image
                afn = _save_avif(Image.open(io.BytesIO(blob)), os.path.basename(name))
                if afn:
                    _AVIF_SET.setdefault(os.path.basename(name), {})['full'] = afn
            except Exception as e:
                sys.stderr.write('avif main skipped (%s)\n' % e)
        if WIDTHS and out_ext == '.webp' and FORMAT == 'webp':
            try:
                import io
                from PIL import Image
                base = os.path.basename(name)[:-5]
                for w in WIDTHS:
                    im = Image.open(io.BytesIO(blob))
                    ow, oh = im.size
                    if ow <= w + 40:
                        continue
                    sc = w / float(ow)
                    small = im.resize((w, max(1, round(oh * sc))), Image.LANCZOS)
                    o = io.BytesIO()
                    if small.mode == 'RGBA':
                        small.save(o, 'WEBP', quality=QUALITY or 78, method=6)
                    else:
                        small.convert('RGB').save(o, 'WEBP', quality=QUALITY or 78, method=6)
                    fn = '%s-%d.webp' % (base, w)
                    with open(os.path.join(ASSETS_DIR, fn), 'wb') as fh:
                        fh.write(o.getvalue())
                    _WIDTH_MAP[os.path.basename(name)] = (ow, w, fn)
                    if AVIF:
                        afn = _save_avif(small, fn)
                        if afn:
                            _AVIF_SET.setdefault(os.path.basename(name), {})[w] = afn
            except Exception as e:
                sys.stderr.write('width variant skipped for %s (%s)\n' % (path, e))
        return name
    return 'data:%s;base64,%s' % (mime, base64.b64encode(blob).decode('ascii'))


def lqip_uri(path):
    """A tiny blurred stand-in for a photograph, inlined in the html.

    A couple of hundred bytes that put the room on screen before the real
    image arrives, so a weak connection sees the scene instead of black.
    """
    try:
        import io
        from PIL import Image, ImageFilter
        im = Image.open(path).convert('RGB')
        w, h = im.size
        tw = 48
        im = im.resize((tw, max(1, round(h * tw / float(w)))), Image.LANCZOS)
        im = im.filter(ImageFilter.GaussianBlur(1.2))
        out = io.BytesIO()
        im.save(out, 'WEBP', quality=45, method=6)
        return 'data:image/webp;base64,' + base64.b64encode(out.getvalue()).decode('ascii')
    except Exception as e:
        sys.stderr.write('lqip skipped for %s (%s)\n' % (path, e))
        return ''


def logo_asset(rel):
    """Logos are flat marks: a lossy webp at high quality is a fraction of the
    lossless file and looks the same at the sizes we draw them."""
    if not rel:
        return ''
    path = rel
    try:
        import io
        from PIL import Image
        with open(path, 'rb') as fh:
            blob = fh.read()
        im = Image.open(io.BytesIO(blob))
        out = io.BytesIO()
        im.save(out, 'WEBP', quality=90, method=6)
        blob = out.getvalue()
    except Exception as e:
        sys.stderr.write('logo encode skipped for %s (%s)\n' % (path, e))
        return data_uri(path)
    if ASSETS_DIR:
        return write_asset(blob, os.path.splitext(path)[0] + '.webp')
    return 'data:image/webp;base64,' + base64.b64encode(blob).decode('ascii')


def hex_to_rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def apply_colours(html, colours):
    for key, base in BASE_COLOURS.items():
        new = colours.get(key)
        if not new or new.lower() == base.lower():
            continue
        html = re.sub(re.escape(base), new, html, flags=re.I)
        br, bg, bb = hex_to_rgb(base)
        nr, ng, nb = hex_to_rgb(new)
        html = html.replace('rgba(%d,%d,%d,' % (br, bg, bb), 'rgba(%d,%d,%d,' % (nr, ng, nb))
        html = html.replace('rgba(%d, %d, %d,' % (br, bg, bb), 'rgba(%d, %d, %d,' % (nr, ng, nb))
    return html


def main():
    ap = argparse.ArgumentParser(description='Build a single-file offline site from project.json')
    ap.add_argument('project', help='path to project.json')
    ap.add_argument('-o', '--out', help='output html (default: <slug>-offline.html next to project.json)')
    ap.add_argument('--template', default=os.path.join(HERE, 'template.html'))
    args = ap.parse_args()

    proj_path = os.path.abspath(args.project)
    root = os.path.dirname(proj_path)
    cfg = json.load(open(proj_path, encoding='utf-8'))

    def p(rel):
        return os.path.join(root, rel)

    def asset(rel, raw=False):
        if not rel:
            return ''
        path = p(rel)
        if not os.path.exists(path):
            sys.exit('missing file: %s (from %s)' % (rel, os.path.basename(proj_path)))
        # raw files are already encoded for the web (drawing sheets): copy them
        # byte for byte instead of putting them through the photograph pipeline.
        # This holds for the single-file build too: a drawing sheet inlined at
        # CP_MAX_EDGE loses the detail the zoom is there to show.
        if raw:
            with open(path, 'rb') as fh:
                blob = fh.read()
            if ASSETS_DIR:
                return write_asset(blob, path)
            ext = os.path.splitext(path)[1].lower()
            mime = MIME.get(ext) or mimetypes.guess_type(path)[0] or 'application/octet-stream'
            return 'data:%s;base64,%s' % (mime, base64.b64encode(blob).decode('ascii'))
        return data_uri(path)

    title = cfg.get('title') or 'Project name'

    # shots -------------------------------------------------------------
    walk = cfg.get('walk') or [s.get('id') or 's%02d' % (i + 1)
                               for i, s in enumerate(cfg.get('shots', []))]

    shots = []
    for i, s in enumerate(cfg.get('shots', [])):
        sid = s.get('id') or 's%02d' % (i + 1)
        item = {
            'id': sid,
            'src': asset(s['file']),
            'title': s.get('title', ''),
            'note': s.get('note', ''),
            'zone': s.get('zone', 'Main'),
            'rank': s.get('rank', i + 1),
            'home': s.get('home', 1),
        }
        # the walk frames are the first thing anyone sees: each gets a tiny
        # blurred stand-in so the room shows before the photograph arrives.
        if sid in walk:
            item['lqip'] = lqip_uri(p(s['file']))
        shots.append(item)
    if not shots:
        sys.exit('project.json has no shots')

    aux = {k: asset(v) for k, v in (cfg.get('aux') or {}).items()}

    analysis_html = ''
    if cfg.get('analysisFile'):
        analysis_html = open(p(cfg['analysisFile']), encoding='utf-8').read().strip()
    elif cfg.get('analysisHtml'):
        analysis_html = cfg['analysisHtml'].strip()

    brand = dict(cfg.get('brand') or {})
    brand.setdefault('show', True)
    brand['image'] = asset(brand.get('image', '')) if brand.get('image') else ''
    brand.setdefault('items', [])
    brand.setdefault('colors', [])

    logo = cfg.get('logo') or {}
    credit = cfg.get('credit') or {'show': False}

    text = dict(cfg.get('text') or {})
    text.setdefault('heroNote', 'Scroll to walk in')
    text.setdefault('skip', 'Skip to gallery')
    text.setdefault('footer', '')
    text.setdefault('analysis', 'Project analysis')
    text.setdefault('soundHint', 'tap for the music')
    text.setdefault('soundOn', 'Sound on')
    text.setdefault('soundOff', 'Sound off')
    text.setdefault('gallery', {'kicker': 'The space in 3D', 'title': 'Spin the room',
                                'lead': 'Drag to rotate. Tap a frame to step inside.'})
    text.setdefault('areas', {'kicker': 'Explore by area', 'title': 'Every corner, up close'})
    text.setdefault('materials', {'kicker': 'Material palette', 'title': 'Built from materials'})
    text.setdefault('brand', {'kicker': 'Brand in use', 'title': 'One identity, everywhere', 'lead': ''})

    rooms = []
    for room in (cfg.get('rooms') or []):
        r = {k: v for k, v in room.items() if k != 'shots'}
        r['shots'] = [dict({'src': asset(s['file'], s.get('raw')) if s.get('file') else '',
                            'title': s.get('title', ''), 'note': s.get('note', '')},
                           **({'ref': s['ref']} if s.get('ref') is not None else {}),
                           **({'code': s['code']} if s.get('code') else {}),
                           **({'thumb': asset(s['thumb'], True)} if s.get('thumb') else {}))
                      for s in (room.get('shots') or [])]
        dl = room.get('download') or {}
        if dl.get('file'):
            dpath = p(dl['file'])
            if not os.path.exists(dpath):
                sys.exit('missing file: %s (from %s)' % (dl['file'], os.path.basename(proj_path)))
            with open(dpath, 'rb') as df:
                dblob = df.read()
            if ASSETS_DIR:
                r['download'] = {
                    'name': dl.get('name') or os.path.basename(dpath),
                    'size': len(dblob),
                    'mime': 'application/octet-stream',
                    'url': write_asset(dblob, dpath),
                }
                for k in ('label', 'kind'):
                    if dl.get(k):
                        r['download'][k] = dl[k]
            else:
                r['download'] = {
                    'name': dl.get('name') or os.path.basename(dpath),
                    'size': len(dblob),
                    'mime': 'application/octet-stream',
                    'b64': base64.b64encode(dblob).decode('ascii'),
                }
                for k in ('label', 'kind'):
                    if dl.get(k):
                        r['download'][k] = dl[k]
        if room.get('groups'):
            r['groups'] = [{
                'label': gr.get('label', ''),
                'cols': gr.get('cols', 3),
                'shots': [dict({'src': asset(s['file'], s.get('raw')) if s.get('file') else '',
                                'title': s.get('title', ''), 'note': s.get('note', '')},
                               **({'ref': s['ref']} if s.get('ref') is not None else {}),
                               **({'code': s['code']} if s.get('code') else {}),
                               **({'thumb': asset(s['thumb'], True)} if s.get('thumb') else {}))
                          for s in (gr.get('shots') or [])],
            } for gr in room['groups']]
        rooms.append(r)

    audio = {}
    for k in ('bed', 'com', 'lau'):
        if cfg.get('audio', {}).get(k):
            audio[k] = asset(cfg['audio'][k])

    cp = {
        'title': title,
        'logo': {k: logo_asset(p(logo.get(k))) for k in ('nav', 'hero', 'footer') if logo.get(k)},
        'credit': {
            'show': bool(credit.get('show')),
            'label': credit.get('label', 'Designed by'),
            'footLabel': credit.get('footLabel', credit.get('label', 'Designed by')),
            'alt': credit.get('alt', ''),
            'logo': logo_asset(p(credit.get('logo'))) if credit.get('show') and credit.get('logo') else '',
        },
        'text': text,
        'shots': shots,
        'walk': walk,
        'aux': aux,
        'materials': cfg.get('materials') or [],
        'palette': cfg.get('swatches') or [],
        'lighting': cfg.get('lighting') or [],
        'brand': brand,
        'analysisHtml': analysis_html,
        'rooms': rooms,
        'audio': audio,
    }
    # fall back to the first shot's image if no dedicated logo was given
    for k in ('nav', 'hero', 'footer'):
        cp['logo'].setdefault(k, cp['logo'].get('nav') or cp['logo'].get('hero') or '')

    html = open(args.template, encoding='utf-8').read()
    # a static first screen so the page never opens blank if scripts do not run
    boot_logo = cp['logo'].get('hero') or cp['logo'].get('nav') or ''
    boot_line = text.get('heroNote') or 'Scroll to walk in'
    html = html.replace('__CP_BOOT_LOGO__', boot_logo).replace('__CP_BOOT_LINE__', boot_line)
    html = apply_colours(html, cfg.get('colours') or {})

    hero_lqip = next((s.get('lqip') for s in shots if s.get('lqip')), '')
    html = html.replace('__CP_LQIP__', hero_lqip)

    cp_json = json.dumps(cp, ensure_ascii=False)
    if _WIDTH_MAP:
        import re as _re
        def _tsrc(m):
            nm = m.group(1)
            hit = _WIDTH_MAP.get(nm)
            if not hit:
                return m.group(0)
            ow, w, fn = hit
            parts = ['"src": "assets/%s"' % nm, '"tsrc": "assets/%s"' % fn]
            parts.append('"wset": "assets/%s %dw, assets/%s %dw"' % (fn, w, nm, ow))
            av = _AVIF_SET.get(nm) or {}
            if av.get(w) and av.get('full'):
                parts.append('"avset": "assets/%s %dw, assets/%s %dw"' % (av[w], w, av['full'], ow))
            return ', '.join(parts)
        cp_json = _re.sub(r'"src": "assets/([A-Za-z0-9_.-]+\.webp)"', _tsrc, cp_json)
    block = '/*CP:BEGIN*/\nconst CP = ' + cp_json + ';\n/*CP:END*/'
    html, n = re.subn(r'/\*CP:BEGIN\*/.*?/\*CP:END\*/', lambda m: block, html, count=1, flags=re.S)
    if n != 1:
        sys.exit('template is missing the /*CP:BEGIN*/ ... /*CP:END*/ block')

    # responsive: turn each written photograph into a srcset with its smaller
    # variant, so a phone picks the small file and a laptop picks the big one.
    if _WIDTH_MAP:
        hero = (cp.get('hero') or {}).get('image') if isinstance(cp.get('hero'), dict) else None
        for name, (ow, w, fn) in _WIDTH_MAP.items():
            sizes = '100vw' if hero and hero.endswith(name) else '(max-width:640px) 92vw, (max-width:1024px) 46vw, 32vw'
            needle = 'src="assets/%s"' % name
            repl = ('srcset="assets/%s %dw, assets/%s %dw" sizes="%s" src="assets/%s"'
                    % (fn, w, name, ow, sizes, name))
            html = html.replace(needle, repl)
        # the full-bleed opening shot wants the whole width
        for name, (ow, w, fn) in _WIDTH_MAP.items():
            if name.startswith('main-01'):
                html = html.replace(
                    'srcset="assets/%s %dw, assets/%s %dw" sizes="(max-width:640px) 92vw, (max-width:1024px) 46vw, 32vw"'
                    % (fn, w, name, ow),
                    'srcset="assets/%s %dw, assets/%s %dw" sizes="100vw"' % (fn, w, name, ow))
        wm = _WIDTH_MAP.get('main-01.webp')
        av = _AVIF_SET.get('main-01.webp') or {}
        links = ''
        if wm and av.get(wm[1]) and av.get('full'):
            links += ('<link rel="preload" as="image" type="image/avif" imagesrcset="assets/%s %dw, assets/%s %dw" imagesizes="100vw">'
                      % (av[wm[1]], wm[1], av['full'], wm[0]))
        if wm and not (av.get(wm[1]) and av.get('full')):
            links += ('<link rel="preload" as="image" type="image/webp" imagesrcset="assets/%s %dw, assets/main-01.webp %dw" imagesizes="100vw">'
                      % (wm[2], wm[1], wm[0]))
        if links:
            html = html.replace('</head>', links + '</head>', 1)

    out = args.out or os.path.join(root, (cfg.get('slug') or 'site') + '-offline.html')
    with open(out, 'w', encoding='utf-8') as f:
        f.write(html)

    size = os.path.getsize(out) / 1e6
    print('built %s  (%.1f MB, %d shots, %d in the walk, %d swatches, %d lighting scenes, %d rooms)'
          % (out, size, len(shots), len(walk), len(cp['palette']), len(cp['lighting']), len(rooms)))


if __name__ == '__main__':
    main()
