/*
 * Experience Cracow — zachowanie strony (projekt edukacyjny).
 *
 * Sygnały do lokalnej warstwy danych (wejście dla GTM, same nic nie wysyłają):
 *   cta_click    — raz na rzeczywiste kliknięcie CTA       { cta_location, cta_id, cta_text, package_name? }
 *   form_start   — pierwsza zmiana pola w tym wyświetleniu  { form_id }
 *   lead_success — poprawny sukces demo, max raz na widok   { form_id }
 *
 * Do dataLayer NIE trafiają wartości pól formularza (e-mail, data, wybrany pakiet).
 */
(function () {
  'use strict';

  window.dataLayer = window.dataLayer || [];

  var FORM_ID = 'lead-form';
  var SUCCESS_MESSAGE = 'Demo complete — no data was sent.';

  function pushToDataLayer(payload) {
    window.dataLayer.push(payload);
  }

  /* ---------- Menu mobilne ---------- */
  var navToggle = document.getElementById('nav-toggle');
  var nav = document.getElementById('site-nav');

  if (navToggle && nav) {
    navToggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', String(open));
    });
    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) {
        nav.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ---------- Formularz: elementy ---------- */
  var form = document.getElementById(FORM_ID);
  var fields = {
    package: document.getElementById('field-package'),
    date: document.getElementById('field-date'),
    email: document.getElementById('field-email')
  };
  var submitButton = document.getElementById('lead-submit');
  var statusBox = document.getElementById('form-status');

  var formStarted = false;   // form_start najwyżej raz na wyświetlenie strony
  var leadSent = false;      // lead_success najwyżej raz na wyświetlenie strony

  // Najwcześniejsza dozwolona data = dziś (czas lokalny przeglądarki)
  function todayIso() {
    var d = new Date();
    var month = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + month + '-' + day;
  }
  if (fields.date) {
    fields.date.min = todayIso();
  }

  /* ---------- CTA ---------- */
  document.querySelectorAll('[data-cta-location]').forEach(function (cta) {
    cta.addEventListener('click', function () {
      var payload = {
        event: 'cta_click',
        cta_location: cta.dataset.ctaLocation,
        cta_id: cta.id,
        cta_text: cta.dataset.ctaText || cta.textContent.trim()
      };
      if (cta.dataset.package) {
        payload.package_name = cta.dataset.package; // pochodzi z atrybutu CTA, nie z pola formularza
      }
      pushToDataLayer(payload);

      // CTA przy pakiecie wstępnie ustawia wybór w formularzu.
      // Zmiana programowa nie wywołuje zdarzeń input/change, więc nie liczy się jako form_start.
      if (cta.dataset.package && fields.package && !leadSent) {
        fields.package.value = cta.dataset.package;
        clearError('package');
      }

      // Po przewinięciu fokus trafia na pierwsze puste pole (obsługa klawiaturą)
      window.setTimeout(function () {
        var firstEmpty = [fields.package, fields.date, fields.email].find(function (f) {
          return f && !f.value;
        });
        (firstEmpty || submitButton).focus({ preventScroll: true });
      }, 400);
    });
  });

  if (!form) {
    return;
  }

  /* ---------- form_start ---------- */
  function handleFirstInteraction(event) {
    if (formStarted || leadSent) {
      return;
    }
    if (!event.isTrusted) {
      return; // liczymy tylko działania użytkownika
    }
    formStarted = true;
    pushToDataLayer({ event: 'form_start', form_id: FORM_ID });
  }
  form.addEventListener('input', handleFirstInteraction);
  form.addEventListener('change', handleFirstInteraction);

  /* ---------- Walidacja ---------- */
  var EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function validate() {
    var errors = {};

    if (!fields.package.value) {
      errors.package = 'Choose one of the three experiences.';
    }

    var dateValue = fields.date.value;
    if (!dateValue) {
      errors.date = 'Choose your preferred date.';
    } else if (dateValue < todayIso()) {
      errors.date = 'The date can’t be in the past. Choose today or a later date.';
    }

    var emailValue = fields.email.value.trim();
    if (!emailValue) {
      errors.email = 'Enter your e-mail address, e.g. test@example.com.';
    } else if (!EMAIL_PATTERN.test(emailValue)) {
      errors.email = 'This e-mail address is incomplete. Use the format name@example.com.';
    }

    return errors;
  }

  function showError(key, message) {
    var field = fields[key];
    var box = document.getElementById('error-' + key);
    field.setAttribute('aria-invalid', 'true');
    box.textContent = message;
    box.hidden = false;
  }

  function clearError(key) {
    var field = fields[key];
    var box = document.getElementById('error-' + key);
    field.removeAttribute('aria-invalid');
    box.textContent = '';
    box.hidden = true;
  }

  // Błąd znika, gdy użytkownik poprawi pole
  Object.keys(fields).forEach(function (key) {
    fields[key].addEventListener('input', function () {
      if (fields[key].getAttribute('aria-invalid') === 'true') {
        clearError(key);
      }
    });
  });

  /* ---------- Wysłanie (symulacja) ---------- */
  form.addEventListener('submit', function (event) {
    // Brak żądania do serwera i brak danych w URL
    event.preventDefault();

    if (leadSent) {
      return; // drugi sukces w tym samym wyświetleniu strony jest niemożliwy
    }

    // 1) WALIDACJA
    Object.keys(fields).forEach(clearError);
    var errors = validate();
    var invalidKeys = Object.keys(errors);

    if (invalidKeys.length > 0) {
      invalidKeys.forEach(function (key) {
        showError(key, errors[key]);
      });
      statusBox.className = 'form-status is-error';
      statusBox.textContent = invalidKeys.length === 1
        ? 'One field needs your attention.'
        : invalidKeys.length + ' fields need your attention.';
      fields[invalidKeys[0]].focus();
      return; // brak lead_success
    }

    // 2) SUKCES DEMONSTRACJI — tu zastępujemy potwierdzenie serwera jawnie opisaną symulacją
    leadSent = true;
    submitButton.disabled = true;
    submitButton.textContent = 'Experience planned';
    Object.keys(fields).forEach(function (key) {
      fields[key].disabled = true;
    });
    statusBox.className = 'form-status is-success';
    statusBox.textContent = SUCCESS_MESSAGE;

    // 3) SYGNAŁ dla GTM — dopiero po potwierdzonym sukcesie, bez wartości pól
    pushToDataLayer({
      event: 'lead_success',
      form_id: FORM_ID
    });
  });

  /* ---------- Ustawienia zgód (Cookiebot podłączymy na spotkaniu 3) ---------- */
  var cookieButton = document.getElementById('cookie-settings');
  var cookieNote = document.getElementById('cookie-settings-note');
  if (cookieButton) {
    cookieButton.addEventListener('click', function () {
      if (window.Cookiebot && typeof window.Cookiebot.renew === 'function') {
        window.Cookiebot.renew();
      } else if (cookieNote) {
        cookieNote.textContent = 'The consent banner is not connected yet. No measurement tools are active on this page.';
      }
    });
  }
})();
