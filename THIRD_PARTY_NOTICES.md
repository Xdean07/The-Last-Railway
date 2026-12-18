# Third-party notices

The game's own code, art, audio and font are original to this project (see [PROVENANCE.md](PROVENANCE.md)). It
uses no third-party code or assets at runtime, apart from the desktop shell listed below. The components below keep
their own licences. Versions are taken from `package-lock.json` and from the packaged Electron.

| Component | Version | Licence | Used for | Shipped in the release? |
| --- | --- | --- | --- | --- |
| [Electron](https://github.com/electron/electron) | 45.8.1 | MIT | Windows desktop shell | **Yes**, as the executable and its runtime files |
| [Chromium](https://www.chromium.org/) (inside Electron) | bundled with Electron 45.8.1 | BSD-3-Clause and others, see `LICENSES.chromium.html` | Rendering, audio and input inside Electron | **Yes**, as part of Electron |
| [esbuild](https://github.com/evanw/esbuild) | 0.28.2 | MIT | Bundling `src/` into `build/game.js` | No, build time only |
| [resedit](https://github.com/jet2jet/resedit-js) | 3.1.1 | MIT | Writing the icon and version info into the Windows exe | No, build time only |
| [puppeteer-core](https://github.com/puppeteer/puppeteer) | 26.3.0 | Apache-2.0 | Headless test runner and screenshot tools | No, test time only |
| [TypeScript](https://github.com/microsoft/TypeScript) | 7.1.2 | Apache-2.0 | Development dependency (editor type checking) | No |

The esbuild output is built with `legalComments: 'none'`. No esbuild runtime code is added to the bundle, because
`src/` imports no third-party packages.

## Licence texts shipped with the Windows release

The Windows zip keeps Electron's own licence files next to `The Last Railway.exe`:

- `LICENSE`: the Electron MIT licence (reproduced below).
- `LICENSES.chromium.html`: the licences of Chromium and of every third-party library bundled in Chromium, including
  FFmpeg, ICU, V8 and SwiftShader. This is about 5.7 MB of licence text, so it is not repeated here.

### Electron

```
Copyright (c) Electron contributors
Copyright (c) 2013-2020 GitHub Inc.

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## Build and test tools (not distributed)

### esbuild

```
MIT License

Copyright (c) 2020 Evan Wallace

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

### resedit

```
MIT License

Copyright (c) 2018-2026 jet (ジェット)

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

### puppeteer-core and TypeScript

Both are licensed under the Apache License, Version 2.0 (<https://www.apache.org/licenses/LICENSE-2.0>).
puppeteer-core is Copyright Google LLC. TypeScript is Copyright Microsoft Corporation. Neither is included in the
game or in its release builds.
