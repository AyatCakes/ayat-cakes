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
function customerNote(name, message, id, details) {
  const first = String(name || "").trim().split(/\s+/)[0];
  const greeting = first && !/[<>@:/]/.test(first) ? "Hi " + first + "," : "Hello,";
  return [greeting, message, "Order ID: " + id, details,
    "If you have questions, reply to this email.",
    "Ayat Cakes, Montréal\nayatcakes@gmail.com"].filter(Boolean).join("\n\n");
}

function doPost(e) {
  try {
    if (e.postData.length > 7100000) return json({ error: "invalid" });
    const p = JSON.parse(e.postData.contents);
    if (p.kind === "feedback") return feedbackRequest(p);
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
      const title = customer ? "Order request received" : "New order request";
      const note = customer
        ? "We will contact you to confirm pricing and availability. Your booking is pending."
        : "Review the request in your Orders sheet.";
      const body = customer ? customerNote(p.customerName, "Thank you for your request. " + note, id, details) : title + " • " + id + "\n" + note + "\n\n" + details;
      const safe = body
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\n/g, "<br>");
      const msg = {
        to: customer ? p.email : owner,
        replyTo: customer ? owner : p.email,
        name: "Ayat Cakes",
        subject: customer ? "We received your request – Ayat Cakes" : "Ayat Cakes • " + title + " " + id,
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


// No form submissions or emails are generated by feedback.
function feedbackSheet(book) {
  let sheet = book.getSheetByName("Feedback");
  if (!sheet) {
    sheet = book.insertSheet("Feedback");
    sheet.appendRow(["Received", "Order ID", "Rating", "Comments", "Request key"]);
    sheet.setFrozenRows(1);
    sheet.setColumnWidth(4, 440);
    sheet.getRange("D:D").setWrap(true);
    sheet.autoResizeColumns(1, 3);
  }
  return sheet;
}

function prepareFeedback() {
  const book = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty("BOOK"));
  feedbackSheet(book);
  for (const sheet of book.getSheets()) console.log(sheet.getName()+" #gid="+sheet.getSheetId());
}

function feedbackRequest(p) {
  const denied = () => json({error:"feedback"});
  if (p.website || typeof p.order !== "string" || typeof p.email !== "string" ||
      typeof p.comments !== "string" || !p.comments.trim() || p.comments.length > 1500 ||
      !/^[1-5]$/.test(p.rating) || typeof p.rating !== "string" ||
      typeof p.key !== "string" || !/^[a-f0-9-]{36}$/.test(p.key) ||
      !/^[\w.%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(p.email.trim()) || p.email.length > 240) return denied();
  const id = p.order.trim().toUpperCase().replace(/[A-F0-9]{6}$/,s=>s.toLowerCase());
  if (!/^AYAT-\d{8}-\d{4,10}-[a-f0-9]{6}$/.test(id)) return denied();
  const book = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty("BOOK"));
  const orders = book.getSheetByName("Orders");
  const lock = LockService.getScriptLock();
  lock.waitLock(12000);
  try {
    const cache = CacheService.getScriptCache();
    const attempts = Number(cache.get("feedback-count"));
    if (attempts >= 30) return json({error:"busy"});
    cache.put("feedback-count",String(attempts+1),60);
    const match = orders.getRange("B:B").createTextFinder(id).matchEntireCell(true).findNext();
    if (!match) return denied();
    const row = orders.getRange(match.getRow(),1,1,7).getDisplayValues()[0];
    if (!STATES.includes(row[3]) || row[3] === "Cancelled" ||
        row[6].trim().toLowerCase() !== p.email.trim().toLowerCase()) return denied();
    const sheet = feedbackSheet(book);
    const previous = sheet.getRange("B:B").createTextFinder(id).matchEntireCell(true).findNext();
    if (previous) return previous.offset(0,3).getValue() === p.key ? json({received:true}) : denied();
    const text = p.comments.trim();
    sheet.appendRow([new Date(),id,Number(p.rating),/^[=+@-]/.test(text)?"'"+text:text,p.key,"Pending",p.publish==="yes"?"Yes":"Private"]);
    SpreadsheetApp.flush();
    return json({received:true});
  } finally {lock.releaseLock();}
}

// Install this as an authorized spreadsheet edit trigger. Only individual
// dropdown edits to the Orders sheet send a status notice.
function notifyOrderStatus(e) {
  if (!e || !e.range || !e.value || e.value === e.oldValue || !STATES.includes(e.value)) return;
  const range = e.range, sheet = range.getSheet();
  if (sheet.getName() !== "Orders" || range.getColumn() !== 4 || range.getRow() < 2 ||
      range.getNumRows() !== 1 || range.getNumColumns() !== 1) return;
  const book = sheet.getParent();
  if (book.getId() !== PropertiesService.getScriptProperties().getProperty("BOOK")) return;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const row = sheet.getRange(range.getRow(),1,1,7).getDisplayValues()[0];
    const id = row[1], status = row[3], email = row[6].trim();
    if (status !== e.value || !/^AYAT-\d{8}-\d+-[a-f0-9]{6}$/.test(id) ||
        !/^[\w.%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)) return;
    const log = book.getSheetByName("Email Logs");
    const cache = CacheService.getScriptCache();
    const key = "last-status:"+id;
    if (cache.get(key) === status) return;
    const message = {
      Pending:"We are reviewing your request.",
      Confirmed:"Your booking is confirmed.",
      Preparing:"We have started preparing your order.",
      Ready:"Your order is ready. Please follow the pickup or delivery arrangements agreed with the bakery.",
      Delivered:"Thank you for ordering from Ayat Cakes. You can share feedback with your order ID and email at https://ayatcakes.github.io/ayat-cakes/#feedback",
      Cancelled:"This order has been cancelled. "
    }[status];
    let result = "FAILED";
    try {
      MailApp.sendEmail({to:email, name:"Ayat Cakes",replyTo:"ayatcakes@gmail.com",
        subject:({Pending:"Request under review",Confirmed:"Your order is confirmed",Preparing:"We are preparing your order",Ready:"Your order is ready",Delivered:"Thank you for your order",Cancelled:"Your order was cancelled"})[status]+" – Ayat Cakes",
        body:customerNote(row[4],message,id,"Status: "+status)});
      result = "OK";
      cache.put(key,status,120);
    } finally {
      log.appendRow([new Date(),id,"Status: "+status,result]);
    }
  } finally {lock.releaseLock();}
}


// Staff use F to publish or withdraw. G records the customer's choice.
// Existing feedback stays private until separate permission is recorded.
function setupReviews() {
  const book = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty("BOOK"));
  const sheet = feedbackSheet(book);
  const headers = sheet.getRange("F1:G1");
  const labels = ["Approval", "Customer permission"];
  if (headers.getValues()[0].some((v,i)=>v && v!==labels[i])) throw Error("Feedback columns F/G are already used");
  headers.setValues([labels]);
  const choices = [["Pending","Approved","Hidden"],["Yes","Private","Permission confirmed"]];
  choices.forEach((items,i)=>{
    sheet.getRange(2,6+i,sheet.getMaxRows()-1,1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(items,true).setAllowInvalid(false).build());
  });
  sheet.getRange("F1").setNote("Read the entire comment before approval. Check for names, addresses and sensitive details. Choose Hidden to withdraw.");
  sheet.getRange("G1").setNote("Yes means consent was given on the form. Use Permission confirmed only if the customer separately granted permission.");
  sheet.setColumnWidth(6,140);
  sheet.setColumnWidth(7,215);
  sheet.setColumnWidth(2,240);
  sheet.hideColumns(5);
  const count = sheet.getLastRow()-1;
  if (count>0) {
    const range = sheet.getRange(2,6,count,2);
    range.setValues(range.getValues().map(([approval,consent])=>[approval||"Pending",consent||"Private"]));
  }
  console.log("Feedback approval ready. Existing feedback rows: "+count);
}

function publicReviews(feedback,orders) {
  const valid = new Set(orders.filter(([id,,status]) =>
    /^AYAT-\d{8}-\d+-[a-f0-9]{6}$/.test(id) && STATES.includes(status) && status!=="Cancelled"
  ).map(row=>row[0]));
  const result = [];
  for (const [,id,rating,comment,,approval,consent] of feedback.slice().reverse()) {
    if (approval!=="Approved" || !["Yes","Permission confirmed"].includes(consent) || !valid.has(id)) continue;
    if (!Number.isInteger(rating) || rating<1 || rating>5 || typeof comment!=="string") continue;
    const text = comment.trim();
    if (!text || text.length>1500 || /@|AYAT-\d|https?:\/\/|www\.|(?:\d[\s()+.-]*){7}|\bQA TEST\b/i.test(text)) continue;
    result.push({rating,comment:text});
    valid.delete(id);
  }
  return result;
}

function doGet(e) {
  if (!e || !e.parameter || e.parameter.view!=="reviews") return json({error:"invalid"});
  try {
    const book = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty("BOOK"));
    const feedback = book.getSheetByName("Feedback");
    const orders = book.getSheetByName("Orders");
    const read = (sheet,col,width) => {
      const count = sheet.getLastRow()-1;
      return count>0 ? sheet.getRange(2,col,count,width).getValues() : [];
    };
    return json({reviews:publicReviews(read(feedback,1,7),read(orders,2,3))});
  } catch (err) {
    console.error("Review feed unavailable");
    return json({error:"unavailable"});
  }
}
