// Paste this file into a standalone Google Apps Script project.
const ZONE = "America/Toronto";
const PRODUCTS = ["Cake", "Cupcakes", "Pastries", "Dessert box", "Other"];
const STATES = [
  "Pending",
  "Confirmed",
  "Preparing",
  "Ready",
  "Delivered",
  "Cancelled",
];
const FIELDS = {
  customerName: "Name",
  phoneNumber: "Phone",
  email: "Email",
  eventDate: "Event date",
  product: "Product",
  cakeWeight: "Weight",
  cakeFlavor: "Flavor",
  quantity: "Quantity",
  occasion: "Occasion",
  cakeMessage: "Cake message",
  allergies: "Allergies",
  fulfillment: "Method",
  preferredTime: "Preferred time",
  deliveryAddress: "Address",
  design: "Gallery design",
  specialInstructions: "Instructions",
  consentCheck: "Consent",
};
const HEAD = [
  "Request key",
  "Order",
  "Received",
  "Status",
  ...Object.values(FIELDS),
  "Private image",
];
function setup() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty("BOOK")) {
    const owner = "ayatcakes@gmail.com";
    if (!owner) throw Error("Use a Google account with an email address");
    const title = "Ayat Cakes • Orders";
    const existing = DriveApp.getFilesByName(title);
    const book = existing.hasNext() ? SpreadsheetApp.openById(existing.next().getId()) : SpreadsheetApp.create(title);
    if (book.getSheets().length !== 1 || book.getSheets()[0].getLastRow() !== 0) throw Error('Existing workbook is not empty');
    book.setSpreadsheetTimeZone(ZONE);
    const orders = book.getSheets()[0];
    orders.setName("Orders");
    orders.appendRow(HEAD).setFrozenRows(1);
    orders
      .getRange("D2:D")
      .setDataValidation(
        SpreadsheetApp.newDataValidation()
          .requireValueInList(STATES)
          .setAllowInvalid(false)
          .build(),
      );
    orders.setConditionalFormatRules(
      STATES.map((s, i) =>
        SpreadsheetApp.newConditionalFormatRule()
          .whenTextEqualTo(s)
          .setBackground(
            ["#fff2cc", "#cfe2ff", "#fce5cd", "#ead1dc", "#d9ead3", "#eeeeee"][
              i
            ],
          )
          .setRanges([orders.getRange("D2:D")])
          .build(),
      ),
    );
    const dash = book.insertSheet("Dashboard");
    dash.appendRow(["Stage", "Requests"]);
    STATES.forEach((s, i) =>
      dash.appendRow([s, "=COUNTIF(Orders!D:D,A" + (i + 2) + ")"]),
    );
    const upcoming = book.insertSheet("Upcoming Orders");
    upcoming.appendRow(HEAD);
    upcoming
      .getRange("A2")
      .setFormula(
        '=IFERROR(SORT(FILTER(Orders!A2:V,Orders!H2:H>=TEXT(TODAY(),"yyyy-mm-dd"),Orders!D2:D<>"Cancelled",Orders!D2:D<>"Delivered"),8,TRUE),"")',
      );
    book
      .insertSheet("Email Logs")
      .appendRow(["Time", "Order", "Action", "Result"]);
    book.insertSheet("Settings").appendRow(["Owner email", owner]);
    const list = book.insertSheet("Products");
    PRODUCTS.forEach((p) => list.appendRow([p]));
    const folder = DriveApp.createFolder("Ayat Cakes • Private references");
    const form = FormApp.create("Ayat Cakes • Website requests", true);
    HEAD.slice(1).forEach((h) => form.addParagraphTextItem().setTitle(h));
    props.setProperties({
      BOOK: book.getId(),
      FORM: form.getId(),
      FOLDER: folder.getId(),
    });
  }
  const register = SpreadsheetApp.openById(props.getProperty("BOOK"));
  register.setSpreadsheetTimeZone(ZONE);
  console.log(register.getUrl());
  console.log(FormApp.openById(props.getProperty("FORM")).getEditUrl());
  console.log(DriveApp.getFolderById(props.getProperty("FOLDER")).getUrl());
  console.log(
    "Remaining mail recipients today: " + MailApp.getRemainingDailyQuota(),
  );
}

function validDate(value, today) {
  const d = new Date(value + "T00:00:00Z");
  return (
    /^\d{4}-\d\d-\d\d$/.test(value) &&
    isFinite(d) &&
    d.toISOString().slice(0, 10) === value &&
    value > today
  );
}
function validate(p, today) {
  const required = [
    "customerName",
    "phoneNumber",
    "email",
    "product",
    "occasion",
    "eventDate",
    "fulfillment",
  ];
  return (
    !p.website &&
    typeof p.key === "string" &&
    typeof p.email === "string" && p.email.length <= 240 &&
    /^[a-f0-9-]{36}$/.test(p.key) &&
    Object.keys(FIELDS).every(
      (k) =>
        typeof p[k] === "string" &&
        p[k].length <= (k === "specialInstructions" ? 1500 : 250),
    ) &&
    required.every((k) => p[k].trim()) &&
    p.consentCheck === "on" &&
    /^[\w.%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(p.email) &&
    /^\+?[\d ()-]+$/.test(p.phoneNumber) &&
    /^\d{7,15}$/.test(p.phoneNumber.replace(/\D/g, "")) &&
    validDate(p.eventDate, today) &&
    PRODUCTS.includes(p.product) &&
    (p.product === "Cake"
      ? p.cakeWeight && p.cakeFlavor
      : /^[1-9]\d{0,2}$/.test(p.quantity)) &&
    (p.fulfillment === "Pickup" ||
      (p.fulfillment === "Delivery" && p.deliveryAddress.trim())) &&
    (!p.preferredTime || /^([01]\d|2[0-3]):[0-5]\d$/.test(p.preferredTime))
  );
}
function imageBlob(data, id) {
  if (!data) return null;
  const match = /^data:image\/(png|jpeg|webp);base64,/.exec(data);
  if (!match || data.length > 6990600) throw Error("image");
  const bytes = Utilities.base64Decode(data.slice(match[0].length));
  const header = bytes
    .slice(0, 12)
    .map((n) => n & 255)
    .join(",");
  const type = Object.entries({
    jpeg: /^255,216,255,/,
    png: /^137,80,78,71,13,10,26,10,/,
    webp: /^82,73,70,70,(\d+,){4}87,69,66,80$/,
  }).find((entry) => entry[1].test(header));
  if (bytes.length > 5242880 || bytes.length < 12 || !type)
    throw Error("image");
  return Utilities.newBlob(bytes, "image/" + type[0], id + "." + type[0]);
}
function json(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(
    ContentService.MimeType.JSON,
  );
}
function doPost(e) {
  try {
    if (e.postData.length > 7100000) return json({ error: "invalid" });
    const p = JSON.parse(e.postData.contents);
    const now = new Date(),
      today = Utilities.formatDate(now, ZONE, "yyyy-MM-dd");
    if (!validate(p, today)) return json({ error: "invalid" });
    const props = PropertiesService.getScriptProperties().getProperties();
    const book = SpreadsheetApp.openById(props.BOOK);
    const orders = book.getSheetByName("Orders");
    const owner = book
      .getSheetByName("Settings")
      .getRange("B1")
      .getDisplayValue()
      .trim();
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    let id, blob, row;
    try {
      const previous = orders
        .getRange("A:A")
        .createTextFinder(p.key)
        .matchEntireCell(true)
        .findNext();
      if (previous) return json({ id: previous.offset(0, 1).getValue() });
      const cache = CacheService.getScriptCache();
      const recipient = "mail:" + p.email.toLowerCase();
      if (cache.get(recipient) || Number(cache.get("count")) >= 10)
        return json({ error: "busy" });
      id =
        "AYAT-" +
        today.replace(/-/g, "") +
        "-" +
        String(orders.getLastRow()).padStart(4, "0") +
        "-" +
        Utilities.getUuid().slice(0, 6);
      try {
        blob = imageBlob(p.image, id);
      } catch (_) {
        return json({ error: "image" });
      }
      const link = blob
        ? DriveApp.getFolderById(props.FOLDER).createFile(blob).getUrl()
        : "";
      row = [
        p.key,
        id,
        Utilities.formatDate(now, ZONE, "yyyy-MM-dd HH:mm"),
        "Pending",
        ...Object.keys(FIELDS).map((k) => p[k]),
        link,
      ];
      if (orders.getLastRow() === orders.getMaxRows()) orders.insertRowsAfter(orders.getLastRow(), 100);
      const range = orders.getRange(orders.getLastRow() + 1, 1, 1, row.length);
      range
        .setNumberFormat("@")
        .setValues([row.map((v) => (/^[\s]*[=+@-]/.test(v) ? "'" + v : v))]);
      SpreadsheetApp.flush();
      cache.put(recipient, "1", 60);
      cache.put("count", String(Number(cache.get("count")) + 1), 60);
    } finally {
      lock.releaseLock();
    }
    // A saved request survives individual Forms or email failures.
    function attempt(action, work) {
      let status = "OK";
      try {
        work();
      } catch (err) {
        status = "FAILED";
        console.error(id + " " + action + " failed");
      }
      try {
        book
          .getSheetByName("Email Logs")
          .appendRow([new Date(), id, action, status]);
      } catch (_) {}
    }
    attempt("Google Form", () => {
      const form = FormApp.openById(props.FORM),
        response = form.createResponse();
      form
        .getItems()
        .forEach((item, i) =>
          response.withItemResponse(
            item.asParagraphTextItem().createResponse(row[i + 1] || "—"),
          ),
        );
      response.submit();
    });
    const details = Object.values(FIELDS)
      .map((label, i) => (row[i + 4] ? label + ": " + row[i + 4] : ""))
      .filter(Boolean)
      .join("\n");
    function mail(customer) {
      const title = customer ? "We received your request" : "New order request";
      const note = customer
        ? "We will contact you to confirm pricing and availability. Your booking is pending."
        : "Review the request in your Orders sheet.";
      const body = title + " • " + id + "\n" + note + "\n\n" + details;
      const safe = body
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\n/g, "<br>");
      const msg = {
        to: customer ? p.email : owner,
        replyTo: customer ? owner : p.email,
        name: "Ayat Cakes",
        subject: "Ayat Cakes • " + title + " " + id,
        body,
        htmlBody:
          '<div style="padding:24px;background:#fff6f3;color:#55332e;font:16px/1.6 Georgia"><h2>Ayat Cakes</h2>' +
          safe +
          "</div>",
      };
      if (!customer && blob) msg.attachments = [blob];
      MailApp.sendEmail(msg);
    }
    attempt("Owner", () => mail(false));
    attempt("Customer", () => mail(true));
    return json({ id });
  } catch (err) {
    console.error("Request processing failed");
    return json({ error: "retry" });
  }
}
