/* Load published testimonials once, using the public read endpoint. */
(function () {
  "use strict";
  const slider = document.getElementById("testimonial-slider");
  if (!slider) return;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function card(item) {
    const root = element("div", "testimonial");
    const box = element("div", "box");
    const quote = element("i", "fas fa-quote-left quote");
    quote.setAttribute("aria-hidden", "true");
    box.append(quote, element("p", "", item.testimonial || ""));
    const content = element("div", "content");
    const info = element("div", "info");
    info.append(element("div", "name", item.name || ""), element("div", "job", item.designation || ""));
    const stars = element("div", "stars");
    const rating = Math.max(0, Math.min(5, Number(item.star_rating) || 0));
    stars.setAttribute("aria-label", rating + " out of 5 stars");
    for (let index = 0; index < 5; index++) {
      const star = element("i", index < rating ? "fas fa-star" : "far fa-star");
      star.setAttribute("aria-hidden", "true");
      stars.append(star);
    }
    info.append(stars);
    content.append(info);
    const picture = item.picture_url || item.picture;
    if (picture) {
      try {
        const url = new URL(picture, location.href);
        if (url.protocol === "http:") url.protocol = "https:";
        if (url.protocol === "https:") {
          const imageBox = element("div", "image");
          const image = element("img");
          image.src = url.href;
          image.alt = item.name || "";
          image.loading = "lazy";
          image.addEventListener("error", () => { imageBox.hidden = true; }, { once: true });
          imageBox.append(image);
          content.append(imageBox);
        }
      } catch { /* Text remains readable when an image URL is unavailable. */ }
    }
    box.append(content);
    root.append(box);
    return root;
  }

  async function load() {
    try {
      const response = await fetch("https://conext.in/website_manager/api/mdc/latest_testimonials/");
      if (!response.ok) throw new Error("Testimonials are unavailable.");
      const payload = await response.json();
      const items = Array.isArray(payload) ? payload : payload.data || payload.results;
      if (!Array.isArray(items)) throw new Error("Invalid testimonials response.");
      slider.replaceChildren(...items.map(card));
      if (!items.length) slider.append(element("p", "testimonial-empty", "No published testimonials are available at the moment."));
    } catch {
      slider.replaceChildren(element("p", "testimonial-empty", "Testimonials could not be loaded. Please try again later."));
    }
  }
  load();
})();
