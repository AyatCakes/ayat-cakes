const fs = require("node:fs"),
  sharp = require("sharp"),
  crypto = require("node:crypto");
const out = "dist/";
const read = (p) => fs.readFileSync(p, "utf8").replace(/^\uFEFF/, "");
const write = (p, data) => fs.writeFileSync(out + p, data);
const base = process.env.SITE_URL?.replace(/\/+$/, "") + "/";
const live = /^https:\/\/[\w./-]+$/.test(base);
const groups = [
  "birthdays",
  "weddings",
  "cupcakes",
  "pastries",
  "custom",
  "dessert-boxes",
  "cakes",
  "realistic",
];
const galleryVideos = {
  "C-L7HfnBWBf": "cupcakes",
  "DWRYmyYDsGE": "brownies",
  "DaLahmSulmQ": "steak",
  "DZYaBenuslc": "burger"
};
const instagramPosts = {
  steak: "DaLahmSulmQ",
  burger: "DZYaBenuslc",
  "winter-snowflakes": "Cf2ICGDO9Wk",
  "golden-fiftieth": "CblGUjoOMxD",
  "blue-ice-cream-cone": "CUEJlO1IGIi",
  "pastel-princess": "CmdV3mFtfqv",
  "mushroom-kingdom": "C3yrVK6tNXU",
  "royal-crown-and-gold": "Cx0H6NhOMzo",
  "race-track": "CuuOjP6uBYh",
  "mermaid-tail": "Cl2gNPjN_oz",
  "miniature-bottle": "CiAug5Tuv5T",
  "pink-rose-cascade": "Ch4pu1TuD6L",
  "blush-fashion-tiers": "Cg5prRktbF8",
  "rainbow-friends": "CgsRhnFu2Jj",
  "gold-eagle": "CgZxYE8O1cQ",
  "pink-kitty": "CfNCFhEO_JI",
  "perfume-and-rose": "CeOv-PlOoTC",
  "chocolate-whiskey-drip": "Cd8YyXWuSx-",
  "gold-leaf-wedding": "C1noSNSNjtx",
  "blush-sugar-sails": "CvpQU29uBP1",
  "midnight-crown": "Co0X7ZZOuom",
  "teddy-bear-first-birthday": "Cn7VrzBuZ4U",
  "pink-puppy-party": "CnnBBN2OIkK",
  "tuxedo-shirt": "Ck4J9CAOsVm",
  "butterfly-first-birthday": "CjqpTySuPIQ",
  "wedding-cupcakes": "C-L7HfnBWBf",
  "marshmallow-brownies": "DWRYmyYDsGE",

  "red-floral-drip": "Ct8AXGrNn7G",
  "gold-and-white-graduation": "Ctu9JRStNaq",
  "blush-and-gold-teddy": "CkoFP59uJOe",
  "pink-butterfly-tiers": "ChYVS6bN3K3",
  "white-roses-and-greenery": "Ce1GxmsOknJ",
  "gold-balloon-birthday": "Cd3ok3JuC3S",
  "sage-and-ivory-cupcakes": "CdKQdBxN6Ox",
  "chocolate-and-fresh-berries": "CcDmanRO1zY",
  "peach-and-pink-flowers": "CbOKTJMuUH5",
  "chocolate-drip-and-nuts": "CUQnb_1PA1Q",

  "waffle-cone-garden": "C9d4TfcNacR",
  "tropical-pineapple": "C7kg5ZYt6VQ",
  "daisy-basket": "C5riASUOe0g",
  "woodland-mushroom": "C43U-PyuBVN",
  "movie-night": "C36hdmuNyYk",
  "pearl-and-ivory-flowers": "C2anXvhOE_u"
};
const tags = {
  steak: "cakes custom",
  burger: "cakes custom",
  "blue-ice-cream-cone": "birthdays",
  "marshmallow-brownies": "brownies",
  "waffle-cone-garden": "cakes",
  "tropical-pineapple": "cakes birthdays",
  "daisy-basket": "cakes",
  "woodland-mushroom": "cakes birthdays",
  "movie-night": "cakes birthdays",
  "pearl-and-ivory-flowers": "cakes",

  birthday_cake_1: "cakes",
  wedding_cake_1: "cakes",
  cupcakes_1: "custom",
  custom_cake_1: "cakes birthdays",
  dessert_box_1: "dessert-boxes birthdays",
};
const escape = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
async function build() {
  fs.mkdirSync(out + "images", { recursive: true });
  const known = new Map();
  async function convert(path) {
    const input = fs.readFileSync(path);
    const hash = crypto
      .createHash("sha256")
      .update(input)
      .digest("hex")
      .slice(0, 20);
    if (known.has(hash)) return known.get(hash);
    const full = "images/" + hash + ".webp",
      thumb = "images/" + hash + "-small.webp";
    const photo = sharp(input).rotate();
    const info = await photo
      .clone()
      .resize({
        width: 1440,
        height: 1440,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 85 })
      .toFile(out + full);
    await photo
      .resize({ width: 560, withoutEnlargement: true })
      .webp({ quality: 79 })
      .toFile(out + thumb);
    const data = { full, thumb, width: info.width, height: info.height };
    known.set(hash, data);
    return data;
  }
  for (const f of [
    "privacy.html",
    "404.html",
    "thank-you.html",
    "script.js",
    "order.js",
    "style.css",
    "config.js",
    "favicon.svg",
  ])
    write(f, read(f));
  let html = read("index.html");
  html = html.replace(
    /<!-- gallery-start -->[\s\S]*?<!-- gallery-end -->/,
    "<!-- generated-gallery -->",
  );
  const hero = await convert("images/gallery/weddings/white-roses-and-greenery.webp");
  for (const clip of ["bridal-piping","chocolate-drip","floral-tiers"]) {
    for (const ext of ["mp4","jpg","webm"]) {
      const file = "images/" + clip + "." + ext;
      fs.copyFileSync(file, out + file);
    }
  }
  for (const name of Object.values(galleryVideos)) {
    for (const ext of ["mp4","webm"]) {
      const file = "images/" + name + "." + ext;
      fs.copyFileSync(file, out + file);
    }
  }
  for (const [attr, path] of html.matchAll(/src="(images\/[^"]+)"/g)) {
    if (/\.(mp4|webm)$/i.test(path)) continue;
    const a = await convert(path);
    const src = html.includes('fetchpriority="high" decoding="async" ' + attr)
      ? a.full
      : a.thumb;
    html = html.replace(
      attr,
      'src="' + src + '" width="' + a.width + '" height="' + a.height + '"',
    );
  }
  const gallery = [];
  for (const group of groups) {
    const dir = "images/gallery/" + group + "/";
    for (const name of fs.readdirSync(dir).sort()) {
      if (!/\.(png|jpe?g|webp)$/i.test(name)) continue;
      if (["birthday_cake_1.png","wedding_cake_1.png","cupcakes_1.png","custom_cake_1.png"].includes(name)) continue;
      const a = await convert(dir + name);
      const key = name.replace(/\.[^.]+$/, "");
      const title = ({steak:"Realistic Steak Cake",burger:"Realistic Burger Cake",dessert_box_1:"Dessert box inspiration",pastries_1:"Pastry inspiration"})[key] || key
        .replace(/[_-]+/g, " ")
        .replace(/\b\w/g, (x) => x.toUpperCase())
        .slice(0, 150);
      const categories = (group + " " + (tags[key] || (["birthdays","weddings","custom"].includes(group) ? "cakes" : ""))).trim();
      const product = categories.includes("dessert-boxes")
        ? "Dessert box"
        : group === "cupcakes"
          ? "Cupcakes"
          : group === "pastries"
            ? "Pastries"
            : "Cake";
      gallery.push({ ...a, title, categories, product, group, post: instagramPosts[key], video: galleryVideos[instagramPosts[key]] });
    }
  }
  gallery.sort((a,b)=>Number(!!b.post)-Number(!!a.post));
  write("gallery.json", JSON.stringify(gallery, null, 2));
  const cards = gallery
    .map(
      (a) => a.video ? `<div class="gallery-item gallery-film" data-category="${a.categories}">
    <video muted autoplay loop playsinline controls preload="none" poster="${a.thumb}" aria-label="${escape(a.title)} by Ayat Cakes">
      <source src="images/${a.video}.mp4" type="video/mp4">
      <source src="images/${a.video}.webm" type="video/webm">
    </video>
    <img hidden class="gallery-img" loading="lazy" src="${a.thumb}" alt="${escape(a.title)}">
    <div class="film-details">
      <span class="gallery-cat">${escape(a.title)}</span>
      <a class="gallery-zoom-btn" href="${a.full}" aria-label="Expand photo of ${escape(a.title)}">⤢</a>
      <a href="https://www.instagram.com/javeriasajjad4/reel/${a.post}/" target="_blank" rel="noopener">Instagram ↗</a>
      <a href="#order" class="similar" data-product="${a.product}" data-occasion="" data-design="${a.group} / ${escape(a.title)}">Order similar</a>
    </div></div>` : `<div class="gallery-item" data-category="${a.categories}">
    <img class="gallery-img" loading="lazy" width="${a.width}" height="${a.height}" ${a.post ? 'style="object-fit:contain;background:#fff"' : ""} src="${a.thumb}" alt="${escape(a.title)}${a.post ? (["cupcakes","pastries"].includes(a.group) ? " by Ayat Cakes" : " cake by Ayat Cakes") : ""}">
    <div class="gallery-overlay"><span class="gallery-cat">${escape(a.title)}</span>
    <a class="gallery-zoom-btn" href="${a.full}" aria-label="Expand ${escape(a.title)}">⤢</a>
    <a href="#order" class="similar" data-product="${a.product}" data-occasion="${{ birthdays: "Birthday", weddings: "Wedding" }[a.group] || ""}" data-design="${a.group} / ${escape(a.title)}">Order similar</a></div>
    </div>`,
    )
    .join("\n");
  html = html.replace("<!-- generated-gallery -->", () => cards);
  if (!live) write("sitemap.xml", '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"/>');
  if (live) {
    html = html.replace(
      "</head>",
      `<link rel="canonical" href="${base}"><meta property="og:url" content="${base}"><meta property="og:image" content="${base + hero.full}"></head>`,
    );
    write(
      "sitemap.xml",
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' +
        base +
        "</loc></url></urlset>",
    );
    write(
      "404.html",
      read("404.html").replace('href="./"', 'href="' + base + '"'),
    );
  }
  write(
    "robots.txt",
    "User-agent: *\nAllow: /\n" +
      (live ? "Sitemap: " + base + "sitemap.xml\n" : ""),
  );
  for (const file of ["style.css","order.js","script.js"]) {
    const hash = crypto.createHash("sha256").update(read(file)).digest("hex").slice(0,12);
    html = html.replace('"'+file+'"', '"'+file+"?v="+hash+'"');
  }
  write("index.html", html);
  console.log(
    gallery.length + " gallery items, " + known.size + " distinct photographs",
  );
}
build().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
