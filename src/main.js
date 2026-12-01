import { animate, inView, stagger } from "motion";
import Swal from 'sweetalert2';

// --- NAVBAR SOLID BG ON SCROLL ---
const siteHeader = document.getElementById('site-header');
function updateHeader() {
  if (window.scrollY > 40) {
    siteHeader.classList.add('bg-[#0a0f1c]/95', 'shadow-lg');
  } else {
    siteHeader.classList.remove('bg-[#0a0f1c]/95', 'shadow-lg');
  }
}
window.addEventListener('scroll', updateHeader, { passive: true });
updateHeader();

// --- REDUCED MOTION PREFERENCE ---
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!prefersReducedMotion) {
  animate(
    ".hero-item",
    { opacity: [0, 1], y: [40, 0] },
    { duration: 0.8, delay: stagger(0.15), easing: "ease-out" }
  );
} else {
  document.querySelectorAll(".hero-item").forEach((el) => {
    el.style.opacity = 1;
  });
}

const hiddenElements = document.querySelectorAll(".reveal-on-scroll");

if (!prefersReducedMotion) {
  hiddenElements.forEach((element) => {
    element.style.opacity = 0;
    element.style.transform = "translateY(50px)";
    inView(element, () => {
      animate(
        element,
        { opacity: [0, 1], y: [50, 0] },
        { duration: 0.8, easing: "ease-out" }
      );
      return () => {
        element.style.opacity = 0;
        element.style.transform = "translateY(50px)";
      };
    }, { amount: 0.2 });
  });
}

// --- MODAL LOGIC ---
const modal = document.getElementById('inquiry-modal');
const modalContent = document.getElementById('modal-content');
const closeBtn = document.getElementById('close-modal');
const buyButtons = document.querySelectorAll('.buy-btn');
const planNameSpan = document.getElementById('selected-plan-name');
const hiddenPlanInput = document.getElementById('hidden-plan-input');

buyButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    const planName = btn.getAttribute('data-plan'); 
    planNameSpan.textContent = planName.toUpperCase();
    hiddenPlanInput.value = planName; 
    
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    setTimeout(() => {
      modal.classList.remove('opacity-0');
      modalContent.classList.remove('scale-95');
    }, 10);
  });
});

function closeModal() {
  modal.classList.add('opacity-0');
  modalContent.classList.add('scale-95');
  setTimeout(() => {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }, 300);
}

closeBtn.addEventListener('click', closeModal);
modal.addEventListener('click', (e) => {
  if (e.target === modal) closeModal(); 
});

// --- GENERIC FORM SENDER (posts to public/send-inquiry.php) ---
// Any <form> with named inputs (from_name, reply_to, plan, message)
// can be wired up below. Recipients are set server-side.
function initEmailForm(formId, btnId, { sendingText, successTitle, successText, onSuccess }) {
  const form = document.getElementById(formId);
  const btn = document.getElementById(btnId);
  if (!form || !btn) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const originalText = btn.innerText;
    btn.innerText = sendingText;
    btn.disabled = true;
    btn.classList.add('opacity-75', 'cursor-not-allowed');

    fetch('send-inquiry.php', { method: 'POST', body: new FormData(form) })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      })
      .then(() => {
        Swal.fire({
          title: successTitle,
          text: successText,
          icon: "success",
          confirmButtonColor: "#3b82f6"
        });
        form.reset();
        if (onSuccess) onSuccess();
      })
      .catch((error) => {
        console.error('Inquiry send error:', error);
        Swal.fire({
          title: "Oops!",
          text: "Failed to send inquiry. Please try again later.",
          icon: "error",
        });
      })
      .finally(() => {
        btn.innerText = originalText;
        btn.disabled = false;
        btn.classList.remove('opacity-75', 'cursor-not-allowed');
      });
  });
}

initEmailForm('inquiry-form', 'submit-btn', {
  sendingText: 'Sending...',
  successTitle: 'Success!',
  successText: 'Inquiry sent successfully! We will get back to you soon.',
  onSuccess: closeModal,
});

initEmailForm('main-contact-form', 'main-submit-btn', {
  sendingText: 'Sending Message...',
  successTitle: 'Success!',
  successText: 'Thank you for reaching out. Our team will get back to you shortly.',
});

initEmailForm('quick-inquiry-form', 'quick-submit-btn', {
  sendingText: 'Sending...',
  successTitle: 'Inquiry Sent!',
  successText: 'Thank you! Our team will get back to you within 24 hours.',
});

//  SIDE BAR LOGIC
const menuBtn = document.getElementById('mobile-menu-btn');
const sidebar = document.getElementById('mobile-sidebar');
const sidebarContent = document.getElementById('sidebar-content');
const closebtn = document.getElementById('close-menu-btn');
const links = document.querySelectorAll('.menu-link');

function openSidebar() {
  sidebar.classList.remove('hidden');
  menuBtn.setAttribute('aria-expanded', 'true');
  setTimeout(() => {
    sidebar.classList.remove('opacity-0');
    sidebarContent.classList.remove('translate-x-full');
  }, 10);
}

function closeSidebar() {
  sidebar.classList.add('opacity-0');
  sidebarContent.classList.add('translate-x-full');
  menuBtn.setAttribute('aria-expanded', 'false');
  setTimeout(() => {
    sidebar.classList.add('hidden');
  }, 300);
}

// Event Listeners
menuBtn.addEventListener('click', openSidebar);
closebtn.addEventListener('click', closeSidebar);
sidebar.addEventListener('click', (e) => { if(e.target === sidebar) closeSidebar(); });

links.forEach(link => {
  link.addEventListener('click', closeSidebar);
});

// Escape key closes modal and sidebar
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!modal.classList.contains('hidden')) closeModal();
    if (!sidebar.classList.contains('hidden')) closeSidebar();
  }
});