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

    node verify/ring.js "http://127.0.0.1:8898/"    # REQUIRED before publishing
    node verify/verify.js "http://127.0.0.1:8898/" 390 v390
    node verify/bar.js                 # bar contents, three taps, room list, analysis panel
    node verify/snap.js                # snap centring after drags and arrows
    node verify/net.js "URL" 390       # throttled transfer: first screen and full walk
    node verify/shots.js "URL" 390 sec # one screenshot per section

verify/verify.js prints page scrollWidth against the viewport, any image crossing an
edge, the brand mockup rect, and which hero file the phone actually chose.

### The ring check is a gate, not a report

`node verify/ring.js <url> [outdir]` exits non-zero (and prints `RING CHECK FAILED`
with the reason) when the "Spin the room" carousel does not show its frames: at
1440x900 or 390x844 the front frame must be laid out at a readable size, painted,
with its image decoded, and tapping it must open the lightbox with an image.
Run it on the built output against a local server before every publish, and after
deploying run it again against the live URL. Do not publish on a non-zero exit.

## State as of the last handover

- Live: https://vizroom.github.io/comedy-palace/ , main HEAD 4c941ea.
- index.html sha256 c3c506555b74d5f0322b4fc887f44747e914e56bf4537ba69111a178e05764f2
- DWG byte-exact: 4,362,193 B, sha256 ca0b8e2382d0cbb12f5bd8bf8eb047413f0bdc983dc7a6c15ed0c5134223e86e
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
- RESOLVED: the load-reliability change (inline blurred hero placeholder, per-frame placeholders,
  image retries with backoff and reconnect, loading pill, script-failure reload, lighter logo) is
  now part of this source tree (commit 664d7fe: `site/template.html` + `site/build.py`). A rebuild
  from these sources reproduces it byte for byte, so there is nothing left to merge by hand.
  `verify/load.js` re-checks the behaviour on any build.

## 2026-12-20: desktop "Spin the room" ring showed no frames

- Symptom: on a desktop browser the carousel area held only the arrows, the auto-rotate pill and
  the caption; the frames were a ~70x89px speck and their images never loaded.
- Cause: the desktop branch of `render()` cleared each frame's own transform (`f.style.transform=''`).
  Frames are created on a cylinder (`rotateY(i*step) translateZ(radius)`) while the ring itself is
  moved back by `translateZ(-radius)`; clearing the frame transform removes the +radius that
  cancels it, so the whole ring lands `radius` behind the perspective plane (3677px against a
  1500px perspective). Introduced in c981989 when `render()` was rewritten for the phone.
- Fix: the desktop branch no longer touches the frame transform (as in 5164e4c and earlier).
- Gate: `verify/ring.js` now fails the build if the frames do not visibly load or the lightbox does
  not open at 1440x900 and 390x844. Run it before every publish.
