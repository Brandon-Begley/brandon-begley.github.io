const typedText = document.querySelector(".typed-text");
const yearNode = document.querySelector("#year");

if (yearNode) {
  yearNode.textContent = new Date().getFullYear();
}

if (typedText) {
  const phrases = [
    "sysadmin.",
    "network engineer.",
    "developer.",
    "homelab enthusiast."
  ];

  let phraseIndex = 0;
  let charIndex = 0;
  let isDeleting = false;
  let delay = 90;

  typedText.textContent = phrases[0];
  typedText.textContent = "";

  const type = () => {
    const currentPhrase = phrases[phraseIndex];
    typedText.textContent = currentPhrase.slice(0, charIndex);

    if (isDeleting) {
      charIndex -= 1;
      delay = 45;
    } else {
      charIndex += 1;
      delay = 90;
    }

    if (!isDeleting && charIndex > currentPhrase.length) {
      isDeleting = true;
      delay = 1200;
    } else if (isDeleting && charIndex === 0) {
      isDeleting = false;
      phraseIndex = (phraseIndex + 1) % phrases.length;
      delay = 220;
    }

    window.setTimeout(type, delay);
  };

  type();
}
