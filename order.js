(() => {
  const byId = (id) => document.getElementById(id);
  const form = byId("customOrderForm"),
    submit = byId("submitBtn"),
    back = byId("back");
  const file = byId("referenceImage"),
    notice = byId("notice"),
    product = byId("product");
  const config = window.bakery;
  const ready = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(
    config.endpoint,
  );
  byId("offline").hidden = ready;
  function link(id, url) {
    if (/^https:\/\//.test(url)) {
      byId(id).href = url;
      byId(id).hidden = false;
    }
  }
  if (/^\d{8,15}$/.test(config.whatsapp))
    link("whats", "https://wa.me/" + config.whatsapp);
  link("menuLink", config.menu);
  link("profileLink", config.businessProfile);
  const feedback = byId("feedbackForm");
  const send = byId("sendFeedback");
  const resultText = byId("feedbackStatus");
  send.disabled = !ready;
  if (!ready) resultText.textContent = "Online feedback is unavailable. Please email ayatcakes@gmail.com.";
  let feedbackKey;
  feedback.addEventListener("input", () => { feedbackKey = null; });
  feedback.onsubmit = async (e) => {
    e.preventDefault();
    if (!ready || send.disabled) return;
    const data = Object.fromEntries(new FormData(feedback));
    if (!data.comments.trim()) {
      resultText.textContent = "Please write a comment.";
      return;
    }
    feedbackKey ??= crypto.randomUUID();
    const controls = [...feedback.elements];
    controls.forEach(c => c.disabled = true);
    resultText.textContent = "Checking your order…";
    try {
      const response = await fetch(config.endpoint, {
        method: "POST",
        body: JSON.stringify({...data, kind:"feedback", key:feedbackKey}),
        signal: AbortSignal.timeout(45000)
      });
      const result = await response.json();
      if (response.ok && result.received === true) {
        feedback.reset();
        feedbackKey = null;
        resultText.textContent = data.publish==="yes" ? "Thank you! Your review is awaiting approval." : "Thank you! Your feedback has been saved privately.";
      } else {
        resultText.textContent = result.error === "feedback"
          ? "Check the order ID and matching email. Cancelled orders and repeat submissions are not eligible."
          : "We couldn't confirm receipt. Please try again.";
      }
    } catch {
      resultText.textContent = "We couldn't confirm receipt. Please try again.";
    } finally {
      controls.forEach(c => c.disabled = false);
    }
  };
  const eastern = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Toronto" });
  function updateMinimumDate() {
    // Advance the Montreal calendar day, including 23- and 25-hour days.
    const today = new Date(eastern.format(new Date()) + "T00:00:00Z");
    today.setUTCDate(today.getUTCDate() + 1);
    byId("deliveryDate").min = today.toISOString().slice(0, 10);
  }
  updateMinimumDate();
  window.addEventListener("focus", updateMinimumDate);
  let step = 1,
    busy = false,
    key,
    preview;
  const controls = [...form.querySelectorAll("input,select,textarea")];
  controls
    .filter((c) => ["text", "email", "tel", "textarea"].includes(c.type))
    .forEach((c) => (c.maxLength = c.type === "textarea" ? 1500 : 250));
  function render() {
    const cake = product.value === "Cake";
    byId("customHint").hidden = !((cake && (byId("cakeWeight").value === "Custom Weight" || byId("cakeFlavor").value === "Custom Flavor")) || byId("occasion").value === "Other");
    for (const [id, enabled] of Object.entries({
      design: !!byId("design").value,
      cakeWeight: cake,
      cakeFlavor: cake,
      cakeMessage: cake,
      quantity: !cake,
      deliveryAddress: byId("fulfillment").value === "Delivery",
    })) {
      byId(id).disabled = !enabled;
    }
    form.querySelectorAll("[data-step]").forEach((el) => {
      el.hidden =
        Number(el.dataset.step) !== step ||
        (el.classList.contains("form-group") &&
          el.querySelector("input,select,textarea").disabled);
    });
    byId("stage").textContent =
      "Step " +
      step +
      " of 3 • " +
      ["Your details", "Design & date", "Pickup or delivery"][step - 1];
    back.hidden = step === 1;
    submit.textContent = step === 3 ? "Send request" : "Continue";
    submit.disabled = step === 3 && !ready;
    if (step === 3) {
      const summary = byId("summary");
      summary.replaceChildren();
      controls
        .filter(
          (c) =>
            !c.disabled && c.value && c.labels?.length && c.type !== "checkbox",
        )
        .forEach((c) => {
          const dt = document.createElement("dt"),
            dd = document.createElement("dd");
          dt.textContent = c.labels[0].textContent.replace("*", "").trim();
          dd.textContent = c.type === "file" ? c.files[0].name : c.value;
          summary.append(dt, dd);
        });
    }
  }
  function go(n) {
    step = n;
    notice.textContent = "";
    render();
    byId("stage").tabIndex = -1;
    byId("stage").focus({ preventScroll: true });
    form.scrollIntoView({ block: "start" });
  }
  byId("removeDesign").onclick = () => { byId("design").value = ""; key = null; render(); product.focus(); };
  back.onclick = () => go(step - 1);
  form.addEventListener("input", () => {
    if (!busy) {
      key = null;
      render();
    }
  });
  document.querySelectorAll(".category-link,.similar").forEach(
    (a, i) =>
      (a.onclick = () => {
        if (busy) return;
        product.value =
          a.dataset.product ||
          ["Cake", "Cake", "Cupcakes", "Pastries", "Cake", "Dessert box"][i];
        byId("design").value = a.dataset.design || "";
        byId("occasion").value =
          a.dataset.occasion ||
          (!a.dataset.product ? ["Birthday", "Wedding"][i] : "") ||
          "";
        key = null;
        go(1);
      }),
  );
  function showImage() {
    key = null;
    if (preview) URL.revokeObjectURL(preview);
    let f = file.files[0];
    notice.textContent = "";
    if (
      f &&
      (file.files.length !== 1 ||
        !/^image\/(jpeg|png|webp)$/.test(f.type) ||
        !f.size ||
        f.size > 5242880)
    ) {
      notice.textContent = "Choose one JPG, PNG or WebP up to 5 MB.";
      file.value = "";
      f = null;
    }
    byId("uploadPreview").style.display = f ? "flex" : "none";
    file.parentElement.hidden = !!f;
    if (f) {
      preview = URL.createObjectURL(f);
      byId("previewImg").src = preview;
      byId("previewFilename").textContent = f.name;
    } else byId("previewImg").removeAttribute("src");
  }
  file.onchange = showImage;
  byId("previewClose").onclick = () => {
    file.value = "";
    showImage();
  };
  function asData(f) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(f);
    });
  }
  function valid(c) {
    c.setCustomValidity("");
    if (c.required && c.type !== "checkbox" && !c.value.trim())
      c.setCustomValidity("Please fill out this field.");
    if (
      c.id === "phoneNumber" &&
      (!/^\+?[\d ()-]+$/.test(c.value.trim()) ||
        !/^\d{7,15}$/.test(c.value.replace(/\D/g, "")))
    )
      c.setCustomValidity("Enter a phone number with 7–15 digits.");
    if (
      c.id === "emailAddress" &&
      !/^[\w.%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(c.value)
    )
      c.setCustomValidity("Enter a valid email address.");
    return c.checkValidity();
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    updateMinimumDate();
    for (const c of controls) {
      const n = Number(c.closest("[data-step]")?.dataset.step);
      if (n && n <= step && !c.disabled && !valid(c)) {
        if (n !== step) go(n);
        c.reportValidity();
        return;
      }
    }
    if (step < 3) return go(step + 1);
    if (!ready) return;
    const payload = {};
    for (const c of controls)
      if (c.type !== "file") payload[c.name] = c.disabled || (c.type === "checkbox" && !c.checked) ? "" : c.value.trim();
    key ??= crypto.randomUUID();
    payload.key = key;
    busy = true;
    const enabled = [
      ...form.querySelectorAll(
        "input:enabled,select:enabled,textarea:enabled,button:enabled",
      ),
    ];
    enabled.forEach((c) => (c.disabled = true));
    try {
      notice.textContent = file.files.length
        ? "Uploading your image and request…"
        : "Sending your request…";
      payload.image = file.files.length ? await asData(file.files[0]) : "";
      const response = await fetch(config.endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(60000),
      });
      if (!response.ok) throw Error();
      const result = await response.json();
      if (!/^AYAT-\d{8}-\d+-[a-f0-9]{6}$/.test(result.id)) {
        notice.textContent =
          {
            image: "Try a different JPG, PNG or WebP image.",
            busy: "Please wait a minute before retrying.",
            invalid: "Check your details, event date and image size.",
          }[result.error] ||
          "We could not confirm receipt. Retry without changing your details or contact the bakery.";
        return;
      }
      try {
        sessionStorage.setItem("receipt", result.id);
        location.replace("thank-you.html");
      } catch {
        form.textContent =
          "Request received • " + result.id + ". Awaiting bakery confirmation.";
      }
    } catch {
      notice.textContent =
        "We could not confirm receipt. Retry without changing your details or contact the bakery.";
    } finally {
      enabled.forEach((c) => (c.disabled = false));
      busy = false;
    }
  };
  render();
})();
