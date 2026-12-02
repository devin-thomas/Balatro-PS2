import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
    auditCss,
    auditPage,
    copiedText,
    installMotionRecorder,
    launchBrowser,
    openPage,
    runMotionSteps,
    serveFolder,
    settle,
} from "@uppercut-labs/browser-qa-harness";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const PT_FORBIDDEN_RE = /\b(Gerador|Criador|Baralho|Baralhos|Idioma|Converter|Curingas|Mesa|Aposta)\b/i;
const EMOJI_DINGBAT_RE = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;

/**
 * Runs end-to-end headless browser QA on the Web ISO Builder page.
 * @returns {Promise<void>}
 */
async function main() {
    const server = await serveFolder(ROOT, { requireIndex: true });
    const { browser, channel } = await launchBrowser();

    try {
        const opened = await openPage(browser, {
            width: 1280,
            height: 800,
            captureClipboard: true,
        });

        try {
            const { context, page, errors, failedRequests } = opened;
            await installMotionRecorder(context);
            await page.goto(server.url, { waitUntil: "load" });
            await settle(page);

            assert.deepEqual(failedRequests, [], `Failed network requests: ${failedRequests.join("; ")}`);
            assert.deepEqual(errors, [], `Unexpected page errors: ${errors.join("; ")}`);

            const pageAudit = await auditPage(page);
            assert.equal(
                pageAudit.overflow,
                0,
                `Horizontal overflow detected (${pageAudit.overflow}px): ${pageAudit.overflowingElements.join(", ")}`
            );
            assert.deepEqual(pageAudit.brokenImages, [], `Broken images: ${pageAudit.brokenImages.join(", ")}`);

            const cssAudit = await auditCss(page);
            assert.ok(cssAudit.declarationsRead > 0, "Expected CSS declarations to be audited.");
            assert.deepEqual(cssAudit.violations, [], `CSS motion violations: ${cssAudit.violations.join("; ")}`);

            const lang = await page.getAttribute("html", "lang");
            const crtOverlayCount = await page.locator("#crt-overlay").count();
            const langToggleCount = await page.locator("#btn-toggle-lang").count();
            const themeText = (await page.textContent("#theme-indicator"))?.trim() ?? "";
            const headingText = (await page.textContent("#builder-heading"))?.trim() ?? "";
            const bodyText = await page.innerText("body");

            assert.equal(lang, "en", "Expected <html lang='en'>.");
            assert.equal(crtOverlayCount, 0, "Expected #crt-overlay to be removed from DOM.");
            assert.equal(langToggleCount, 0, "Expected #btn-toggle-lang to be removed from DOM.");
            assert.equal(themeText, "Felt", "Expected initial theme indicator to be 'Felt'.");
            assert.match(headingText, /WEB ISO BUILDER/);

            const ptMatch = PT_FORBIDDEN_RE.exec(bodyText);
            assert.equal(ptMatch, null, `Found Portuguese copy in rendered DOM: ${ptMatch?.[0]}`);

            const symMatch = EMOJI_DINGBAT_RE.exec(bodyText);
            assert.equal(symMatch, null, `Found unrequested emoji/dingbat in rendered DOM: ${symMatch?.[0]}`);

            const motionReport = await runMotionSteps(
                page,
                [
                    {
                        label: "toggle-theme-to-boss",
                        async run(p) {
                            await p.click("#btn-toggle-theme");
                            await settle(p);
                            const nextTheme = await p.textContent("#theme-indicator");
                            assert.equal(nextTheme?.trim(), "Boss");
                            const cls = (await p.getAttribute("#hud-blind-panel", "class")) ?? "";
                            assert.equal(cls.split(/\s+/).includes("is-boss"), true);
                        },
                    },
                    {
                        label: "toggle-theme-to-felt",
                        async run(p) {
                            await p.click("#btn-toggle-theme");
                            await settle(p);
                            const nextTheme = await p.textContent("#theme-indicator");
                            assert.equal(nextTheme?.trim(), "Felt");
                            const cls = (await p.getAttribute("#hud-blind-panel", "class")) ?? "";
                            assert.equal(cls.split(/\s+/).includes("is-boss"), false);
                        },
                    },
                    {
                        label: "copy-steam-path",
                        async run(p) {
                            await p.click("#btn-copy-steam");
                            await settle(p);
                        },
                    },
                ],
                { endlessOk: ["progress-bar-indeterminate"] }
            );
            assert.deepEqual(
                motionReport.violations,
                [],
                `Motion violations during UI steps: ${motionReport.violations.join("; ")}`
            );

            const copied = await copiedText(page);
            assert.equal(copied.length, 1);
            assert.equal(copied[0], "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Balatro");

            assert.deepEqual(errors, [], `Page errors after interactions: ${errors.join("; ")}`);
            assert.deepEqual(failedRequests, [], `Failed requests after interactions: ${failedRequests.join("; ")}`);
        } finally {
            await opened.context.close();
        }

        const reduced = await openPage(browser, {
            width: 1280,
            height: 800,
            reducedMotion: "reduce",
        });
        try {
            await reduced.page.goto(server.url, { waitUntil: "load" });
            await settle(reduced.page);
            await reduced.page.click("#btn-toggle-theme");
            const reducedTheme = await reduced.page.textContent("#theme-indicator");
            assert.equal(reducedTheme?.trim(), "Boss");
            assert.deepEqual(reduced.errors, [], `Reduced-motion page errors: ${reduced.errors.join("; ")}`);
            assert.deepEqual(
                reduced.failedRequests,
                [],
                `Reduced-motion failed requests: ${reduced.failedRequests.join("; ")}`
            );
        } finally {
            await reduced.context.close();
        }

        console.log(`Web QA passed cleanly on ${channel} (${server.url}).`);
    } finally {
        await browser.close();
        await server.close();
    }
}

await main();
