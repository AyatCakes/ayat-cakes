const { test, expect } = require("@playwright/test");
const fs = require("node:fs"),
  vm = require("node:vm");
const { AxeBuilder } = require("@axe-core/playwright");
const endpoint = "https://script.google.com/macros/s/test/exec";
const id = "AYAT-20261214-0001-abc123";
const backend = fs.readFileSync("backend/Code.gs", "utf8");
async function open(page, configured = true, feed = () => []) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if(url===endpoint+"?view=reviews") return route.fulfill({headers:{"Access-Control-Allow-Origin":"*"},json:{reviews:feed()}});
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

test('navigation order, contact, design and custom instructions',async({page})=>{
  await page.setViewportSize({width:1250,height:800});
  await open(page);
  expect(await page.locator("section[id]").evaluateAll(nodes=>nodes.slice(0,3).map(el=>el.id))).toEqual(["home","about","featured"]);
  await expect(page.locator("footer a[href='privacy.html']")).toHaveCount(1);
  await expect(page.locator("a[href*='teletahaffuz'],footer a[href='#reviews'],#testimonialTrack")).toHaveCount(0);
  expect(await page.locator('.service-sublist li').first().evaluate(el=>getComputedStyle(el,'::before').content)).toContain("✓");
  await customer(page);
  await expect(page.locator('#design')).toBeHidden();
  await page.selectOption('#cakeWeight','Custom Weight');
  await page.selectOption('#cakeFlavor','Custom Flavor');
  await expect(page.locator('#customHint')).toBeVisible();
  await expect(page.locator("label[for=specialInstructions]")).toHaveText("Details or Special Instructions");
  await page.locator('.similar').first().click();
  await page.click('#submitBtn');
  await expect(page.locator('#design')).toBeVisible();
  await page.click('#removeDesign');
  await expect(page.locator('#design')).toBeHidden();
});
test("private feedback requires a matching order and email, no duplicates",async({page})=>{
  const rows=[],sent=[],log=[],cache=new Map();
  let status="Delivered";
  const orders={getName:()=>"Orders",getParent:()=>book,getRange:key=>key==="B:B"?{createTextFinder:q=>({matchEntireCell:()=>({findNext:()=>q===id?{getRow:()=>2}:null})})}:{getDisplayValues:()=>[["",id,"",status,"","","customer@example.com"]]}};
  const feedback={appendRow:r=>rows.push(r),getRange:()=>({createTextFinder:()=>({matchEntireCell:()=>({findNext:()=>rows.length?{offset:()=>({getValue:()=>rows[0][4]})}:null})})})};
  const book={getId:()=>"book",getSheetByName:name=>name==="Feedback"?feedback:name==="Orders"?orders:{appendRow:r=>log.push(r)}};
  const ctx={ContentService:{MimeType:{JSON:1},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})},
  PropertiesService:{getScriptProperties:()=>({getProperty:()=>"book"})},
  SpreadsheetApp:{openById:()=>book,flush:()=>{}},MailApp:{sendEmail:m=>sent.push(m)},
  LockService:{getScriptLock:()=>({waitLock:()=>{},releaseLock:()=>{}})},CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v)})}};
  vm.runInNewContext(backend,ctx);
  await open(page);
  let calls=0;
  await page.route(endpoint,route=>{
    calls++;
    const json=ctx.doPost({postData:{contents:route.request().postData()}});
    return route.fulfill({headers:{"Access-Control-Allow-Origin":"*"},json});
  });
  await page.fill('#feedbackEmail','wrong@example.com');
  await page.selectOption('#rating','5');
  await page.fill('#comments','=1+1');
  await page.click('#sendFeedback');
  expect(calls).toBe(0);
  await page.fill('#feedbackOrder',id);
  await page.click('#sendFeedback');
  await expect(page.locator('#feedbackStatus')).toContainText('Check the order');
  expect(rows).toHaveLength(0);
  await page.fill('#feedbackEmail','customer@example.com');
  await page.click('#sendFeedback');
  await expect(page.locator('#feedbackStatus')).toContainText('Thank you');
  expect(rows[0].slice(5)).toEqual(["Pending","Private"]);
  expect(rows[0][3]).toBe("'=1+1");
  const p={order:id,email:'customer@example.com',comments:'again',rating:'4',key:rows[0][4]};
  expect(ctx.feedbackRequest(p).received).toBe(true);
  expect(ctx.feedbackRequest({...p,key:'a'.repeat(36)}).error).toBe('feedback');
  status='Cancelled';
  expect(ctx.feedbackRequest(p).error).toBe('feedback');
  expect(rows).toHaveLength(1);
  expect(sent).toHaveLength(0);
  const event={value:status,oldValue:'Ready',range:{getSheet:()=>orders,getRow:()=>2,getColumn:()=>4,getNumRows:()=>1,getNumColumns:()=>1}};
  ctx.notifyOrderStatus(event);ctx.notifyOrderStatus(event);
  ctx.notifyOrderStatus({...event,range:{...event.range,getColumn:()=>5}});
  expect(sent).toHaveLength(1);
  expect(sent[0].to).toBe('customer@example.com');
  expect(sent[0].body).toContain('Cancelled');
  expect(sent[0].subject).not.toContain(id);
  expect(ctx.customerNote('Osama Test','Received',id,'Cake')).toContain('Hi Osama,');
  expect(log[0][3]).toBe('OK');
});

test("Only approved, opted-in reviews are public and rendered safely",async({page})=>{
  const ctx={};
  vm.runInNewContext(backend,ctx);
  const row=[new Date(),id,4,"Great <b>cake</b>","secret","Approved","Yes"];
  const orders=[[id,"","Delivered"]];
  for(const change of [{5:"Pending"},{5:"Hidden"},{6:"Private"},{3:"test@example.com"},{2:6},{1:"missing"}])
    expect(ctx.publicReviews([Object.assign([...row],change)],orders)).toEqual([]);
  expect(ctx.publicReviews([row],[[id,"","Cancelled"]])).toEqual([]);
  const reviews=ctx.publicReviews([row],orders);
  expect(reviews).toEqual([{rating:4,comment:row[3]}]);
  let current = [];
  await page.clock.install();
  await open(page,true,()=>current);
  const hidden = async()=>{
    await expect(page.locator("#reviews")).toBeHidden();
    await expect(page.locator('a[href="#reviews"][hidden]')).toHaveCount(2);
  };
  await hidden();
  current=reviews;
  await page.clock.fastForward(61000);
  await expect(page.locator("#reviews")).toBeVisible();
  await expect(page.locator('a[href="#reviews"][hidden]')).toHaveCount(0);
  for(const width of [375,768,1024,1101,1200,1440]){
    await page.setViewportSize({width,height:820});
    expect(await page.locator(".nav-container").evaluate(el=>el.scrollWidth<=el.clientWidth && [...el.querySelectorAll("a")].every(a=>!a.offsetWidth || getComputedStyle(a).whiteSpace==="nowrap"))).toBe(true);
  }
  await expect(page.locator("#reviewList blockquote")).toHaveText(row[3]);
  await expect(page.getByRole("img",{name:"4 out of 5 stars"})).toBeVisible();
  await expect(page.locator("#publishReview")).not.toBeChecked();
  current=[];
  await page.clock.fastForward(61000);
  await hidden();
});
