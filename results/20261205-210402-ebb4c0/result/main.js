document.documentElement.classList.add("js");

const flipButton = document.querySelector("[data-flip]");

if (flipButton) {
  flipButton.addEventListener("click", () => {
    const active = document.documentElement.classList.toggle("flip");
    flipButton.setAttribute("aria-pressed", String(active));
  });
}

for (const button of document.querySelectorAll("[data-copy]")) {
  button.addEventListener("click", async () => {
    const value = button.getAttribute("data-copy");
    const label = button.textContent;
    let feedback = "Kopiert";

    try {
      await navigator.clipboard.writeText(value);
    } catch {
      feedback = "Nicht kopiert";
    }

    button.textContent = feedback;
    window.setTimeout(() => {
      button.textContent = label;
    }, 1600);
  });
}

const reveals = document.querySelectorAll(".reveal");
const motionAllowed = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if ("IntersectionObserver" in window && motionAllowed && reveals.length > 0) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.15 },
  );

  reveals.forEach((element) => observer.observe(element));
} else {
  reveals.forEach((element) => element.classList.add("is-in"));
}
