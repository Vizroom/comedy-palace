# Comedy Palace site: sources and verification

This branch is NOT what GitHub Pages serves. Pages serves `main`, which holds the
built site (index.html + assets/) at https://vizroom.github.io/comedy-palace/

Everything needed to rebuild and re-verify that site lives here.

## Build

    cd site
    CP_ASSETS_DIR=/tmp/out/assets CP_FORMAT=webp CP_QUALITY=78 \
    CP_WIDTHS=880 CP_AVIF=1 CP_AVIF_Q=55 CP_MAX_EDGE=1600 \
    python3 build.py projects/comedy-palace/project.json -o /tmp/out/index.html \
      --template template.html

That writes index.html plus an assets/ directory of AVIF and WebP at two widths
(880 and the 1600 cap) and copies the DWG and the mp3 through byte for byte.
Then publish by replacing everything in main with the contents of /tmp/out.

Build knobs, all environment variables read by build.py:
- CP_ASSETS_DIR  directory to write the split assets into (required for the split build)
- CP_FORMAT=webp CP_QUALITY=78  photo format and quality for the WebP set
- CP_WIDTHS=880  extra responsive width emitted per photo
- CP_AVIF=1 CP_AVIF_Q=55  also emit AVIF per photo and width
- CP_MAX_EDGE=1600  cap the large variant

The page template is site/template.html and the content is
site/projects/comedy-palace/project.json. Never hand-edit the built index.html.

## Verification

The scripts in verify/ drive a real Chrome through puppeteer-core. Install once:

    npm i puppeteer-core        # and have google-chrome on PATH

Serve a build (python3 -m http.server 8898 in the build directory) and run, for example:

    node verify/verify.js "http://127.0.0.1:8898/" 390 v390
    node verify/bar.js                 # bar contents, three taps, room list, analysis panel
    node verify/snap.js                # snap centring after drags and arrows
    node verify/net.js "URL" 390       # throttled transfer: first screen and full walk
    node verify/shots.js "URL" 390 sec # one screenshot per section

verify/verify.js prints page scrollWidth against the viewport, any image crossing an
edge, the brand mockup rect, and which hero file the phone actually chose.

## State as of the last handover

- Live: https://vizroom.github.io/comedy-palace/ , main HEAD c981989.
- index.html sha256 ec21db01c4dbbbd6abdd29482cfd4f144eb6ce4f9a211037bb43716e7e7db048
- DWG byte-exact: 2,566,560 B, sha256 99589e15e7be377423a917d50d4f124cb1dae3bc676d54ec17329ca7cc137019
- bed.mp3 byte-exact: 2,411,843 B, sha256 dcddc0b956fe4b72dd5d7d24806bb896c73c0d18a0266b944ffb9c9007873894
- Phone (390x844, throttled Slow 4G): first screen ~600 KB, full walk ~2.74 MB.
- Not included here: comedy-palace-offline.html, the 35 MB single-file build this
  split build replaced. It is regenerable from these sources.

## 2026-12-19: furniture and joinery section, shop drawing sheets

- New room `furniture` (FURNITURE, fabOrder 8): the 28 study sheets of the R03
  furniture deck, one card each, code + name, opening in the sheet viewer;
  download card for the original PDF.
- `cad-plan` renamed SHOP DRAWING and rebuilt as three sheets (plan, theatre
  elevations, elevations) in the same viewer. The old cad-*.png crops are no
  longer referenced.
- Sheet images are pre-encoded WebP (`images/furn/`, `images/sheets/`) and are
  marked `"raw": 1` in project.json so build.py copies them byte for byte
  instead of running them through the photograph pipeline. Thumbs (`*-t.webp`)
  are lazy-loaded; full sheets load only when a study is opened.
- `verify/furn.js`: phone + desktop run of both sections (card order, download
  card, sheet viewer fit/zoom/pinch/next, bottom-bar clearance).

## 2026-12-20: shop drawing sheets upright

- The three A2 sheets (pLAN, tHEATER ELEVATIONS, ELEVATIONS) are drawn landscape inside portrait
  pages. `images/sheets/s01..s03.webp` and their thumbs are now rendered at 200dpi, rotated 90
  degrees counter-clockwise, and cropped to the sheet frame (logo and border kept, page margin
  dropped). Aspect is about 1.37:1.
- WARNING: the live site also carries a load-reliability change (blurred hero placeholder, image
  retries, loading pill, lighter logo) that was built outside this source tree. It is NOT in
  `site/template.html`. A rebuild from these sources drops it, so merge that change into the
  template before publishing a fresh build.
