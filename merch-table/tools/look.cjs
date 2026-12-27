// Opens the demo in headless Chromium and saves pictures of it.
//   node tools/look.cjs <url> <out-dir> [name=WIDTHxHEIGHT[?query][@piece] ...]
// POINT=<piece id> puts the pointer on that piece first. EVAL is JavaScript to run in the page
// before the picture (window.merchTable is there); WAIT is how long to let it settle.
// Needs playwright-core and a Chromium; CHROME and PLAYWRIGHT_CORE say where.
const core = process.env.PLAYWRIGHT_CORE || '/usr/local/lib/node_modules/playwright/node_modules/playwright-core';
const chrome = process.env.CHROME || '/opt/ms-playwright/chromium-1247/chrome-linux64/chrome';
const { chromium } = require(core);

const [url, out, ...views] = process.argv.slice(2);
(async () => {
    const browser = await chromium.launch({ executablePath: chrome, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    for (const view of views.length ? views : ['desk=1440x900']) {
        const name = view.slice(0, view.indexOf('='));
        const rest = view.slice(view.indexOf('=') + 1);
        const [sized, hash] = rest.split('@');
        const [size, query] = sized.split('?');
        const [width, height] = size.split('x').map(Number);
        const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: width < 600 });
        const errors = [];
        page.on('pageerror', error => errors.push(`pageerror: ${error.message}`));
        page.on('console', message => { if (message.type() === 'error') errors.push(`console: ${message.text()}`); });
        page.on('requestfailed', request => errors.push(`failed: ${request.url()}`));
        await page.goto(url + (query ? `?${query}` : '') + (hash ? `#${hash}` : ''));
        // A minute each, as check.cjs gives: with no graphics card a flight to a piece can take most of one.
        await page.waitForFunction('window.merchTable && window.merchTable.state.readAt', null, { timeout: 60000 });
        await page.waitForFunction('!window.merchTable.probe || window.merchTable.probe.settled()', null, { timeout: 60000 });
        if (process.env.POINT) {
            // Put the pointer on a piece, as a person would.
            const spot = await page.evaluate(id => {
                const { probe } = window.merchTable;
                return probe.screen(id).find(at => document.elementFromPoint(at.x, at.y).id === 'stage' && probe.pieceAt(at.x, at.y) === id) || null;
            }, process.env.POINT);
            if (spot) {
                await page.mouse.move(spot.x, spot.y);
                await page.waitForFunction(id => window.merchTable.state.hover === id, process.env.POINT, { timeout: 8000 });
            } else {
                errors.push(`no clear spot to point at ${process.env.POINT}`);
            }
        }
        if (process.env.EVAL) {
            await page.evaluate(process.env.EVAL);
            await page.waitForTimeout(Number(process.env.WAIT || 2500));
        }
        await page.waitForTimeout(400);
        await page.screenshot({ path: `${out}/${name}.png` });
        console.log(name, JSON.stringify(errors));
        await page.close();
    }
    await browser.close();
})().catch(error => { console.error('FAIL', error.message); process.exit(1); });
