document.addEventListener("DOMContentLoaded", () => {
  /* ==========================================================================
       1. Sticky Header & Active Link Scroll Tracking
       ========================================================================== */
  const navbar = document.getElementById("navbar");
  const navLinks = document.querySelectorAll(".nav-link");
  const sections = document.querySelectorAll("section[id]");

  function handleScroll() {
    // Sticky transition
    if (window.scrollY > 50) {
      navbar.classList.add("scrolled");
    } else {
      navbar.classList.remove("scrolled");
    }

    // Active link tracking
    let currentId = "";
    const scrollPosition = window.scrollY + 150;

    sections.forEach((sec) => {
      const secTop = sec.offsetTop;
      const secHeight = sec.offsetHeight;
      if (scrollPosition >= secTop && scrollPosition < secTop + secHeight) {
        currentId = sec.getAttribute("id");
      }
    });

    navLinks.forEach((link) => {
      link.classList.remove("active");
      if (link.getAttribute("href") === `#${currentId}`) {
        link.classList.add("active");
      }
    });
  }

  window.addEventListener("scroll", handleScroll);
  handleScroll(); // Trigger initial call on load

  /* ==========================================================================
       2. Mobile Navigation Drawer
       ========================================================================== */
  const menuToggle = document.getElementById("menuToggle");
  const mobileDrawer = document.getElementById("mobileDrawer");
  const drawerClose = document.getElementById("drawerClose");
  const drawerLinks = document.querySelectorAll(".drawer-link");

  function openDrawer() {
    mobileDrawer.classList.add("open");
    mobileDrawer.inert = false;
    menuToggle.setAttribute("aria-expanded", "true");
    drawerClose.focus();
    document.body.style.overflow = "hidden"; // stop background scrolling
  }

  function closeDrawer() {
    mobileDrawer.classList.remove("open");
    mobileDrawer.inert = true;
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.focus();
    document.body.style.overflow = "";
  }

  menuToggle.addEventListener("click", openDrawer);
  drawerClose.addEventListener("click", closeDrawer);

  drawerLinks.forEach((link) => {
    link.addEventListener("click", closeDrawer);
  });

  /* ==========================================================================
       3. Intersection Observer Scroll Reveal
       ========================================================================== */
  const revealElements = document.querySelectorAll(".scroll-reveal");

  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("active");
          observer.unobserve(entry.target); // Reveal only once
        }
      });
    },
    {
      threshold: 0.01,
      rootMargin: "0px 0px -50px 0px",
    },
  );

  revealElements.forEach((el) => {
    revealObserver.observe(el);
  });

  /* ==========================================================================
       4. Gallery Filtering & active Tabs
       ========================================================================== */
  const galleryItems = [...document.querySelectorAll(".gallery-item")];
  const more = document.getElementById("more");
  let limit = 9,
    filter = "all",
    lastFocus,
    touchX;
  function refresh() {
    let count = 0;
    galleryItems.forEach((item) => {
      const match =
        filter === "all" || item.dataset.category.split(" ").includes(filter);
      item.classList.toggle("hide", !match || ++count > limit);
    });
    more.hidden = count <= limit;
  }
  // Stop hidden reels and start each clip when its card comes into view.
  const visibleFilms = new Set();
  const filmObserver = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting) visibleFilms.add(target);
      else visibleFilms.delete(target);
      if (!isIntersecting || lightbox.classList.contains("active")) target.pause();
      else target.play().catch(() => {});
    }
  });
  document.querySelectorAll("video").forEach(v => filmObserver.observe(v));
  more.onclick = () => {
    limit += 9;
    refresh();
  };
  document.querySelectorAll(".gallery-tab").forEach((tab) => {
    const key = tab.dataset.filter;
    const n = galleryItems.filter(
      (item) => key === "all" || item.dataset.category.split(" ").includes(key),
    ).length;
    tab.hidden = !n;
    tab.textContent += " (" + n + ")";
    tab.onclick = () => {
      filter = key;
      limit = 9;
      document.querySelectorAll(".gallery-tab").forEach((t) => {
        t.classList.toggle("active", t === tab);
        t.setAttribute("aria-pressed", String(t === tab));
      });
      refresh();
    };
  });
  refresh();
  const preview = document.getElementById("lightbox");
  preview.addEventListener(
    "touchstart",
    (e) => (touchX = e.touches[0].clientX),
  );
  preview.addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 60) navigateLightbox(dx < 0 ? 1 : -1);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && mobileDrawer.classList.contains("open"))
      closeDrawer();
    if (e.key !== "Tab") return;
    const modal = preview.classList.contains("active")
      ? preview
      : mobileDrawer.classList.contains("open")
        ? mobileDrawer
        : null;
    if (!modal) return;
    const links = modal.querySelectorAll("button,a");
    const first = links[0],
      last = links[links.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightboxImg");
  const lightboxCaption = document.getElementById("lightboxCaption");
  const lightboxClose = document.getElementById("lightboxClose");
  const lightboxPrev = document.getElementById("lightboxPrev");
  const lightboxNext = document.getElementById("lightboxNext");

  let activeGalleryList = [];
  let currentImageIndex = 0;

  // Get current collection of images that are visible (not filtered out)
  function updateActiveGalleryList() {
    activeGalleryList = [];
    galleryItems.forEach((item) => {
      if (!item.classList.contains("hide")) {
        const img = item.querySelector(".gallery-img");
        const catText = item.querySelector(".gallery-cat").textContent;
        activeGalleryList.push({
          video: item.querySelector("video"),
          src: item.querySelector(".gallery-zoom-btn").getAttribute("href"),
          alt: img.getAttribute("alt"),
          caption: catText,
        });
      }
    });
  }

  // Attach click events on expand buttons inside the gallery overlays
  galleryItems.forEach((item) => {
    const zoomBtn = item.querySelector(".gallery-zoom-btn");
    if (item.querySelector("video")) zoomBtn.setAttribute("aria-label", "Expand video of " + item.querySelector(".gallery-cat").textContent);
    zoomBtn.addEventListener("click", (e) => {
      e.preventDefault();
      updateActiveGalleryList();

      const targetSrc = zoomBtn.getAttribute("href");
      currentImageIndex = activeGalleryList.findIndex(
        (imgObj) => imgObj.src === targetSrc,
      );

      if (currentImageIndex !== -1) {
        openLightbox(activeGalleryList[currentImageIndex]);
      }
    });
  });

  let expandedFilm;
  function clearFilm() {
    if (!expandedFilm) return;
    expandedFilm.pause();
    expandedFilm.remove();
    expandedFilm = null;
  }

  function showMedia({video, src, alt, caption}) {
    clearFilm();
    lightboxImg.hidden = Boolean(video);
    if (video) {
      expandedFilm = video.cloneNode(true);
      expandedFilm.muted = true;
      lightboxImg.after(expandedFilm);
      expandedFilm.play().catch(() => {}); // Native controls remain available.
    } else {
      lightboxImg.src = src;
      lightboxImg.alt = alt;
    }
    lightboxCaption.textContent = caption + " - Ayat Cakes Design";
  }

  function openLightbox(imgObj) {
    lastFocus = document.activeElement;
    visibleFilms.forEach(v => v.pause());
    lightbox.classList.add("active");
    showMedia(imgObj);
    lightboxClose.focus();
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    lightbox.classList.remove("active");
    clearFilm();
    visibleFilms.forEach(v => v.play().catch(() => {}));
    lastFocus?.focus();
    document.body.style.overflow = "";
  }

  function navigateLightbox(direction) {
    if (activeGalleryList.length === 0) return;

    currentImageIndex += direction;

    // Loop back logic
    if (currentImageIndex >= activeGalleryList.length) {
      currentImageIndex = 0;
    } else if (currentImageIndex < 0) {
      currentImageIndex = activeGalleryList.length - 1;
    }

    showMedia(activeGalleryList[currentImageIndex]);
  }

  lightboxClose.addEventListener("click", closeLightbox);
  lightboxPrev.addEventListener("click", () => navigateLightbox(-1));
  lightboxNext.addEventListener("click", () => navigateLightbox(1));

  // Close on clicking backdrop
  lightbox.addEventListener("click", (e) => {
    if (e.target === lightbox) {
      closeLightbox();
    }
  });

  // Keyboard controls for lightbox
  document.addEventListener("keydown", (e) => {
    if (!lightbox.classList.contains("active")) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") navigateLightbox(-1);
    if (e.key === "ArrowRight") navigateLightbox(1);
  });

});

// Only the public review feed is requested. Render comments as plain text.
(() => {
  const list = document.getElementById("reviewList");
  const summary = document.getElementById("reviewSummary");
  const more = document.getElementById("moreReviews");
  const section = document.getElementById("reviews");
  let data = [], limit = 6, busy = false, lastFetch = 0;
  const links = document.querySelectorAll('a[href="#reviews"]');
  let initialAnchor = location.hash === "#reviews";
  function display() {
    section.hidden = !data.length;
    links.forEach(link => {link.hidden = section.hidden;});
    const average = data.reduce((sum,item)=>sum+item.rating,0)/data.length;
    summary.textContent = data.length
      ? average.toFixed(1)+" out of 5 · "+data.length+" published review"+(data.length===1?"":"s")
      : "";
    list.replaceChildren();
    for (const {rating,comment} of data.slice(0,limit)) {
      const card = document.createElement("article");
      const score = document.createElement("span");
      score.className = "review-stars";
      score.setAttribute("role","img");
      score.setAttribute("aria-label",rating+" out of 5 stars");
      score.textContent = "★".repeat(rating)+"☆".repeat(5-rating);
      const words = document.createElement("blockquote");
      words.textContent = comment;
      const label = document.createElement("small");
      label.textContent = "Verified order";
      card.append(score, words, label);
      list.append(card);
    }
    more.hidden = data.length <= limit;
  }
  more.onclick = () => { limit += 6; display(); };
  async function refresh() {
    if (busy || document.hidden || Date.now()-lastFetch<15000) return;
    busy = true;
    lastFetch = Date.now();
    try {
      const url = new URL(window.bakery.endpoint);
      url.searchParams.set("view","reviews");
      const res = await fetch(url,{cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(20000)});
      const body = await res.json();
      if (!res.ok || !Array.isArray(body.reviews)) throw Error();
      data = body.reviews.filter(r=>r && typeof r.comment==="string" && Number.isInteger(r.rating) && r.rating>=1 && r.rating<=5);
      display();
      if (initialAnchor && !section.hidden && location.hash === "#reviews" && window.scrollY < 10)
        section.scrollIntoView({block:"start"});
    } catch {
      data = [];
      display();
    } finally {busy = false; initialAnchor = false;}
  }
  // An empty section has no intersection, so poll while the tab is visible.
  document.addEventListener("visibilitychange",refresh);
  refresh();
  setInterval(refresh,60000);
})();