const { test, expect } = require("@playwright/test");
const fs = require("node:fs"),
  vm = require("node:vm");
const { AxeBuilder } = require("@axe-core/playwright");
const endpoint = "https://script.google.com/macros/s/test/exec";
const id = "AYAT-20261214-0001-abc123";
const backend = fs.readFileSync("backend/Code.gs", "utf8");
async function open(page, configured = true) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (url.endsWith("config.js"))
      return route.fulfill({
        contentType: "application/javascript",
        body: 'window.bakery={endpoint:"' + (configured ? endpoint : "") + '"}',
      });
    if (!url.startsWith("http://127.0.0.1")) return route.abort();
    return route.continue();
  });
  await page.goto("/");
  expect(errors).toEqual([]);
}
for (const width of [375, 768, 1440]) {
  test("gallery and navigation " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await open(page);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (await page.locator("#menuToggle").isVisible()) {
      await page.click("#menuToggle");
      await page.click('.drawer-link[href="#gallery"]');
    }
    for (const t of await page.locator(".gallery-tab:visible").all()) {
      await t.click();
      const filter = await t.getAttribute("data-filter");
      const matches = await page
        .locator(".gallery-item:visible")
        .evaluateAll((nodes) => nodes.map((n) => n.dataset.category));
      expect(matches.length).toBeGreaterThan(0);
      expect(
        matches.every((c) => filter === "all" || c.split(" ").includes(filter)),
      ).toBeTruthy();
    }
    await page.click("[data-filter=all]");
    await page.locator(".gallery-zoom-btn").first().click();
    await expect(page.locator("#lightbox")).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Escape");
    await expect(page.locator("#lightbox")).toBeHidden();
    await page.locator(".similar").first().click();
    await expect(page.locator("#design")).not.toHaveValue("");
    expect(
      await page.evaluate(() =>
        [...document.links]
          .filter(
            (a) =>
              a.hash &&
              a.origin === location.origin &&
              !document.getElementById(a.hash.slice(1)),
          )
          .map((a) => a.hash),
      ),
    ).toEqual([]);
    for (const path of await page.evaluate(() => [
      ...new Set(
        [...document.images]
          .map((x) => x.getAttribute("src"))
          .filter((x) => x?.startsWith("images/")),
      ),
    ])) {
      expect((await page.request.get("/" + path)).ok()).toBeTruthy();
    }
  });
}
async function customer(page) {
  await page.fill("#customerName", "QA Customer");
  await page.fill("#emailAddress", "test@example.com");
  await page.fill("#phoneNumber", "123");
  await page.click("#submitBtn");
  await expect(page.locator("#phoneNumber:invalid")).toHaveCount(1);
  await page.fill("#phoneNumber", "+1 514 555 0123");
  await page.click("#submitBtn");
  await page.fill(
    "#deliveryDate",
    await page.locator("#deliveryDate").getAttribute("min"),
  );
  await page.selectOption("#occasion", "Birthday");
}
test("mobile pickup, file restrictions, retry and receipt", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 820 });
  await open(page);
  const sent = [];
  await page.route(endpoint, (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({
      headers: { "Access-Control-Allow-Origin": "*" },
      json: sent.length === 1 ? { error: "retry" } : { id },
    });
  });
  await customer(page);
  await page.selectOption("#product", "Cupcakes");
  await expect(page.locator("#cakeWeight")).toBeHidden();
  for (const [mimeType, size] of [
    ["image/gif", 100],
    ["image/png", 5242881],
  ]) {
    await page.setInputFiles("#referenceImage", {
      name: "qa",
      mimeType,
      buffer: Buffer.alloc(size),
    });
    await expect(page.locator("#notice")).toContainText("5 MB");
  }
  await page.setInputFiles("#referenceImage", "images/cupcakes.png");
  await page.click("#submitBtn");
  await page.selectOption("#fulfillment", "Pickup");
  await expect(page.locator("#deliveryAddress")).toBeHidden();
  await page.click(".checkbox-box");
  await page.click("#submitBtn");
  await expect(page.locator("#notice")).toContainText("Retry");
  await page.click("#submitBtn");
  await expect(page.locator(".ty-message")).toContainText(id);
  expect(page.url()).toMatch(/thank-you.html$/);
  expect(sent).toHaveLength(2);
  expect(sent[0].key).toBe(sent[1].key);
  const context = {
    p: sent[0],
    Utilities: {
      base64Decode: (s) => Array.from(Buffer.from(s, "base64")),
      newBlob: (b) => b,
    },
  };
  vm.runInNewContext(backend, context);
  expect(!!context.validate(context.p, "2000-01-01")).toBe(true);
  expect(context.imageBlob(context.p.image, id).length).toBeGreaterThan(0);
  const rows = [],
    logs = [],
    emails = [],
    responses = [];
  const orders = {
    getLastRow: () => rows.length + 1,
    getMaxRows: () => 1000,
    getRange: () => ({
      createTextFinder: (key) => ({
        matchEntireCell: () => ({
          findNext: () =>
            rows.find((r) => r[0] === key)
              ? { offset: () => ({ getValue: () => rows[0][1] }) }
              : null,
        }),
      }),
      setNumberFormat: () => ({ setValues: ([row]) => rows.push(row) }),
    }),
  };
  const items = Array.from({ length: 21 }, () => ({
    asParagraphTextItem: () => ({ createResponse: (s) => s }),
  }));
  const book = {
    getSheetByName: (n) =>
      n === "Orders"
        ? orders
        : n === "Settings"
          ? { getRange: () => ({ getDisplayValue: () => "baker@example.com" }) }
          : { appendRow: (r) => logs.push(r) },
  };
  Object.assign(context.Utilities, {
    formatDate: () => "2000-01-01",
    getUuid: () => "abcdef00",
  });
  Object.assign(context, {
    PropertiesService: {
      getScriptProperties: () => ({ getProperties: () => ({}) }),
    },
    SpreadsheetApp: { openById: () => book, flush: () => {} },
    ContentService: {
      MimeType: { JSON: 1 },
      createTextOutput: (s) => ({ setMimeType: () => JSON.parse(s) }),
    },
    LockService: {
      getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }),
    },
    CacheService: {
      getScriptCache: () => ({ get: () => null, put: () => {} }),
    },
    DriveApp: {
      getFolderById: () => ({
        createFile: () => ({ getUrl: () => "private" }),
      }),
    },
    FormApp: {
      openById: () => ({
        getItems: () => items,
        createResponse: () => ({
          withItemResponse: () => {},
          submit: () => responses.push(1),
        }),
      }),
    },
    MailApp: { sendEmail: (m) => emails.push(m) },
  });
  const event = { postData: { contents: JSON.stringify(context.p) } };
  const saved = context.doPost(event);
  expect(saved.id).toMatch(/^AYAT-/);
  expect(context.doPost(event).id).toBe(saved.id);
  expect(rows.length).toBe(1);
  expect(responses.length).toBe(1);
  expect(emails.map((m) => m.to)).toEqual([
    "baker@example.com",
    "test@example.com",
  ]);
  expect(emails[0].attachments.length).toBe(1);
  expect(emails[1].attachments).toBeUndefined();
  expect(emails[1].body).toContain("Cupcakes");
  expect(logs.map((r) => r[3])).toEqual(["OK", "OK", "OK"]);
  expect(
    !!context.validate({ ...context.p, consentCheck: "" }, "2000-01-01"),
  ).toBe(false);
  expect(() => context.imageBlob("data:image/png;base64,QUJD", id)).toThrow();
});
test("unconfigured checkout, date, delivery and direct receipt", async ({
  page,
}) => {
  await open(page, false);
  await customer(page);
  await page.selectOption("#cakeFlavor", "Chocolate");
  await page.selectOption("#cakeWeight", "2 Pounds");
  await page.fill("#deliveryDate", "2001-01-01");
  await page.click("#submitBtn");
  await expect(page.locator("#deliveryDate:invalid")).toHaveCount(1);
  await page.fill(
    "#deliveryDate",
    await page.locator("#deliveryDate").getAttribute("min"),
  );
  await page.click("#submitBtn");
  await expect(page.locator("#deliveryAddress")).toBeVisible();
  await expect(page.locator("#submitBtn")).toBeDisabled();
  await page.goto("/thank-you.html?orderNo=123");
  await expect(page.locator(".ty-message")).toContainText("No recent");
});
test("accessibility scan", async ({ page }) => {
  await open(page);
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  console.log(
    result.violations.map((v) => [
      v.id,
      v.nodes.slice(0, 10).map((n) => n.target.join(" ")),
    ]),
  );
  expect(
    result.violations
      .filter((v) => ["critical", "serious"].includes(v.impact))
      .map((v) => v.id),
  ).toEqual([]);
});

for (const [time, expected] of [
  ["2026-03-08T04:30:00Z", "2026-03-08"],
  ["2026-11-01T04:30:00Z", "2026-11-02"],
  ["2027-01-01T04:30:00Z", "2027-01-01"],
]) {
  test("Montréal date boundary " + time, async ({page}) => {
    await page.clock.setFixedTime(new Date(time));
    await open(page);
    await expect(page.locator("#deliveryDate")).toHaveAttribute("min", expected);
    await expect(page).toHaveTitle(/Montréal/);
    await expect(page.locator(".map-badge")).toContainText("Montréal, Québec, Canada");
  });
}
