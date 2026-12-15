/**
 * Cookie consent + third-party scripts for the public pages.
 *
 * - Google Tag Manager loads ONLY after the visitor accepts.
 * - A chat button is always visible. Zoho SalesIQ itself loads after the visitor
 *   accepts, or when they click the chat button (they asked for the chat).
 *
 * Include on a page with:
 *   <link rel="stylesheet" href="/assets/css/cookie-consent.css" />
 *   <script src="/assets/js/cookie-consent.js" defer></script>
 */
(function () {
  "use strict";

  const GTM_ID = "GTM-TRF2QB4F";
  const ZOHO_WIDGET_ID = "siq0355749e269bce10ae79e7ce70eeeda6c5fcc1c586ba517bd506c28fcdd7854d";

  const STORAGE_KEY = "stopreg_cookie_consent";
  // Bump this when the tools or purposes change, so visitors are asked again.
  const CONSENT_VERSION = 1;
  const CONSENT_MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000; // ask again after ~6 months

  const ACCEPTED = "accepted";
  const REJECTED = "rejected";

  // Set for the browser tab once a visitor opens the chat, so it follows them between pages
  const CHAT_KEY = "stopreg_chat_requested";
  const CONTACT_PAGE = "/contact.html";

  // First-party cookies and storage set by Google Analytics and Zoho SalesIQ
  const ANALYTICS_COOKIE_PATTERN = /^(_ga|_gid|_gat|_gcl)/i;
  const CHAT_COOKIE_PATTERN = /^(zsc|siq|zld|zps)/i;
  const CHAT_STORAGE_KEY = "siq_embed";

  let analyticsLoaded = false;
  let chatLoaded = false;
  let chatRequested = false;
  let openChatWhenReady = false;
  let sessionChoice = null; // fallback when localStorage is unavailable

  try {
    chatRequested = sessionStorage.getItem(CHAT_KEY) === "1";
  } catch (err) {
    // Storage blocked: the chat can still be opened on each page
  }

  function readChoice() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!saved || saved.version !== CONSENT_VERSION) return sessionChoice;
      if (Date.now() - saved.savedAt > CONSENT_MAX_AGE_MS) return sessionChoice;
      return saved.choice === ACCEPTED || saved.choice === REJECTED ? saved.choice : sessionChoice;
    } catch (err) {
      return sessionChoice;
    }
  }

  function saveChoice(choice) {
    sessionChoice = choice;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ choice: choice, version: CONSENT_VERSION, savedAt: Date.now() })
      );
    } catch (err) {
      // Storage blocked: the choice still applies to this page view
    }
  }

  function addScript(src, id) {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    if (id) script.id = id;
    document.head.appendChild(script);
    return script;
  }

  function loadGoogleTagManager() {
    if (analyticsLoaded) return;
    analyticsLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };

    // Google Consent Mode: analytics only, advertising stays off
    window.gtag("consent", "default", {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "granted",
    });
    window.gtag("js", new Date());
    window.dataLayer.push({ "gtm.start": new Date().getTime(), event: "gtm.js" });
    addScript("https://www.googletagmanager.com/gtm.js?id=" + GTM_ID);
  }

  function loadZohoChat() {
    if (chatLoaded) return;
    chatLoaded = true;

    window.$zoho = window.$zoho || {};
    window.$zoho.salesiq = window.$zoho.salesiq || {};
    window.$zoho.salesiq.ready = function () {
      removeChatButton(); // Zoho's own button takes over
      if (openChatWhenReady) window.$zoho.salesiq.floatwindow.visible("show");
    };

    const script = addScript("https://salesiq.zohopublic.com/widget?wc=" + ZOHO_WIDGET_ID, "zsiqscript");
    script.addEventListener("error", function () {
      // Blocked or offline: send visitors who asked for help to the contact form
      chatLoaded = false;
      script.remove();
      setChatButtonLoading(false);
      if (openChatWhenReady) window.location.href = CONTACT_PAGE;
    });
  }

  function requestChat() {
    chatRequested = true;
    openChatWhenReady = true;
    try {
      sessionStorage.setItem(CHAT_KEY, "1");
    } catch (err) {
      // Storage blocked: the chat still opens on this page
    }
    setChatButtonLoading(true);
    loadZohoChat();
  }

  function addChatButton() {
    const button = document.createElement("button");
    button.type = "button";
    button.id = "chat-launcher";
    button.className = "chat-launcher";
    button.setAttribute("aria-label", "Chat with support");
    button.innerHTML =
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M21 20l-4-3H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' +
      '<path d="M7.5 9h9M7.5 12.5h5"/></svg>';
    button.addEventListener("click", requestChat);
    document.body.appendChild(button);
  }

  function removeChatButton() {
    const button = document.getElementById("chat-launcher");
    if (button) button.remove();
  }

  function setChatButtonLoading(isLoading) {
    const button = document.getElementById("chat-launcher");
    if (!button) return;
    button.disabled = isLoading;
    button.classList.toggle("is-loading", isLoading);
    button.setAttribute("aria-busy", String(isLoading));
  }

  function loadOptionalScripts() {
    loadGoogleTagManager();
    loadZohoChat();
  }

  function clearOptionalCookies() {
    // Keep the chat's data if the visitor opened the chat themselves
    const clearChat = !chatRequested;
    if (clearChat) {
      try {
        localStorage.removeItem(CHAT_STORAGE_KEY);
      } catch (err) {
        // Storage blocked: nothing to clear
      }
    }

    const parts = window.location.hostname.split(".");
    const domains = [""];
    for (let i = 0; i < parts.length - 1; i++) {
      domains.push("; domain=." + parts.slice(i).join("."));
    }

    document.cookie.split(";").forEach(function (cookie) {
      const name = cookie.split("=")[0].trim();
      const isOptional =
        ANALYTICS_COOKIE_PATTERN.test(name) || (clearChat && CHAT_COOKIE_PATTERN.test(name));
      if (!isOptional) return;
      domains.forEach(function (domain) {
        document.cookie = name + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/" + domain;
      });
    });
  }

  function hideBanner() {
    const banner = document.getElementById("cookie-consent");
    if (banner) banner.remove();
    updateBannerOffset();
  }

  // Lifts the chat button so it never covers the banner's buttons
  function updateBannerOffset() {
    const banner = document.getElementById("cookie-consent");
    const offset = banner ? window.innerHeight - banner.offsetTop : 0;
    document.documentElement.style.setProperty("--cookie-consent-offset", offset + "px");
  }

  function accept() {
    saveChoice(ACCEPTED);
    hideBanner();
    loadOptionalScripts();
  }

  function reject() {
    saveChoice(REJECTED);
    hideBanner();
    clearOptionalCookies();
    // Scripts that are already running can only be stopped by a reload
    if (analyticsLoaded || (chatLoaded && !chatRequested)) window.location.reload();
  }

  function showBanner(moveFocus) {
    let banner = document.getElementById("cookie-consent");

    if (!banner) {
      banner = document.createElement("section");
      banner.id = "cookie-consent";
      banner.className = "cookie-consent";
      banner.tabIndex = -1;
      banner.setAttribute("aria-labelledby", "cookie-consent-title");
      banner.innerHTML =
        '<div class="cookie-consent-content">' +
        '<h2 id="cookie-consent-title" class="cookie-consent-title">We value your privacy</h2>' +
        '<p class="cookie-consent-text">With your permission, we use cookies to understand how our site is used ' +
        "and to load live chat automatically. Essential cookies are always on. " +
        '<a href="/privacy-policy.html" class="cookie-consent-link">Privacy Policy</a></p></div>' +
        '<div class="cookie-consent-actions">' +
        '<button type="button" class="cookie-consent-btn cookie-consent-reject">Reject</button>' +
        '<button type="button" class="cookie-consent-btn cookie-consent-accept">Accept</button>' +
        "</div>";
      banner.querySelector(".cookie-consent-accept").addEventListener("click", accept);
      banner.querySelector(".cookie-consent-reject").addEventListener("click", reject);
      document.body.appendChild(banner);
      updateBannerOffset();
    }

    if (moveFocus) banner.focus();
  }

  // Lets visitors change their mind later, from the footer's Legal column
  function addFooterLink() {
    const privacyLink = document.querySelector('footer a[href*="privacy-policy"]');
    if (!privacyLink) return;

    const link = document.createElement("a");
    link.href = "#cookie-consent";
    link.className = privacyLink.className;
    link.textContent = "Cookie Settings";
    link.setAttribute("role", "button");
    link.addEventListener("click", function (event) {
      event.preventDefault();
      showBanner(true);
    });
    privacyLink.insertAdjacentElement("afterend", link);
  }

  function init() {
    addFooterLink();
    addChatButton();
    window.addEventListener("resize", updateBannerOffset);
    window.addEventListener("load", updateBannerOffset);
    if (chatRequested) loadZohoChat();

    const choice = readChoice();
    if (choice === ACCEPTED) {
      loadOptionalScripts();
    } else if (choice === REJECTED) {
      // Google can rewrite its cookies while the page unloads, so clear them again
      clearOptionalCookies();
    } else {
      showBanner(false);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
