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
          src: item.querySelector("a").getAttribute("href"),
          alt: img.getAttribute("alt"),
          caption: catText,
        });
      }
    });
  }

  // Attach click events on expand buttons inside the gallery overlays
  galleryItems.forEach((item) => {
    const zoomBtn = item.querySelector(".gallery-zoom-btn");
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

  function openLightbox(imgObj) {
    lightboxImg.setAttribute("src", imgObj.src);
    lightboxImg.setAttribute("alt", imgObj.alt);
    lightboxCaption.textContent = imgObj.caption + " - Ayat Cakes Design";
    lastFocus = document.activeElement;
    lightbox.classList.add("active");
    lightboxClose.focus();
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    lightbox.classList.remove("active");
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

    const newTarget = activeGalleryList[currentImageIndex];
    lightboxImg.setAttribute("src", newTarget.src);
    lightboxImg.setAttribute("alt", newTarget.alt);
    lightboxCaption.textContent = newTarget.caption + " - Ayat Cakes Design";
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

  /* ==========================================================================
       6. Testimonial Slider / Auto-Rotator
       ========================================================================== */
  const testimonialTrack = document.getElementById("testimonialTrack");
  const slides = document.querySelectorAll(".testimonial-slide");
  const dots = document.querySelectorAll(".dot");
  let sliderIndex = 0;
  let autoPlayInterval;

  function moveSlider(index) {
    sliderIndex = index;
    testimonialTrack.style.transform = `translateX(-${sliderIndex * 100}%)`;

    dots.forEach((dot) => dot.classList.remove("active"));
    dots[sliderIndex].classList.add("active");
  }

  function nextSlide() {
    let newIndex = sliderIndex + 1;
    if (newIndex >= slides.length) {
      newIndex = 0;
    }
    moveSlider(newIndex);
  }

  function startAutoPlay() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    autoPlayInterval = setInterval(nextSlide, 5000); // changes slides every 5s
  }

  function stopAutoPlay() {
    clearInterval(autoPlayInterval);
  }

  dots.forEach((dot) => {
    dot.addEventListener("click", () => {
      stopAutoPlay();
      const targetIndex = parseInt(dot.getAttribute("data-index"), 10);
      moveSlider(targetIndex);
      startAutoPlay();
    });
  });

  startAutoPlay();
});
