# Photo and film scan DPI calculator

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/blureshot/photo-scan-dpi-print-calc)

**Open it:** https://blureshot.github.io/photo-scan-dpi-print-calc/

A small calculator for anyone digitizing old family photos, negatives or Polaroids. Pick the original and a scan resolution and it shows:

- the pixel size and megapixels of the scan,
- the largest print you can make at 300, 240 and 150 PPI, in inches and cm,
- the size of an uncompressed TIFF (24-bit or 48-bit color, 8-bit or 16-bit grayscale) and an estimated JPEG,
- the total disk space for a whole batch,
- the DPI you need to print the original at 4 x 6 up to 20 x 30 inches, A4 or A3.

It is a static page: HTML, CSS and plain JavaScript with no dependencies and no build step. Nothing is uploaded, the math runs in your browser. The inputs live in the URL hash, so a link reproduces the same calculation.

## Formats

| Group | Originals (image area) |
|---|---|
| Film | 35mm (36 x 24 mm), 35mm half frame (24 x 18), 110 (17 x 13), 126 (28 x 28), 120 in 6x4.5 (56 x 41.5), 6x6 (56 x 56), 6x7 (70 x 56) and 6x9 (84 x 56), 4x5 inch sheet film |
| Instant | Polaroid 600 / SX-70 / i-Type (79 x 79 mm), Instax Mini (62 x 46), Instax Wide (99 x 62) |
| Prints | wallet 2.5 x 3.5 in, 3.5 x 5, 4 x 6, 5 x 7, 8 x 10 |
| Custom | any width and height in mm or inches |

Film frame sizes are nominal; real frames differ a little between cameras. Measure the image area, not the border, when you use a custom size.

## Example

A 35mm negative scanned at 4000 DPI:

```
Pixels: 5,669 x 3,780 (21.4 MP)
Print at 300 PPI: 18.9 x 12.6 in (48.0 x 32.0 cm)
Print at 240 PPI: 23.6 x 15.8 in (60.0 x 40.0 cm)
Print at 150 PPI: 37.8 x 25.2 in (96.0 x 64.0 cm)
TIFF: 61 MB per image
JPEG (estimate): 3.8 MB to 10 MB per image
36 images: TIFF 2.16 GB, JPEG 138 MB to 368 MB
```

## How it calculates

| Value | Formula |
|---|---|
| Pixels | inches of the original x DPI, per side, rounded |
| Print size | pixels / PPI |
| TIFF | pixels x bytes per pixel (3, 6, 1 or 2) + 8 KB for header and tags. Uncompressed; LZW or ZIP make it smaller by an amount that depends on the image |
| JPEG | pixels x 1.5 to 4 bits per pixel for color at quality 90 to 95, a third of that for grayscale. This is an estimate: grain and fine detail move it toward the top of the range |
| DPI for a print | print size / original size x PPI. The original is turned to match the print. "Fill" crops the long side when the shapes differ, "fit" leaves borders |

All constants are at the top of [`calc.js`](calc.js). The scan DPI input is limited to 300 to 4800.

A couple of notes on the page itself: use the scanner's optical resolution, since anything above it is interpolated, and keep one master file to make smaller copies from.

## Command line

Node 18 or newer, no dependencies. Install with Homebrew:

```sh
brew install blureshot/tap/photo-scan-dpi-print-calc
scan-dpi 4x6 --dpi 600
scan-dpi 35mm --dpi 2400 --target 11x14
scan-dpi custom --w 90 --h 130 --dpi 1200 --json
scan-dpi --list
```

Or run it from a clone:

```sh
git clone https://github.com/blureshot/photo-scan-dpi-print-calc
cd photo-scan-dpi-print-calc
node bin/scan-dpi.js --help
```

`scan-dpi --help` lists every option.

## Run locally

Open `index.html` in a browser. To run the tests (Node 18 or newer):

```bash
node --test test/*.test.js
```

## Files

- `calc.js`: all the math, no DOM. Works as `window.ScanCalc` in the browser and with `require()` in Node.
- `app.js`: the form and results.
- `bin/scan-dpi.js`: the command line tool.
- `test/calc.test.js`, `test/cli.test.js`: unit tests.

---

Made by the team behind [EraPic](https://erapic.com/?utm_source=github&utm_campaign=photo-scan-dpi-calc), a web app that repairs and colorizes old photos. This calculator only does the math for scanning; it does not edit or upload any image.

MIT License.
