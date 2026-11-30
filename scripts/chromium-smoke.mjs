import puppeteer from "puppeteer-core";

const executablePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  protocolTimeout: 120_000,
  args: ["--no-sandbox", "--disable-setuid-sandbox"],
});

try {
  const page = await browser.newPage();
  page.setDefaultTimeout(120_000);
  await page.goto("http://localhost:3000", {
    waitUntil: "domcontentloaded",
    timeout: 30_000,
  });
  await page.waitForSelector("button[type='submit']");

  const result = await page.evaluate(async () => {
    const response = await fetch("/api/radar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        smokeMode: true,
        builderProfile: "Chromium smoke test",
        hackathonContext: "Validate browser-to-API route without model calls",
        focusChains: ["Solana"],
        customSources: [],
        maxSources: 8,
      }),
    });
    const json = await response.json();
    return {
      status: response.status,
      ok: response.ok,
      runId: json.runId,
      ideaCount: Array.isArray(json.ideas) ? json.ideas.length : 0,
      topIdea: Array.isArray(json.ideas) ? json.ideas[0]?.title : null,
      warningCount: Array.isArray(json.warnings) ? json.warnings.length : 0,
    };
  });

  console.log(JSON.stringify(result, null, 2));
  if (!result.ok || result.ideaCount !== 10) {
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
