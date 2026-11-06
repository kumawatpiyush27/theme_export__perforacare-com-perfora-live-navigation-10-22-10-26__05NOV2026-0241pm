/**
 * Perfora GA4 Ecommerce dataLayer
 * Portable module — pair with snippets/ga4-datalayer.liquid + snippets/ga4-item.liquid
 *
 * Markup hooks:
 *   [data-ga4-list][data-ga4-list-id][data-ga4-list-name]
 *   [data-ga4-item]  — JSON item payload on product card
 *   [data-ga4-promo][data-ga4-promo-id][data-ga4-promo-name]
 *     [data-ga4-creative-slot][data-ga4-creative-name]
 */
(function () {
  'use strict';

  var CFG = window.PerforaGA4 || {};
  var STORAGE_KEY = 'perfora_ga4_list_attr';
  var META_KEY = 'perfora_ga4_item_meta';
  var viewedPromos = new WeakSet();
  var viewedItems = new Set();
  var selectBound = new WeakSet();
  // GA4 FIX (F-19): observeAll() lives inside observeViewport(); PerforaGA4.reobserve
  // referenced it from module scope and threw ReferenceError on every call.
  var observeAllRef = null;
  var listObserver = null;
  // The element the shopper last clicked / submitted. An add-to-cart is
  // attributed to the card or section it came from, instead of being guessed
  // from the variant id (the same product often appears in several lists on
  // one page -- e.g. the PDP product inside "Product Recommendations").
  var lastInteraction = { el: null, t: 0 };
  // List the PDP product was reached from, resolved once at view_item time and
  // reused by add_to_cart / cart events (see pdpItem()).
  var pdpAttribution = null;
  var productJsonCache = {};
  var JSON_CHECKED_KEY = 'perfora_ga4_json_checked';

  function rememberInteraction(e) {
    lastInteraction = { el: e.target, t: Date.now() };
  }
  document.addEventListener('click', rememberInteraction, true);
  document.addEventListener('submit', rememberInteraction, true);
  // GoKwik's window-level click handler stops propagation for its Checkout /
  // Buy Now buttons, so their clicks never reach a document listener.
  // pointerdown is not blocked and always precedes the click.
  document.addEventListener('pointerdown', rememberInteraction, true);

  function ready(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn);
    } else {
      fn();
    }
  }

  function platform() {
    return window.matchMedia('(max-width: 768px)').matches ? 'm-web' : 'd-web';
  }

  function commonParams() {
    var pType = CFG.page_type || 'other_page';
    var path = (window.location.pathname || '').toLowerCase();
    var query = (window.location.search || '').toLowerCase();
    if (path.indexOf('/search') !== -1 || path.indexOf('searchtap') !== -1 || (path.indexOf('/pages/') !== -1 && path.indexOf('search') !== -1) || query.indexOf('q=') !== -1) {
      pType = 'search_page';
    }
    var params = {
      page_type: pType,
      platform: platform(),
      user_status: CFG.user_status || 'guest'
    };
    if (CFG.user_status === 'logged_in' && CFG.user_id_event != null) {
      params.user_id_event = String(CFG.user_id_event);
    } else {
      params.user_id_event = undefined;
    }
    return params;
  }

  function pushEvent(eventName, ecommerce, extra) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ ecommerce: null });
    var payload = Object.assign({ event: eventName }, commonParams(), extra || {}, {
      ecommerce: ecommerce
    });
    window.dataLayer.push(payload);
    if (window.PerforaGA4 && window.PerforaGA4.debug) {
      console.log('[GA4]', eventName, payload);
    }
  }

  // GA4 FIX (F-08): "NA" is truthy, so `a || b` used to let a placeholder beat
  // a real value. Every list-attribution merge now goes through this.
  function real(v) {
    if (v == null || v === '' || v === 'NA') return null;
    if (typeof v === 'object') {
      if (Array.isArray(v)) return v.length ? v.join(', ') : null;
      if (v.value != null) return real(v.value);
      return null;
    }
    return String(v).trim();
  }

  // GA4 FIX (F-07): free products auto-added with a paid product must not
  // generate events of their own.
  function isFreeLine(line) {
    if (!line) return false;
    var props = line.properties || {};
    if (props.freeGift || props._free_product || props['_free_product']) return true;
    var price = line.final_price != null ? line.final_price : line.price;
    if (price === 0) return true;
    var fg = window.freeGiftSettings || {};
    var vid = String(line.variant_id || line.id || '');
    for (var k in fg) {
      if (fg[k] && String(fg[k].variantId) === vid) return true;
    }
    return false;
  }

  function money(n) {
    var v = Number(n);
    return isNaN(v) ? 0 : Math.round(v * 100) / 100;
  }

  function parseItem(el) {
    if (!el) return null;
    var raw = el.getAttribute('data-ga4-item');
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function toArray(list) {
    return Array.prototype.slice.call(list || []);
  }

  // Attribute value, or '' when missing / empty / "NA".
  function realAttr(el, name) {
    return (el && el.getAttribute && real(el.getAttribute(name))) || '';
  }

  function handleFromUrl(href) {
    var m = String(href || '').match(/\/products\/([^/?#]+)/);
    if (!m) return '';
    try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; }
  }

  function withTimeout(promise, ms, fallback) {
    return new Promise(function (resolve) {
      var settled = false;
      var timer = setTimeout(function () {
        if (!settled) { settled = true; resolve(fallback); }
      }, ms);
      promise.then(function (v) {
        if (!settled) { settled = true; clearTimeout(timer); resolve(v); }
      }, function () {
        if (!settled) { settled = true; clearTimeout(timer); resolve(fallback); }
      });
    });
  }

  // /products/<handle>.js -- the data source for cards rendered outside
  // Liquid (SearchTap, bundle cards) and for cart lines, which carry no tags
  // or metafields. One request per handle per page view.
  function fetchProductJson(handle) {
    if (!handle) return Promise.resolve(null);
    var key = String(handle);
    if (!productJsonCache[key]) {
      var root = (window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/';
      productJsonCache[key] = fetch(root + 'products/' + encodeURIComponent(key) + '.js', { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; });
    }
    return productJsonCache[key];
  }

  function jsonChecked(handle) {
    try { return !!JSON.parse(sessionStorage.getItem(JSON_CHECKED_KEY) || '{}')[handle]; }
    catch (e) { return false; }
  }

  function markJsonChecked(handle) {
    try {
      var map = JSON.parse(sessionStorage.getItem(JSON_CHECKED_KEY) || '{}');
      map[handle] = 1;
      sessionStorage.setItem(JSON_CHECKED_KEY, JSON.stringify(map));
    } catch (e) {}
  }

  // Mirrors the tag cascade in snippets/ga4-item.liquid:
  //   "category:X" -> item_category, "subcategory:X" / "subcat:X" ->
  //   item_category2, "concern:X" -> item_category3 (later tags win).
  function tagCategories(tags) {
    var out = { cat: '', sub: '', con: '' };
    (tags || []).forEach(function (tag) {
      var clean = String(tag).trim();
      var down = clean.toLowerCase();
      var val = clean.split(':').pop().trim();
      if (down.indexOf('subcategory:') !== -1 || down.indexOf('subcat:') !== -1) out.sub = val;
      else if (down.indexOf('concern:') !== -1) out.con = val;
      else if (down.indexOf('category:') !== -1 || down.indexOf('cat:') !== -1) out.cat = val;
    });
    return out;
  }

  // Same shape as snippets/ga4-item.liquid, built from /products/<handle>.js.
  // Categories already resolved by Liquid elsewhere (metafields) win.
  function itemFromProductJson(p, variantId, list, index) {
    var variants = p.variants || [];
    var v = variants.filter(function (x) { return String(x.id) === String(variantId); })[0] ||
      variants.filter(function (x) { return x.available; })[0] || variants[0] || {};
    var meta = readItemMeta(v.id, v.sku, p.id);
    var tc = tagCategories(p.tags);
    var price = (v.price != null ? v.price : (p.price || 0)) / 100;
    var compare = v.compare_at_price ? v.compare_at_price / 100 : 0;
    return {
      item_id: String(v.sku || v.id || p.id),
      item_name: p.title || 'NA',
      affiliation: CFG.shop_name || 'NA',
      coupon: 'NA',
      discount: compare > price ? money(compare - price) : 0,
      item_brand: p.vendor || CFG.shop_name || 'NA',
      item_category: real(meta.item_category) || tc.cat || p.type || 'NA',
      item_category2: real(meta.item_category2) || tc.sub || 'NA',
      item_category3: real(meta.item_category3) || tc.con || 'NA',
      item_category4: real(meta.item_category4) || 'NA',
      item_category5: real(meta.item_category5) || 'NA',
      item_list_id: list.id,
      item_list_name: list.name,
      item_variant: v.title && v.title !== 'Default Title' ? v.title : 'NA',
      price: money(price),
      quantity: 1,
      index: index || 0,
      product_id: p.id,
      variant_id: v.id,
      handle: p.handle
    };
  }

  // ── Promo creative names ─────────────────────────────────────────────────
  // creative_name = name of the featured banner, never "NA". An editor value
  // wins unless it is a placeholder ("NA", "Collection Page Banner") or a file
  // name; then: banner heading -> image alt -> link label -> link target
  // (product / collection) -> collection title -> image file name.
  var GENERIC_CREATIVE = /^(na|n\/a|none|banner|image|image[ _]banner|promo[ _]banner|home[ _]banner|collection[ _]banner|collection page banner|slide[ _-]*\d*)$/i;
  var IMAGE_FILE = /\.(jpe?g|png|gif|webp|svg|avif)$/i;

  function humanize(slug) {
    return String(slug || '')
      .replace(IMAGE_FILE, '')
      .replace(/[_-][0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, '')
      .replace(/[_-]+(copy|\d+x\d+|v?\d+)(?=[_-]|$)/gi, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); });
  }

  function cleanCreative(s) {
    s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    if (!s || GENERIC_CREATIVE.test(s) || IMAGE_FILE.test(s)) return '';
    // "Visible results, bigger savings - combo banner" -> "Visible results, bigger savings"
    return s.replace(/\s+[-–|]\s+[^-–|]*\bbanner\b[^-–|]*$/i, '').trim();
  }

  function fileCreative(src) {
    var base = String(src || '').split('?')[0].split('/').pop();
    return humanize(base).split(' ').filter(function (w) {
      return w && !/^(desktop|mobile|mob|desk|banner|collection|homepage|home|page|img|image|final|new|web)$/i.test(w);
    }).join(' ');
  }

  function deriveCreativeName(el) {
    if (!el) return 'NA';
    var name = cleanCreative(el.getAttribute('data-ga4-creative-name'));
    if (name) return name;
    var heading = el.querySelector('h1, h2, h3, h4, [class*="heading"]');
    name = heading && cleanCreative(heading.textContent);
    if (name) return name;
    var imgs = el.querySelectorAll('img[alt]');
    for (var i = 0; i < imgs.length; i++) {
      name = cleanCreative(imgs[i].getAttribute('alt'));
      if (name) return name;
    }
    var link = el.matches && el.matches('a[href]') ? el : el.querySelector('a[href]');
    name = link && cleanCreative(link.getAttribute('aria-label'));
    if (name) return name;
    var m = link && (link.getAttribute('href') || '').match(/\/(products|collections|pages)\/([^/?#]+)/);
    if (m) {
      try { name = cleanCreative(humanize(decodeURIComponent(m[2]))); } catch (e) { name = ''; }
      if (name) return name;
    }
    if (CFG.page_type === 'collection_page' && real(CFG.collection_title)) return CFG.collection_title;
    var img = el.querySelector('img');
    name = img && cleanCreative(fileCreative(img.currentSrc || img.getAttribute('src')));
    return name || 'NA';
  }

  function getListContext(el) {
    var list = el.closest('[data-ga4-list]');
    if (!list) {
      return {
        item_list_id: 'NA',
        item_list_name: 'NA',
        filter_applied: CFG.filter_applied || 'NA',
        sort_applied: CFG.sort_applied || 'NA'
      };
    }
    return {
      item_list_id: list.getAttribute('data-ga4-list-id') || 'NA',
      item_list_name: list.getAttribute('data-ga4-list-name') || 'NA',
      filter_applied: list.getAttribute('data-ga4-filter') || CFG.filter_applied || 'NA',
      sort_applied: list.getAttribute('data-ga4-sort') || CFG.sort_applied || 'NA'
    };
  }

  function indexInList(el, list) {
    if (!list) return 0;
    var items = Array.prototype.slice.call(list.querySelectorAll('[data-ga4-item]'));
    var idx = items.indexOf(el);
    return idx < 0 ? 0 : idx;
  }

  function enrichItem(item, el) {
    if (!item) return null;
    var ctx = getListContext(el);
    var list = el.closest('[data-ga4-list]');
    var stored = readListAttr(item.item_id);
    return Object.assign({}, item, {
      item_list_id: real(item.item_list_id) || real(stored.item_list_id) || real(ctx.item_list_id) || 'NA',
      item_list_name: real(item.item_list_name) || real(stored.item_list_name) || real(ctx.item_list_name) || 'NA',
      index: typeof item.index === 'number' ? item.index : indexInList(el, list),
      filter_applied: ctx.filter_applied,
      sort_applied: ctx.sort_applied,
      coupon: item.coupon || 'NA',
      discount: money(item.discount || 0),
      price: money(item.price || 0),
      quantity: item.quantity || 1,
      affiliation: item.affiliation || CFG.shop_name || 'NA'
    });
  }

  function stripInternal(item, includeFilters) {
    var copy = Object.assign({}, item);
    delete copy.product_id;
    delete copy.variant_id;
    delete copy.handle;
    if (!includeFilters) {
      delete copy.filter_applied;
      delete copy.sort_applied;
    }
    return copy;
  }

  function saveListAttr(item) {
    try {
      if (!real(item.item_list_id)) return; // GA4 FIX (F-08): never store a placeholder
      var map = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}');
      var entry = {
        item_list_id: item.item_list_id,
        item_list_name: item.item_list_name,
        index: item.index
      };
      [item.item_id, item.variant_id, item.product_id, item.handle].forEach(function (k) {
        if (k != null && k !== '') map[String(k)] = entry;
      });
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    } catch (e) {}
  }

  function readListAttr() {
    try {
      var map = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}');
      for (var i = 0; i < arguments.length; i++) {
        var k = arguments[i];
        if (k != null && k !== '' && map[String(k)]) return map[String(k)];
      }
      return {};
    } catch (e) {
      return {};
    }
  }

  // GA4 FIX (Audit-25-08): item_category / 2 / 3 arrived as "NA" on add_to_cart,
  // view_cart and begin_checkout. Those payloads are rebuilt by itemFromCartLine()
  // from /cart.js, which carries no metafields and no tags -- so unless the
  // product's card happened to still be in the DOM, every category collapsed to
  // "NA". Liquid renders the real values once (product cards, CFG.cart.items,
  // CFG.product); we cache them per variant/item id and read them back here.
  var META_FIELDS = [
    'item_name', 'item_brand', 'affiliation', 'item_variant',
    'item_category', 'item_category2', 'item_category3',
    'item_category4', 'item_category5'
  ];

  function metaMap() {
    try { return JSON.parse(sessionStorage.getItem(META_KEY) || '{}'); }
    catch (e) { return {}; }
  }

  function saveItemMeta(item) {
    if (!item) return;
    try {
      var map = metaMap();
      var slim = {};
      META_FIELDS.forEach(function (f) {
        if (real(item[f])) slim[f] = item[f];
      });
      if (!Object.keys(slim).length) return;
      [item.variant_id, item.item_id, item.product_id].forEach(function (k) {
        if (k == null || k === '') return;
        map['k' + String(k)] = Object.assign({}, map['k' + String(k)], slim);
      });
      sessionStorage.setItem(META_KEY, JSON.stringify(map));
    } catch (e) {}
  }

  function readItemMeta() {
    var map = metaMap();
    for (var i = 0; i < arguments.length; i++) {
      var k = arguments[i];
      if (k == null || k === '') continue;
      var hit = map['k' + String(k)];
      if (hit) return hit;
    }
    return {};
  }

  // Seed the cache from everything Liquid rendered on this page.
  function seedItemMeta() {
    document.querySelectorAll('[data-ga4-item]').forEach(function (el) {
      saveItemMeta(parseItem(el));
    });
    if (CFG.cart && CFG.cart.items) CFG.cart.items.forEach(saveItemMeta);
    if (CFG.product) saveItemMeta(CFG.product);
  }

  function itemsValue(items) {
    return money(
      (items || []).reduce(function (sum, it) {
        return sum + money(it.price) * (it.quantity || 1);
      }, 0)
    );
  }

  function promoPayload(el) {
    return {
      promotion_id: realAttr(el, 'data-ga4-promo-id') || 'NA',
      promotion_name: realAttr(el, 'data-ga4-promo-name') || 'NA',
      creative_slot: realAttr(el, 'data-ga4-creative-slot') || 'NA',
      creative_name: deriveCreativeName(el)
    };
  }

  // GA4 FIX (Remaining changes 11-2026): the homepage hero is now a slider
  // ([data-ibm] / [data-ibm-slide]) and only its first slide carries
  // data-ga4-promo, so the newer slides never sent view/select_promotion.
  // Every untagged slide becomes its own promotion: same promotion_name as
  // the first slide, creative_slot <row>-<slide no.>, its own creative_name.
  function stampSliderPromos(root) {
    var scope = root && root.querySelectorAll ? root : document;
    var sliders = toArray(scope.querySelectorAll('[data-ibm]'));
    if (scope.matches && scope.matches('[data-ibm]')) sliders.push(scope);
    sliders.forEach(function (slider) {
      var slides = slider.querySelectorAll('[data-ibm-slide]');
      if (slides.length < 2) return;
      var base = slider.querySelector('[data-ga4-promo]');
      var baseId = (base && realAttr(base, 'data-ga4-promo-id')) || slider.id || 'hero_slider';
      var baseName = (base && realAttr(base, 'data-ga4-promo-name')) || 'hero_banner';
      var row = ((base && realAttr(base, 'data-ga4-creative-slot')) || '1-1').split('-')[0] || '1';
      toArray(slides).forEach(function (slide, i) {
        if (slide.hasAttribute('data-ga4-promo') || slide.querySelector('[data-ga4-promo]')) return;
        slide.setAttribute('data-ga4-promo', '');
        slide.setAttribute('data-ga4-promo-id', baseId + '_slide_' + (i + 1));
        slide.setAttribute('data-ga4-promo-name', baseName);
        slide.setAttribute('data-ga4-creative-slot', row + '-' + (i + 1));
        // Derived synchronously from the slide itself (heading / alt / link
        // target) so view and select always report the same name. Set
        // data-ga4-creative-name on the slide in the section to override.
        slide.setAttribute('data-ga4-creative-name', deriveCreativeName(slide));
      });
    });
  }

  // One impression per banner per page view. Keyed by promotion id + slot, not
  // by element: the hero slider appends a copy of slide 1 (.ibm__slide--clone)
  // for its endless loop, which used to send a second view_promotion_ce.
  var viewedPromoKeys = {};
  function trackViewPromotion(el) {
    if (!el || viewedPromos.has(el)) return;
    viewedPromos.add(el);
    var payload = promoPayload(el);
    var key = payload.promotion_id + '|' + payload.creative_slot;
    if (viewedPromoKeys[key]) return;
    viewedPromoKeys[key] = true;
    pushEvent('view_promotion_ce', payload);
  }

  function trackSelectPromotion(el) {
    if (!el) return;
    pushEvent('select_promotion_ce', promoPayload(el));
  }

  // GA4 FIX (F-11): select_promotion used to fire on ANY click inside the
  // banner, including non-clickable decorative ones. It now requires the
  // click to land on an actual navigating element -- a real <a href> (not
  // "#" or empty) or an element explicitly marked as the promo's CTA via
  // data-ga4-promo-cta.
  function isPromoCta(target, promoEl) {
    var link = target.closest('a[href]');
    if (link && promoEl.contains(link)) {
      var href = link.getAttribute('href') || '';
      if (href !== '' && href !== '#') return true;
    }
    var cta = target.closest('[data-ga4-promo-cta]');
    return !!(cta && promoEl.contains(cta));
  }

  function bindPromoClicks(root) {
    root = root || document;
    var promos = toArray(root.querySelectorAll('[data-ga4-promo]'));
    if (root.matches && root.matches('[data-ga4-promo]')) promos.push(root);
    promos.forEach(function (el) {
      if (selectBound.has(el)) return;
      selectBound.add(el);
      el.addEventListener('click', function (e) {
        if (!isPromoCta(e.target, el)) return;
        trackSelectPromotion(el);
      }, true);
    });
  }

  function trackViewItemList(listEl, visibleEls) {
    if (!listEl || !visibleEls.length) return;
    var listId = listEl.getAttribute('data-ga4-list-id') || 'NA';
    var listName = listEl.getAttribute('data-ga4-list-name') || 'NA';
    var filter = listEl.getAttribute('data-ga4-filter') || CFG.filter_applied || 'NA';
    var sort = listEl.getAttribute('data-ga4-sort') || CFG.sort_applied || 'NA';
    var keyPrefix = listId + '::';
    var items = [];

    visibleEls.forEach(function (el) {
      var itemKey = keyPrefix + (el.getAttribute('data-ga4-item-id') || el.getAttribute('data-ga4-item') || '');
      if (viewedItems.has(itemKey)) return;
      var item = enrichItem(parseItem(el), el);
      if (!item) return;
      viewedItems.add(itemKey);
      saveItemMeta(item);
      // GA4 FIX (F-03): the item's own list wins when it has one (Shop by
      // Concern carries a per-concern list inside one shared container).
      item.item_list_id = real(item.item_list_id) || real(listId) || 'NA';
      item.item_list_name = real(item.item_list_name) || real(listName) || 'NA';
      item.filter_applied = filter;
      item.sort_applied = sort;
      // GA4 FIX (search journey): a product merely *seen* in a list must not
      // overwrite the list the shopper actually selected it from.
      var prevAttr = readListAttr(item.variant_id, item.item_id, item.product_id, item.handle);
      if (!real(prevAttr.item_list_id)) saveListAttr(item);
      items.push(stripInternal(item, true));
    });

    if (!items.length) return;
    pushEvent('view_item_list_ce', {
      currency: CFG.currency || 'INR',
      item_list_id: listId,
      item_list_name: listName,
      items: items
    });
  }

  function trackSelectItem(el) {
    var item = enrichItem(parseItem(el), el);
    if (!item) return;
    saveListAttr(item);
    pushEvent('select_item_ce', {
      currency: CFG.currency || 'INR',
      item_list_id: item.item_list_id,
      item_list_name: item.item_list_name,
      items: [stripInternal(item, false)]
    });
  }

  function bindItemClicks(root) {
    root = root || document;
    var cards = toArray(root.querySelectorAll('[data-ga4-item]'));
    if (root.matches && root.matches('[data-ga4-item]')) cards.push(root);
    cards.forEach(function (el) {
      // Dynamic cards (SearchTap / bundle) use one delegated listener -- see
      // bindDynamicSelect() -- so a click before their data loads still counts.
      if (selectBound.has(el) || el.hasAttribute('data-ga4-dynamic')) return;
      selectBound.add(el);
      el.addEventListener('click', function (e) {
        var link = e.target.closest('a[href]');
        var quickBuy = e.target.closest('[onclick*="dialogQuickShop"], .quickbuy__btn, .product__quickbuy button');
        if (!link || quickBuy) return;
        trackSelectItem(el);
      }, true);
    });
  }

  function pdpHandle() {
    var parts = window.location.pathname.split('/products/');
    return parts[1] ? parts[1].split('/')[0].split('?')[0] : '';
  }

  function isPdpProduct(variantId, productId) {
    if (CFG.page_type !== 'product_page' || !CFG.product) return false;
    if (productId != null && productId !== '' && String(CFG.product.product_id) === String(productId)) return true;
    if (variantId == null || variantId === '') return false;
    if (String(CFG.product.variant_id) === String(variantId)) return true;
    return (CFG.product_variant_ids || []).map(String).indexOf(String(variantId)) !== -1;
  }

  // The PDP product carrying the list the shopper reached it from (e.g.
  // "search_result - toothpaste", "RECOMMENDED FOR YOU"); falls back to the
  // Liquid default ("Product Page" / the collection) on a direct landing.
  function pdpItem() {
    var prod = Object.assign({}, CFG.product, { handle: pdpHandle() });
    var att = pdpAttribution;
    if (!att) {
      var stored = readListAttr(prod.variant_id, prod.item_id, prod.product_id, prod.handle);
      if (real(stored.item_list_id)) att = stored;
    }
    if (att) {
      prod.item_list_id = att.item_list_id;
      prod.item_list_name = att.item_list_name;
      if (att.index != null) prod.index = att.index;
    }
    return prod;
  }

  function cardOffersVariant(card, variantId) {
    if (!/^\d+$/.test(String(variantId))) return false;
    return !!card.querySelector('[value="' + variantId + '"], [data-variant-id="' + variantId + '"], [data-variant="' + variantId + '"]');
  }

  // Sections whose add-to-cart buttons are not inside a GA4 card on every
  // theme copy. [data-ga4-zone-list="Name"] opts any other section in.
  function zoneListFor(el) {
    var zone = el.closest('[data-ga4-zone-list], .bundle-offers, .bundle-offers-section');
    if (!zone) return null;
    var name = realAttr(zone, 'data-ga4-zone-list') || 'Bundle Offers';
    return { item_list_id: name, item_list_name: name };
  }

  // GA4 FIX (Remaining changes 11-2026): which item / list an add-to-cart for
  // this variant came from. The old lookup searched the page for ANY card with
  // the variant, so a PDP add picked up "Product Recommendations" (or "Product
  // Page") and bundle adds found nothing at all ("NA").
  //   1. the product card the shopper just clicked (deal rail, bundles, ...)
  //   2. a section with a fixed list name (bundle offers)
  //   3. the PDP's own product -> the list the shopper arrived from
  //   4. any card on the page showing this variant (legacy fallback)
  function sourceFor(variantId, productId, lineCount) {
    var el = lastInteraction.el && (Date.now() - lastInteraction.t) < 8000 ? lastInteraction.el : null;
    if (el && el.closest) {
      var card = el.closest('[data-ga4-item]');
      if (card && !card.hasAttribute('data-ga4-cart-line')) {
        var ci = enrichItem(parseItem(card), card);
        var exact = !!ci && String(ci.variant_id) === String(variantId);
        if (ci && (exact || (productId && String(ci.product_id) === String(productId)) ||
            cardOffersVariant(card, variantId) || lineCount === 1)) {
          return { item: ci, exact: exact };
        }
      }
      var zone = zoneListFor(el);
      if (zone) return { item: null, list: zone, exact: false };
    }
    if (isPdpProduct(variantId, productId)) {
      var prod = pdpItem();
      return { item: prod, exact: String(prod.variant_id) === String(variantId) };
    }
    var dom = findCardItemByVariant(variantId);
    return dom ? { item: dom, exact: true } : null;
  }

  function listOfSource(src) {
    if (!src) return null;
    if (src.list) return src.list;
    if (src.item && real(src.item.item_list_id)) {
      return { item_list_id: real(src.item.item_list_id), item_list_name: real(src.item.item_list_name) || real(src.item.item_list_id) };
    }
    return null;
  }

  function trackViewItem() {
    if (CFG.page_type !== 'product_page' || !CFG.product) return;
    var item = pdpItem();
    pdpAttribution = { item_list_id: item.item_list_id, item_list_name: item.item_list_name, index: item.index };
    if (real(item.item_list_id)) saveListAttr(item);
    pushEvent('view_item_ce', {
      currency: CFG.currency || 'INR',
      value: money(item.price * (item.quantity || 1)),
      items: [stripInternal(item, false)]
    });
  }

  function cartItemsFromConfig() {
    return (CFG.cart && CFG.cart.items ? CFG.cart.items : [])
      .filter(function (it) { return !isFreeLine(it); })
      .map(function (it) {
      var stored = readListAttr(it.variant_id, it.item_id, it.product_id, it.sku);
      return stripInternal(
        Object.assign({}, it, {
          item_list_id: real(stored.item_list_id) || real(it.item_list_id) || 'NA',
          item_list_name: real(stored.item_list_name) || real(it.item_list_name) || 'NA',
          index: stored.index != null ? stored.index : it.index
        }),
        false
      );
    });
  }

  // GA4 FIX (F-06): Perfora checks out from a drawer, so gating this on
  // page_type === 'cart_page' meant view_cart could never fire. It now fires on
  // the cart page AND every time the drawer opens (deduped per open).
  var viewCartPending = false;
  function trackViewCart() {
    // Add-to-cart opens the drawer optimistically (before the add finishes) with
    // window.__pfAdding set; skip that one -- the real open right after the add
    // response fires view_cart with the updated cart.
    if (window.__pfAdding) return;
    if (viewCartPending) return;
    viewCartPending = true;
    setTimeout(function () { viewCartPending = false; }, 400);
    var items = cartItemsFromConfig();
    if (!items.length) return;
    pushEvent('view_cart_ce', {
      currency: CFG.currency || 'INR',
      value: itemsValue(items),
      items: items
    });
  }

  // Watch for the cart drawer becoming visible or cart icon clicks.
  function bindCartDrawerOpen() {
    var SELECTORS = [
      'ecx-cart-drawer', '#ecxCartDrawer', '.cart-drawer', '#cart-drawer',
      '[data-cart-drawer]', '.js-cart-drawer',
      '.newfxcart', '#newfxcart',
      '.cart-deal-rail', '#cart-deal-rail',
      '.cart-notification-panel'
    ];
    var drawers = document.querySelectorAll(SELECTORS.join(','));

    function isOpen(el) {
      if (!el) return false;
      if (el.hasAttribute('open')) return true;
      var cls = el.className || '';
      if (typeof cls !== 'string') cls = el.getAttribute('class') || '';
      if (/(^|\s)(is-open|active|open|cart-drawer--active)(\s|$)/.test(cls)) return true;
      return el.getAttribute('aria-hidden') === 'false';
    }

    drawers.forEach(function (drawer) {
      var wasOpen = isOpen(drawer);
      new MutationObserver(function () {
        var nowOpen = isOpen(drawer);
        if (nowOpen && !wasOpen) {
          refreshCartThen(trackViewCart);
        }
        wasOpen = nowOpen;
      }).observe(drawer, { attributes: true, attributeFilter: ['class', 'open', 'aria-hidden'] });
    });

    // Directly bind click on cart buttons/icons across the site
    document.querySelectorAll('.js-header-cart-status-btn, .header__icon--cart a, a[href*="/cart"], [aria-controls="ecxCartDrawer"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setTimeout(function () {
          refreshCartThen(trackViewCart);
        }, 150);
      });
    });

    // Hook directly into window.ecxCartDrawer.openDrawer if available
    if (window.ecxCartDrawer && typeof window.ecxCartDrawer.openDrawer === 'function') {
      var origOpen = window.ecxCartDrawer.openDrawer;
      window.ecxCartDrawer.openDrawer = function () {
        var res = origOpen.apply(this, arguments);
        refreshCartThen(trackViewCart);
        return res;
      };
    }
  }

  // GA4 FIX (F-16): coupon was hardcoded 'NA' even when a discount was
  // applied in the drawer. Cart-level discounts appear on the live cart
  // object as cart_level_discount_applications.
  function currentCoupon() {
    var raw = CFG.cart && CFG.cart._raw;
    var apps = raw && raw.cart_level_discount_applications;
    if (apps && apps.length && apps[0].title) return apps[0].title;
    return 'NA';
  }

  var beginCheckoutPending = false;
  function trackBeginCheckout() {
    if (beginCheckoutPending) return; // GA4 FIX (F-16): dedupe -- several
    beginCheckoutPending = true;      // selectors below can share one click
    setTimeout(function () { beginCheckoutPending = false; }, 800);
    // Read by snippets/ga4-gokwik-checkout.liquid so the GoKwik popup opening
    // right after this click does not send a second begin_checkout_ce.
    CFG._beginCheckoutAt = Date.now();
    refreshCartThen(function () {
      var items = cartItemsFromConfig();
      if (!items.length) return;
      pushEvent('begin_checkout_ce', {
        currency: CFG.currency || 'INR',
        value: itemsValue(items),
        coupon: currentCoupon(),
        items: items
      });
    });
  }

  function bindCheckoutClicks() {
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[name="checkout"], [href*="/checkout"], button[type="submit"][name="checkout"], .shopify-payment-button__button');
      if (!btn) return;
      trackBeginCheckout();
    }, true);
  }

  function findCardItemByVariant(variantId) {
    // GA4 FIX (F-08): cart rows also carry data-ga4-item, and they report
    // item_list_id "NA". Prefer a product card, and never let a cart row
    // supply list attribution.
    var sel = '[data-ga4-item*="\\"variant_id\\":' + variantId + '"], [data-ga4-item*="\\"variant_id\\": ' + variantId + '"], [data-ga4-item-id="' + variantId + '"]';
    var all = Array.prototype.slice.call(document.querySelectorAll(sel));
    var el = all.filter(function (n) { return !n.hasAttribute('data-ga4-cart-line'); })[0] || all[0];
    if (el) return enrichItem(parseItem(el), el);
    if (isPdpProduct(variantId)) return pdpItem();
    return null;
  }

  // `src` (optional) is the sourceFor() result captured when the line was
  // added. Without it the line is matched against the page (view_cart etc.).
  function itemFromCartLine(line, src) {
    if (!line) return null;
    if (!src || typeof src !== 'object') src = null;
    var variant = line.variant_id || line.id;
    var fromDom = src ? src.item : findCardItemByVariant(variant);
    // A card with a pack-size picker (or the PDP product) describes its
    // default variant; when the line is another variant, keep the card's list /
    // categories but take id, variant title and price from the cart line.
    var exact = src ? !!src.exact
      : !(fromDom && fromDom.variant_id != null && String(fromDom.variant_id) !== String(variant));
    var srcList = src && src.list;
    var stored = readListAttr(variant, fromDom && fromDom.item_id, line.sku, line.product_id, line.id, line.handle);
    var meta = readItemMeta(variant, line.sku, exact && fromDom ? fromDom.item_id : null, line.id, line.product_id);
    var price = line.final_price != null ? line.final_price / 100 : line.price != null ? line.price / 100 : 0;
    var compare = line.original_price != null ? line.original_price / 100 : price;
    var discount = Math.max(0, money(compare - price));
    return {
      item_id: (exact && fromDom && real(fromDom.item_id)) || line.sku || String(line.variant_id || line.id),
      item_name: real(fromDom && fromDom.item_name) || real(meta.item_name) || line.product_title || line.title || 'NA',
      affiliation: CFG.shop_name || 'NA',
      // Item-level coupon = discount applied to this line (schema: "Pass
      // coupon code if not available pass NA").
      coupon: real(line.discounts && line.discounts[0] && line.discounts[0].title) ||
        real(line.line_level_discount_allocations && line.line_level_discount_allocations[0] &&
          line.line_level_discount_allocations[0].discount_application &&
          line.line_level_discount_allocations[0].discount_application.title) || 'NA',
      discount: discount,
      item_brand: real(fromDom && fromDom.item_brand) || real(meta.item_brand) || line.vendor || CFG.shop_name || 'NA',
      item_category: real(fromDom && fromDom.item_category) || real(meta.item_category) || 'NA',
      item_category2: real(fromDom && fromDom.item_category2) || real(meta.item_category2) || 'NA',
      item_category3: real(fromDom && fromDom.item_category3) || real(meta.item_category3) || 'NA',
      item_category4: real(fromDom && fromDom.item_category4) || real(meta.item_category4) || 'NA',
      item_category5: real(fromDom && fromDom.item_category5) || real(meta.item_category5) || 'NA',
      // GA4 FIX (F-17): line.properties._ga4_list_id is the value stamped by
      // stampListProps() at add-to-cart time -- the most durable source,
      // since it survives page reloads where the original product card is
      // gone from the DOM.
      item_list_id: real(line.properties && line.properties._ga4_list_id) || real(srcList && srcList.item_list_id) || real(fromDom && fromDom.item_list_id) || real(stored.item_list_id) || 'NA',
      item_list_name: real(line.properties && line.properties._ga4_list_name) || real(srcList && srcList.item_list_name) || real(fromDom && fromDom.item_list_name) || real(stored.item_list_name) || 'NA',
      // GA4 FIX (F-12 / Audit-25-08): Normalize "Default Title" + blank to "NA".
      // `real()` only rejects null/''/NA but not "Default Title", so we do an
      // explicit check here to match snippets/ga4-item.liquid behaviour.
      item_variant: (function() {
        var fromCard = exact && fromDom && fromDom.item_variant;
        var cached = meta.item_variant;
        var v = (fromCard && fromCard !== 'Default Title' && fromCard !== 'NA') ? fromCard
              : (line.variant_title && line.variant_title !== 'Default Title') ? line.variant_title
              : (cached && cached !== 'Default Title' && cached !== 'NA') ? cached
              : '';
        return v || 'NA';
      })(),
      price: money(price),
      quantity: line.quantity || 1,
      index: (fromDom && fromDom.index) || stored.index || 0,
      // internal -- removed by stripInternal() before any push
      product_id: line.product_id,
      variant_id: variant
    };
  }

  // GA4 FIX (Remaining changes 11-2026): cart lines carry no tags or
  // metafields, so a product nothing on the page described (bundle offers,
  // deal rail, SearchTap) went out with item_category..5 = "NA". Fill them
  // from /products/<handle>.js. Never holds an event back more than 1.5s.
  function completeItems(pairs) {
    var jobs = pairs.map(function (pair) {
      var it = pair.item;
      var handle = pair.line && pair.line.handle;
      if (!it || !handle || jsonChecked(handle)) return Promise.resolve(it);
      if (real(it.item_category) && real(it.item_category2) && real(it.item_category3)) return Promise.resolve(it);
      return fetchProductJson(handle).then(function (p) {
        if (!p) return it;
        var tc = tagCategories(p.tags);
        if (!real(it.item_category)) it.item_category = tc.cat || p.type || 'NA';
        if (!real(it.item_category2)) it.item_category2 = tc.sub || 'NA';
        if (!real(it.item_category3)) it.item_category3 = tc.con || 'NA';
        if (!real(it.item_brand)) it.item_brand = p.vendor || CFG.shop_name || 'NA';
        if (!real(it.item_name)) it.item_name = p.title || 'NA';
        saveItemMeta(it);
        markJsonChecked(handle);
        return it;
      });
    });
    return withTimeout(Promise.all(jobs), 1500, null);
  }

  function pluckItems(pairs) {
    return pairs.map(function (p) { return p.item; });
  }

  function trackAddToCart(items) {
    if (!items || !items.length) return;
    var clean = items.map(function (it) {
      saveListAttr(it);
      return stripInternal(it, false);
    });
    pushEvent('add_to_cart_ce', {
      currency: CFG.currency || 'INR',
      value: itemsValue(clean),
      items: clean
    });
  }

  function trackRemoveFromCart(items) {
    if (!items || !items.length) return;
    var clean = items.map(function (it) { return stripInternal(it, false); });
    pushEvent('remove_from_cart_ce', {
      currency: CFG.currency || 'INR',
      value: itemsValue(clean),
      items: clean
    });
  }

  // GA4 FIX (F-18): pairing the i-th row with CFG.cart.items[i] broke as soon
  // as a free-gift or deal row shifted the indices. Match on variant id.
  function enhanceCartLineMarkup() {
    if (!CFG.cart || !CFG.cart.items) return;
    var byVariant = {};
    CFG.cart.items.forEach(function (it) {
      if (it && it.variant_id != null) byVariant[String(it.variant_id)] = it;
    });
    document.querySelectorAll('.cart-item, [id^="cartItem-"], [data-ga4-cart-line]').forEach(function (row) {
      if (row.getAttribute('data-ga4-item')) return;
      var vid = row.getAttribute('data-variant-id');
      var item = vid ? byVariant[String(vid)] : null;
      if (!item) return;
      row.setAttribute('data-ga4-item', JSON.stringify(item));
    });
  }

  // GA4 FIX (F-06/F-07): rebuild CFG.cart.items from the live cart so drawer
  // events reflect what is actually on screen, with free gifts excluded.
  function refreshCartThen(done) {
    var url = (window.routes && window.routes.cart_url ? window.routes.cart_url : '/cart') + '.js';
    fetch(url, { credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (cart) {
        CFG.cart = CFG.cart || {};
        CFG.cart.item_count = cart.item_count;
        CFG.cart.total_price = (cart.total_price || 0) / 100;
        CFG.cart._raw = cart;
        var pairs = (cart.items || [])
          .filter(function (line) { return !isFreeLine(line); })
          .map(function (line) { return { item: itemFromCartLine(line), line: line }; })
          .filter(function (p) { return p.item; });
        CFG.cart.items = pluckItems(pairs);
        return completeItems(pairs).then(function () {
          if (typeof done === 'function') done(cart);
        });
      })
      .catch(function () { if (typeof done === 'function') done(null); });
  }

  function interceptCartFetch() {
    if (window.__perforaGA4FetchPatched) return;
    window.__perforaGA4FetchPatched = true;
    var nativeFetch = window.fetch;
    var previousCartItems = null;

    function snapshotCart(done) {
      refreshCartThen(function (cart) {
        if (!cart) return;
        previousCartItems = (cart.items || []).map(function (line) {
          return { key: line.key, variant_id: line.variant_id, quantity: line.quantity, line: line };
        });
        if (typeof done === 'function') done(cart);
      });
    }

    snapshotCart();

    // GA4 FIX (F-17): stamp the clicked card's list attribution onto the
    // outgoing /cart/add request as hidden ("_"-prefixed, so Shopify never
    // shows them in cart/checkout UI) line item properties. This is what lets
    // item_list_id / item_list_name survive all the way to the order-status
    // page purchase event in snippets/ga4-checkout.liquid, since that page has
    // no access to the sessionStorage the rest of this module relies on.
    function findVariantIdInFormData(fd) {
      return fd.get('id') || fd.get('id[]') || null;
    }

    // Variant ids in an outgoing /cart/add request body.
    function requestVariantIds(args) {
      var body = args[1] && args[1].body;
      var ids = [];
      try {
        if (typeof FormData !== 'undefined' && body instanceof FormData) {
          var fv = findVariantIdInFormData(body);
          if (fv) ids.push(String(fv));
        } else if (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) {
          if (body.get('id')) ids.push(String(body.get('id')));
        } else if (typeof body === 'string') {
          var parsed = null;
          try { parsed = JSON.parse(body); } catch (e) { parsed = null; }
          if (parsed && Array.isArray(parsed.items)) {
            parsed.items.forEach(function (li) { if (li && li.id) ids.push(String(li.id)); });
          } else if (parsed && parsed.id) {
            ids.push(String(parsed.id));
          } else if (!parsed) {
            var sp = new URLSearchParams(body);
            if (sp.get('id')) ids.push(String(sp.get('id')));
          }
        }
      } catch (e) {}
      return ids;
    }

    // sources: { variantId: sourceFor() result } captured for this request.
    // Only a real list is stamped -- an "NA" property is useless downstream.
    function stampListProps(args, sources) {
      function listFor(vid) {
        var l = listOfSource(sources[String(vid)]);
        return l && real(l.item_list_id) ? l : null;
      }
      try {
        var opts = args[1];
        if (!opts || !opts.body) return;
        var body = opts.body;

        if (typeof FormData !== 'undefined' && body instanceof FormData) {
          if (body.has('properties[_ga4_list_id]')) return; // already stamped
          var variantId = findVariantIdInFormData(body);
          var list = variantId && listFor(variantId);
          if (!list) return;
          body.append('properties[_ga4_list_id]', list.item_list_id);
          body.append('properties[_ga4_list_name]', list.item_list_name || list.item_list_id);
          return;
        }

        if (typeof body === 'string') {
          var parsed;
          try { parsed = JSON.parse(body); } catch (e) { parsed = undefined; }

          // Form-encoded body ("id=123&quantity=1"), e.g. GoKwik Buy Now via $.ajax
          if (parsed === undefined) {
            var sp = new URLSearchParams(body);
            var formId = sp.get('id');
            var lf = formId && !sp.has('properties[_ga4_list_id]') && listFor(formId);
            if (!lf) return;
            sp.append('properties[_ga4_list_id]', lf.item_list_id);
            sp.append('properties[_ga4_list_name]', lf.item_list_name || lf.item_list_id);
            args[1] = Object.assign({}, opts, { body: sp.toString() });
            return;
          }

          // Handle { items: [...] } array format (e.g. cart-deal-rail, multi-line add)
          if (parsed && Array.isArray(parsed.items)) {
            var changed = false;
            parsed.items = parsed.items.map(function (lineItem) {
              if (lineItem.properties && lineItem.properties._ga4_list_id) return lineItem;
              var l2 = lineItem.id && listFor(lineItem.id);
              if (!l2) return lineItem;
              lineItem.properties = Object.assign({}, lineItem.properties, {
                _ga4_list_id: l2.item_list_id,
                _ga4_list_name: l2.item_list_name || l2.item_list_id
              });
              changed = true;
              return lineItem;
            });
            if (changed) args[1] = Object.assign({}, opts, { body: JSON.stringify(parsed) });
            return;
          }

          // Handle single { id: ... } format
          if (!parsed || parsed.properties && parsed.properties._ga4_list_id) return;
          var l1 = parsed.id && listFor(parsed.id);
          if (!l1) return;
          parsed.properties = Object.assign({}, parsed.properties, {
            _ga4_list_id: l1.item_list_id,
            _ga4_list_name: l1.item_list_name || l1.item_list_id
          });
          args[1] = Object.assign({}, opts, { body: JSON.stringify(parsed) });
        }
      } catch (e) {}
    }

    function cartRequestKind(url, method) {
      method = String(method || 'GET').toUpperCase();
      if (method === 'GET') return null;
      url = String(url || '');
      if (/\/cart\/add(\.js)?(\?|$)/.test(url)) return 'add';
      if (/\/cart\/change(\.js)?(\?|$)/.test(url)) return 'change';
      if (/\/cart\/update(\.js)?(\?|$)/.test(url)) return 'update';
      return null;
    }

    // Before the request goes out: resolve where each added variant came from
    // (while the click that triggered it is still the last interaction) and
    // stamp the list onto the request. Returns the per-variant sources.
    function prepareAdd(args) {
      var sources = {};
      var reqIds = requestVariantIds(args);
      reqIds.forEach(function (vid) { sources[vid] = sourceFor(vid, null, reqIds.length); });
      stampListProps(args, sources);
      return sources;
    }

    // Shared by the fetch and XMLHttpRequest wrappers.
    function handleCartResponse(kind, data, addSources, before) {
      if (!data) return;
      if (kind === 'add') {
        var lines = Array.isArray(data.items) ? data.items : data.id ? [data] : [];
        // GA4 FIX (F-07): never fire add_to_cart for auto-added free gifts.
        lines = lines.filter(function (l) { return !isFreeLine(l); });
        var addPairs = lines.map(function (l) {
          var vid = String(l.variant_id || l.id);
          var src = (addSources && addSources[vid]) || sourceFor(vid, l.product_id, lines.length);
          return { item: itemFromCartLine(l, src), line: l };
        }).filter(function (p) { return p.item; });
        if (addPairs.length) {
          completeItems(addPairs).then(function () { trackAddToCart(pluckItems(addPairs)); });
        }
        snapshotCart();
        return;
      }
      snapshotCart(function (cart) {
        if (!before) return;
        var afterMap = {};
        var beforeMap = {};
        (cart.items || []).forEach(function (line) { afterMap[line.key] = line; });
        before.forEach(function (prev) { beforeMap[prev.key] = prev; });

        var removed = [];
        var added = [];

        // Detect removals and quantity decreases
        before.forEach(function (prev) {
          if (isFreeLine(prev.line)) return; // GA4 FIX (F-07)
          var next = afterMap[prev.key];
          if (!next) {
            var item = itemFromCartLine(prev.line);
            if (item) { item.quantity = prev.quantity; removed.push({ item: item, line: prev.line }); }
          } else if (next.quantity < prev.quantity) {
            var item2 = itemFromCartLine(next);
            if (item2) { item2.quantity = prev.quantity - next.quantity; removed.push({ item: item2, line: next }); }
          }
        });

        // Detect quantity increases (fires add_to_cart for the delta)
        (cart.items || []).forEach(function (next) {
          if (isFreeLine(next)) return;
          var prev = beforeMap[next.key];
          if (!prev) {
            // Brand new line added via change/update (unusual but possible)
            var itemNew = itemFromCartLine(next);
            if (itemNew) added.push({ item: itemNew, line: next });
          } else if (next.quantity > prev.quantity) {
            var itemInc = itemFromCartLine(next);
            if (itemInc) { itemInc.quantity = next.quantity - prev.quantity; added.push({ item: itemInc, line: next }); }
          }
        });

        if (removed.length) completeItems(removed).then(function () { trackRemoveFromCart(pluckItems(removed)); });
        if (added.length) completeItems(added).then(function () { trackAddToCart(pluckItems(added)); });
      });
    }

    window.fetch = function () {
      var args = arguments;
      var input = args[0];
      var url = typeof input === 'string' ? input : input && input.url ? input.url : '';
      var method = (args[1] && args[1].method) || (input && input.method) || 'GET';
      var kind = cartRequestKind(url, method);
      var before = previousCartItems ? previousCartItems.slice() : null;
      var addSources = kind === 'add' ? prepareAdd(args) : null;

      return nativeFetch.apply(this, args).then(function (response) {
        if (kind) {
          response.clone().json()
            .then(function (data) { handleCartResponse(kind, data, addSources, before); })
            .catch(function () {});
        }
        return response;
      });
    };

    // GA4 FIX (GoKwik checkout): GoKwik's Buy Now adds the product with
    // jQuery $.ajax / XMLHttpRequest, which the fetch wrapper never saw -- so
    // Buy Now sent no add_to_cart_ce. Same handling for XHR cart requests.
    if (window.XMLHttpRequest && !window.__perforaGA4XhrPatched) {
      window.__perforaGA4XhrPatched = true;
      var xhrProto = window.XMLHttpRequest.prototype;
      var nativeOpen = xhrProto.open;
      var nativeSend = xhrProto.send;
      xhrProto.open = function (method, url) {
        this.__ga4Cart = cartRequestKind(url, method);
        return nativeOpen.apply(this, arguments);
      };
      xhrProto.send = function (body) {
        var xhr = this;
        var kind = xhr.__ga4Cart;
        if (!kind) return nativeSend.apply(xhr, arguments);
        var before = previousCartItems ? previousCartItems.slice() : null;
        var addSources = null;
        if (kind === 'add') {
          var pseudo = [null, { body: body }];
          addSources = prepareAdd(pseudo);
          body = pseudo[1].body; // stamped copy (JSON body) or the same FormData
        }
        xhr.addEventListener('load', function () {
          if (xhr.status < 200 || xhr.status >= 300) return;
          var data = null;
          try {
            data = xhr.responseType === 'json' ? xhr.response : JSON.parse(xhr.responseText);
          } catch (e) { data = null; }
          handleCartResponse(kind, data, addSources, before);
        });
        return nativeSend.call(xhr, body);
      };
    }
  }

  // GA4 FIX (F-09): the observer fires at threshold 0.5, but the sibling filter
  // used to accept any pixel of overlap -- so a card peeking into a carousel
  // was reported as viewed. Same 50% test on both sides now.
  function isMostlyVisible(el) {
    var rect = el.getBoundingClientRect();
    var area = rect.width * rect.height;
    if (!area) return false;
    var vw = window.innerWidth || document.documentElement.clientWidth;
    var vh = window.innerHeight || document.documentElement.clientHeight;
    var w = Math.max(0, Math.min(rect.right, vw) - Math.max(rect.left, 0));
    var h = Math.max(0, Math.min(rect.bottom, vh) - Math.max(rect.top, 0));
    return (w * h) / area >= 0.5;
  }

  function observeViewport() {
    if (!('IntersectionObserver' in window)) {
      document.querySelectorAll('[data-ga4-list]').forEach(function (list) {
        trackViewItemList(list, Array.prototype.slice.call(list.querySelectorAll('[data-ga4-item]')));
      });
      document.querySelectorAll('[data-ga4-promo]').forEach(trackViewPromotion);
      return;
    }

    listObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        if (el.hasAttribute('data-ga4-promo')) {
          trackViewPromotion(el);
          listObserver.unobserve(el);
          return;
        }
        if (el.hasAttribute('data-ga4-item')) {
          if (el.hasAttribute('data-ga4-pending')) return;
          var list = el.closest('[data-ga4-list]');
          if (!list) return;
          // Cards still waiting for their product data are reported once it
          // arrives (stampDynamicCard re-observes them).
          var visibles = Array.prototype.slice
            .call(list.querySelectorAll('[data-ga4-item]'))
            .filter(function (n) { return !n.hasAttribute('data-ga4-pending') && isMostlyVisible(n); });
          trackViewItemList(list, visibles);
        }
      });
    }, { threshold: 0.5 });

    function observeAll(root) {
      root = root || document;
      stampSliderPromos(root);
      scheduleDynamicScan();
      var promos = toArray(root.querySelectorAll('[data-ga4-promo]'));
      if (root.matches && root.matches('[data-ga4-promo]')) promos.push(root);
      promos.forEach(function (el) {
        if (!viewedPromos.has(el)) listObserver.observe(el);
      });
      var items = toArray(root.querySelectorAll('[data-ga4-list] [data-ga4-item]'));
      if (root.matches && root.matches('[data-ga4-item]') && root.closest('[data-ga4-list]')) items.push(root);
      items.forEach(function (el) {
        if (!el.hasAttribute('data-ga4-pending')) listObserver.observe(el);
      });
      bindPromoClicks(root);
      bindItemClicks(root);
    }

    observeAllRef = observeAll;
    observeAll(document);

    var mo = new MutationObserver(function (mutations) {
      mutations.forEach(function (m) {
        m.addedNodes.forEach(function (node) {
          if (node.nodeType !== 1) return;
          observeAll(node);
        });
      });
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }

  // ── Lists rendered outside Liquid ─────────────────────────────────────────
  // GA4 FIX (Remaining changes 11-2026): SearchTap renders the search results
  // page and the search overlay in the browser, so those cards had no
  // data-ga4-item and view_item_list / select_item never fired there. The old
  // SearchTap hook also saved "Recommendation Products" as the list for every
  // card it merely rendered, which is why products opened from search showed
  // up on the PDP as a recommendation. Bundle cards on the live theme have no
  // GA4 markup either.
  //
  // Each card below is stamped with a full GA4 item built from
  // /products/<handle>.js and then handled by the normal viewport observer;
  // list attribution is only saved when the shopper selects a card.
  //   search results page   -> "search_result - <search term>"
  //   overlay, before typing -> "RECOMMENDED FOR YOU"
  //   overlay, while typing  -> "search_result - <typed term>"
  //   PDP bundle cards       -> "Bundle Offers" (or the grid's data-ga4-list-name)
  function searchTermFromUrl() {
    try { return (new URLSearchParams(window.location.search).get('q') || '').trim(); }
    catch (e) { return ''; }
  }

  function searchInputTerm() {
    var inp = document.querySelector('#st-search, .st-search-input, .st-search-root input[type="search"], .st-search-root input[type="text"]');
    return inp && inp.value ? inp.value.trim() : '';
  }

  function searchList(term) {
    var name = 'search_result - ' + (term || 'NA');
    return { id: name, name: name };
  }

  var DYNAMIC_LISTS = [
    {
      container: '#st-results-list',
      card: '.st-product-card',
      list: function () { return searchList(searchTermFromUrl() || real(CFG.search_term) || searchInputTerm()); }
    },
    {
      container: '#st-product-wrapper.st-recommended-cards',
      card: '.st-product-card',
      list: function () { return { id: 'RECOMMENDED FOR YOU', name: 'RECOMMENDED FOR YOU' }; }
    },
    {
      container: '#st-product-wrapper:not(.st-recommended-cards)',
      card: '.st-product-card',
      list: function () { return searchList(searchInputTerm() || searchTermFromUrl()); }
    },
    {
      container: '.bundle-offers .bundle-grid',
      card: '.bundle-card',
      list: function (c) {
        var name = realAttr(c, 'data-ga4-list-name') || 'Bundle Offers';
        return { id: realAttr(c, 'data-ga4-list-id') || name, name: name };
      }
    }
  ];

  function dynamicCardInfo(card) {
    var link = card.querySelector('a[href*="/products/"]');
    var idInput = card.querySelector('input[name="id"]');
    var titleEl = card.querySelector('.bundle-product-title, .st-name, [class*="product-title"], [class*="product-name"]');
    var img = card.querySelector('img[alt]');
    return {
      handle: card.getAttribute('data-st-product-handle') || (link ? handleFromUrl(link.getAttribute('href')) : ''),
      variantId: card.getAttribute('data-st-product-activevariant-id') || (idInput ? idInput.value : ''),
      productId: card.getAttribute('data-st-product-id') || '',
      name: card.getAttribute('data-st-product-name') ||
        (titleEl && titleEl.textContent.replace(/\s+/g, ' ').trim()) ||
        (img && real(img.getAttribute('alt'))) || ''
    };
  }

  function stampDynamicCard(card, list, index) {
    // Liquid already rendered a full item for this card (repo bundle section).
    if (card.hasAttribute('data-ga4-item') && !card.hasAttribute('data-ga4-dynamic')) return;
    var info = dynamicCardInfo(card);
    if (!info.handle && !info.variantId) return;
    var key = [list.id, info.productId, info.variantId, info.handle, index].join('|');
    if (card._ga4Key === key) return;
    card._ga4Key = key;
    // Provisional item so a click before the product data arrives still
    // carries the right list.
    var meta = readItemMeta(info.variantId, info.productId);
    var provisional = {
      item_id: String(info.variantId || info.productId || info.handle),
      item_name: info.name || real(meta.item_name) || 'NA',
      item_list_id: list.id,
      item_list_name: list.name,
      index: index,
      quantity: 1,
      variant_id: info.variantId,
      product_id: info.productId,
      handle: info.handle
    };
    if (listObserver) listObserver.unobserve(card);
    card.setAttribute('data-ga4-dynamic', '');
    card.setAttribute('data-ga4-pending', '');
    card.setAttribute('data-ga4-item', JSON.stringify(provisional));
    card.setAttribute('data-ga4-item-id', String(info.variantId || info.productId || info.handle));
    fetchProductJson(info.handle).then(function (p) {
      if (card._ga4Key !== key) return; // re-rendered meanwhile
      var item = p ? itemFromProductJson(p, info.variantId, list, index) : provisional;
      card.setAttribute('data-ga4-item', JSON.stringify(item));
      if (p) saveItemMeta(item);
      card.removeAttribute('data-ga4-pending');
      if (observeAllRef) observeAllRef(card);
    });
  }

  // The native search template (hidden behind SearchTap on the live theme)
  // still calls its list "search_results"; align it with the SearchTap name.
  function normalizeNativeSearchList() {
    var term = searchTermFromUrl() || real(CFG.search_term);
    if (!term) return;
    var list = searchList(term);
    document.querySelectorAll('[data-ga4-list][data-ga4-list-id="search_results"]').forEach(function (c) {
      c.setAttribute('data-ga4-list-id', list.id);
      c.setAttribute('data-ga4-list-name', list.name);
      c.querySelectorAll('[data-ga4-item]').forEach(function (el) {
        var it = parseItem(el);
        if (!it) return;
        it.item_list_id = list.id;
        it.item_list_name = list.name;
        el.setAttribute('data-ga4-item', JSON.stringify(it));
      });
    });
  }

  function scanDynamicLists() {
    DYNAMIC_LISTS.forEach(function (def) {
      document.querySelectorAll(def.container).forEach(function (container) {
        var cards = container.querySelectorAll(def.card);
        if (!cards.length) return;
        var list = def.list(container);
        container.setAttribute('data-ga4-list', '');
        container.setAttribute('data-ga4-list-id', list.id);
        container.setAttribute('data-ga4-list-name', list.name);
        toArray(cards).forEach(function (card, i) { stampDynamicCard(card, list, i); });
      });
    });
    normalizeNativeSearchList();
  }

  var dynamicScanTimer = null;
  function scheduleDynamicScan() {
    clearTimeout(dynamicScanTimer);
    dynamicScanTimer = setTimeout(scanDynamicLists, 120);
  }

  // One delegated listener: select_item for dynamic cards, including clicks
  // that land before the card's product data has loaded.
  function bindDynamicSelect() {
    document.addEventListener('click', function (e) {
      var card = e.target.closest && e.target.closest('[data-ga4-dynamic][data-ga4-item]');
      if (!card) return;
      if (e.target.closest('button, [type="submit"], input, select, .st-action-button, [class*="add-to-cart"]')) return;
      if (!e.target.closest('a[href], .st-outer-box, .st-link')) return;
      trackSelectItem(card);
    }, true);
  }

  window.PerforaGA4 = Object.assign(CFG, {
    pushEvent: pushEvent,
    trackAddToCart: trackAddToCart,
    trackRemoveFromCart: trackRemoveFromCart,
    trackBeginCheckout: trackBeginCheckout,
    saveListAttr: saveListAttr,
    // GA4 FIX (Audit-25-08): exposed so shop-by-concern.js (and any other
    // dynamic section) can ask the IntersectionObserver to re-scan newly
    // visible items after a tab/carousel switch without resetting state.
    reobserve: function (root) { if (observeAllRef) observeAllRef(root); },
    // Used by snippets/ga4-gokwik-checkout.liquid: schema items for a cart
    // GoKwik reports (free gifts removed, list attribution + categories
    // filled) and for the live cart when GoKwik sends no cart.
    itemsFromCartLines: function (lines) {
      var pairs = (lines || [])
        .filter(function (l) { return l && !isFreeLine(l); })
        .map(function (l) { return { item: itemFromCartLine(l), line: l }; })
        .filter(function (p) { return p.item; });
      return completeItems(pairs).then(function () {
        return pairs.map(function (p) { return stripInternal(p.item, false); });
      });
    },
    freshCartItems: function () {
      return new Promise(function (resolve) {
        refreshCartThen(function () { resolve(cartItemsFromConfig()); });
      });
    },
    currentCoupon: currentCoupon,
    debug: false
  });

  ready(function () {
    seedItemMeta();
    normalizeNativeSearchList(); // before the observer reports those cards
    interceptCartFetch();
    enhanceCartLineMarkup();
    observeViewport();
    scanDynamicLists();
    trackViewItem();
    if (CFG.page_type === 'cart_page') trackViewCart();
    bindCartDrawerOpen();
    bindCheckoutClicks();
    bindDynamicSelect();
  });
})();