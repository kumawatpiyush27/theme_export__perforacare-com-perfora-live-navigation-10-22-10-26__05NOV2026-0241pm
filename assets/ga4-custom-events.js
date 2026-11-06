/**
 * Perfora GA4 Custom Events  — v3.0 (17-Sep-2026 audit)
 * Depends on ga4-datalayer.js being loaded first (window.PerforaGA4).
 *
 * ALL 23 CUSTOM EVENTS IMPLEMENTED:
 *  logo_click, navigation_interaction, hamburger_menu_interaction,
 *  category_selection, category_tab_click, cta_click, footer_interaction,
 *  email_signup_subscription, social_media_interaction,
 *  filter_applied, filter_removed, sort_applied, select_collection_category,
 *  faq_click, pack_size_select, dropdown_interaction,
 *  view_clinical_reports_click, search_interaction, scroll_depth,
 *  pincode_interaction, video_interaction, brand_logo_click,
 *  product_image_swipe, horizontal_scroll
 *
 * Data-attribute hooks — add these to your Liquid templates:
 *
 *  Logo:           data-ga4-logo                 on the header logo <a>
 *
 *  Desktop Nav:    data-ga4-nav-section="Shop"   on the <ul>/<div> wrapping a nav group
 *                  data-ga4-nav-link              on each child <a>
 *
 *  Hamburger:      data-ga4-hamburger-section="SHOP ALL"  on each drawer section wrapper
 *                  data-ga4-hamburger-link                 on each child <a>
 *
 *  CTA buttons:    data-ga4-cta                  on any <a> or <button>
 *                  data-ga4-cta-section="OUR STORY"  on the <a>/<button> or ancestor
 *
 *  Footer:         data-ga4-footer-section="QUICK LINKS"  on each column wrapper
 *                  data-ga4-footer-link                    on each <a>
 *
 *  Social icons:   data-ga4-social-name="Facebook"        on each social <a>
 *
 *  Category links: data-ga4-category-link="Electric Toothbrush"  on each Explore Oral Care <a>
 *
 *  Category tabs:  data-ga4-tab="Yellow Teeth"            on each tab button
 *                  data-ga4-tab-section="SHOP BY CONCERN" on the tab container
 *
 *  Email form:     data-ga4-email-form                    on the <form>
 *                  data-ga4-email-section="JOIN THE PERFORA FAMILY"  on form or ancestor
 *
 *  FAQ:            data-ga4-faq                           on each <details> (FAQ only, NOT PDP dropdowns)
 *
 *  PDP Dropdown:   data-ga4-dropdown                      on each <details> on PDP
 *
 *  Pack size:      data-ga4-pack-size="Pack of 2"         on each pack button/label
 *                  data-ga4-pack-product="Purple Serum"   on the button or ancestor
 *                  data-ga4-pack-section="SHOP BY CONCERN" on the section wrapper (NA on PDP)
 *
 *  Clinical:       data-ga4-clinical                      on the CTA
 *                  data-ga4-clinical-product="..."        on or near the CTA
 *
 *  Filter form:    data-ga4-filter-form                   on the <form>
 *                  data-ga4-collection-name="Electric Toothbrush"  on the form
 *
 *  Sort select:    data-ga4-sort-select                   on the <select>
 *
 *  Collection cat: data-ga4-collection-cat                on each category pill <button>/<a>
 *                  data-ga4-collection-name="..."         on the container
 *
 *  Search form:    data-ga4-search-form                   on the <form>
 *                  data-ga4-search-result="product name"  on each suggestion <a>
 *                  data-ga4-search-section="POPULAR CHOICES"  on the suggestion container
 *
 *  Video:          data-ga4-video                         on each <video>, <button[play]>, etc.
 *                  data-ga4-video-product="..."           on or near the video
 *
 *  Brand logos:    data-ga4-brand-logo                    on each media/press logo <a>
 *                  data-ga4-brand-name="Myntra"           on the <a>
 *                  data-ga4-brand-section="AS SEEN IN"    on the section wrapper or <a>
 *
 *  Product images: data-ga4-image-gallery                 on the gallery container
 *                  data-ga4-gallery-product="..."         on the gallery container
 *
 *  Horiz scroll:   data-ga4-hscroll                       on each horizontally-scrollable section
 *                  data-ga4-hscroll-name="Explore Oral Care"  on the scrollable container
 *                  (Homepage only — do NOT add on Product Page)
 *
 *  Pincode:        data-ga4-pincode-form                  on the pincode check form/button
 *                  data-ga4-pincode-product="..."         on or near it
 */

(function () {
  'use strict';

  if (window.__perforaGA4CustomEventsLoaded) return;
  window.__perforaGA4CustomEventsLoaded = true;

  /* ── Helpers ─────────────────────────────────────────────── */
  function ready(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn);
    } else { fn(); }
  }

  function platform() {
    return window.matchMedia('(max-width: 768px)').matches ? 'm-web' : 'd-web';
  }

  function pageType() {
    var path = (window.location.pathname || '').toLowerCase();
    var query = (window.location.search || '').toLowerCase();
    if (path.indexOf('/search') !== -1 || path.indexOf('searchtap') !== -1 || (path.indexOf('/pages/') !== -1 && path.indexOf('search') !== -1) || query.indexOf('q=') !== -1) {
      return 'search_page';
    }
    return (window.PerforaGA4 && window.PerforaGA4.page_type) || 'other_page';
  }

  // AUDIT FIX: user_id → user_id_event; guest = undefined (not null)
  function userId() {
    var cfg = window.PerforaGA4 || {};
    var isLogged = (cfg.user_status === 'logged_in' || cfg.user_type === 'logged_in');
    return (isLogged && cfg.user_id_event != null)
      ? String(cfg.user_id_event)
      : undefined;
  }

  function userType() {
    var cfg = window.PerforaGA4 || {};
    return cfg.user_type || cfg.user_status || 'guest';
  }

  function base() {
    var b = {
      page_type: pageType(),
      platform: platform(),
      user_type: userType()
    };
    var uid = userId();
    b.user_id_event = uid !== undefined ? uid : undefined;
    return b;
  }

  function push(eventName, extra) {
    window.dataLayer = window.dataLayer || [];
    var payload = Object.assign({ event: eventName }, base(), extra || {});
    window.dataLayer.push(payload);
    if (window.PerforaGA4 && window.PerforaGA4.debug) {
      console.log('[GA4-Custom]', eventName, payload);
    }
  }

  function closest(el, selector) {
    if (!el) return null;
    if (el.closest) return el.closest(selector);
    var cur = el;
    while (cur) {
      try { if (cur.matches && cur.matches(selector)) return cur; } catch (e) { }
      cur = cur.parentElement;
    }
    return null;
  }

  function attr(el, name, fallback) {
    return (el && el.getAttribute && el.getAttribute(name)) || fallback || 'NA';
  }

  function text(el) {
    if (!el) return 'NA';
    var t = (el.textContent || el.innerText || '').replace(/\s+/g, ' ').trim();
    return t || 'NA';
  }

  /* attr()/text() return the string 'NA' when there is no value, and 'NA' is
     truthy -- so `attr(el, x) || fallback` never reached the fallback. That
     is why view_clinical_reports_click sent product_name "NA" on m-web. The
     helpers below treat missing / empty / 'NA' as "no value". */
  function realVal(v) {
    if (v == null) return '';
    var s = String(v).replace(/\s+/g, ' ').trim();
    return (s === '' || s.toUpperCase() === 'NA') ? '' : s;
  }

  function firstReal() {
    for (var i = 0; i < arguments.length; i++) {
      var v = realVal(arguments[i]);
      if (v) return v;
    }
    return 'NA';
  }

  function decodeEntities(s) {
    var t = document.createElement('textarea');
    t.innerHTML = s == null ? '' : String(s);
    return t.value;
  }

  function cfg() { return window.PerforaGA4 || {}; }

  function cardItemName(el) {
    var card = el ? closest(el, '[data-ga4-item]') : null;
    if (!card) return '';
    try { return JSON.parse(card.getAttribute('data-ga4-item')).item_name || ''; } catch (e) { return ''; }
  }

  // Product name for product-scoped events: explicit attribute on the element
  // or an ancestor -> the product card it sits in -> the PDP product -> the
  // product title on the page.
  function productName(el, attrName) {
    var host = attrName && el ? closest(el, '[' + attrName + ']') : null;
    var titleEl = document.querySelector('h1.product__title, .product__title h1, .product__title, .product-title');
    var h1 = pageType() === 'product_page' ? null : document.querySelector('h1');
    return firstReal(
      host && decodeEntities(host.getAttribute(attrName)),
      cardItemName(el),
      cfg().product && cfg().product.item_name,
      titleEl && text(titleEl),
      h1 && text(h1)
    );
  }

  // Collection name for collection-page events (filters, sort, categories,
  // pack size): Liquid value -> filter form attribute -> page heading.
  function pageCollectionName() {
    var formEl = document.querySelector('[data-ga4-collection-name]');
    var h1 = document.querySelector('h1.collection-title, .collection-hero__title, .collection__title, h1');
    return firstReal(
      cfg().collection_title,
      formEl && decodeEntities(formEl.getAttribute('data-ga4-collection-name')),
      h1 && text(h1)
    );
  }

  // First line of a section label, entities decoded:
  // "Shop by Concern\nFind what works for you" -> "Shop by Concern".
  function cleanSectionName(raw) {
    return realVal(decodeEntities(raw).split(/\r?\n/)[0]);
  }

  /* ═══════════════════════════════════════════════════════════
     1. logo_click (Handled in theme.liquid to support broader selectors)
  ════════════════════════════════════════════════════════════ */

  /* ═══════════════════════════════════════════════════════════
     2. navigation_interaction  (Desktop nav only)
     AUDIT FIX: section_name must be the PARENT group, not cta_text.
     AUDIT FIX: must NOT also fire faq_click.
  ════════════════════════════════════════════════════════════ */
  function bindNavigation() {
    document.addEventListener('click', function (e) {
      // Guard: don't fire if inside mobile drawer (hamburger menu)
      if (e.target.closest('.js-menu-drawer')) return;

      // Only fire inside desktop nav
      var nav = e.target.closest('.header__nav');
      if (!nav) return;

      // Look for a link OR a top-level summary
      var lnk = e.target.closest('a, summary.menu__link');
      if (!lnk) return;

      // Find the top-level menu item
      var topItem = lnk.closest('.menu__item');
      var sectionName = 'Main Menu';

      if (topItem) {
        var topLevelLink = topItem.querySelector('summary, a');
        if (topLevelLink) {
          sectionName = (topLevelLink.getAttribute('aria-label') || topLevelLink.innerText || topLevelLink.textContent || '').split('\n')[0].trim();
        }
      }

      // If they clicked the top-level item itself, sectionName is "Main Menu"
      var isTopLevel = topItem && (lnk === topItem.querySelector('summary, a'));
      if (isTopLevel) {
        sectionName = 'Main Menu';
      }

      var linkText = (lnk.getAttribute('aria-label') || lnk.innerText || lnk.textContent || '').split('\n')[0].trim() || 'NA';

      push('navigation_interaction', {
        section_name: sectionName,
        cta_text: linkText,
        destination_url: lnk.tagName.toLowerCase() === 'summary' ? 'NA' : (lnk.href || 'NA')
      });
    }, true);
  }


  /* ═══════════════════════════════════════════════════════════
     3. hamburger_menu_interaction  (Mobile drawer)
     AUDIT FIX: section_name must be the PARENT group, not cta_text.
     AUDIT FIX: must NOT fire cta_click when clicking hamburger icon or cart.
  ════════════════════════════════════════════════════════════ */
  function bindHamburger() {
    document.addEventListener('click', function (e) {
      var drawer = closest(e.target, '.js-menu-drawer, #menuDrawer, ecx-menu-drwer');
      if (!drawer) return;

      var link = closest(e.target, 'a');
      if (!link) return;

      var cta = text(link);
      // Clean badge text from CTA if present (e.g. "Yellow TeethRecommended" -> "Yellow Teeth")
      if (link.querySelector('span:nth-child(2)')) {
        var clone = link.cloneNode(true);
        var badge = clone.querySelector('span:nth-child(2)');
        if (badge && /recommended/i.test(badge.textContent)) {
          badge.remove();
          cta = text(clone);
        }
      }

      var sectionEl = closest(e.target, '[data-ga4-hamburger-section], [data-ga4-nav-section]');
      var sectionName = sectionEl ? (sectionEl.getAttribute('data-ga4-hamburger-section') || sectionEl.getAttribute('data-ga4-nav-section')) : '';

      // Fallback: check if inside mobile-mega-menu-content container
      if (!sectionName) {
        var mobileBlock = closest(link, '.mobile-mega-menu-content, [class*="mobile-mega-menu"]');
        if (mobileBlock) {
          var headingEl = mobileBlock.querySelector('.main_menu, h2, h3, p');
          if (headingEl) {
            sectionName = text(headingEl);
          }
        }
      }

      // Fallback: check if inside user-account-drawer
      if (!sectionName && closest(link, '.user-account-drawer')) {
        sectionName = 'User Account';
      }

      // Fallback: check if inside contact wrapper
      if (!sectionName && closest(link, '.header__contact, .contact__wrapper, .header-extra-info')) {
        sectionName = 'Contact Us';
      }

      var ctaLower = cta.toLowerCase().trim();
      var hrefLower = (link.getAttribute('href') || '').toLowerCase();

      var shopAllKeywords = [
        'bestseller', 'electric toothbrush', 'toothpaste', 'mouthwash',
        'flosser', 'teeth whitening', 'tongue cleaner', 'mouth freshener',
        'kids range', 'value pack', 'all products'
      ];
      var oralConcernsKeywords = [
        'yellow teeth', 'bad breath', 'plaque', 'sensitive teeth', 'sensitivity'
      ];

      var sLower = (sectionName || '').toLowerCase().trim();
      if (sLower === 'shop all' || sLower === 'shop-all') {
        sectionName = 'SHOP ALL';
      } else if (sLower === 'oral concerns' || sLower === 'oral-concerns') {
        sectionName = 'ORAL CONCERNS';
      } else if (!sectionName || sLower === 'main menu' || sLower === 'na') {
        var isShopAll = shopAllKeywords.some(function (k) { return ctaLower.indexOf(k) !== -1; }) ||
          hrefLower.indexOf('/electric-toothbrush') !== -1 ||
          hrefLower.indexOf('/bestsellers') !== -1 ||
          hrefLower.indexOf('/toothpaste-mouthwash') !== -1 ||
          hrefLower.indexOf('/dental-flossers') !== -1 ||
          hrefLower.indexOf('/mouth-freshners') !== -1 ||
          hrefLower.indexOf('/kids-range') !== -1 ||
          hrefLower.indexOf('/value-pack') !== -1 ||
          hrefLower.indexOf('/collections/all') !== -1;

        var isOralConcerns = oralConcernsKeywords.some(function (k) { return ctaLower.indexOf(k) !== -1; }) ||
          hrefLower.indexOf('/fresh-breath') !== -1 ||
          hrefLower.indexOf('/plaque-removal') !== -1 ||
          hrefLower.indexOf('/sensitivity') !== -1;

        if (isShopAll) {
          sectionName = 'SHOP ALL';
        } else if (isOralConcerns) {
          sectionName = 'ORAL CONCERNS';
        } else {
          sectionName = sectionName || 'Main Menu';
        }
      }

      push('hamburger_menu_interaction', {
        section_name: sectionName,
        cta_text: cta,
        destination_url: link.href || 'NA'
      });
    }, true);
  }

  /* ═══════════════════════════════════════════════════════════
     4. category_selection  (Explore Oral Care — Homepage)
  ════════════════════════════════════════════════════════════ */
  function bindCategorySelection() {
    var lastCategoryClickTime = 0;

    document.addEventListener('click', function (e) {
      // Ignore carousel navigation arrow buttons and pagination
      if (closest(e.target, '.js-carousel-prev-btn, .js-carousel-next-btn, .carousel-pagination, .s-footer')) {
        return;
      }

      // 1. Direct attribute match
      var target = closest(e.target, '[data-ga4-category-link]');
      var sectionContainer = null;
      var cardItem = null;

      // 2. If no direct data-ga4-category-link, check if clicked inside Explore Oral Care section
      if (!target) {
        sectionContainer = closest(e.target, [
          '[data-ga4-category-section]',
          '.image-with-text-pro',
          '[data-ui-component="Image With Text Columns Section"]',
          '.image-with-text-columns'
        ].join(','));

        if (!sectionContainer) {
          var potentialSec = closest(e.target, '.shopify-section, section, div.section');
          if (potentialSec) {
            var headingEl = potentialSec.querySelector('.s-header__title, h2, h1');
            if (headingEl && /explore/i.test(headingEl.textContent) && /oral care/i.test(headingEl.textContent)) {
              sectionContainer = potentialSec;
            }
          }
        }

        if (sectionContainer) {
          cardItem = closest(e.target, 'ecx-carousel-itm, .js-carousel-item, .carousel-item, .clm');
          if (cardItem) {
            target = cardItem;
          }
        }
      }

      if (!target) return;

      // Prevent duplicate rapid-fire pushes on same click event
      var now = Date.now();
      if (now - lastCategoryClickTime < 300) return;
      lastCategoryClickTime = now;

      // Find card item container
      if (!cardItem) {
        cardItem = closest(target, 'ecx-carousel-itm, .js-carousel-item, .carousel-item, .clm') || target;
      }

      // Determine cta_text
      var rawText = attr(target, 'data-ga4-category-link');
      if (!rawText || rawText === 'NA') {
        if (cardItem) rawText = attr(cardItem, 'data-ga4-category-link');
      }
      if (!rawText || rawText === 'NA') {
        var hEl = cardItem ? cardItem.querySelector('h3, .h5, [class*="heading"]') : null;
        if (hEl) rawText = text(hEl);
      }
      if (!rawText || rawText === 'NA') {
        var linkEl = cardItem ? cardItem.querySelector('a[data-ga4-category-link]') : null;
        if (linkEl) rawText = attr(linkEl, 'data-ga4-category-link') || text(linkEl);
      }
      if (!rawText || rawText === 'NA') {
        rawText = text(target);
      }

      // Decode any HTML entities (like &amp; or &#39;) and format cleanly
      var txtNode = document.createElement("textarea");
      txtNode.innerHTML = rawText;
      var cleanText = txtNode.value
        .replace(/[\r\n\t]+/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/\s*&\s*/g, ' & ')
        .replace(/\s+/g, ' ')
        .trim();

      if (!cleanText || cleanText === 'NA') return;

      // Determine destination_url
      var destUrl = '';
      if (target.tagName === 'A' && target.href) {
        destUrl = target.href;
      } else if (cardItem) {
        var anyLink = cardItem.querySelector('a[href]');
        if (anyLink && anyLink.href) {
          destUrl = anyLink.href;
        } else {
          destUrl = attr(cardItem, 'data-ga4-category-url') || attr(target, 'data-ga4-category-url');
        }
      }

      // Normalize destination_url if needed
      if (destUrl && destUrl.indexOf('shopify://collections/') === 0) {
        destUrl = window.location.origin + '/collections/' + destUrl.replace('shopify://collections/', '');
      } else if (destUrl && destUrl.indexOf('/') === 0) {
        destUrl = window.location.origin + destUrl;
      } else if (!destUrl || destUrl === 'NA') {
        destUrl = window.location.href;
      }

      push('category_selection', {
        cta_text: cleanText,
        destination_url: destUrl
      });
    }, true);
  }

  /* ═══════════════════════════════════════════════════════════
     5. category_tab_click  (Shop by Concern & Oral Care Essentials)
     AUDIT FIX: cover both sections (not just Shop by Concern)
  ════════════════════════════════════════════════════════════ */
  function bindCategoryTab() {
    // Click-style tabs (buttons / anchors with data-ga4-tab)
    // AUDIT FIX: use capture phase (true) so the event fires even when
    // ecx-tabs or other tab JS calls stopPropagation during bubbling.
    document.addEventListener('click', function (e) {
      var tab = closest(e.target, '[data-ga4-tab]');
      if (!tab) return;
      var container = closest(tab, '[data-ga4-tab-section]');

      var rawSection = container ? attr(container, 'data-ga4-tab-section') : 'NA';
      var txtNode = document.createElement("textarea");
      txtNode.innerHTML = rawSection;
      var cleanSection = txtNode.value.trim();

      // AUDIT FIX: read attribute value directly — attr() returns 'NA' for
      // empty/bare attributes which prevented fall-through to text(tab).
      var rawTabAttr = (tab.getAttribute('data-ga4-tab') || '').trim();
      var ctaText = rawTabAttr || text(tab);

      push('category_tab_click', {
        section_name: cleanSection,
        cta_text: ctaText
      });
    }, true);

    // Select-style (mobile dropdowns)
    document.addEventListener('change', function (e) {
      var select = closest(e.target, '[data-ga4-tab-select]');
      if (!select) return;
      var container = closest(select, '[data-ga4-tab-section]');

      var rawSection = container ? attr(container, 'data-ga4-tab-section') : 'NA';
      var txtNode = document.createElement("textarea");
      txtNode.innerHTML = rawSection;
      var cleanSection = txtNode.value.trim();

      var selectedText = select.options && select.selectedIndex >= 0
        ? select.options[select.selectedIndex].text.trim()
        : select.value;

      push('category_tab_click', {
        section_name: cleanSection,
        cta_text: selectedText
      });
    }, true);
  }

  /* ═══════════════════════════════════════════════════════════
     6. cta_click  (General CTAs across all sections)
     AUDIT FIX: Must NOT fire on nav links, footer links, category items,
     cart icon clicks, or hamburger button — only real CTAs.
  ════════════════════════════════════════════════════════════ */
  function bindCtaClick() {
    document.addEventListener('click', function (e) {
      // Guard: exclude elements that have their own dedicated events
      if (closest(e.target, [
        '[data-ga4-nav-section]',
        '[data-ga4-hamburger-section]',
        '[data-ga4-footer-section]',
        '[data-ga4-category-link]',
        '[data-ga4-category-section]',
        '.image-with-text-pro',
        '[data-ga4-tab]',
        '[data-ga4-filter-form]',
        '[data-ga4-logo]',
        '[data-ga4-social-name]',
        '[data-ga4-brand-logo]',
        '[data-ga4-faq]',
        '[data-ga4-dropdown]',
        '[data-ga4-clinical]',
        '[data-ga4-pincode-form]',
        '.js-header-cart-status-btn', // cart icon
        '.js-menu-drawer-trigger'     // hamburger open button
      ].join(','))) return;

      var cta = closest(e.target, '[data-ga4-cta]');
      if (!cta) return;

      // Find section name from attribute or nearest heading
      var sectionEl = cta.hasAttribute('data-ga4-cta-section')
        ? cta
        : closest(cta, '[data-ga4-cta-section]');

      var sectionName = 'NA';
      if (sectionEl && sectionEl.getAttribute('data-ga4-cta-section')) {
        sectionName = sectionEl.getAttribute('data-ga4-cta-section');
      } else {
        // Try to get nearest section heading
        var nearestSection = closest(cta, 'section, [data-ui-component], .shopify-section');
        if (nearestSection) {
          var heading = nearestSection.querySelector('h1, h2, h3, [class*="heading"], [class*="title"]');
          if (heading) sectionName = text(heading);
        }
      }

      var rawCtaText = attr(cta, 'data-ga4-cta') || text(cta);
      var txtNode = document.createElement("textarea");
      txtNode.innerHTML = rawCtaText;
      var cleanCtaText = txtNode.value.trim();

      push('cta_click', {
        section_name: sectionName,
        cta_text: cleanCtaText,
        destination_url: cta.href || 'NA'
      });
    }, true);
  }

  /* ═══════════════════════════════════════════════════════════
     7. footer_interaction
     AUDIT FIX: section_name from data-ga4-footer-section (not "NA")
     AUDIT FIX: must NOT fire when filter is being removed
     AUDIT FIX: robust detection — check both data attributes AND
     footer container structure to ensure the event fires.
  ════════════════════════════════════════════════════════════ */
  function bindFooter() {
    document.addEventListener('click', function (e) {
      // Guard: if this is a filter removal, do NOT fire footer_interaction
      if (closest(e.target, '[data-ga4-filter-form], .js-active-filter-remove, [data-ga4-filter-remove], .js-reset-form-btn, .js-collection-product-clear-all-btn')) return;

      // Guard: if this is a social media icon, let social_media_interaction handle it
      if (closest(e.target, '[data-ga4-social-name]')) return;

      var link = closest(e.target, 'a');
      if (!link) return;

      // Strategy 1: Check for data-ga4-footer-section attribute
      var sectionEl = closest(link, '[data-ga4-footer-section]');

      // Strategy 2: If not found, check if we're inside the footer element
      if (!sectionEl) {
        var footer = closest(link, '.js-footer, footer');
        if (!footer) return;

        // We're inside the footer but no data-ga4-footer-section — find section name
        // from a nearby heading (collapsible trigger button or h6)
        var navList = closest(link, '.footer__nav');
        if (navList) {
          var collapsibleContent = closest(navList, '.collapsible-region__content, .js-collapsible-region-content');
          if (collapsibleContent) {
            var collapsibleRegion = collapsibleContent.parentElement;
            if (collapsibleRegion) {
              var trigger = collapsibleRegion.querySelector('.js-collapsible-region-trigger, button, .h6');
              if (trigger) {
                sectionEl = { _fallbackName: text(trigger) };
              }
            }
          }
        }

        // If still no section, try to find from footer column heading
        if (!sectionEl) {
          var footerCol = closest(link, '.clm, [class*="footer"]');
          if (footerCol) {
            var heading = footerCol.querySelector('.h6, h6, [class*="heading"]');
            if (heading) {
              sectionEl = { _fallbackName: text(heading) };
            }
          }
        }

        // If still nothing, it's a generic footer link
        if (!sectionEl) {
          sectionEl = { _fallbackName: 'Footer' };
        }
      }

      var rawSectionName;
      if (sectionEl._fallbackName) {
        rawSectionName = sectionEl._fallbackName;
      } else {
        rawSectionName = attr(sectionEl, 'data-ga4-footer-section') || 'Footer';
      }

      var txtNode1 = document.createElement("textarea");
      txtNode1.innerHTML = rawSectionName;
      var cleanSectionName = txtNode1.value.trim();

      var rawCtaText = text(link);
      var txtNode2 = document.createElement("textarea");
      txtNode2.innerHTML = rawCtaText;
      var cleanCtaText = txtNode2.value.trim();

      push('footer_interaction', {
        section_name: cleanSectionName,
        cta_text: cleanCtaText,
        destination_url: link.href || 'NA'
      });
    }, true);
  }


  /* ═══════════════════════════════════════════════════════════
     8. email_signup_subscription
     AUDIT FIX: section_name always "JOIN THE PERFORA FAMILY"
  ════════════════════════════════════════════════════════════ */
  function bindEmailSignup() {
    function getSectionName(form) {
      var el = form.hasAttribute('data-ga4-email-section')
        ? form
        : closest(form, '[data-ga4-email-section]');
      var rawName = (el && el.getAttribute('data-ga4-email-section')) || '';

      var txtNode = document.createElement("textarea");
      txtNode.innerHTML = rawName;
      var cleanName = txtNode.value.trim();

      if (!cleanName || cleanName.toUpperCase() === 'NA') {
        return 'JOIN THE PERFORA FAMILY';
      }
      return cleanName;
    }

    function checkFormStatus(form) {
      if (form.dataset.ga4EmailTracked) return;

      // Check for success/error elements inside the form
      var isSuccess = form.querySelector('.newsletter-form__message--success, .form-success, .js-success, [id*="-success"], .icon--success');
      var isError = form.querySelector('.newsletter-form__message--error, .form-error, .js-error, [id*="-error"], .icon--error');

      // Shopify native fallback: check URL for customer_posted=true
      if (!isSuccess && !isError) {
        var url = window.location.href;
        if (url.indexOf('customer_posted=true') !== -1) {
          var hash = window.location.hash;
          var formId = form.getAttribute('id') || '';
          if (!hash || hash === '#' + formId || hash.indexOf('Newsletter') !== -1) {
            isSuccess = true;
          }
        }
      }

      if (isSuccess || isError) {
        form.dataset.ga4EmailTracked = "true";
        push('email_signup_subscription', {
          section_name: getSectionName(form),
          selection_type: isSuccess ? 'Success' : 'Failure'
        });
      }
    }

    // 1. Check on page load for native Shopify forms that reload the page
    // Using multiple selectors to ensure we find the form even if Shopify strips the data attribute
    var forms = document.querySelectorAll('[data-ga4-email-form], .footer-newsletter-form, form[action*="/contact"]');
    forms.forEach(checkFormStatus);

    // 2. Global URL fallback check: If we have customer_posted=true but the event didn't fire yet
    if (window.location.href.indexOf('customer_posted=true') !== -1) {
      var isTracked = false;
      forms.forEach(function (f) {
        if (f.dataset.ga4EmailTracked) isTracked = true;
      });

      if (!isTracked) {
        var hash = window.location.hash;
        var targetForm = hash ? document.querySelector(hash) : null;
        if (!targetForm) targetForm = document.querySelector('.footer-newsletter-form, [data-ga4-email-form]');

        if (targetForm) {
          targetForm.dataset.ga4EmailTracked = "true";
          push('email_signup_subscription', {
            section_name: getSectionName(targetForm),
            selection_type: 'Success'
          });
        }
      }
    }

    // 3. Watch for AJAX success/failure messages
    var mo = new MutationObserver(function (mutations) {
      mutations.forEach(function (m) {
        m.addedNodes.forEach(function (node) {
          if (!node || node.nodeType !== 1) return;

          if (node.hasAttribute && node.hasAttribute('data-ga4-email-form')) {
            checkFormStatus(node);
          }
          var form = closest(node, '[data-ga4-email-form], .footer-newsletter-form');
          if (form) {
            checkFormStatus(form);
          }
        });
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  /* ═══════════════════════════════════════════════════════════
     9. social_media_interaction  (NEW — 17-Sep-2026 audit)
     Trigger: Click on social icon links with data-ga4-social-name
     AUDIT FIX: include section_name and destination_url
  ════════════════════════════════════════════════════════════ */
  function bindSocialMedia() {
    document.addEventListener('click', function (e) {
      var link = closest(e.target, '[data-ga4-social-name]');
      if (!link) return;

      // Resolve section_name from nearest footer section or fallback
      var sectionEl = closest(link, '[data-ga4-footer-section]');
      var sectionName = sectionEl ? attr(sectionEl, 'data-ga4-footer-section') : 'NA';
      if (!sectionName || sectionName === 'NA') {
        var footer = closest(link, '.js-footer, footer');
        if (footer) {
          sectionName = 'Social Media';
        } else {
          sectionName = 'NA';
        }
      }

      push('social_media_interaction', {
        section_name: sectionName,
        cta_text: attr(link, 'data-ga4-social-name'),
        destination_url: link.href || 'NA'
      });
    }, true);
  }

  /* ═══════════════════════════════════════════════════════════
     10. faq_click  (FAQ accordions on Collection & Product pages)
     AUDIT FIX: must NOT fire dropdown_interaction for FAQs
     AUDIT FIX: must NOT fire faq_click on PDP product info dropdowns
  ════════════════════════════════════════════════════════════ */
  function bindFaq() {
    document.addEventListener('click', function (e) {
      // Guard: do not fire if inside header navigation
      if (closest(e.target, '.header__nav, .js-header')) return;

      // Strategy 1: Standard <details><summary> FAQs
      var summary = closest(e.target, 'summary');
      if (summary) {
        var details = summary.closest('details');
        if (details) {
          // Guard: Ensure it's not a PDP product info dropdown
          if (details.hasAttribute('data-ga4-dropdown') || closest(details, '.product-accordion')) return;

          // Check if it's explicitly marked or inside an FAQ section container
          var isFaq = details.hasAttribute('data-ga4-faq')
            || details.classList.contains('pfq__item')
            || closest(details, '#faq, .section-faq, .product-faq, .pfq, [data-ui-component*="FAQ"]');

          if (isFaq) {
            var action = details.open ? 'collapse' : 'expand';
            var questionEl = summary.querySelector('span, p, h2, h3, h4') || summary;
            push('faq_click', {
              question_title: text(questionEl).replace(/[\r\n]+/g, ' ').trim(),
              action: action
            });
            return;
          }
        }
      }

      // Strategy 2: Product Page FAQs (.toggle-faq-wraper)
      var faqHeading = closest(e.target, '.faqList__item-heading');
      if (faqHeading) {
        var wrapper = closest(faqHeading, '.toggle-faq-wraper');
        if (wrapper) {
          var titleEl = wrapper.querySelector('.faqList__item-title');
          if (titleEl) {
            var action = wrapper.classList.contains('active') ? 'collapse' : 'expand';
            push('faq_click', {
              question_title: text(titleEl).replace(/[\r\n]+/g, ' ').trim(),
              action: action
            });
            return;
          }
        }
      }

      // Strategy 3: FAQ Navigator (.fn-question)
      var fnQuestion = closest(e.target, '.fn-question');
      if (fnQuestion) {
        // aria-expanded reflects the state before toggle in capture phase? Actually, 
        // the native script might toggle it on click. Using capture phase, we read the current state.
        var isExpanded = fnQuestion.getAttribute('aria-expanded') === 'true';
        var action = isExpanded ? 'collapse' : 'expand';
        var titleEl = fnQuestion.querySelector('.fn-question__text') || fnQuestion;

        push('faq_click', {
          question_title: text(titleEl).replace(/[\r\n]+/g, ' ').trim(),
          action: action
        });
        return;
      }
    }, true);
  }

  /* ═══════════════════════════════════════════════════════════
     11. dropdown_interaction  (PDP "How To Use", "Benefits" etc.)
     AUDIT FIX: must NOT fire faq_click for these accordions
  ════════════════════════════════════════════════════════════ */
  function bindDropdown() {
    document.addEventListener('click', function (e) {
      var trigger = closest(e.target, '.js-accordion-trigger');
      if (!trigger) return;

      // Guard: Do not fire on FAQs
      if (closest(trigger, '.pfq__item, [data-ga4-faq]')) return;

      var isExpanded = trigger.getAttribute('aria-expanded') === 'true';
      var action = isExpanded ? 'collapse' : 'expand';

      var prodName = productName(trigger);

      var ctaText = 'NA';
      var titleSpan = trigger.querySelector('.h5, .h6, .ta-left, .accordion__title');
      if (titleSpan) {
        ctaText = text(titleSpan);
      } else {
        // Fallback: grab all text but ignore the +/- toggle icons
        var clone = trigger.cloneNode(true);
        var toggle = clone.querySelector('.accordion__toggle, .icon');
        if (toggle) toggle.parentNode.removeChild(toggle);
        ctaText = text(clone);
      }
      ctaText = ctaText.replace(/[\r\n]+/g, ' ').trim() || 'NA';

      push('dropdown_interaction', {
        product_name: prodName,
        cta_text: ctaText,
        action: action
      });
    }, true);
  }

  /* ═══════════════════════════════════════════════════════════
     12. pack_size_select
     AUDIT FIX: must trigger on Homepage & Collection Page cards
     (keep existing PDP implementation, extend to other pages)
  ════════════════════════════════════════════════════════════ */
  function bindPackSize() {
    function getProductName(el) {
      return productName(el, 'data-ga4-pack-product');
    }

    // GA4 FIX (Remaining changes 11-2026): section_name was "NA" on the
    // homepage and collection page. Schema: section name of the card's
    // section ("Shop by Concern", "Oral Care Essentials"), the collection name
    // on a collection page, "NA" for the PDP's own pack picker.
    function getSectionName(el) {
      var explicitEl = closest(el, '[data-ga4-pack-section], [data-ga4-section]');
      var explicit = explicitEl && cleanSectionName(explicitEl.getAttribute('data-ga4-pack-section') || explicitEl.getAttribute('data-ga4-section'));
      if (explicit) return explicit;
      if (pageType() === 'collection_page') return pageCollectionName();
      var list = closest(el, '[data-ga4-list]');
      if (!list) return 'NA'; // PDP main product picker
      // "Shop by Concern - Yellow Teeth" -> "Shop by Concern"
      var listName = cleanSectionName(list.getAttribute('data-ga4-list-name'));
      if (listName) return listName.split(' - ')[0].trim();
      var sec = closest(el, '.shopify-section');
      var labelled = sec && sec.querySelector('[data-ga4-tab-section], [data-ga4-cta-section], [data-ga4-category-section]');
      var label = labelled && cleanSectionName(labelled.getAttribute('data-ga4-tab-section') || labelled.getAttribute('data-ga4-cta-section') || labelled.getAttribute('data-ga4-category-section'));
      if (label) return label;
      var heading = sec && sec.querySelector('h2, h3');
      return firstReal(heading && cleanSectionName(heading.textContent));
    }

    var lastPackTime = 0;
    var lastPackVal = '';

    // Button/label clicks (pack pills)
    document.addEventListener('click', function (e) {
      var btn = closest(e.target, '[data-ga4-pack-size]');
      if (!btn) return;

      var appliedVal = attr(btn, 'data-ga4-pack-size') || text(btn);
      var now = Date.now();
      if (now - lastPackTime < 100 && lastPackVal === appliedVal) {
        return;
      }
      lastPackTime = now;
      lastPackVal = appliedVal;

      push('pack_size_select', {
        section_name: getSectionName(btn),
        product_name: getProductName(btn),
        applied_value: appliedVal
      });
    }, true);

    // Select dropdown (variant select)
    document.addEventListener('change', function (e) {
      var select = closest(e.target, '[data-ga4-pack-select]');
      if (!select) return;

      var sectionName = getSectionName(select);
      var selectedText = select.options && select.selectedIndex >= 0
        ? select.options[select.selectedIndex].text.trim()
        : select.value;

      push('pack_size_select', {
        section_name: sectionName,
        product_name: getProductName(select),
        applied_value: selectedText
      });
    }, true);
  }

  /* ═══════════════════════════════════════════════════════════
     13. view_clinical_reports_click
     AUDIT FIX: works on both d-web and m-web
  ════════════════════════════════════════════════════════════ */
  function bindClinicalReports() {
    document.addEventListener('click', function (e) {
      var cta = closest(e.target, '[data-ga4-clinical], .view-clinical-text, .view-clinical-text a, .view-clinical-btn, .clinical-reports-btn, #purple-serum-clinical-modal-btn');
      if (!cta) return;
      // GA4 FIX (Remaining changes 11-2026): attr() returned the truthy 'NA'
      // for the m-web CTA (no data-ga4-clinical-product), so the PDP product
      // name was never reached.
      push('view_clinical_reports_click', {
        product_name: productName(cta, 'data-ga4-clinical-product')
      });
    }, true);
  }

  /* ═══════════════════════════════════════════════════════════
     14. filter_applied / filter_removed / sort_applied
     AUDIT FIX: must NOT also fire faq_click, cta_click, footer_interaction
     — achieved by NOT delegating through those selectors from filter events.
  ════════════════════════════════════════════════════════════ */
  function getFilterGroupLabel(inp) {
    if (!inp) return 'NA';

    // 0. Explicit attribute on the input or its parent container
    var explicit = inp.getAttribute('data-ga4-filter-group') || inp.getAttribute('data-filter-group');
    if (explicit) return explicit;
    var containerWithGroup = closest(inp, '[data-ga4-filter-group], [data-filter-group]');
    if (containerWithGroup) {
      var g = containerWithGroup.getAttribute('data-ga4-filter-group') || containerWithGroup.getAttribute('data-filter-group');
      if (g) return g;
    }

    // 1. SearchTap query param name pattern: e.g. f.Product Type -> "Product Type"
    var name = inp.name || '';
    if (name.indexOf('f.') === 0) {
      return name.replace(/^f\./, '').trim();
    }

    // 2. SearchTap filters / facets (e.g. on /pages/searchtap-search)
    var stBlock = closest(inp, '.st-filter-block, .st-facet, .st-filter-group, [class*="filter-group"], [class*="filter-block"], .st-filter-section, .st-facet-wrapper');
    if (stBlock && !stBlock.matches('#st-filter-sidebar, .st-search-container')) {
      var stTitle = stBlock.querySelector('.st-filter-title, .st-facet-title, [class*="filter-title"], [class*="facet-title"], h3, h4, h5, .st-title');
      if (stTitle) {
        var stText = text(stTitle).trim();
        if (stText && stText.toLowerCase() !== 'filter' && stText.toLowerCase() !== 'filters' && stText.toLowerCase() !== 'clear all') {
          return stText;
        }
      }
    }
    var cur = inp.parentElement;
    while (cur && cur !== document.body && !cur.matches('.st-search-container, #st-filter-sidebar, body')) {
      var heading = cur.querySelector('.st-filter-title, .st-facet-title');
      if (heading) {
        var hText = text(heading).trim();
        if (hText && hText.toLowerCase() !== 'filter' && hText.toLowerCase() !== 'clear all') {
          return hText;
        }
      }
      cur = cur.parentElement;
    }

    // 3. Standard Shopify <details>
    var detailsEl = closest(inp, 'details');
    if (detailsEl) {
      var summaryEl = detailsEl.querySelector('summary');
      if (summaryEl) {
        var clone = summaryEl.cloneNode(true);
        Array.prototype.forEach.call(clone.querySelectorAll('svg, button, .accordion__toggle, [class*="icon"], [class*="arrow"]'), function (x) {
          x.remove();
        });
        var rawText = text(clone);
        var txtNode = document.createElement("textarea");
        txtNode.innerHTML = rawText;
        var cleanText = txtNode.value.split('\n')[0].replace(/[\r\n\t]+/g, ' ').trim();
        if (cleanText) return cleanText;
      }
    }

    // 4. Tag / generic fallback
    if (name.indexOf('filter.p.tag') !== -1 || name === 'tag') {
      return 'More filters';
    }
    var nameParts = name.split('.');
    var lastPart = nameParts[nameParts.length - 1] || name || 'filter';
    if (lastPart.toLowerCase() === 'tag') {
      return 'More filters';
    }
    return lastPart;
  }

  function buildFilterPayload(form, changedInput) {
    var isSearch = pageType() === 'search_page';
    var formEl = form || (changedInput && closest(changedInput, '[data-ga4-filter-form], .filter-form, #st-filter-sidebar, .st-search-container')) || document.querySelector('[data-ga4-filter-form]');
    // GA4 FIX (Remaining changes 11-2026): `form` is often the filter group's
    // <details>, which has no collection name -- the old h1 fallback then
    // picked up an app section heading ("REAL PEOPLE, REAL RESULTS").
    var collectionName = isSearch ? 'NA' : firstReal(realVal(attr(formEl, 'data-ga4-collection-name')), pageCollectionName());

    // When a single checkbox/radio is clicked
    if (changedInput && (changedInput.type === 'checkbox' || changedInput.type === 'radio')) {
      var key = getFilterGroupLabel(changedInput);
      var label = '';
      if (changedInput.dataset && changedInput.dataset.label) {
        label = changedInput.dataset.label;
      } else if (changedInput.getAttribute('aria-label')) {
        label = changedInput.getAttribute('aria-label');
      } else {
        var lblEl = closest(changedInput, 'label') || (changedInput.id ? document.querySelector('label[for="' + changedInput.id + '"]') : null);
        if (lblEl) {
          var cloneLbl = lblEl.cloneNode(true);
          Array.prototype.forEach.call(cloneLbl.querySelectorAll('input, svg, [class*="count"], span.count'), function (n) { n.remove(); });
          label = text(cloneLbl).trim();
        }
        if (!label) {
          label = changedInput.value || 'NA';
        }
      }
      var cleanLabel = (label || '').replace(/\s*\([0-9]+\)\s*$/, '').trim();

      // On search page, section_name is the filter group name (e.g. "Product Type")
      var secName = isSearch ? (key !== 'NA' ? key : 'Product Type') : (collectionName !== 'NA' ? collectionName : key);

      return {
        section_name: secName || 'NA',
        filter_type: key || 'NA',
        filter_value: cleanLabel || 'NA'
      };
    }

    // Price input interaction
    if (changedInput && (changedInput.name || '').indexOf('price') !== -1) {
      var minEl = formEl && formEl.querySelector('input[name*="price"][name*="gte"], .js-price-gte');
      var maxEl = formEl && formEl.querySelector('input[name*="price"][name*="lte"], .js-price-lte');
      var pVal = (minEl ? minEl.value : '0') + '-' + (maxEl ? maxEl.value : 'NA');
      var secName = isSearch ? 'Price' : (collectionName !== 'NA' ? collectionName : 'Price');
      return {
        section_name: secName,
        filter_type: 'Price',
        filter_value: pVal
      };
    }

    // Fallback: all checked inputs in container
    var inputs = formEl ? formEl.querySelectorAll('input[type="checkbox"]:checked, input[type="radio"]:checked') : [];
    var typeMap = {};

    Array.prototype.forEach.call(inputs, function (inp) {
      var k = getFilterGroupLabel(inp);
      var lbl = inp.dataset && inp.dataset.label ? inp.dataset.label : (inp.getAttribute('aria-label') || inp.value);
      var cleanLbl = (lbl || '').replace(/\s*\([0-9]+\)\s*$/, '').trim();
      if (!typeMap[k]) typeMap[k] = [];
      typeMap[k].push(cleanLbl);
    });

    var filterTypes = Object.keys(typeMap).join('|');
    var filterValues = Object.keys(typeMap).map(function (k) { return typeMap[k].join('|'); }).join('|');

    var primaryKey = Object.keys(typeMap)[0] || 'NA';
    var secName = isSearch ? (primaryKey !== 'NA' ? primaryKey : 'Product Type') : (collectionName !== 'NA' ? collectionName : 'NA');

    return {
      section_name: secName || 'NA',
      filter_type: filterTypes || 'NA',
      filter_value: filterValues || 'NA'
    };
  }

  function bindFilterSort() {
    // 1. Filter checkbox / radio change
    document.addEventListener('change', function (e) {
      var target = e.target;
      var isCheckbox = target.type === 'checkbox' || target.type === 'radio';
      var isPriceInput = (target.name || '').indexOf('price') !== -1 || (target.className && target.className.indexOf('price') !== -1);

      if (!isCheckbox && !isPriceInput) return;

      var filterContainer = closest(target, '[data-ga4-filter-form], .filter-form, #st-filter-sidebar, .st-search-container, .st-filter-block, [class*="st-filter"], details');
      if (!filterContainer && !closest(target, 'details.filter-form__details, details')) return;

      if (isCheckbox) {
        if (target.checked) {
          push('filter_applied', buildFilterPayload(filterContainer, target));
        } else {
          // When removed, track the EXACT filter that was removed
          var label = target.dataset && target.dataset.label ? target.dataset.label : (target.getAttribute('aria-label') || target.value);
          var cleanLabel = (label || '').replace(/\s*\([0-9]+\)\s*$/, '').trim();
          var key = getFilterGroupLabel(target);
          var isSearch = pageType() === 'search_page';
          var formEl = filterContainer || document.querySelector('[data-ga4-filter-form]');
          var collectionName = isSearch ? 'NA' : firstReal(realVal(attr(formEl, 'data-ga4-collection-name')), pageCollectionName());
          var secName = isSearch ? (key !== 'NA' ? key : 'Product Type') : (collectionName !== 'NA' ? collectionName : key);

          push('filter_removed', {
            section_name: secName,
            filter_type: key,
            filter_value: cleanLabel,
            cta_text: cleanLabel
          });
        }
      } else if (isPriceInput) {
        clearTimeout(filterContainer && filterContainer._priceTimer);
        var timer = setTimeout(function () {
          push('filter_applied', buildFilterPayload(filterContainer, target));
        }, 700);
        if (filterContainer) filterContainer._priceTimer = timer;
      }
    });

    // 2. Filter removal via Tags (Clear Individual) or Clear All button
    document.addEventListener('click', function (e) {
      var resetBtn = closest(e.target, '.js-reset-form-btn, .js-collection-product-clear-all-btn, [class*="st-clear"], [class*="st-bus-item"], #st-clear-all');
      if (!resetBtn) return;

      var isClearAll = resetBtn.classList.contains('btn-link') ||
        resetBtn.classList.contains('js-collection-product-clear-all-btn') ||
        (resetBtn.id && resetBtn.id.indexOf('clear') !== -1) ||
        /clear\s*all/i.test(text(resetBtn));

      var isSearch = pageType() === 'search_page';
      var form = document.querySelector('[data-ga4-filter-form]');
      var collectionName = form ? attr(form, 'data-ga4-collection-name') : 'NA';
      var secName = isSearch ? 'Product Type' : (collectionName !== 'NA' ? collectionName : 'NA');

      if (isClearAll) {
        push('filter_removed', {
          section_name: secName,
          filter_type: 'NA',
          filter_value: 'Clear all',
          cta_text: 'Clear all'
        });
      } else {
        var ctaTxt = text(resetBtn).replace(/[\r\n]+/g, ' ').trim() || 'NA';
        push('filter_removed', {
          section_name: secName,
          filter_type: attr(resetBtn, 'data-ga4-filter-type') || 'NA',
          filter_value: attr(resetBtn, 'data-ga4-filter-value') || ctaTxt,
          cta_text: ctaTxt
        });
      }
    }, true);

    // 3. Sort select change
    document.addEventListener('change', function (e) {
      var select = closest(e.target, '[data-ga4-sort-select], select[name="sort_by"], .js-collection-product-sort-by-field-select, #st-sort select, .st-sorting-select');
      if (!select) return;

      var selectedText = select.options && select.selectedIndex >= 0
        ? select.options[select.selectedIndex].text.trim()
        : select.value;

      var isSearch = pageType() === 'search_page';
      var formEl = document.querySelector('[data-ga4-collection-name]');
      var collectionName = formEl ? attr(formEl, 'data-ga4-collection-name') : 'NA';
      var secName = isSearch ? 'Product Type' : (collectionName !== 'NA' ? collectionName : 'NA');

      push('sort_applied', {
        section_name: secName,
        applied_value: selectedText || select.value
      });
    });

    // Active filter tag removal (individual pill "x" clicks)
    document.addEventListener('click', function (e) {
      var removeTag = closest(e.target, '.js-active-filter-remove, [data-ga4-filter-remove]');
      if (!removeTag) return;
      e.stopPropagation();
      var labelEl = removeTag.querySelector('span') || removeTag;
      var isSearch = pageType() === 'search_page';
      var form = document.querySelector('[data-ga4-filter-form]');
      var collectionName = form ? attr(form, 'data-ga4-collection-name') : 'NA';
      var secName = isSearch ? 'Product Type' : (collectionName !== 'NA' ? collectionName : 'NA');

      push('filter_removed', {
        section_name: secName,
        filter_type: attr(removeTag, 'data-filter-type') || 'NA',
        filter_value: text(labelEl)
      });
    });

    // "Clear All" filters button
    document.addEventListener('click', function (e) {
      var clearAll = closest(e.target, '[data-ga4-filter-clear-all], .js-clear-all-filters, .filter-clear-all');
      if (!clearAll) return;
      var isSearch = pageType() === 'search_page';
      var form = document.querySelector('[data-ga4-filter-form]');
      var collectionName = form ? attr(form, 'data-ga4-collection-name') : 'NA';
      var secName = isSearch ? 'Product Type' : (collectionName !== 'NA' ? collectionName : 'NA');

      push('filter_removed', {
        section_name: secName,
        filter_type: 'NA',
        filter_value: 'Clear All'
      });
    }, true);
  }

  /* ═══════════════════════════════════════════════════════════
     15. select_collection_category  (Collection page category pills)
  ════════════════════════════════════════════════════════════ */
  /* ═══════════════════════════════════════════════════════════
     15b. Collection page "discovery" bar (sections/perfora-discovery +
          assets/pf-discovery.js on the live theme)
     GA4 FIX (Remaining changes 11-2026): the collection page's category
     tiles, filter drawer and sort now live in this client-side widget, which
     the handlers above never saw -- so select_collection_category,
     filter_applied, filter_removed and sort_applied did not fire there.
       - category tile selected        -> select_collection_category
       - "Apply" in the filter drawer  -> filter_applied (newly added filters)
                                          filter_removed (unticked filters)
                                          sort_applied   (sort changed)
       - "Clear all" / "Start over" / "Back" with filters applied -> filter_removed
     Choices are only staged until Apply, so the drawer state is compared with
     the applied state (the widget keeps it in the URL: ?f=…&sort_by=…).
     Our capture-phase listener runs before the widget's own click handler.
  ════════════════════════════════════════════════════════════ */
  function bindDiscoveryFilters() {
    var clearAllReported = false;

    function appliedState() {
      var p = new URLSearchParams(window.location.search);
      return {
        f: (p.get('f') || '').split(',').filter(Boolean),
        sort: p.get('sort_by') || 'manual'
      };
    }

    function stagedTokens(root) {
      return Array.prototype.map.call(root.querySelectorAll('[data-pf-f]:checked'), function (i) {
        return i.getAttribute('data-pf-f');
      });
    }

    function optionLabel(input) {
      var lab = closest(input, 'label');
      var span = lab && lab.querySelector('span:not(.pf-box)');
      return firstReal(span && text(span), input && input.getAttribute('data-pf-f'));
    }

    function tokenLabel(root, token) {
      var input = root.querySelector('[data-pf-f="' + token + '"]');
      return input ? optionLabel(input) : token;
    }

    // "k:breath" -> rail item with data-pf-prefix="k" -> "Concern"
    function groupLabel(root, token) {
      var tab = root.querySelector('[data-pf-prefix="' + token.charAt(0) + '"]');
      if (!tab) return 'NA';
      var clone = tab.cloneNode(true);
      Array.prototype.forEach.call(clone.querySelectorAll('i'), function (n) { n.remove(); });
      return firstReal(text(clone));
    }

    // One filter_type per filter_value, pipe-separated without spaces.
    function payload(root, tokens, withCta) {
      var types = [], values = [];
      tokens.forEach(function (t) {
        types.push(groupLabel(root, t));
        values.push(tokenLabel(root, t));
      });
      var p = {
        section_name: pageCollectionName(),
        filter_type: types.join('|') || 'NA',
        filter_value: values.join('|') || 'NA'
      };
      if (withCta) p.cta_text = withCta === true ? p.filter_value : withCta;
      return p;
    }

    document.addEventListener('click', function (e) {
      var root = closest(e.target, '[data-pf-disc]');
      if (!root) return;
      var btn = closest(e.target, '[data-pf-cat], [data-pf-apply], [data-pf-clearall], [data-pf-back], [data-pf-reset]');
      if (!btn || btn.disabled) return;
      var applied = appliedState();

      if (btn.hasAttribute('data-pf-cat')) {
        if (btn.getAttribute('aria-pressed') === 'true') return; // de-selecting
        push('select_collection_category', {
          collection_name: pageCollectionName(),
          cta_text: firstReal(text(btn.querySelector('b')), text(btn))
        });
        return;
      }

      if (btn.hasAttribute('data-pf-apply')) {
        var staged = stagedTokens(root);
        var added = staged.filter(function (t) { return applied.f.indexOf(t) === -1; });
        var removed = applied.f.filter(function (t) { return staged.indexOf(t) === -1; });
        if (added.length) push('filter_applied', payload(root, added));
        if (removed.length && !clearAllReported) push('filter_removed', payload(root, removed, true));
        var sortInput = root.querySelector('[data-pf-s]:checked');
        var stagedSort = sortInput ? sortInput.getAttribute('data-pf-s') : applied.sort;
        if (stagedSort !== applied.sort) {
          push('sort_applied', {
            section_name: pageCollectionName(),
            applied_value: optionLabel(sortInput)
          });
        }
        clearAllReported = false;
        return;
      }

      if (!applied.f.length) return; // nothing applied -> nothing removed

      if (btn.hasAttribute('data-pf-clearall') || btn.hasAttribute('data-pf-reset')) {
        push('filter_removed', {
          section_name: pageCollectionName(),
          filter_type: 'NA',
          filter_value: 'Clear all',
          cta_text: btn.hasAttribute('data-pf-reset') ? 'Start over' : 'Clear all'
        });
        // "Clear all" only stages; don't report the same removal again on Apply.
        clearAllReported = btn.hasAttribute('data-pf-clearall');
        return;
      }

      if (btn.hasAttribute('data-pf-back')) {
        push('filter_removed', payload(root, applied.f, 'Back'));
      }
    }, true);
  }

  function bindCollectionCategory() {
    document.addEventListener('click', function (e) {
      var pill = closest(e.target, '[data-ga4-collection-cat]');
      if (!pill) return;
      var container = closest(pill, '[data-ga4-collection-name]');
      push('select_collection_category', {
        collection_name: container ? attr(container, 'data-ga4-collection-name') : 'NA',
        cta_text: attr(pill, 'data-ga4-collection-cat') || text(pill)
      });
    }, true);
  }

  /* ═══════════════════════════════════════════════════════════
     16. search_interaction
     Handles: SearchTap (POPULAR CHOICES, RECOMMENDED FOR YOU, autocomplete suggestions),
              native search, manual search submit, Enter key, and search button clicks.
     Schema:
       event: 'search_interaction'
       page_type: 'home_page' | 'collection_page' | 'product_page' | 'others' etc.
       platform: 'd-web' | 'm-web'
       section_name: 'POPULAR CHOICES' | 'RECOMMENDED FOR YOU' | 'NA' | etc.
       selection_type: 'Suggested' | 'Manual'
       cta_text: string
       user_id_event: string | undefined
       user_type: 'logged_in' | 'guest'
       search_term: string
  ════════════════════════════════════════════════════════════ */
  function bindSearch() {
    var lastSearchTerm = '';
    var lastSearchTime = 0;
    var lastSuggestedTerm = '';
    var lastSuggestedTime = 0;

    function pushManual(term) {
      var trimmed = (term || '').trim();
      var now = Date.now();
      if (trimmed === lastSearchTerm && (now - lastSearchTime) < 800) return;
      lastSearchTerm = trimmed;
      lastSearchTime = now;

      push('search_interaction', {
        section_name: 'NA',
        selection_type: 'Manual',
        search_term: trimmed || 'NA',
        cta_text: 'NA'
      });
    }

    function pushSuggested(secName, term, cta) {
      var trimmed = (term || '').trim();
      var now = Date.now();
      if (trimmed === lastSuggestedTerm && (now - lastSuggestedTime) < 600) return;
      lastSuggestedTerm = trimmed;
      lastSuggestedTime = now;

      push('search_interaction', {
        section_name: secName || 'Suggested',
        selection_type: 'Suggested',
        search_term: trimmed || 'NA',
        cta_text: (cta || trimmed || 'NA').trim()
      });
    }

    function cleanHeading(el) {
      if (!el) return 'NA';
      var raw = (el.textContent || el.innerText || '').replace(/[\r\n\t]+/g, ' ').trim();
      var cleaned = raw.replace(/^[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\s\-_•|→←↑↓]+/u, '').trim();
      var upper = cleaned.toUpperCase();
      if (upper.indexOf('POPULAR') !== -1) return 'POPULAR CHOICES';
      if (upper.indexOf('RECOMMENDED') !== -1) return 'RECOMMENDED FOR YOU';
      if (upper.indexOf('RECENT') !== -1) return 'RECENT SEARCHES';
      if (upper.indexOf('TRENDING') !== -1) return 'TRENDING SEARCHES';
      if (upper.indexOf('PRODUCT') !== -1) return 'PRODUCTS';
      if (upper.indexOf('COLLECTION') !== -1) return 'COLLECTIONS';
      if (upper.indexOf('SUGGEST') !== -1) return 'SUGGESTIONS';
      return cleaned || 'NA';
    }

    function findSection(el, container) {
      var explicit = closest(el, '[data-ga4-search-section], [data-ga4-list-name]');
      if (explicit) {
        var v = attr(explicit, 'data-ga4-search-section') || attr(explicit, 'data-ga4-list-name');
        if (v && v !== 'NA') return v;
      }

      var cur = el;
      while (cur && cur !== container && cur !== document.body) {
        var h = cur.querySelector && cur.querySelector('h1, h2, h3, h4, h5, h6, .st-title, .st-header, .st-heading, [class*="section-title"], [class*="header-title"]');
        if (h && !h.contains(el)) {
          var hName = cleanHeading(h);
          if (hName !== 'NA') return hName;
        }

        var prev = cur.previousElementSibling;
        while (prev) {
          if (prev.matches && prev.matches('h1, h2, h3, h4, h5, h6, .st-title, .st-header, .st-heading, [class*="section-title"], [class*="header-title"]')) {
            var sName = cleanHeading(prev);
            if (sName !== 'NA') return sName;
          }
          var subH = prev.querySelector && prev.querySelector('h1, h2, h3, h4, h5, h6, .st-title, .st-header, .st-heading, [class*="section-title"], [class*="header-title"]');
          if (subH) {
            var subName = cleanHeading(subH);
            if (subName !== 'NA') return subName;
          }
          prev = prev.previousElementSibling;
        }

        cur = cur.parentElement;
      }

      return 'NA';
    }

    function cleanTerm(str) {
      if (!str) return 'NA';
      return str.replace(/[→←↑↓]/g, '')
                .replace(/^[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\s\-_•|]+/u, '')
                .replace(/\s+/g, ' ')
                .trim() || 'NA';
    }

    function getSearchInput(root) {
      if (root && root.querySelector) {
        var inp = root.querySelector('input[type="search"], input[name="q"], .st-search-input, [data-ga4-search-input], input');
        if (inp) return inp;
      }
      return document.querySelector('#st-search, .st-search-input, [data-ga4-search-input], form[action*="/search"] input[name="q"]');
    }

    // 1. Click Listener (capture phase)
    document.addEventListener('click', function (e) {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      // ── A. Explicit data-ga4-search-result
      var explicitResult = closest(e.target, '[data-ga4-search-result]');
      if (explicitResult) {
        var ctnr = closest(explicitResult, '[data-ga4-search-section]');
        var t = attr(explicitResult, 'data-ga4-search-result') || text(explicitResult);
        pushSuggested(ctnr ? attr(ctnr, 'data-ga4-search-section') : 'Suggested', t, t);
        return;
      }

      // ── B. SearchTap Containers (#st-autocomplete-container, .st-search-root, .st-autocomplete-container, etc.)
      var stRoot = closest(e.target, '#st-autocomplete-container, .st-search-root, .st-autocomplete-container, .st-mobile-search-container, #st-search-container, #st-before-search, #st-after-search');
      if (stRoot) {
        // Ignore back arrow / close buttons / clear buttons
        if (closest(e.target, '.st-back, .st-back-arrow, [class*="back-arrow"], [class*="close-btn"], [class*="modal-close"], .st-clear, [class*="clear-btn"], .st-autocomplete-close-btn')) {
          return;
        }

        // Check if user clicked the search magnifier / submit button inside SearchTap
        var searchBtn = closest(e.target, '.st-search-btn, .st-search-icon, [class*="search-icon"], [class*="magnifier"], button[type="submit"]');
        if (searchBtn && !searchBtn.classList.contains('st-autocomplete-open-btn')) {
          var inp = getSearchInput(stRoot);
          if (inp && inp.value.trim()) {
            pushManual(inp.value.trim());
            return;
          }
        }

        // B1. Product Card in SearchTap (e.g. RECOMMENDED FOR YOU)
        var stCard = closest(e.target, '.st-product-card, [data-st-product-id], [data-st-product-name], .st-outer-box');
        if (stCard) {
          var prodName = attr(stCard, 'data-st-product-name') || attr(stCard, 'data-ga4-item-name');
          if (!prodName || prodName === 'NA') {
            var titleEl = stCard.querySelector('.st-name, .product-title, [class*="product-name"], [class*="title"], h3, h4, a');
            if (titleEl) prodName = text(titleEl);
          }
          if (!prodName || prodName === 'NA') {
            prodName = text(stCard);
          }
          prodName = cleanTerm(prodName);

          var sName = findSection(stCard, stRoot);
          if (sName === 'NA') {
            sName = closest(stCard, '#st-before-search, .st-recommended-cards, #st-product-wrapper') ? 'RECOMMENDED FOR YOU' : 'RECOMMENDED FOR YOU';
          }
          pushSuggested(sName, prodName, prodName);
          return;
        }

        // B2. Popular Choice pill / button / link / query suggestion
        var pill = closest(e.target, 'a, button, li, [class*="popular"], [class*="tag"], [class*="pill"], [class*="choice"], [class*="query"], [class*="item"]') ||
                   (closest(e.target, '#st-before-search') ? closest(e.target, '#st-before-search > div > div, #st-before-search div') : null);
        if (pill && pill !== stRoot && !pill.contains(stRoot)) {
          var pillText = cleanTerm(text(pill));
          if (pillText && pillText !== 'NA') {
            var pSecName = findSection(pill, stRoot);
            if (pSecName === 'NA' && closest(pill, '#st-before-search')) {
              pSecName = 'POPULAR CHOICES';
            }
            pushSuggested(pSecName !== 'NA' ? pSecName : 'POPULAR CHOICES', pillText, pillText);
            return;
          }
        }
      }

      // ── C. Native predictive search (ecx-predictive-srch, [data-ga4-search-form])
      var link = closest(e.target, 'a');
      var searchApp = closest(e.target, 'ecx-predictive-srch, [data-ga4-search-form]');
      if (link && searchApp) {
        if (link.classList.contains('js-predictive-search-close-trigger')) return;

        // View all / manual link
        if (link.classList.contains('btn-link') || (link.getAttribute('href') && link.getAttribute('href').indexOf('/search') === 0)) {
          var inputEl = getSearchInput(searchApp);
          pushManual(inputEl ? inputEl.value.trim() : 'NA');
          return;
        }

        var itemWrapper = closest(e.target, '[data-ga4-item-name]');
        var searchTerm = itemWrapper ? attr(itemWrapper, 'data-ga4-item-name') : text(link);
        var listWrapper = closest(e.target, '[data-ga4-list-name]');
        var sec = listWrapper ? attr(listWrapper, 'data-ga4-list-name') : 'NA';

        if (sec === 'NA') {
          var headingContainer = closest(link, '.search__result--collections, .search__result--articles, .search__result--page');
          if (headingContainer) {
            var h2 = headingContainer.querySelector('h2');
            if (h2) sec = text(h2).replace(/\([0-9]+\)/g, '').trim();
          } else {
            sec = 'Suggested';
          }
        }

        searchTerm = cleanTerm(searchTerm);
        if (searchTerm && searchTerm !== 'NA') {
          pushSuggested(sec, searchTerm, searchTerm);
        }
      }
    }, true);

    // 2. Manual search: form submit
    document.addEventListener('submit', function (e) {
      var form = closest(e.target, '[data-ga4-search-form], form[action*="/search"]');
      if (!form) return;
      var input = getSearchInput(form);
      pushManual(input ? input.value.trim() : 'NA');
    }, true);

    // 3. Enter key on search input (Desktop + Mobile SearchTap + Theme inputs)
    document.addEventListener('keyup', function (e) {
      if (e.key !== 'Enter') return;
      var input = closest(e.target, '#st-search, .st-search-input, .st-search-root input, #st-autocomplete-container input, .st-mobile-search-container input, [data-ga4-search-input], [data-ga4-search-form] input, form[action*="/search"] input[name="q"], input[type="search"]');
      if (!input) return;
      pushManual(input.value.trim());
    }, true);
  }

  /* ═══════════════════════════════════════════════════════════
     17. scroll_depth
     AUDIT FIX: scroll_depth must be an INTEGER, not a string
  ════════════════════════════════════════════════════════════ */
  function bindScrollDepth() {
    var milestones = [25, 50, 75, 90];
    var fired = {};

    function getScrollPercent() {
      var scrollTop = window.pageYOffset || document.documentElement.scrollTop || 0;
      var docHeight = Math.max(
        document.body.scrollHeight,
        document.documentElement.scrollHeight,
        document.body.offsetHeight,
        document.documentElement.offsetHeight
      ) - window.innerHeight;
      if (docHeight <= 0) return 0;
      return Math.min(100, Math.round((scrollTop / docHeight) * 100));
    }

    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        var pct = getScrollPercent();
        milestones.forEach(function (m) {
          if (!fired[m] && pct >= m) {
            fired[m] = true;
            push('scroll_depth', {
              scroll_depth: parseInt(m, 10)
            });
          }
        });
        ticking = false;
      });
    }, { passive: true });
  }

  /* ═══════════════════════════════════════════════════════════
     18. pincode_interaction
     Trigger: user submits pincode check form
  ════════════════════════════════════════════════════════════ */
  function bindPincode() {
    // 1. Listen for the new exact custom event dispatched from snippets/pincodevalidator.liquid
    document.addEventListener('ga4_pincode_result', function (e) {
      var prodName = (window.PerforaGA4 && window.PerforaGA4.product && window.PerforaGA4.product.item_name) ||
        text(document.querySelector('h1.product__title, .product-title, h1')) ||
        'NA';

      push('pincode_interaction', {
        product_name: prodName,
        deliverable_type: e.detail.deliverable_type || 'NA',
        deliverable: e.detail.deliverable || 'False'
      });
    });

    // 2. Original fallback listeners for any other pincode modules
    document.addEventListener('click', function (e) {
      var btn = closest(e.target, '[data-ga4-pincode-form], .js-pincode-check-btn, .pincode-check-submit');
      if (!btn) return;

      // Ignore clicks from the custom validator snippet because it dispatches a precise event now
      if (closest(btn, '.pincodevalidator-wrap')) return;

      var prodName = attr(btn, 'data-ga4-pincode-product') ||
        (window.PerforaGA4 && window.PerforaGA4.product && window.PerforaGA4.product.item_name) ||
        text(document.querySelector('h1.product__title, .product-title, h1')) ||
        'NA';

      // Determine deliverability from response message (if visible)
      var resultEl = document.querySelector('.js-pincode-result, .pincode-result, [class*="pincode-message"]');
      var deliverable = 'NA';
      var deliverableType = 'NA';
      if (resultEl) {
        var resultText = text(resultEl).toLowerCase();
        deliverable = (resultText.indexOf('deliverable') !== -1 || resultText.indexOf('available') !== -1) ? 'True' : 'False';
        deliverableType = (resultText.indexOf('free') !== -1) ? 'Free' : 'Chargeable';
      }

      push('pincode_interaction', {
        product_name: prodName,
        deliverable_type: deliverableType,
        deliverable: deliverable
      });
    });

    // Also watch for pincode result appearing via AJAX
    var mo = new MutationObserver(function (mutations) {
      mutations.forEach(function (m) {
        m.addedNodes.forEach(function (node) {
          if (!node || node.nodeType !== 1) return;
          // Ignore mutations from our updated snippet
          if (closest(node, '.pincodevalidator-wrap')) return;

          var isResult = (node.classList && (
            node.classList.contains('js-pincode-result') ||
            node.classList.contains('pincode-result')
          )) || (node.querySelector && node.querySelector('.js-pincode-result, .pincode-result'));
          if (!isResult) return;
          var prodName = (window.PerforaGA4 && window.PerforaGA4.product && window.PerforaGA4.product.item_name) ||
            text(document.querySelector('h1.product__title, .product-title, h1')) ||
            'NA';
          var resultText = text(node).toLowerCase();
          var deliverable = (resultText.indexOf('deliverable') !== -1 || resultText.indexOf('available') !== -1) ? 'True' : 'False';
          var deliverableType = (resultText.indexOf('free') !== -1) ? 'Free' : 'Chargeable';
          push('pincode_interaction', {
            product_name: prodName,
            deliverable_type: deliverableType,
            deliverable: deliverable
          });
        });
      });
    });
    mo.observe(document.body, { childList: true, subtree: true }, true);
  }

  /* ═══════════════════════════════════════════════════════════
     19. video_interaction
     AUDIT FIX: only fire for open, close, mute, unmute actions
     (NOT for every video state change like progress, timeupdate, etc.)
  ════════════════════════════════════════════════════════════ */
  function bindVideoInteraction() {
    // GA4 FIX (Remaining changes 11-2026): the site's videos are the Instasell
    // shoppable-video widget (homepage + PDP "Real People, Real Results") and
    // the PDP gallery videos. None of the old open/close selectors matched
    // Instasell, so only mute/unmute fired -- and opening a video sent
    // "unmute", because the player switches the sound on by itself as it
    // opens. Now:
    //   open   -> click on a video card / play trigger, or the player appearing
    //   close  -> close button, overlay, Escape, or the player disappearing
    //   mute / unmute -> a real mute state change that follows a user click
    //                    (programmatic sound changes are ignored)
    var OPEN_SEL = [
      '[data-ga4-video-open]', '.js-video-open', '.video-play-btn', '.video-modal-trigger', '[class*="video-play"]',
      '.ins-shoppable-video-card',
      '.gallery__thumb--video', '.product-slideshow__thumb--video'
    ].join(',');
    var OPEN_IGNORE_SEL = '[class*="add-to-cart"], [class*="variant"], [class*="product-details"], button[class*="cart"]';
    var CLOSE_SEL = [
      '[data-ga4-video-close]', '.js-video-close', '.video-modal-close', '.js-close-video', '[class*="close-video"]',
      '.ins-reel-modal-player-close-button', '.ins-reel-modal-player-pip-close-button'
    ].join(',');
    var MUTE_CONTROL_SEL = [
      '[data-ga4-video-mute]', '.js-video-mute', '.video-mute-btn',
      '.ins-reel-modal-player-speaker-button', '.ins-reel-modal-player-mute-button',
      '[class*="speaker"]', '[class*="mute"]'
    ].join(',');
    var PLAYER_SEL = '.ins-reel-player-modal';

    var lastFired = { action: '', time: 0 };
    var lastGesture = { t: 0, el: null };
    var openAt = 0;
    var isOpen = false;
    var openProduct = '';

    function instasellProduct(el) {
      var card = el && closest(el, '.ins-shoppable-video-card');
      var cardName = card && card.querySelector('.ins-shoppable-video-card-product-name, [class*="product-name"]');
      var player = document.querySelector(PLAYER_SEL);
      var active = player && (player.querySelector('.ins-reel-player-modal-reel__is-active .ins-product-panel-item-title') ||
        player.querySelector('.ins-product-panel-item-title'));
      return firstReal(cardName && text(cardName), active && text(active));
    }

    function videoProduct(el) {
      var container = el && closest(el, '[data-ga4-video-product]');
      var titleEl = document.querySelector('h1.product__title, .product__title h1, .product__title, .product-title');
      return firstReal(
        container && decodeEntities(container.getAttribute('data-ga4-video-product')),
        instasellProduct(el),
        openProduct,
        cfg().product && cfg().product.item_name,
        titleEl && text(titleEl)
      );
    }

    function fire(action, el) {
      var now = Date.now();
      if (lastFired.action === action && now - lastFired.time < 1000) return;
      lastFired = { action: action, time: now };
      push('video_interaction', {
        product_name: videoProduct(el),
        action: action
      });
    }

    function markOpen(el) {
      if (isOpen && Date.now() - openAt < 1500) return; // same open, seen twice
      openProduct = instasellProduct(el) || openProduct;
      openAt = Date.now();
      isOpen = true;
      fire('open', el);
    }

    function markClose(el) {
      if (!isOpen) return;
      isOpen = false;
      fire('close', el);
      openProduct = '';
    }

    function playerVisible() {
      var p = document.querySelector(PLAYER_SEL);
      return !!(p && p.getClientRects().length);
    }

    // Remember real user gestures; volume changes without one are programmatic.
    document.addEventListener('click', function (e) {
      if (e.isTrusted === false) return;
      lastGesture = { t: Date.now(), el: e.target };
    }, true);

    document.addEventListener('click', function (e) {
      if (e.isTrusted === false) return;
      var t = e.target;
      if (t.tagName === 'VIDEO') return; // native play / pause surface

      var closeBtn = closest(t, CLOSE_SEL);
      if (closeBtn) { markClose(closeBtn); return; }

      // Click on the dimmed backdrop around the Instasell player
      if (t.classList && t.classList.contains('ins-reel-player-modal-overlay')) { markClose(t); return; }

      if (closest(t, MUTE_CONTROL_SEL)) return; // handled by volumechange

      var openBtn = closest(t, OPEN_SEL);
      if (openBtn && !closest(t, OPEN_IGNORE_SEL) && !closest(t, PLAYER_SEL)) markOpen(openBtn);
    }, true);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen && playerVisible()) markClose(null);
    }, true);

    // The player appearing / disappearing (covers back button, swipe-down
    // close and any trigger the selectors above miss).
    var playerCheck = null;
    new MutationObserver(function () {
      clearTimeout(playerCheck);
      playerCheck = setTimeout(function () {
        var visible = playerVisible();
        if (visible && !isOpen) markOpen(document.querySelector(PLAYER_SEL));
        else if (!visible && isOpen && document.querySelector('.ins-shoppable-video-card, #instasell-live-short-videos')) markClose(null);
      }, 150);
    }).observe(document.body, { childList: true, subtree: true });

    document.addEventListener('volumechange', function (e) {
      var vid = e.target;
      if (!vid || vid.tagName !== 'VIDEO') return;
      var muted = vid.muted || vid.volume === 0;
      var prev = vid._ga4Muted;
      vid._ga4Muted = muted;
      if (prev === muted) return;

      var g = lastGesture;
      var recent = Date.now() - g.t < 1200 && g.el;
      if (!recent) return; // autoplay / player-driven change
      var onControl = !!closest(g.el, MUTE_CONTROL_SEL) || g.el === vid;
      // Sound switched on as part of opening the player -> that was "open".
      if (Date.now() - openAt < 1500 && !onControl) return;
      if (!onControl && !closest(g.el, PLAYER_SEL) && !(vid.contains && vid.contains(g.el))) return;
      fire(muted ? 'mute' : 'unmute', vid);
    }, true);
  }

  /* ═══════════════════════════════════════════════════════════
     20. brand_logo_click  (NEW — AS SEEN IN / TRUSTED BY SHOPPERS)
     Trigger: Click on partner/press logos
  ════════════════════════════════════════════════════════════ */
  // GA4 FIX (Remaining changes 11-2026): brand_name was "NA" or "/pages/press"
  // for most logos -- the logo images have no alt text and the Liquid fell back
  // to the link. Resolution: Brand name block setting -> image alt -> known
  // logo file -> cleaned file name. Fill "Brand name" on each logo block in the
  // theme editor to make new logos report correctly without a code change.
  var BRAND_BY_FILE = {
    'group_25': 'Campaign',
    'group_28': 'Money Control',
    'group_32': 'Amazon',
    'group_37': 'Myntra',
    'group_42': 'Vogue',
    'group_43': 'GRAZIA',
    'group_44': 'ELLE',
    'group_45': 'HELLO!',
    'group_46': 'Inc42',
    'group_47': 'YourStory',
    'the-hard-copy-logo-exact-crop_1': 'The Hard Copy'
  };
  var BRAND_KEYWORDS = [
    ['moneycontrol', 'Money Control'], ['hard-copy', 'The Hard Copy'], ['hardcopy', 'The Hard Copy'],
    ['yourstory', 'YourStory'], ['inc42', 'Inc42'], ['grazia', 'GRAZIA'], ['vogue', 'Vogue'],
    ['campaign', 'Campaign'], ['elle', 'ELLE'], ['hello', 'HELLO!'], ['amazon', 'Amazon'],
    ['myntra', 'Myntra'], ['flipkart', 'Flipkart'], ['nykaa', 'Nykaa'], ['zepto', 'Zepto'],
    ['blinkit', 'Blinkit'], ['bigbasket', 'BigBasket'], ['swiggy', 'Swiggy Instamart']
  ];

  function imageBaseName(src) {
    return String(src || '').split('?')[0].split('/').pop()
      .replace(/\.(png|jpe?g|webp|svg|gif|avif)$/i, '')
      .replace(/[_-][0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, '')
      .toLowerCase();
  }

  function brandName(logo) {
    var setting = realVal(decodeEntities(logo.getAttribute('data-ga4-brand-name')));
    if (setting && !/^(\/|https?:|shopify:|#)/i.test(setting)) return setting;
    var img = logo.querySelector('img');
    var alt = img && realVal(img.getAttribute('alt'));
    if (alt && !/\.(png|jpe?g|webp|svg|gif|avif)$/i.test(alt)) return alt;
    var base = img ? imageBaseName(img.getAttribute('src') || img.currentSrc) : '';
    if (base) {
      if (BRAND_BY_FILE[base]) return BRAND_BY_FILE[base];
      for (var i = 0; i < BRAND_KEYWORDS.length; i++) {
        if (base.indexOf(BRAND_KEYWORDS[i][0]) !== -1) return BRAND_KEYWORDS[i][1];
      }
      var cleaned = base.replace(/perfora[_-](retail|press)[_-]/g, '').replace(/[_-](logo|\d+x\d+|\d+)\b/g, '').replace(/[_-]+/g, ' ').trim();
      if (cleaned && !/^group\s*\d*$/.test(cleaned)) return cleaned.replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); });
    }
    return firstReal(logo.getAttribute('aria-label'), text(logo));
  }

  // GA4 FIX (Remaining changes 11-2026): section_name must be
  // "below_hero_banner" for the logo slider under the hero and
  // "below_bottom_promo_banner" for the one under the bottom promo banner.
  // A section's "GA4 section name" setting (data-ga4-brand-section-id) wins.
  function brandSectionName(logo) {
    var explicit = closest(logo, '[data-ga4-brand-section-id]');
    var explicitVal = explicit && realVal(explicit.getAttribute('data-ga4-brand-section-id'));
    if (explicitVal) return explicitVal;
    var wrap = closest(logo, '.running-gallery');
    if (wrap && pageType() === 'home_page') {
      if (/\bbottom-running-wrap\b/.test(wrap.className)) return 'below_bottom_promo_banner';
      var galleries = Array.prototype.slice.call(document.querySelectorAll('.running-gallery'));
      var idx = galleries.indexOf(wrap);
      if (idx === 0) return 'below_hero_banner';
      if (idx > 0 && idx === galleries.length - 1) return 'below_bottom_promo_banner';
    }
    var legacy = closest(logo, '[data-ga4-brand-section]');
    return firstReal(legacy && cleanSectionName(legacy.getAttribute('data-ga4-brand-section')));
  }

  function bindBrandLogoClick() {
    document.addEventListener('click', function (e) {
      var logo = closest(e.target, '[data-ga4-brand-logo]');
      if (!logo) return;
      push('brand_logo_click', {
        section_name: brandSectionName(logo),
        brand_name: brandName(logo)
      });
    }, true);
  }

  /* ═══════════════════════════════════════════════════════════
     21. product_image_swipe  (PDP gallery)
     AUDIT FIX: image_index must be dynamic 1-based (not hardcoded 1)
     AUDIT FIX: must NOT fire horizontal_scroll instead
  ════════════════════════════════════════════════════════════ */
  function bindProductImageSwipe() {
    // GA4 FIX (Remaining changes 11-2026): the event fired 3x on page load --
    // the gallery writes its counter while initialising (and may click the
    // first thumbnail programmatically). Only count changes that follow a
    // real touch / click / key press inside the gallery, and only when the
    // image actually changes.
    var lastGalleryGesture = 0;
    var lastSwipe = { index: 0, time: 0 };

    ['pointerdown', 'touchstart', 'mousedown', 'keydown'].forEach(function (type) {
      document.addEventListener(type, function (e) {
        if (e.isTrusted === false) return;
        if (closest(e.target, '[data-ga4-image-gallery]')) lastGalleryGesture = Date.now();
      }, { capture: true, passive: true });
    });

    function userDriven() {
      return Date.now() - lastGalleryGesture < 2000;
    }

    function pushSwipe(gallery, index) {
      var now = Date.now();
      if (lastSwipe.index === index && now - lastSwipe.time < 800) return; // thumb click + counter update
      lastSwipe = { index: index, time: now };
      if (gallery) gallery._ga4LastIndex = index;
      push('product_image_swipe', {
        product_name: productName(gallery, 'data-ga4-gallery-product'),
        image_index: index
      });
    }

    // 1. Thumbnail click on D-web (vertical sidebar) and M-web (horizontal strip)
    document.addEventListener('click', function (e) {
      if (e.isTrusted === false) return;
      var thumb = closest(e.target, '[data-ga4-gallery-thumb]');
      if (!thumb) return;

      var gallery = closest(thumb, '[data-ga4-image-gallery]');
      var index = parseInt(attr(thumb, 'data-ga4-gallery-thumb'), 10);
      if (isNaN(index) || index < 1) index = 1;
      if (gallery && gallery._ga4LastIndex === index) return; // already showing
      pushSwipe(gallery, index);
    }, true);

    // 2. Mobile swipe: the theme updates .js-carousel-counter-current text when the user swipes.
    //    Watch for text changes on that span and use its value as image_index.
    var counterObserver = new MutationObserver(function (mutations) {
      mutations.forEach(function (mutation) {
        var counter = mutation.target;
        if (!counter || !counter.classList.contains('js-carousel-counter-current')) return;

        // Only fire for product page galleries, not every carousel on the site
        var carousel = closest(counter, '[data-ga4-image-gallery]');
        if (!carousel) return;

        var index = parseInt(text(counter), 10);
        if (isNaN(index) || index < 1) return;
        if (carousel._ga4LastIndex === index) return; // counter rewritten, same image
        if (!userDriven()) { carousel._ga4LastIndex = index; return; } // init / variant change

        pushSwipe(carousel, index);
      });
    });

    // Observe counter spans inside product image galleries
    function observeGalleryCounters() {
      var galleries = document.querySelectorAll('[data-ga4-image-gallery]');
      Array.prototype.forEach.call(galleries, function (gallery) {
        var counters = gallery.querySelectorAll('.js-carousel-counter-current');
        Array.prototype.forEach.call(counters, function (counter) {
          if (counter._ga4CounterObserved) return;
          counter._ga4CounterObserved = true;
          var start = parseInt(text(counter), 10);
          if (!isNaN(start) && gallery._ga4LastIndex == null) gallery._ga4LastIndex = start;
          counterObserver.observe(counter, { childList: true, characterData: true, subtree: true });
        });
      });
    }

    ready(observeGalleryCounters);

    // Re-observe if galleries are dynamically added
    new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        m.addedNodes.forEach(function (node) {
          if (node.nodeType !== 1) return;
          if (node.hasAttribute && node.hasAttribute('data-ga4-image-gallery')) {
            var counters = node.querySelectorAll('.js-carousel-counter-current');
            Array.prototype.forEach.call(counters, function (counter) {
              if (counter._ga4CounterObserved) return;
              counter._ga4CounterObserved = true;
              counterObserver.observe(counter, { childList: true, characterData: true, subtree: true });
            });
          }
        });
      });
    }).observe(document.body, { childList: true, subtree: true });
  }

  /* ═══════════════════════════════════════════════════════════
     22. horizontal_scroll  (Homepage carousels & tabs on m-web)
     Triggers: Explore Oral Care, Oral Care Essentials, Shop by Concern
     Schema:
       event: 'horizontal_scroll'
       page_type: 'home_page' | 'collection_page' | 'others' etc.
       platform: 'm-web'
       section_name: 'Explore Oral Care' | 'Oral Care Essentials' | 'Shop by Concern'
       scroll_direction: 'right' | 'left'
       total_categories: string (e.g. '6', '5', '4')
       user_id_event: string | undefined
       user_type: 'logged_in' | 'guest'
  ════════════════════════════════════════════════════════════ */
  function bindHorizontalScroll() {
    // GA4 FIX (Remaining changes 11-2026): fire ONLY for the three category
    // strips on the m-web homepage, never for product carousels:
    //   Explore Oral Care    -> the category tile carousel
    //   Shop by Concern      -> the concern tabs (.shop-concern-mobile)
    //   Oral Care Essentials -> the tab header (ul.tab__header)
    // The old version also listened to the product Swiper / product carousels
    // (they carried data-ga4-hscroll) and accepted any [data-ga4-list-name]
    // container. total_categories is counted from the page (unique options),
    // not taken from data-ga4-hscroll-total, which was off by one.
    var PRODUCT_AREAS = '[data-ga4-item], [data-ga4-list], .concernSwiper, .product-card, .featured-collections-items, .st-product-card';

    function uniqueCount(nodes, attrName) {
      var seen = {};
      Array.prototype.forEach.call(nodes, function (n) {
        var key = realVal(n.getAttribute(attrName)) || realVal(n.textContent);
        if (key) seen[decodeEntities(key).toLowerCase()] = true;
      });
      return Object.keys(seen).length;
    }

    var SECTIONS = [
      {
        name: 'Explore Oral Care',
        strip: '.image-with-text-pro, [data-ga4-category-section="Explore Oral Care"], [data-ga4-hscroll-name="Explore Oral Care"]',
        count: function (strip) {
          var sec = closest(strip, '.shopify-section') || strip;
          return uniqueCount(sec.querySelectorAll('[data-ga4-category-link]'), 'data-ga4-category-link');
        }
      },
      {
        name: 'Shop by Concern',
        strip: '.shop-concern-mobile',
        count: function (strip) {
          return uniqueCount(strip.querySelectorAll('[data-ga4-tab], .collection-tab'), 'data-ga4-tab');
        }
      },
      {
        name: 'Oral Care Essentials',
        strip: '[data-ga4-tab-section="Oral Care Essentials"] .tab__header, .featured-collections .tab__header',
        count: function (strip) {
          return uniqueCount(strip.querySelectorAll('.tab__item'), 'data-ga4-tab');
        }
      }
    ];

    function matchStrip(el) {
      if (!el || el.nodeType !== 1 || closest(el, PRODUCT_AREAS)) return null;
      for (var i = 0; i < SECTIONS.length; i++) {
        var strip = closest(el, SECTIONS[i].strip);
        if (strip) return { def: SECTIONS[i], strip: strip };
      }
      return null;
    }

    function eligible() {
      return platform() === 'm-web' && pageType() === 'home_page';
    }

    var lastFired = {};
    function fireHScroll(match, direction) {
      var secName = match.def.name;
      var now = Date.now();
      // One gesture produces both touch and scroll signals; report it once.
      if (lastFired[secName] && (now - lastFired[secName]) < 600) return;
      lastFired[secName] = now;
      var total = match.def.count(match.strip);
      push('horizontal_scroll', {
        section_name: secName,
        scroll_direction: direction,
        total_categories: String(total || 'NA')
      });
    }

    // 1. Native horizontal scrolling of a strip (overflow-x containers)
    document.addEventListener('scroll', function (e) {
      if (!eligible()) return;
      var el = e.target;
      if (!el || el.nodeType !== 1 || el === document.documentElement || el === document.body) return;
      if (el.scrollWidth <= el.clientWidth) return;
      var match = matchStrip(el);
      if (!match) return;
      // Baseline = position when the finger went down (set in touchstart), so
      // a flick that arrives as a single scroll event still has a start point.
      // Without a touch (programmatic scroll), fall back to the first event.
      if (el._ga4Left === undefined) el._ga4Left = el.scrollLeft;
      clearTimeout(el._ga4ScrollTimer);
      el._ga4ScrollTimer = setTimeout(function () {
        var left = el.scrollLeft;
        if (Math.abs(left - el._ga4Left) < 5) return;
        var dir = left > el._ga4Left ? 'right' : 'left';
        el._ga4Left = left;
        fireHScroll(match, dir);
      }, 120);
    }, true);

    // 2. Horizontal swipe on a strip that moves by transform (no native scroll)
    var touchStartX = 0, touchStartY = 0, touchStartTime = 0, touchTarget = null;

    document.addEventListener('touchstart', function (e) {
      if (!e.touches || e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchStartTime = Date.now();
      touchTarget = e.target;
      // Each swipe starts a new measurement: remember where every scrollable
      // ancestor was when the finger went down.
      for (var n = e.target; n && n.nodeType === 1; n = n.parentElement) {
        if (n.scrollWidth > n.clientWidth) n._ga4Left = n.scrollLeft;
      }
    }, { passive: true, capture: true });

    document.addEventListener('touchend', function (e) {
      var target = touchTarget;
      touchTarget = null;
      if (!target || !eligible() || !e.changedTouches || e.changedTouches.length !== 1) return;
      var diffX = e.changedTouches[0].clientX - touchStartX;
      var diffY = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(diffX) < 30 || Math.abs(diffX) <= Math.abs(diffY) || Date.now() - touchStartTime > 800) return;
      var match = matchStrip(target);
      if (!match) return;
      // Natively scrollable strips are reported by the scroll listener.
      var scroller = target;
      while (scroller && scroller !== match.strip.parentElement) {
        if (scroller.scrollWidth > scroller.clientWidth + 2) return;
        scroller = scroller.parentElement;
      }
      fireHScroll(match, diffX < 0 ? 'right' : 'left');
    }, { passive: true, capture: true });
  }

  /* ── Init ────────────────────────────────────────────────── */
  ready(function () {
    // bindLogoClick(); // Handled in theme.liquid
    bindNavigation();
    bindHamburger();
    bindCategorySelection();
    bindCategoryTab();
    bindCtaClick();
    bindFooter();
    bindEmailSignup();
    bindSocialMedia();
    bindFaq();
    bindDropdown();
    bindPackSize();
    bindClinicalReports();
    bindFilterSort();
    bindCollectionCategory();
    bindDiscoveryFilters();
    bindSearch();
    bindScrollDepth();
    bindPincode();
    bindVideoInteraction();
    bindBrandLogoClick();
    bindProductImageSwipe();
    bindHorizontalScroll();
  });

})();
