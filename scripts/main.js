const base_url = window.location.origin;

function Spinner({ size = 5 }) {
  return `
  <svg aria-hidden="true" id="spinner" class="size-${size} text-white/30 animate-spin fill-white" viewBox="0 0 100 101" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M100 50.5908C100 78.2051 77.6142 100.591 50 100.591C22.3858 100.591 0 78.2051 0 50.5908C0 22.9766 22.3858 0.59082 50 0.59082C77.6142 0.59082 100 22.9766 100 50.5908ZM9.08144 50.5908C9.08144 73.1895 27.4013 91.5094 50 91.5094C72.5987 91.5094 90.9186 73.1895 90.9186 50.5908C90.9186 27.9921 72.5987 9.67226 50 9.67226C27.4013 9.67226 9.08144 27.9921 9.08144 50.5908Z" fill="currentColor"/>
      <path d="M93.9676 39.0409C96.393 38.4038 97.8624 35.9116 97.0079 33.5539C95.2932 28.8227 92.871 24.3692 89.8167 20.348C85.8452 15.1192 80.8826 10.7238 75.2124 7.41289C69.5422 4.10194 63.2754 1.94025 56.7698 1.05124C51.7666 0.367541 46.6976 0.446843 41.7345 1.27873C39.2613 1.69328 37.813 4.19778 38.4501 6.62326C39.0873 9.04874 41.5694 10.4717 44.0505 10.1071C47.8511 9.54855 51.7191 9.52689 55.5402 10.0491C60.8642 10.7766 65.9928 12.5457 70.6331 15.2552C75.2735 17.9648 79.3347 21.5619 82.5849 25.841C84.9175 28.9121 86.7997 32.2913 88.1811 35.8758C89.083 38.2158 91.5421 39.6781 93.9676 39.0409Z" fill="currentFill"/>
  </svg>
  `;
}

function useTyping(inputElement, { onStart, onStop, delay = 600 }) {
  let typingTimer;
  let isTyping = false;

  const handleInput = () => {
    const value = inputElement.value;

    if (!isTyping) {
      isTyping = true;
      onStart?.(value);
    }

    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => {
      isTyping = false;
      onStop?.(value);
    }, delay);
  };

  inputElement.addEventListener('input', handleInput);

  return () => {
    inputElement.removeEventListener('input', handleInput);
    clearTimeout(typingTimer);
  };
}

function callNotification(content, status) {
  const html = `
<div class="flex items-center gap-2">
  ${status === 'error'
      ? '<i data-lucide="circle-x" class="text-red-500 me-0.5 min-size-4 inline"></i>'
      : '<i data-lucide="circle-check" class="text-green-500 me-0.5 min-size-4 inline"></i>'
    }
  <p class="text-sm">${content}</p>
</div>
`;

  Toastify({
    style: {
      background: `rgb(var(--background))`,
      border: 'solid 1px rgb(var(--border))',
      borderRadius: '8px',
      boxShadow: 'none',
      maxWidth: '520px',
      minWidth: '310px',
      width: 'fit-content',
      display: 'flex',
      gap: '16px',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '12px 12px',
    },
    escapeMarkup: false,
    text: html,
    duration: 3000,
    close: true,
    gravity: 'bottom',
    position: 'right',
  }).showToast();

  lucide.createIcons();
}

const toast = {
  success: function (content) {
    callNotification(content, 'success');
  },
  error: function (content) {
    callNotification(content, 'error');
  },
};

function getScriptData(id, fallback = []) {
  try {
    const element = document.getElementById(id);
    return JSON.parse(element?.textContent || JSON.stringify(fallback));
  } catch {
    return fallback;
  }
}

function toggleMobileSearch() {
  const container = document.getElementById('mobile-search-container');
  if (!container) return;
  container.classList.toggle('hidden');

  if (!container.classList.contains('hidden')) {
    const input = document.getElementById('search-bar-mobile');
    if (input) input.focus();
  } else {
    const result = document.getElementById('search-result-mobile');
    if (result) result.classList.add('hidden');
  }
}

function handleSearch(inputSelector, resultSelector) {
  const inputElement = document.querySelector(inputSelector);
  const resultElement = document.querySelector(resultSelector);

  if (!inputElement || !resultElement) return;

  inputElement.addEventListener('click', () => {
    if (
      inputElement.value.trim() &&
      resultElement.children.length &&
      !resultElement.innerHTML.includes('flex items-center justify-center')
    ) {
      resultElement.classList.remove('hidden');
    }
  });

  inputElement.addEventListener('focus', () => {
    if (
      inputElement.value.trim() &&
      resultElement.children.length &&
      !resultElement.innerHTML.includes('flex items-center justify-center')
    ) {
      resultElement.classList.remove('hidden');
    }
  });

  useTyping(inputElement, {
    onStart: () => {
      resultElement.innerHTML = `<div class="p-3 flex items-center justify-center">${Spinner({
        size: 10,
      })}</div>`;
      resultElement.classList.remove('hidden');
    },
    onStop: async (content) => {
      if (!content) {
        resultElement.classList.add('hidden');
        return;
      }

      try {
        const response = await fetch(
          `${base_url}/search?q=${encodeURIComponent(
            content
          )}&page=1&limit=10&bar=true&include_variations=true&load_parent=true`
        );
        const data = await response.text();
        resultElement.innerHTML = data;
        resultElement.classList.remove('hidden');

        if (typeof publishEvent === 'function') {
          publishEvent('search', { search: content });
        }
      } catch (error) {
        resultElement.innerHTML = '<div class="p-2 text-red-500">Erro ao buscar</div>';
        resultElement.classList.remove('hidden');
      }
    },
  });

  document.addEventListener('click', (e) => {
    if (!inputElement.contains(e.target) && !resultElement.contains(e.target)) {
      resultElement.classList.add('hidden');
    }
  });
}

function initRevealObserver() {
  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    },
    {
      threshold: 0.1,
    }
  );

  document.querySelectorAll('.reveal-fade-up').forEach((el) => {
    revealObserver.observe(el);
  });
}

async function loadCategory(categoryId, element, currentPackage = null) {
  const url = currentPackage
    ? `/search?category_id=${categoryId}&current_package=${currentPackage}&limit=10`
    : `/search?category_id=${categoryId}&package_list=true&limit=1000`;

  const content = await fetch(url).then((res) => res.text());

  element.innerHTML = content;

  if (window.lucide) lucide.createIcons();

  const similarSlider = document.getElementById('similar-packages-slider');
  if (currentPackage && similarSlider) {
    const slider = new KeenSlider(similarSlider, {
      slides: {
        perView: 5,
        spacing: 8,
      },
      breakpoints: {
        '(max-width: 1024px)': {
          slides: {
            perView: 2,
            spacing: 4,
          },
        },
      },
    });

    document.getElementById('similar-slider-prev')?.addEventListener('click', () => slider.prev());
    document.getElementById('similar-slider-next')?.addEventListener('click', () => slider.next());
  }

  initRevealObserver();
}

(() => {
  initRevealObserver();

  document.querySelectorAll('.package-list').forEach((element) => {
    new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            loadCategory(
              entry.target.dataset.categoryId,
              element,
              entry.target.dataset.currentPackage
            );
            observer.unobserve(entry.target);
          }
        });
      },
      {
        rootMargin: '0px 0px 0px 0px',
        threshold: 0.1,
      }
    ).observe(element);
  });
})();

(() => {
  handleSearch('#search-bar', '#search-result');
  handleSearch('#search-bar-mobile', '#search-result-mobile');
})();

document.querySelectorAll('[data-action=copy]').forEach((element) => {
  const content = element.getAttribute('data-content');

  element.addEventListener('click', () => {
    window.navigator.clipboard.writeText(content);
    element.disabled = true;
    element.setAttribute('data-is-copied', 'true');

    setTimeout(() => {
      element.disabled = false;
      element.setAttribute('data-is-copied', 'false');
    }, 1500);

    toast.success('Conteúdo copiado com sucesso.');
  });
});

document.querySelectorAll('[data-action="copy-all-keys"]').forEach((button) => {
  button.addEventListener('click', () => {
    const licenseGroup = button.closest('[data-license-group]');
    if (!licenseGroup) return;

    const licenseKeys = Array.from(licenseGroup.querySelectorAll('.license-key'))
      .map((el) => el.textContent?.trim())
      .filter((key) => key);

    if (licenseKeys.length === 0) {
      toast.error('Nenhuma chave encontrada para copiar.');
      return;
    }

    const keysText = licenseKeys.join('\n');
    navigator.clipboard
      .writeText(keysText)
      .then(() => {
        button.disabled = true;
        button.setAttribute('data-is-copied', 'true');

        setTimeout(() => {
          button.disabled = false;
          button.setAttribute('data-is-copied', 'false');
        }, 2000);

        toast.success(`${licenseKeys.length} chave(s) copiada(s) com sucesso.`);
      })
      .catch((err) => {
        console.error(err);
        toast.error('Erro ao copiar as chaves.');
      });
  });
});

document.querySelectorAll('[data-action="download-keys"]').forEach((button) => {
  button.addEventListener('click', () => {
    const licenseGroup = button.closest('[data-license-group]');
    if (!licenseGroup) return;

    const licenseKeys = Array.from(licenseGroup.querySelectorAll('.license-key'))
      .map((el) => el.textContent?.trim())
      .filter((key) => key);

    if (licenseKeys.length === 0) {
      toast.error('Nenhuma chave encontrada para baixar.');
      return;
    }

    const packageName = button.getAttribute('data-package-name') || 'Produto';

    const keysText = licenseKeys.join('\n');
    const blob = new Blob([keysText], { type: 'text/plain;charset=utf-8' });

    const url = URL.createObjectURL(blob);
    const downloadLink = document.createElement('a');
    downloadLink.href = url;
    downloadLink.download = `${licenseKeys.length}x - ${packageName}.txt`;

    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);

    URL.revokeObjectURL(url);

    button.disabled = true;
    button.setAttribute('data-is-downloaded', 'true');

    setTimeout(() => {
      button.disabled = false;
      button.setAttribute('data-is-downloaded', 'false');
    }, 2000);

    toast.success(`${licenseKeys.length} chave(s) baixada(s) com sucesso.`);
  });
});

/* Sidebar categories handlers */
function toggleMobileCategories() {
  const dropdown = document.getElementById('mobile-categories-dropdown');
  const button = document.getElementById('mobile-category-toggle');
  if (!dropdown || !button) return;
  const isOpen = dropdown.getAttribute('data-state') === 'open';
  const nextState = isOpen ? 'closed' : 'open';
  dropdown.setAttribute('data-state', nextState);
  button.setAttribute('data-state', nextState);
}

function toggleMobileCategoryGroup(categoryId) {
  const subcategories = document.querySelector(`[data-category="${categoryId}"]`);
  if (!subcategories) return;
  const button = subcategories.previousElementSibling;
  const isOpen = subcategories.getAttribute('data-state') === 'open';
  const nextState = isOpen ? 'closed' : 'open';
  subcategories.setAttribute('data-state', nextState);
  if (button) button.setAttribute('data-state', nextState);
}

function closeMobileCategories() {
  const dropdown = document.getElementById('mobile-categories-dropdown');
  const button = document.getElementById('mobile-category-toggle');
  if (dropdown) dropdown.setAttribute('data-state', 'closed');
  if (button) button.setAttribute('data-state', 'closed');
  document
    .querySelectorAll('.mobile-category-group > button')
    .forEach((el) => el.setAttribute('data-state', 'closed'));
  document.querySelectorAll('.mobile-subcategories').forEach((sub) => {
    sub.setAttribute('data-state', 'closed');
  });
}

function toggleCategoryDropdown(catId) {
  const targetDropdown = document.querySelector(`[data-id="${catId}"]`);
  if (!targetDropdown) return;
  const targetButton = targetDropdown.previousElementSibling;
  const isOpen = targetDropdown.getAttribute('data-state') === 'open';
  const nextState = isOpen ? 'closed' : 'open';
  document.querySelectorAll('.cat-dropdown').forEach((el) => {
    if (el.dataset.id !== String(catId)) {
      el.setAttribute('data-state', 'closed');
      const button = el.previousElementSibling;
      if (button) button.setAttribute('data-state', 'closed');
    }
  });
  targetDropdown.setAttribute('data-state', nextState);
  if (targetButton) targetButton.setAttribute('data-state', nextState);
}

document.addEventListener('click', function (e) {
  const mobileToggle = document.getElementById('mobile-category-toggle');
  const mobileDropdown = document.getElementById('mobile-categories-dropdown');
  if (!mobileToggle || !mobileDropdown) return;
  if (!mobileToggle.contains(e.target) && !mobileDropdown.contains(e.target)) {
    window.closeMobileCategories();
  }
});

document.addEventListener('click', function (e) {
  if (!e.target.closest('.sidebar-categories-menu')) {
    document.querySelectorAll('.cat-dropdown').forEach((el) => {
      el.setAttribute('data-state', 'closed');
      const button = el.previousElementSibling;
      if (button) button.setAttribute('data-state', 'closed');
    });
  }
});
/* Sidebar categories handlers */

// === Carrossel da Home: autoplay 3s, dots, e 1/2/4 por view (Keen v5/v6) ===
(function initHomeCarousel() {
  function ready(fn) {
    if (document.readyState !== "loading") return fn();
    document.addEventListener("DOMContentLoaded", fn);
  }

  // Autoplay (pausa no hover)
  function autoplayPlugin(slider) {
    var interval = 3000; // 3s
    var timeout, mouseOver = false;

    function clearNextTimeout() { clearTimeout(timeout); }
    function nextTimeout() {
      clearNextTimeout();
      if (mouseOver) return;
      timeout = setTimeout(function () { slider.next(); }, interval);
    }

    slider.on("created", function () {
      var el = slider.container;
      el.addEventListener("mouseenter", function () { mouseOver = true; clearNextTimeout(); });
      el.addEventListener("mouseleave", function () { mouseOver = false; nextTimeout(); });
      nextTimeout();
    });
    slider.on("dragStarted", clearNextTimeout);
    slider.on("animationEnded", nextTimeout);
    slider.on("updated", nextTimeout);
  }

  // Dots (paginação)
  function DotsPlugin(containerId) {
    return function (slider) {
      var wrap = document.getElementById(containerId);
      if (!wrap) return;
      var dots = [];

      function relIndex() {
        if (slider.track && slider.track.details) return slider.track.details.rel;          // v6
        if (typeof slider.details === "function") return slider.details().relativeSlide;   // v5
        return 0;
      }
      function goTo(i) {
        if (typeof slider.moveToIdx === "function") slider.moveToIdx(i);                   // v6
        else if (typeof slider.moveToSlideRelative === "function") slider.moveToSlideRelative(i); // v5
      }
      function updateActive() {
        var r = relIndex();
        dots.forEach(function (d, i) {
          d.classList.toggle("bg-primary", i === r);
          d.classList.toggle("bg-foreground/30", i !== r);
        });
      }

      slider.on("created", function () {
        var total = parseInt(slider.container.dataset.count || "0", 10) || 0;
        wrap.innerHTML = "";
        dots = Array.from({ length: total }).map(function (_, i) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "w-2.5 h-2.5 rounded-full bg-foreground/30 hover:bg-foreground/60 transition-colors";
          b.setAttribute("aria-label", "Ir para slide " + (i + 1));
          b.addEventListener("click", function () { goTo(i); });
          wrap.appendChild(b);
          return b;
        });
        updateActive();
      });

      slider.on("slideChanged", updateActive);
      slider.on("updated", updateActive);
    };
  }

  ready(function () {
    var el = document.getElementById("home-carousel");
    if (!el) return;

    var KeenCtor = (window.KeenSlider && (window.KeenSlider.default || window.KeenSlider)) || null;
    if (!KeenCtor) {
      console.warn("Keen Slider não encontrado. Garanta Keen CSS/JS antes do main.js com defer.");
      return;
    }

    var slider = new KeenCtor(
      el,
      {
        loop: true,

        // v6 + v5 merged
        slides: { perView: 2, spacing: 8 },
        slidesPerView: 2,
        spacing: 8,
        breakpoints: {
          "(min-width: 640px)": { slides: { perView: 3, spacing: 12 }, slidesPerView: 3, spacing: 12 },
          "(min-width: 1024px)": { slides: { perView: 4, spacing: 16 }, slidesPerView: 4, spacing: 16 },
        },
      },
      [
        autoplayPlugin,
        DotsPlugin("home-carousel-dots"),
      ]
    );

    // Controles
    var prev = document.getElementById("home-carousel-prev");
    var next = document.getElementById("home-carousel-next");
    prev && prev.addEventListener("click", function () { slider.prev(); });
    next && next.addEventListener("click", function () { slider.next(); });
  });
})();