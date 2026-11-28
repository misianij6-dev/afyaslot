# Third-party code in this folder

Self-hosted so the site's Content Security Policy can stay `script-src 'self'`. Loaded only when someone opens a document.

| File | Package | Licence |
| --- | --- | --- |
| `jszip.min.js` | [jszip](https://github.com/Stuk/jszip) 3.10.1 | MIT (dual-licensed MIT or GPL-3.0; used under MIT) |
| `docx-preview.min.js` | [docx-preview](https://github.com/VolodymyrBaydalka/docxjs) 0.4.1 | Apache-2.0 |
| `pptx-preview.min.js` | [pptx-preview](https://www.npmjs.com/package/pptx-preview) 1.0.7 (`dist/pptx-preview.umd.js`) | ISC; the author allows free personal and commercial use of the npm build. Bundles echarts (Apache-2.0) and lodash (MIT). |

To update: download the package tarball from the npm registry and copy the same `dist` file over.
