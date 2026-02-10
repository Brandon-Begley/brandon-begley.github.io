const typedText = document.querySelector(".typed-text");

const phrases = [
  "Hello, I'm Brandon Begley.",
  "I'm a Sysadmin.",
  "Network Engineer.",
  "And HomeLab Enthusiast.",
  "Welcome to my site."
];

let currentPhrase = 0;
let currentChar = 0;
let isDeleting = false;
let typeSpeed = 80;

function type() {
  const text = phrases[currentPhrase];
  typedText.textContent = text.slice(0, currentChar);

  if (!isDeleting) {
    currentChar++;
  } else {
    currentChar--;
  }

  // Done typing
  if (!isDeleting && currentChar === text.length) {
    isDeleting = true;
    typeSpeed = 200; // pause at full text
  } 
  
  // Done deleting
  else if (isDeleting && currentChar === 0) {
    isDeleting = false;
    currentPhrase = (currentPhrase + 1) % phrases.length;
    typeSpeed = 150;
  } 

  setTimeout(type, typeSpeed);
}

document.addEventListener("DOMContentLoaded", () => {
  type();
});
