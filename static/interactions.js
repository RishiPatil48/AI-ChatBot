const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

document.addEventListener("pointerdown", (event) => {
  if (reducedMotion.matches || !event.isPrimary || event.button !== 0) return;

  const burst = document.createElement("span");
  burst.className = "click-bubble-burst";
  burst.setAttribute("aria-hidden", "true");
  burst.style.left = `${event.clientX}px`;
  burst.style.top = `${event.clientY}px`;

  for (let index = 0; index < 7; index += 1) {
    const bubble = document.createElement("i");
    const angle = (Math.PI * 2 * index) / 7;
    const distance = 20 + (index % 3) * 9;
    bubble.style.setProperty("--bubble-x", `${Math.cos(angle) * distance}px`);
    bubble.style.setProperty("--bubble-y", `${Math.sin(angle) * distance}px`);
    bubble.style.setProperty("--bubble-delay", `${(index % 3) * 25}ms`);
    burst.append(bubble);
  }

  document.body.append(burst);
  window.setTimeout(() => burst.remove(), 750);
});
