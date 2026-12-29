#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to the evidence output directory}"
RUNTIME_PLAYWRIGHT="${HOME}/.local/share/omgithub-playwright"
export PROJECT_DIR CAPTURE_URL CAPTURE_DIR RUNTIME_PLAYWRIGHT

/usr/bin/time -p mkdir -p "$CAPTURE_DIR"
/usr/bin/time -p node <<'NODE'
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const runtime = process.env.RUNTIME_PLAYWRIGHT;
const requireFromRuntime = createRequire(path.join(runtime, 'package.json'));
const { chromium } = requireFromRuntime('playwright');
const config = JSON.parse(fs.readFileSync(path.join(runtime, 'linux.json'), 'utf8'));
process.env.DISPLAY ||= ':' + fs.readFileSync(path.join(runtime, 'display'), 'utf8').trim();
const target = process.env.CAPTURE_URL;
const output = process.env.CAPTURE_DIR;
let browser;

(async () => {
  try {
    try {
      browser = await chromium.launch({ ...config.browser.launchOptions, timeout: 30000 });
    } catch (error) {
      console.error(`Browser infrastructure failure: ${error.message}`);
      process.exitCode = 75;
      return;
    }

    for (const [name, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
      let page;
      try {
        page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
      } catch (error) {
        console.error(`Browser infrastructure failure creating ${name} page: ${error.message}`);
        process.exitCode = 75;
        return;
      }
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(error.message));
      let response;
      try {
        response = await page.goto(target, { waitUntil: 'load', timeout: 45000 });
      } catch (error) {
        console.error(`Navigation/browser infrastructure failure for ${target}: ${error.message}`);
        process.exitCode = 75;
        await page.close().catch(() => {});
        return;
      }
      if (!response || !response.ok()) {
        const status = response?.status();
        console.error(`Preview navigation returned HTTP ${status ?? 'no response'}: ${target}`);
        process.exitCode = !status || [408, 429, 500, 502, 503, 504].includes(status) ? 75 : 1;
        await page.close().catch(() => {});
        return;
      }

      try {
        await page.locator('canvas#game').waitFor({ state: 'visible', timeout: 10000 });
        await page.waitForFunction(() => {
          const canvas = document.querySelector('canvas#game');
          if (!canvas || canvas.width < 2 || canvas.height < 2) return false;
          const context = canvas.getContext('2d');
          if (!context) return false;
          const colors = new Set();
          for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
            const px = context.getImageData(Math.floor((x + .5) * canvas.width / 8), Math.floor((y + .5) * canvas.height / 8), 1, 1).data;
            colors.add(`${px[0]},${px[1]},${px[2]},${px[3]}`);
          }
          return colors.size > 4;
        }, { timeout: 10000 });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(500);
      } catch (error) {
        console.error(`Rendering defect in ${name} view: ${error.message}`);
        process.exitCode = 1;
        await page.close().catch(() => {});
        return;
      }
      if (pageErrors.length) {
        console.error(`JavaScript rendering error in ${name} view: ${pageErrors.join('; ')}`);
        process.exitCode = 1;
        await page.close().catch(() => {});
        return;
      }
      try {
        await page.screenshot({ path: path.join(output, `final-${name}.png`), timeout: 30000 });
        console.log(`Captured ${name} view (${width}x${height}) from ${target}`);
      } catch (error) {
        console.error(`Browser infrastructure failure capturing ${name}: ${error.message}`);
        process.exitCode = 75;
        await page.close().catch(() => {});
        return;
      }
      await page.close();
    }
  } finally {
    if (browser) {
      try { await browser.close(); }
      catch (error) {
        console.error(`Browser cleanup failure: ${error.message}`);
        process.exitCode ||= 75;
      }
    }
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
NODE
