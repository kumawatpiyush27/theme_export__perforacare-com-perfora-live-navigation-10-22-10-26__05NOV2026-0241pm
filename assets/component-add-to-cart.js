class ECXVariantSelector extends HTMLElement {
  constructor() {
    super();
  }

  init() {
    this.$ = this.querySelector.bind(this);
    this.$$ = this.querySelectorAll.bind(this);

    this.elms = {
      radio_elms: this.$$(".js-variant-radio-item"),
      radio_container_elms: this.$$(".js-variant-radio-container"),
      form: ECXHelper.qs(`#productForm-${this.dataset.section}`),
      price: ECXHelper.qs(`#productPrice-${this.dataset.section}`),
      installment_form: ECXHelper.qs(`#productFormInstallment-${this.dataset.section}`),
      product_form: ECXHelper.qs(`ecx-prd-frm[data-section="${this.dataset.section}"]`),
      inventory_tracking: ECXHelper.qs(`#inventoryTracking-${this.dataset.section}`),
      variant_picker: ECXHelper.qs(`#variantPicker-${this.dataset.section}`),
      quantity_input: ECXHelper.qs(`#productQuantity-${this.dataset.section}`),
      slideshow: ECXHelper.qs(`ecx-prd-slideshow[data-section="${this.dataset.section}"]`),
      thumb_carousel: ECXHelper.qs(`.js-product-media-wrapper[data-section="${this.dataset.section}"]`),
      product_sticky_info: ECXHelper.qs(`#productStickyInfo-${this.dataset.section}`),
      carousel: ECXHelper.qs(`ecx-carousel[data-section-id="${this.dataset.section}"]`),
      variant_options: this.$$(".js-variant-option-value"),
      sku: ECXHelper.qs(`#sku-${this.dataset.section}`),
    };

    this.price_selector = `#productPrice-${this.dataset.section}`;
    this.inventory_tracking_selector = `#inventoryTracking-${this.dataset.section}`;
    this.variant_picker_selector = `#variantPicker-${this.dataset.section}`;
    this.quantity_input_selector = `#productQuantity-${this.dataset.section}`;
    this.slideshow_selector = `ecx-prd-slideshow[data-section="${this.dataset.section}"]`;
    this.sku_selector = `#sku-${this.dataset.section}`;

    this.variantData = this.setSelectedVariants(this);

    this.updateProductStickyInfo(this.variantData);
    this.updateSelectedVariants(this.variantData);
    this.bindEventHandlers();
  }

  setSelectedVariants(node) {
    return JSON.parse(node.querySelector('[data-selected-variant][type="application/json"]').textContent);
  }

  connectedCallback() {
    this.init();
  }
  /**
   * bind event handler to web component elements
   */
  bindEventHandlers() {
    this.addEventListener("change", () => this.onVariantChangeHandle());
  }

  onVariantChangeHandle() {
    this.toggleAddButton(true);
    this.removeErrorMessage();
    this.updateStickyFromLocalVariant();
    this.renderProductInfo();
  }

  /**
   * Load Product JSON once and cache for instant variant lookup
   */
  async ensureProductJson() {
    if (this.productJson) return this.productJson;
    if (!this.productJsonPromise) {
      const productJsonUrl = `${this.dataset.url}.js`;
      this.productJsonPromise = fetch(productJsonUrl)
        .then(r => r.json())
        .then(json => {
          this.productJson = json;
          return json;
        })
        .catch(() => null);
    }
    return this.productJsonPromise;
  }

  /**
   * Get selected options array in order (option1, option2, option3)
   */
  getSelectedOptionsOrdered() {
    const checked = Array.from(this.querySelectorAll('.js-variant-item:checked'));
    const tuples = checked.map(input => {
      const data = input.getAttribute('data-variant-value');
      const value = input.value;
      const idx = data ? parseInt(data.split('-').pop(), 10) : 0;
      return [idx, value];
    });
    tuples.sort((a, b) => a[0] - b[0]);
    return tuples.map(t => t[1]);
  }

  /**
   * Find matching variant from options in Product JSON
   */
  findVariantFromOptions(productJson, options) {
    if (!productJson?.variants || !options?.length) return null;
    return productJson.variants.find(v => {
      const o1 = v.option1 || null;
      const o2 = v.option2 || null;
      const o3 = v.option3 || null;
      return (
        (options[0] ?? null) === o1 &&
        (options[1] ?? null) === o2 &&
        (options[2] ?? null) === o3
      );
    }) || null;
  }

  /**
   * Normalize variant JSON to always have featured_media
   */
  normalizeVariantMedia(variant) {
    if (!variant) return null;
    if (variant.featured_media) return variant;
    if (variant.featured_image) {
      const fi = variant.featured_image;
      return {
        ...variant,
        featured_media: {
          id: fi.id || null,
          preview_image: { src: fi.src, width: fi.width, height: fi.height }
        }
      };
    }
    return variant;
  }

  /**
   * Update sticky image immediately when user changes option, without waiting for fetch
   */
  async updateStickyFromLocalVariant() {
    const json = await this.ensureProductJson();
    if (!json) return;
    const options = this.getSelectedOptionsOrdered();
    const variant = this.findVariantFromOptions(json, options);
    if (!variant) return;
    const normalized = this.normalizeVariantMedia(variant);
    this.updateProductStickyInfo(normalized);
    this.setActiveMedia(normalized);
  }

  toggleAddButton(disable = true, text, modifyClass = true) {
    console.log("toggleAddButton addt-cartjs");
     window.freeGift();
    let form = this.elms.form;
    if (!form) return;
    let addBtn = form.querySelector(".js-product-form-submit-btn");
    let addBtnText = addBtn.querySelector(".js-product-form-submit-btn-text");

    if (!addBtn) return;
    if (disable) {
      addBtn.setAttribute("disabled", "disabled");
      if (text) addBtnText.textContent = text;
    } else {
      addBtn.removeAttribute("disabled");
      addBtnText.textContent = ECXLanguage.product.PRODUCT_ADD_TO_CART;
    }

    if (!modifyClass) return;
    
    // Toggle button classes based on availability (similar to Liquid logic)
    if (disable) {
      // When disabled/unavailable: use btn-secondary (no animation)
      addBtn.classList.remove("btn-secondary--animate");
      addBtn.classList.add("btn-secondary");
    } else {
      // When available: use btn-secondary--animate (with animation)
      addBtn.classList.remove("btn-secondary");
      addBtn.classList.add("btn-secondary--animate");
    }
  }

  updateSelectedVariants(variant) {
    if (!variant?.options) return;

    variant.options.forEach((e, index) => {
      const variantValue = `${e}-${index}`.replace(/"/g, '\\"');
      const selectedElement = this.$(`.js-variant-item[data-variant-value="${variantValue}"]`);
      if (selectedElement) {
        const variantName = selectedElement.getAttribute("data-variant-name") || selectedElement.getAttribute("name");
        const optionValue = selectedElement.dataset.optionVariantValue;
        if (variantName) {
          const targetElement = this.$(`.js-variant-radio-option-name[data-option-name="${variantName.replace(/"/g, '\\"')}"]`);
          if (targetElement) targetElement.innerHTML = e;

          const targetSelectElement = this.$(`.js-variant-select-option-name[data-option-name="${variantName.replace(/"/g, '\\"')}"]`);
          if (targetSelectElement) {
            targetSelectElement.innerHTML = optionValue || e;
          }
        }
      }
    });
  }


  updateProductStickyInfo(variant) {
    const { product_sticky_info, price } = this.elms;
    if (!product_sticky_info || !variant) return;

    // Cache sticky elements for better performance
    if (!this.cachedStickyElements) {
      this.cachedStickyElements = {
        variantElement: product_sticky_info.querySelector(".js-product-sticky-info-variant"),
        priceElement: product_sticky_info.querySelector(".js-product-sticky-info-price"),
        imageElement: product_sticky_info.querySelector('.js-product-sticky-info-image'),
        quantityInput: product_sticky_info.querySelector(".js-quantity-input"),
        idInput: product_sticky_info.querySelector(`[name="id"]`)
      };
    }

    const { variantElement, priceElement, imageElement, quantityInput, idInput } = this.cachedStickyElements;

    // Update elements safely
    if (variantElement) variantElement.innerHTML = variant.title || '';
    if (priceElement && price) priceElement.innerHTML = price.innerHTML;
    if (quantityInput) quantityInput.value = 1;
    if (idInput) idInput.value = variant.id;

    // Update sticky image to current variant featured media if available
    try {
      const media = variant.featured_media || null;
      const placeholderEl = product_sticky_info.querySelector('.js-sticky-placeholder');
      if (placeholderEl) placeholderEl.hidden = !!(media && media.preview_image);
      if (imageElement) imageElement.hidden = !(media && media.preview_image);
      if (imageElement && media && media.preview_image) {
        let instantSrc = null;
        if (this.elms?.slideshow && media.id) {
          const mediaSelector = `[data-media-id="${this.sectionId}-${media.id}"] img`;
          const slideImg = this.elms.slideshow.querySelector(mediaSelector);
          if (slideImg && (slideImg.currentSrc || slideImg.src)) {
            instantSrc = slideImg.currentSrc || slideImg.src;
          }
        }

        if (instantSrc) {
          imageElement.removeAttribute('srcset');
          imageElement.removeAttribute('sizes');
          imageElement.loading = 'eager';
          imageElement.src = instantSrc;
          imageElement.alt = variant.title || imageElement.alt || '';
          return;
        }

        const buildSizedImageUrl = (src, width) => src.replace(/\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i, `_${width}x.$1$2`);
        const preview = media.preview_image;
        const candidate = typeof preview.src === 'string' ? buildSizedImageUrl(preview.src, 200) : preview.src;

        if (candidate) {
          const preloader = new Image();
          preloader.decoding = 'async';
          preloader.onload = () => {
            imageElement.removeAttribute('srcset');
            imageElement.removeAttribute('sizes');
            imageElement.loading = 'eager';
            imageElement.src = candidate;
            imageElement.alt = variant.title || imageElement.alt || '';
          };
          preloader.src = candidate;
        }
      }
    } catch (err) {
      // Silently ignore media errors to avoid impacting UX
    }
  }

  removeErrorMessage() {
    if (this.elms.product_form) this.elms.product_form.handleErrorMessage();
  }

  updatePickupAvailability(variant) {
    const pickUpAvailability = ECXHelper.qs("ecx-pickup-avail");
    if (!pickUpAvailability) return;

    if (variant && variant.available) {
      pickUpAvailability.fetchAvailability(variant.id);
    } else {
      pickUpAvailability.removeAttribute("available");
      pickUpAvailability.classList.remove("d-block");
      pickUpAvailability.classList.add("d-none");
      pickUpAvailability.innerHTML = "";
    }
  }

  getSelectedVariantValue() {
    return Array.from(this.querySelectorAll('.js-variant-item:checked')).map(el => el.dataset.optionValueId);
  }

  buildRequestUrlWithParams(url, optionValues) {
    const params = new URLSearchParams({ section_id: this.dataset.section });
    if (optionValues.length) params.append("option_values", optionValues.join(","));
    return `${url}?${params.toString()}`;
  }

  async renderProductInfo() {
    const productUrl = this.dataset.url;
    const optionValues = this.getSelectedVariantValue();
    const requestUrl = this.buildRequestUrlWithParams(productUrl, optionValues);

    try {
      const response = await fetch(requestUrl);
      if (!response.ok) throw new Error("Network response was not ok");

      const html = await response.text();
      const markup = new DOMParser().parseFromString(html, "text/html");

      const variant = this.setSelectedVariants(markup);

      if (!variant) return this.setUnavailable();

      this.updateUI(markup, variant);
    } catch (err) {
      console.error("Error fetching product info:", err);
      this.setUnavailable();
    }
  }

  checkInventory(markup) {
    const dest = this.elms.inventory_tracking;
    const src = markup.querySelector(this.inventory_tracking_selector);
    if (dest) dest.innerHTML = src?.innerHTML ?? "";
  }

  updateOptionValues(markup) {
    const src = markup.querySelector('.js-variant-picker');
    const dest = this.elms.variant_picker;
    if (src && dest) dest.innerHTML = src.innerHTML;
  }

  updateUI(markup, variant) {
    this.updatePickupAvailability(variant);
    this.checkInventory(markup);
    this.updateVariantInput(variant);
    this.updateOptionValues(markup);

    this.updateURL(variant);

    // if (!this.closest('.js-quick-buy-block') && !this.quickView && !this.closest('.js-bundle-product')) {
    //   this.updateURL(variant);
    // }

    this.setActiveMedia(variant);
    this.updatePrice(markup);
    this.updateSku(markup);
    this.updateQuantity(markup);
    this.updateProductStickyInfo(variant);
    this.updateSelectOptions(markup, variant);
    this.updateSlideshow(markup);
    this.updateAddToCartState(variant);
  }

  updateAddToCartState(variant) {
    this.toggleAddButton(!variant.available, ECXLanguage.product.PRODUCT_SOLD_OUT);
    this.toggleAddButtonSticky(!variant.available, ECXLanguage.product.PRODUCT_SOLD_OUT);
  }

  updateSlideshow(markup) {
    if (this.elms.slideshow?.hide_variant === "false") {
      const src = markup.querySelector(this.slideshow_selector);
      if (src && this.elms.slideshow) {
        this.elms.slideshow.innerHTML = src.innerHTML;
        this.elms.slideshow.bindEventHandlers();
      }
    }
  }

  updateSelectOptions(markup, variant) {
    const srcItems = markup.querySelectorAll('ecx-select .js-variant-select-item');
    const destItems = this.querySelectorAll('ecx-select .js-variant-select-item');
    srcItems.forEach((src, i) => {
      if (destItems[i]) destItems[i].innerHTML = src.innerHTML;
    });
    this.updateSelectedVariants(variant);
  }

  updateQuantity(markup) {
    console.log("upate quantity");
    const msgDest = this.elms.quantity_input?.querySelector('.js-max-quantity-message');
    const msgSrc = markup.querySelector(this.quantity_input_selector)?.querySelector('.js-max-quantity-message');
    if (msgDest) {
      msgDest.classList.add('d-none-important');
      msgDest.innerHTML = msgSrc?.innerHTML ?? "";
    }
    const inputSrc = markup.querySelector(this.quantity_input_selector);
    if (this.elms.quantity_input) this.elms.quantity_input.innerHTML = inputSrc?.innerHTML ?? "";
     window.freeGift();
  }

  updatePrice(markup) {
    const src = markup.querySelector(this.price_selector);
    if (src && this.elms.price) {
      this.elms.price.innerHTML = src.innerHTML;
      this.elms.price.classList.remove("d-none-important");
    }
  }

  updateSku(markup) {
    const src = markup.querySelector(this.sku_selector);
    if (this.elms.sku) this.elms.sku.innerHTML = src?.innerHTML ?? "";
  }

  setUnavailable() {
    let form = this.elms.form;
    let inventoryTracking = this.elms.inventory_tracking;
    if (!form) return;
    let addBtn = form.querySelector(".js-product-form-submit-btn");
    let addBtnText = addBtn.querySelector(".js-product-form-submit-btn-text");
    if (!addBtn) return;
    inventoryTracking.setAttribute('hidden', 'true');
    addBtnText.textContent = ECXLanguage.product.PRODUCT_UNAVAILABLE;
    if (this.elms.price) this.elms.price.classList.add("visibility-hidden");
    
    // Apply unavailable button styling (no animation)
    addBtn.classList.remove("btn-secondary--animate");
    addBtn.classList.add("btn-secondary");
    addBtn.setAttribute("disabled", "disabled");
  }

  updateVariantInput(variant) {
    if (!variant) return;
    const forms = [this.elms.form, this.elms.installment_form];
    const stockStatus = ECXHelper.qs('.js-inventory-tracking');
    stockStatus?.classList.remove('d-none');
    forms.forEach(f => {
      if (f) {
        const input = f.querySelector('input[name="id"]');
        if (input) {
          input.value = variant.id;
          input.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }
    });
    
    // Re-enhance payment buttons after variant change
    if (window.Shopify?.PaymentButton) {
      requestAnimationFrame(() => {
        // Main installment form payment button
        if (this.elms.installment_form) {
          const paymentContainer = this.elms.installment_form.querySelector('.shopify-payment-button');
          if (paymentContainer && typeof ECXCustomComponent !== 'undefined' && ECXCustomComponent.enhancePaymentButtons) {
            ECXCustomComponent.enhancePaymentButtons(paymentContainer);
          }
        }
        
        // Sticky bar payment button
        const stickyForm = document.querySelector('ecx-prd-frm-sticky form');
        if (stickyForm) {
          const stickyPaymentContainer = stickyForm.querySelector('.shopify-payment-button');
          if (stickyPaymentContainer && typeof ECXCustomComponent !== 'undefined' && ECXCustomComponent.enhancePaymentButtons) {
            ECXCustomComponent.enhancePaymentButtons(stickyPaymentContainer);
          }
        }
      });
    }
  }

  updateURL(variant) {
    if (!variant || this.dataset.updateUrl === "false") return;
    window.history.replaceState({}, "", `${this.dataset.url}?variant=${variant.id}`);
  }

  setActiveMedia(variant) {
    if (variant.featured_media) {
      let mediaId = variant.featured_media.id;

      let activeMedia = this.elms.slideshow.querySelector(`ecx-carousel-itm[data-media-id="${this.dataset.section}-${mediaId}"]`);

      let activeThumb = this.elms.slideshow.querySelector(`ecx-vert-carousel-itm[data-media-target-id="${this.dataset.section}-${mediaId}"]`);

      if (!window.matchMedia("(max-width: 768px)").matches) {
        this.elms.slideshow.querySelectorAll(".js-product-slideshow-item").forEach(element => {
          element.classList.remove("d-block");
          this.elms.slideshow.hide_variant == "true" && element.classList.add("d-none");
        });

        this.elms.slideshow.querySelectorAll(".js-product-slideshow-thumb").forEach(element => {
          element.classList.remove("is-active-item");
        });

        activeMedia.classList.add("d-block");
        if (this.elms.slideshow.hide_variant == "true") {
          activeMedia.classList.remove("d-none");
        }
      } else {
        this.elms.carousel.querySelector(".js-carousel-items").scrollTo({
          left: activeMedia.offsetLeft,
          behavior: "smooth",
        });
      }

      if (activeThumb) {
        activeThumb.classList.add("is-active-item");
        this.elms.thumb_carousel.querySelector(".js-carousel-items").scrollTo({
          top: activeThumb.offsetTop,
          behavior: "auto",
        });
      }

      let activeThumbHorizoltal = this.elms.slideshow.querySelector(`ecx-horizoltal-carousel ecx-vert-carousel-itm[data-media-target-id="${this.dataset.section}-${mediaId}"]`);
      if (activeThumbHorizoltal) {
        activeThumbHorizoltal.classList.add("is-active-item");
        this.elms.thumb_carousel.querySelector(".js-carousel-items").scrollTo({
          left: activeThumbHorizoltal.offsetLeft,
          behavior: "auto",
        });
      }

      this.elms.slideshow.pauseAllVideo();
    }
  }

  toggleAddButtonSticky(disable = true, text, modifyClass = true) {
    let form = ECXHelper.qs(`#productStickyForm-${this.dataset.section}`);

    if (!form) return;
    let addBtn = form.querySelector(`.js-product-form-submit-btn`);
    let addBtnText = addBtn.querySelector(`.js-product-form-submit-btn-text`);

    if (!addBtn) return;

    if (disable) {
      addBtn.setAttribute("disabled", "disabled");
      if (text) addBtnText.textContent = text;
    } else {
      addBtn.removeAttribute("disabled");
      addBtnText.textContent = ECXLanguage.product.PRODUCT_ADD;
    }

    // Note: Sticky bar uses btn-primary--animate, so we don't modify classes here
    // The sticky bar maintains its original styling as per design requirements
    if (!modifyClass) return;
  }

}

class ECXVariantRadios extends ECXVariantSelector {
  constructor() {
    super();
    this.$ = this.querySelector.bind(this);
    this.$$ = this.querySelectorAll.bind(this);
    this.select_type = "button";
  }
}
customElements.define("ecx-variant-radios", ECXVariantRadios);

class ECXVariantSelects extends ECXVariantSelector {
  constructor() {
    super();
    this.$ = this.querySelector.bind(this);
    this.$$ = this.querySelectorAll.bind(this);
    this.select_type = "dropdown";
  }
}
customElements.define("ecx-variant-selects", ECXVariantSelects);

class ECXVariantSwatchSelect extends HTMLElement {
  constructor() {
    super();
    this.$ = this.querySelector.bind(this);
    this.$$ = this.querySelectorAll.bind(this);
  }

  init() {
    this.radios = this.$$(".js-variant-radio-item");
    this.select_id = this.dataset.selectId;
    this.select_element = document.querySelector(`#${this.select_id}`);

    this.bindEventHandlers();
  }

  bindEventHandlers() {
    this.radios.forEach(radio => {
      radio.addEventListener("click", e => {
        e.preventDefault();
        Array.from(this.radios, input => {
          input.checked = false;
        });

        setTimeout(() => {
          e.target.checked = true;
        });
        if (this.select_element) {
          let option = this.select_element.querySelector(`option[value="${e.target.value.replace(/"/g, '\\"')}"]`);
          option.selected = true;
          this.select_element.dispatchEvent(
            new Event("change", {
              bubbles: true,
            })
          );
        }
      });
    });
  }
  connectedCallback() {
    this.init();
  }
}
customElements.define("ecx-variant-swatch-select", ECXVariantSwatchSelect);

class ECXProductForm extends HTMLElement {
  constructor() {
    super();
  }

  init() {
    this.$ = this.querySelector.bind(this);
    this.$$ = this.querySelectorAll.bind(this);
    this.elms = {
      form: this.$("form"),
      submit_btn: this.$('[type="submit"]'),
      error_wrapper: this.$(".js-product-form-error-wrapper"),
      error_message: this.$(".js-product-form-error-message"),
      spinner: this.$(".js-product-form-spinner"),
      quantity_input_container: ECXHelper.qs(`#productQuantity-${this.dataset.section}`),
      submit_btn_sticky: ECXHelper.qs("ecx-prd-frm-sticky .js-product-form-submit-btn"),
      error_wrapper_sticky: ECXHelper.qs("ecx-prd-frm-sticky .js-product-form-error-wrapper"),
      error_message_sticky: ECXHelper.qs("ecx-prd-frm-sticky .js-product-form-error-message"),
      spinner_sticky: ECXHelper.qs("ecx-prd-frm-sticky .js-product-form-spinner"),
      sticky_header: ECXHelper.qs("ecx-sticky-header"),
      header: ECXHelper.qs("ecx-header"),
      announcement_bar: ECXHelper.qs("ecx-ann-bar"),
      header_cart_status: ECXHelper.qs("#headerCartStatus"),
    };

    this.cartNotiType = document.body.getAttribute("data-cart-show-type");
    this.cartType = document.body.getAttribute("data-cart-type");

    this.elms.form.querySelector("[name=id]").disabled = false;

    this.cartNotification = ECXHelper.qs("ecx-cart-noti");
    this.cartDrawer = ECXHelper.qs("ecx-cart-drwr");
    this.cartDrawerForm = ECXHelper.qs("ecx-cart-drwr-frm");
    this.cardRecipientForm = ECXHelper.qs("ecx-gift-card-recipient-form");

    this.bindEventHandlers();
  }

  connectedCallback() {
    this.init();
  }
  /**
   * bind event handler to web component elements
   */
  bindEventHandlers() {
    this.elms.form.addEventListener("submit", this.onSubmitHandler.bind(this));
    // this.cartNotification &&
    //   this.cartNotification.setActiveElement(document.activeElement);
  }

  onSubmitHandler(e) {
   
    e.preventDefault();

    if (this.elms.submit_btn.classList.contains("loading")) return;
    this.hideErrorMessage();

    this.elms.submit_btn.setAttribute("aria-disabled", true);
    this.elms.submit_btn.setAttribute("disabled", true);
    this.elms.submit_btn.classList.add("loading");

    if (this.elms.submit_btn_sticky) {
      this.elms.submit_btn_sticky.setAttribute("aria-disabled", true);
      this.elms.submit_btn_sticky.setAttribute("disabled", true);
      this.elms.submit_btn_sticky.classList.add("loading");
    }

    this.elms.spinner.classList.remove("hidden");
    if (this.elms.spinner_sticky) {
      this.elms.spinner_sticky.classList.remove("hidden");
    }
    // Open the cart drawer immediately with an "Adding…" overlay; the content is
    // filled in when the add response arrives (no waiting on the round trip).
    const pfDrawer = document.getElementById("ecxCartDrawer");
    const pfWasOpen = !!(pfDrawer && pfDrawer.hasAttribute("open"));
    const pfOptimistic = !!(pfDrawer && window.ecxCartDrawer && this.cartType === "drawer" && this.cartNotiType === "show_drawer");
    if (pfOptimistic) {
      window.__pfAdding = true;
      pfDrawer.classList.add("pf-adding");
      try { window.ecxCartDrawer.openDrawer(this.elms.submit_btn); } catch (_) {}
    }
    const pfClear = (closeIt) => {
      window.__pfAdding = false;
      if (!pfDrawer) return;
      pfDrawer.classList.remove("pf-adding");
      if (closeIt && pfOptimistic && !pfWasOpen && window.ecxCartDrawer) window.ecxCartDrawer.closeDrawer();
    };
    if (this.elms.header_cart_status) {
      this.elms.header_cart_status.classList.remove("header-cart-status--animate");
    }
    let sections = [];
    if (this.cartNotification) {
      sections = this.cartNotification.getSectionsToRender();
    }
    if (this.cartDrawer) {
      sections = [...sections, ...this.cartDrawer.getSectionsToRender()];
    }

    let formData = new FormData(this.elms.form);
    console.log("formData-----",formData);
    if (sections.length) {
      formData.append(
        "sections",
        sections.map(section => section.id)
      );
    }
    formData.append("sections_url", window.location.pathname);
    ECXHelper.fetchConfigHTTP.body = formData;
    let elementToFocus = typeof e.submitter != "undefined" ? this.elms.submit_btn : this.elms.submit_btn_sticky;

    fetch(`${routes.cart_add_url}`, ECXHelper.fetchConfigHTTP)
      .then(response => response.json())
      .then(response => {
        if (response.status) {
          console.log("response===",response);
          pfClear(true);
          this.handleErrorMessage(response.description, response?.message);
          return;
        }
        pfClear(false);

        if (this.elms.sticky_header) {
          if (this.elms.sticky_header.dataset.isEnabled) {
            this.elms.sticky_header.reveal();
          }
        }

        switch (this.cartNotiType) {
          case "show_popup_noti":
            this.handleShowNotification(response, elementToFocus);
            break;
          case "show_drawer":
            this.handleShowDrawer(response, elementToFocus);
            break;
        }

         let variantId = '40692874707151';
                      let hiddenInput = document.getElementById('hidden_your-name-new');
                      if (hiddenInput) {
                         if (hiddenInput.value.trim() !== '') {
                          // Usage: Call the function with the variant ID to check
                        const variantIdToCheck = '40692874707151';
                        checkVariantAndModifyCart(variantIdToCheck);
                             }
                        
                      }
        window.freeGift();
        console.log("cart notitype")

        if (this.elms.quantity_input_container && this.elms.quantity_input_container.dataset.show == "add-to-cart") {
          this.elms.quantity_input_container.classList.remove("d-none");
          this.elms.quantity_input_container.querySelector("input").value = 1;
        }

        if (this.cardRecipientForm) {
          this.cardRecipientForm.resetRecipientForm();
        }

        if (!this.elms.header) {
          window.location.assign(window.routes.cart_url);
        }
      })
      .catch(e => {
        console.error(e);
        pfClear(true);
      })
      .finally(() => {
        pfClear(false);
        this.elms.submit_btn.classList.remove("loading");
        this.elms.submit_btn.removeAttribute("aria-disabled");
        this.elms.submit_btn.removeAttribute("disabled");

        if (this.elms.submit_btn_sticky) {
          this.elms.submit_btn_sticky.classList.remove("loading");
          this.elms.submit_btn_sticky.removeAttribute("aria-disabled");
          this.elms.submit_btn_sticky.removeAttribute("disabled");
        }

        this.elms.spinner.classList.add("hidden");
        if (this.elms.spinner_sticky) {
          this.elms.spinner_sticky.classList.add("hidden");
        }
         console.log("on submit handler");
      });
  }

  handleShowNotification(response, elementToFocus) {
    if (this.cartNotification) {
      this.cartNotification.renderContents(response, true, elementToFocus);
    }
    if (this.cartDrawerForm) {
      this.cartDrawerForm.renderContents(response);
    }
  }

  handleShowDrawer(response, elementToFocus) {
    if (this.cartType === "drawer") {
      this.cartNotification?.renderContents(response, false);
      this.cartDrawerForm?.renderContents(response);
      this.cartDrawer?.querySelector(".js-drawer-message")?.setActiveMessage();
      this.cartDrawer?.openDrawer(elementToFocus);
    } else if (this.cartType === "page") {
      this.cartNotification?.renderContents(response, false);
      window.location.assign(window.routes.cart_url);
    }
  }

  hideErrorMessage() {
    this.elms.error_wrapper.toggleAttribute("hidden", true);
    if (this.elms.error_wrapper_sticky && this.elms.error_message_sticky) {
      this.elms.error_wrapper_sticky.toggleAttribute("hidden", true);
    }
  }
  handleErrorMessage(errorMessage = false, message = "") {
    if (errorMessage) {
      if (typeof errorMessage == "string") {
        this.elms.error_wrapper.toggleAttribute("hidden", !errorMessage);

        if (this.elms.error_wrapper_sticky && this.elms.error_message_sticky) {
          this.elms.error_wrapper_sticky.toggleAttribute("hidden", !errorMessage);
        }
        this.elms.error_message.textContent = errorMessage;
        if (this.elms.error_wrapper_sticky && this.elms.error_message_sticky) {
          this.elms.error_message_sticky.textContent = errorMessage;
        }
      }

      if (this.cardRecipientForm && typeof errorMessage == "object") {
        this.cardRecipientForm.handleErrorMessage(errorMessage, message);
      }
    }
  }
}

customElements.define("ecx-prd-frm", ECXProductForm);
class ECXStickyProductInfo extends HTMLElement {
  constructor() {
    super();
  }

  init() {
    this.$ = this.querySelector.bind(this);
    this.$$ = this.querySelectorAll.bind(this);
    this.is_enabled = this.dataset.isEnabled;

    this.section_id = this.dataset.sectionId;

    this.sticky = this.$(".js-sticky-product-info");
    this.sticky_element = ECXHelper.qs(`#productStickyInfo-${this.section_id}`);
    this.current_scroll_top = 0;
    this.container_height = 0;
    this.sticky_bounds = {};
    this.style_sticky = window.getComputedStyle(this.sticky);
    this.style_sticky_margin_bottom = parseInt(this.style_sticky.marginBottom, 0);
    this.container = ECXHelper.qs(`#${this.section_id}`);
    this.footer_element = document.querySelector(".js-footer");
    this.container_padding_top = parseInt(window.getComputedStyle(this.container).getPropertyValue("padding-top"));

    this.bindEventHandlers();
  }
  createObserver() {
    this.sticky_bounds = this.sticky.getBoundingClientRect();
  }

  bindEventHandlers() {
    if (this.is_enabled == "false") return false;
    window.addEventListener("scroll", this.onScrollHandle.bind(this), false);
  }

  onScrollHandle() {
    let maxScrollTop = document.documentElement.scrollHeight - document.documentElement.clientHeight;

    let intersection_point = this.footer_element !== null ? maxScrollTop - this.footer_element.offsetHeight : maxScrollTop + 10;

    let sticky_top = this.sticky.offsetTop + this.sticky.offsetHeight + this.style_sticky_margin_bottom + this.container.offsetTop + this.container_padding_top;

    let scrollTop = window.pageYOffset || document.documentElement.scrollTop || 0;
    let isBottom = Math.ceil(scrollTop) >= intersection_point ? true : false;
    let percent = 1 - sticky_top / scrollTop;

    if (scrollTop > this.current_scroll_top && percent >= 0 && !isBottom) {
      requestAnimationFrame(this.reveal.bind(this));
    } else if (scrollTop > this.current_scroll_top && percent >= 0 && isBottom) {
      requestAnimationFrame(this.hide.bind(this));
    } else if (scrollTop < this.current_scroll_top && percent >= 0 && !isBottom) {
      requestAnimationFrame(this.reveal.bind(this));
    } else if (percent < 0 && !isBottom) {
      requestAnimationFrame(this.reset.bind(this));
    } else {
    }

    this.current_scroll_top = scrollTop;
  }

  connectedCallback() {
    //if (this.is_enabled == "false") return false;
    // this.createObserver();

    this.init();
  }

  hide() {
    this.sticky_element.classList.remove("opacity-1");
    this.sticky_element.classList.add("hidden-xs", "opacity-0");
  }

  reveal() {
    this.sticky_element.classList.add("opacity-1");
    this.sticky_element.classList.remove("hidden-xs", "opacity-0");
  }
  reset() {
    this.sticky_element.classList.remove("opacity-1");
    this.sticky_element.classList.add("hidden-xs", "opacity-0");
  }
  /**
   * When the element is removed from the DOM, the disconnectedCallback method is triggered
   */
  disconnectedCallback() {
    window.removeEventListener("scroll", this.onScrollHandle.bind(this));
  }
}

customElements.define("ecx-sticky-prd-info", ECXStickyProductInfo);

class ECXQuantityInputSticky extends HTMLElement {
  constructor() {
    super();
  }
  init() {
    this.$ = this.querySelector.bind(this);
    this.$$ = this.querySelectorAll.bind(this);
    this.input = this.$(`[name="quantity"]`);
    this.orgInput = ECXHelper.qs(`ecx-qty-inp #${this.dataset.srcInputSelector}`);
    this.changeEvent = new Event("change", { bubbles: true });
    this.$$("button").forEach(button => button.addEventListener("click", this.onButtonClickHandle.bind(this)));

    this.orgInput.addEventListener("change", () => {
      this.input.value = this.orgInput.value;
    });
  }
  connectedCallback() {
    this.init();
  }
  onButtonClickHandle(event) {
    event.preventDefault();
    const previousValue = this.input.value;

    event.currentTarget.dataset.name === "plus" ? this.input.stepUp() : this.input.stepDown();

    if (previousValue !== this.input.value) {
      this.input.dispatchEvent(this.changeEvent);
      this.orgInput.value = this.input.value;
    }
  }
}

customElements.define("ecx-qty-inp-sticky", ECXQuantityInputSticky);

class ECXProductFormSticky extends HTMLElement {
  constructor() {
    super();
  }
  init() {
    this.$ = this.querySelector.bind(this);
    this.$$ = this.querySelectorAll.bind(this);
    this.elms = {
      form: this.$("form"),
      submit_btn: this.$('[type="submit"]'),
      error_wrapper: this.$(".js-product-form-error-wrapper"),
      error_message: this.$(".js-product-form-error-message"),
      spinner: this.$(".js-product-form-spinner"),
      org_form: ECXHelper.qs(`ecx-prd-frm #${this.dataset.srcFrmSelector}`),
      variant_label: this.$('.js-product-sticky-info-variant')
    };
    this.bindEventHandlers();
    this.setupStickyPaymentButtonObserver();
  }
  connectedCallback() {
    this.init();
  }
  
  setupStickyPaymentButtonObserver() {
    if (!window.Shopify?.PaymentButton || !this.elms.form) return;
    
    // Wait for Shopify to potentially render payment button
    setTimeout(() => {
      const paymentContainer = this.elms.form.querySelector('.shopify-payment-button');
      if (paymentContainer && typeof ECXCustomComponent !== 'undefined') {
        // Remove any existing observed flag
        paymentContainer.removeAttribute('data-observed');
        
        // Enhance immediately
        if (ECXCustomComponent.enhancePaymentButtons) {
          ECXCustomComponent.enhancePaymentButtons(paymentContainer);
        }
        
        // Setup observer for future changes
        if (!paymentContainer.dataset.observed) {
          const observer = new MutationObserver(() => {
            if (ECXCustomComponent.enhancePaymentButtons) {
              ECXCustomComponent.enhancePaymentButtons(paymentContainer);
            }
          });
          observer.observe(paymentContainer, { childList: true, subtree: true });
          paymentContainer.dataset.observed = 'true';
        }
      }
    }, 300);
  }
  
  bindEventHandlers() {
    this.elms.submit_btn.addEventListener("click", this.onClickSubmitButtonHandle.bind(this));

    this.elms.form.addEventListener("submit", this.onSubmitHandler.bind(this));

    // When clicking variant label on sticky => scroll to variants block
    if (this.elms.variant_label) {
      this.elms.variant_label.addEventListener('click', e => {
        e.preventDefault();
        const variantsBlock = document.querySelector('.js-product-variants-block');
        if (!variantsBlock) return;
        const top = variantsBlock.getBoundingClientRect().top + window.pageYOffset - 200; // Small offset to avoid header overlap
        window.scrollTo({ top, behavior: 'smooth' });
        // Focus on picker for a11y support
        variantsBlock.querySelector('.js-variant-picker')?.focus?.();
      });
    }
  }

  onSubmitHandler(e) {
    e.preventDefault();
    return;
  }

  onClickSubmitButtonHandle() {
    this.elms.org_form.dispatchEvent(new Event("submit", { bubble: true }));
   
  }
}

customElements.define("ecx-prd-frm-sticky", ECXProductFormSticky);

if (!customElements.get("ecx-zoom")) {
  class ECXZoom extends HTMLElement {
    constructor() {
      super();
      this.$ = this.querySelector.bind(this);
      this.$$ = this.querySelectorAll.bind(this);
      this.image = this.$(".js-zoom-item");

      this.container = ECXHelper.qs(`#${this.dataset.containerId}`);
      this.image_natural_dimension = {};
      this.container_dimension = {};
      this.rendered_aspect_ratio = {};
      this.image_dimension = {};
      this.is_able_to_zoom = true;

      this.bindEventHandlers();
    }

    init() {
      // this.getImageNaturalDimension();
      this.getImageDimension();
      this.getContainerDimension();
      let tmpSrc = this.image.src;
      let tmpSrcset = this.image.srcset;
      this.image.scr = tmpSrc;
      this.image.srcset = tmpSrcset;
      //this.calculateRenderedAspectRatio();

      // let isAbleToZoom = this.ableToZoom();
      // if (!isAbleToZoom) {
      //   this.image.style.cursor = "default";
      //   this.is_able_to_zoom = false;
      // }
      // this.bindEventHandlers();
    }

    ableToZoom() {
      if (this.rendered_aspect_ratio.container <= this.rendered_aspect_ratio.image || (this.image_natural_dimension.width <= this.container_dimension.width && this.image_natural_dimension.height <= this.container_dimension.height)) return false;

      return true;
    }

    bindEventHandlers() {
      this.image.addEventListener("click", e => {
        e.preventDefault();
        // let offsetX = 0;
        // let offsetY = 0;
        // e.offsetX ? (offsetX = e.offsetX) : (offsetX = e.touches[0].pageX);
        // e.offsetY ? (offsetY = e.offsetY) : (offsetX = e.touches[0].pageX);

        let isZoomed = this.image.hasAttribute("zoomed");

        if (!isZoomed) {
          this.zoomIn();
        } else {
          this.zoomOut();
        }
      });
    }

    zoomIn() {
      const mediaQuery = window.matchMedia("(max-width: 459px)");
      this.image.style.height = "auto";
      this.image.style.objectFit = "unset";
      this.image.setAttribute("zoomed", true);
      this.image.style.cursor = "zoom-out";
      if (mediaQuery.matches) {
        this.image.style.width = "150%";
        this.image.style.maxWidth = "unset";
      } else {
        this.image.style.width = "100%";
      }

      if (this.image.offsetHeight <= this.container_dimension.height) {
        this.classList.add("d-flex", "fd-column", "center-xs");
      }
      this.container.classList.add("o-scroll");
      this.container.scrollTo({
        top: this.container.scrollHeight / 2 - this.container.offsetHeight / 2,
        behavior: "auto",
      });

      if (mediaQuery.matches) {
        this.container.scrollTo({
          left: this.container.scrollWidth / 2 - this.container.offsetWidth / 2,
          behavior: "auto",
        });
      }
    }

    zoomOut() {
      this.image.style.width = "100%";
      this.image.style.height = "100%";
      this.image.style.objectFit = "contain";
      this.image.removeAttribute("zoomed");
      this.image.style.cursor = "zoom-in";

      this.classList.remove("d-flex", "fd-column", "center-xs");
      this.container.classList.remove("o-scroll");
      this.image.style.maxWidth = null;
    }

    reset() {
      this.zoomOut();
    }

    calculateRenderedAspectRatio() {
      this.rendered_aspect_ratio = {
        image: this.image_natural_dimension.width / this.image_natural_dimension.height,
        container: this.container_dimension.width / this.container_dimension.height,
      };
    }

    getImageNaturalDimension() {
      this.image_natural_dimension = {
        width: parseInt(this.image.getAttribute("width")),
        height: parseInt(this.image.getAttribute("height")),
      };
    }

    getImageDimension() {
      this.image_dimension = {
        width: this.image.offsetWidth,
        height: this.image.offsetHeight,
      };
    }

    getContainerDimension() {
      this.container_dimension = {
        width: this.container.offsetWidth,
        height: this.container.offsetHeight,
      };
    }
  }
  customElements.define("ecx-zoom", ECXZoom);
}

if (!customElements.get("ecx-gallery-slide")) {
  class ECXGallerySlide extends HTMLElement {
    constructor() {
      super();
      this.$ = this.querySelector.bind(this);
      this.$$ = this.querySelectorAll.bind(this);
      this.dialog = ECXHelper.qs(`ecx-dialog#${this.dataset.galleryDialogId}`);
      this.mediaId = this.dataset.mediaId;
      this.zoomElement = this.$("ecx-zoom");
      this.gallery = this.closest("ecx-gallery");
    }

    init() {
      this.dialog.addEventListener("closing", e => {
        this.classList.add("d-none");
        this.classList.remove("is-active-gallery-slide", "d-flex");
        this.zoomElement && this.zoomElement.reset();
        this.gallery.pauseAllVideo();
      });
    }

    connectedCallback() {
      this.init();
    }

    disconnectedCallback() {}
  }

  customElements.define("ecx-gallery-slide", ECXGallerySlide);
}

if (!customElements.get("ecx-gallery-slides")) {
  class ECXGallerySlides extends HTMLElement {
    constructor() {
      super();
      this.$ = this.querySelector.bind(this);
      this.$$ = this.querySelectorAll.bind(this);
      this.gallery = this.closest("ecx-gallery");
      this.dialog = ECXHelper.qs(`ecx-dialog#${this.gallery.dataset.galleryDialogId}`);
      this.slides = this.$$(".js-gallery-slide");
      this.totalSlides = this.slides.length;
      this.prevBtnElement = this.$(".js-slide-prev-btn");
      this.nextBtnElement = this.$(".js-slide-next-btn");
      this.currentSlideElement = this.$(".js-slide-current");
      this.totalElement = this.$(".js-slide-total");
      this.paginationElement = this.$(".js-slide-pagination");
      this.currentIndex = 1;
    }

    init() {
      this.dialog.addEventListener("opening", e => {
        try {
          this.slides.forEach(el => {
            if (el.dataset.mediaId == e.detail.opener.dataset.dialogMediaId) {
              el.classList.remove("d-none");
              el.classList.add("is-active-gallery-slide", "d-flex");
              let zoomElement = el.querySelector("ecx-zoom");
              zoomElement && zoomElement.init();
              this.currentIndex = el.dataset.itemIndex;
              throw "done";
            }
          });
        } catch (e) {}
        this.updateNavigation();
      });

      this.bindEventHandlers();
    }

    updateNavigation() {
      this.currentSlideElement.textContent = this.currentIndex;
      this.totalElement.textContent = this.totalSlides;

      if (this.currentIndex <= 1) {
        this.prevBtnElement.setAttribute("disabled", "disabled");
      } else {
        this.prevBtnElement.removeAttribute("disabled");
      }

      if (this.currentIndex >= this.totalSlides) {
        this.nextBtnElement.setAttribute("disabled", "disabled");
      } else {
        this.nextBtnElement.removeAttribute("disabled");
      }
      if (this.totalSlides > 1) {
        this.paginationElement?.classList.remove("d-none");
        this.paginationElement?.classList.add("d-flex");
      }

      if (this.totalSlides <= 1) {
        this.paginationElement?.classList.remove("d-flex");
        this.paginationElement?.classList.add("d-none");
      }
    }

    connectedCallback() {
      this.init();
    }

    disconnectedCallback() {}

    bindEventHandlers() {
      this.prevBtnElement.addEventListener("click", this.onButtonClick.bind(this));
      this.nextBtnElement.addEventListener("click", this.onButtonClick.bind(this));
    }

    onButtonClick(event) {
      event.preventDefault();
      let type = event.currentTarget.name.toLowerCase();
      this.showSlides(type);
    }

    showSlides(type) {
      this.currentElement = this.$(`[data-item-index="${this.currentIndex}"]`);

      if (this.currentElement) {
        let zoomElement = this.currentElement.querySelector("ecx-zoom");
        zoomElement && zoomElement.reset();
      }

      this.slides.forEach(el => {
        el.classList.remove("is-active-gallery-slide", "d-flex");
        el.classList.add("d-none");
      });

      if (type === "next") {
        this.currentIndex = parseInt(this.currentIndex) + 1;
        this.currentElement = this.$(`[data-item-index="${this.currentIndex}"]`);
        this.currentElement.classList.add("is-active-gallery-slide", "d-flex");
        this.currentElement.classList.remove("d-none");
      }

      if (type === "previous") {
        this.currentIndex = parseInt(this.currentIndex) - 1;
        this.currentElement = this.$(`[data-item-index="${this.currentIndex}"]`);
        this.currentElement.classList.add("is-active-gallery-slide", "d-flex");
        this.currentElement.classList.remove("d-none");
      }
      this.currentSlideElement.textContent = this.currentIndex;
      this.updateNavigation();

      let activeZoom = this.currentElement.querySelector("ecx-zoom");

      this.gallery.playActiveVideo(this.currentElement);
      this.gallery.playActiveModel(this.currentElement);
      if (activeZoom) {
        activeZoom.init();
      }
    }
  }

  customElements.define("ecx-gallery-slides", ECXGallerySlides);
}

if (!customElements.get("ecx-gallery")) {
  class ECXGallery extends HTMLElement {
    constructor() {
      super();
      this.$ = this.querySelector.bind(this);
      this.$$ = this.querySelectorAll.bind(this);
      this.dialog = ECXHelper.qs(`ecx-dialog#${this.dataset.galleryDialogId}`);
      this.$$(".js-gallery-btn-thumb").forEach(e => {
        e.addEventListener("click", this.setActiveMedia.bind(this, e));
      });
      this.thumbCarousel = this.$("ecx-horiz-carousel");
    }

    init() {
      this.dialog.addEventListener("opening", e => {
        try {
          if (window.ECXProductMediaItemModel) {
            window.ECXProductMediaItemModel.loadShopifyXR();
          }
          this.$$(".js-gallery-thumb").forEach(el => {
            if (el.dataset.mediaTargetId == e.detail.opener.dataset.dialogMediaId) {
              el.classList.add("is-active-gallery-thumb");
              this.scrollToThumb(el.dataset.mediaTargetId);
              throw "done";
            }
          });
        } catch (e) {}
      });

      this.dialog.addEventListener("closing", e => {
        this.$$(".js-gallery-thumb").forEach(el => {
          el.classList.remove("is-active-gallery-thumb");
        });
      });
    }

    scrollToThumb(thumbId) {
      let carouselItem = this.thumbCarousel.querySelector(`[data-media-target-id="${thumbId}"]`);

      if (carouselItem) {
        this.thumbCarousel.querySelector(".js-carousel-items").scrollTo({
          left: carouselItem.offsetLeft,
          behavior: "auto",
        });
      }
    }

    setActiveMedia(e) {
      let preActiveMedia = this.$("ecx-gallery-slide.is-active-gallery-slide");
      if (preActiveMedia) {
        let zoomElement = preActiveMedia.querySelector("ecx-zoom");
        zoomElement && zoomElement.reset();
      }

      let activeMedia = this.$(`[data-media-id="${e.dataset.target}"]`);

      let activeZoom = activeMedia.querySelector("ecx-zoom");

      let activeThumb = e.closest("ecx-horiz-carousel-itm");

      this.$$(".js-gallery-slide").forEach(element => {
        element.classList.remove("is-active-gallery-slide", "d-flex");
        element.classList.add("d-none");
      });

      this.$$(".js-gallery-thumb").forEach(element => {
        element.classList.remove("is-active-gallery-thumb");
      });

      activeMedia.classList.add("is-active-gallery-slide", "d-flex");
      activeMedia.classList.remove("d-none");
      activeThumb.classList.add("is-active-gallery-thumb");

      this.playActiveVideo(activeMedia);

      this.playActiveModel(activeMedia);

      if (activeZoom) {
        activeZoom.init();
      }
    }

    pauseAllVideo() {
      this.$$(".js-media-item-youtube").forEach(video => {
        video.contentWindow.postMessage('{"event":"command","func":"' + "pauseVideo" + '","args":""}', "*");
      });
      this.$$(".js-media-item-vimeo").forEach(video => {
        video.contentWindow.postMessage('{"method":"pause"}', "*");
      });

      this.$$(".js-media-item-video").forEach(video => video.pause());
    }

    playActiveVideo(activeItem) {
      this.pauseAllVideo();
      let deferredExternalVideo = activeItem.querySelector(".js-product-media-deferred-video");

      if (deferredExternalVideo) deferredExternalVideo.loadContent();
    }

    playActiveModel(activeItem) {
      let deferredExternalModel = activeItem.querySelector(".js-product-media-deferred-model");
      if (deferredExternalModel) {
        deferredExternalModel.loadContent();
      }
    }

    connectedCallback() {
      this.init();
    }

    disconnectedCallback() {}
  }
  customElements.define("ecx-gallery", ECXGallery);
}

if (!customElements.get("ecx-cont-deferred")) {
  class ECXContentDeferred extends HTMLElement {
    constructor() {
      super();
      this.$ = this.querySelector.bind(this);
      const handleIntersection = (entries, observer) => {
        if (!entries[0].isIntersecting) return;
        observer.unobserve(this);
        this.template = this.$("template");

        if (!this.template) return;
        let content = this.template.content;
        this.appendChild(content);
      };

      new IntersectionObserver(handleIntersection.bind(this)).observe(this);
    }
  }
  customElements.define("ecx-cont-deferred", ECXContentDeferred);
}

if (!customElements.get("ecx-pickup-avail")) {
  customElements.define(
    "ecx-pickup-avail",
    class ECXPickupAvailability extends HTMLElement {
      constructor() {
        super();
        this.$ = this.querySelector.bind(this);

        if (!this.hasAttribute("available")) return;

        this.errorHtml = this.$("template").content.firstElementChild.cloneNode(true);

        this.onClickRefreshListHandleEvent = this.onClickRefreshListHandleEvent.bind(this);

        this.fetchAvailability(this.dataset.variantId);
      }

      fetchAvailability(variantId) {
        let rootUrl = routes.root_url;

        if (!rootUrl.endsWith("/")) {
          rootUrl = rootUrl + "/";
        }
        let url = `${rootUrl}variants/${variantId}/?section_id=pickup-availability`;
        fetch(url)
          .then(response => response.text())
          .then(text => {
            let sectionInnerHTML = new DOMParser().parseFromString(text, "text/html").querySelector(".shopify-section");
            this.renderPreview(sectionInnerHTML);
          })
          .catch(e => {
            let button = this.$("button");
            if (button) button.removeEventListener("click", this.onClickRefreshListHandleEvent);
            this.renderError();
          });
      }

      onClickRefreshListHandleEvent(evt) {
        this.fetchAvailability(this.dataset.variantId);
      }

      renderError() {
        this.innerHTML = "";
        this.appendChild(this.errorHtml);
        this.$("button").addEventListener("click", this.onClickRefreshListHandleEvent);
      }

      renderPreview(sectionInnerHTML) {
        let drawer = ECXHelper.qs("#drawerPickupAvailability");
        let preview = sectionInnerHTML.querySelector("ecx-pickup-avail-prwv");

        drawer && drawer.remove();

        if (!preview) {
          this.innerHTML = "";
          this.removeAttribute("available");
          this.classList.remove("d-block");
          this.classList.add("d-none");
          return;
        }

        this.innerHTML = preview.outerHTML;
        this.setAttribute("available", "");
        this.classList.add("d-block");
        this.classList.remove("d-none");
        document.body.appendChild(sectionInnerHTML.querySelector("#drawerPickupAvailability"));
        let button = this.$("button");
        button &&
          button.addEventListener("click", e => {
            ECXHelper.qs("#drawerPickupAvailability").openDrawer(e.target);
          });
      }
    }
  );
}

if (!customElements.get("ecx-prd-recom")) {
  class ECXProductRecommendations extends HTMLElement {
    constructor() {
      super();
      const handleIntersection = (entries, observer) => {
        if (!entries[0].isIntersecting) return;
        observer.unobserve(this);

        fetch(this.dataset.url)
          .then(response => response.text())
          .then(text => {
            const html = document.createElement("div");
            html.innerHTML = text;
            const recommendations = html.querySelector("ecx-prd-recom");
            if (recommendations && recommendations.innerHTML.trim().length) {
              this.innerHTML = recommendations.innerHTML;
              this.executeScriptElements(this);
            }
          })
          .catch(e => {
            console.error(e);
          })
          .finally(() => {
            typeof ECXElementLazyLoad !== "undefined" && new ECXElementLazyLoad();
          });
      };

      new IntersectionObserver(handleIntersection.bind(this)).observe(this);
    }

    executeScriptElements(containerElement) {
      const scriptElements = containerElement.querySelectorAll("script");

      Array.from(scriptElements).forEach(scriptElement => {
        const clonedElement = document.createElement("script");

        Array.from(scriptElement.attributes).forEach(attribute => {
          clonedElement.setAttribute(attribute.name, attribute.value);
        });

        clonedElement.appendChild(document.createTextNode(scriptElement.innerHTML));

        scriptElement.parentNode.replaceChild(clonedElement, scriptElement);
      });

      while (ECXDefer.length) ECXDefer.shift().call();
    }
  }

  customElements.define("ecx-prd-recom", ECXProductRecommendations);
}

if (!customElements.get("ecx-gift-card-recipient-form")) {
  class ECXGiftCardRecipientForm extends HTMLElement {
    constructor() {
      super();
      this.i_want_input = this.querySelector(`.js-gift-card-recipient-form-i-want`);
      this.i_want_input.disabled = false;
      this.hidden_i_want_input = this.querySelector(`.js-gift-card-recipient-form-i-want-hidden`);
      this.hidden_i_want_input.disabled = true;
      this.email_input = this.querySelector(`.js-gift-card-recipient-form-email`);
      this.name_input = this.querySelector(`.js-gift-card-recipient-form-name`);
      this.message_input = this.querySelector(`.js-gift-card-recipient-form-message`);
      this.send_on_input = this.querySelector(`.js-gift-card-recipient-form-send_on`);
      this.email_error = this.querySelector(`.js-gift-card-recipient-form-email-error`);

      this.addEventListener("change", this.onChangeHandler.bind(this));
    }

    onChangeHandler() {
      if (!this.i_want_input.checked) {
        this.clearInputFields();
        this.clearErrorMessage();
      }
    }

    clearErrorMessage() {
      this.querySelectorAll(".js-gift-card-recipient-form-error").forEach(field => {
        field.classList.add("hidden");
        let textField = field.querySelector(".error-message");
        if (textField) textField.innerText = "";
      });

      [this.email_input, this.name_input, this.message_input, this.send_on_input].forEach(inputElement => {
        inputElement.setAttribute("aria-invalid", false);
        inputElement.removeAttribute("aria-describedby");
        inputElement.removeAttribute("tabindex");
      });
    }

    clearInputFields() {
      this.email_input.value = "";
      this.name_input.value = "";
      this.message_input.value = "";
      this.send_on_input.value = "";
    }

    handleErrorMessage(error, message) {
      Object.entries(error).forEach(([key, value]) => {
        let errorMessageContainer = this.querySelector(`.js-gift-card-recipient-form-${key}-error`);
        let errorMessageId = `RecipientForm-${key}-error-${this.dataset.sectionId}`;
        let input = this.querySelector(`.js-gift-card-recipient-form-${key}`);
        errorMessageContainer.querySelector(".error-message").innerText = value;
        errorMessageContainer.classList.remove("hidden");
        input.setAttribute("aria-invalid", true);
        input.setAttribute("aria-describedby", errorMessageId);
        input.focus();
      });
    }

    resetRecipientForm() {
      if (this.i_want_input.checked) {
        this.i_want_input.checked = false;
        this.clearInputFields();
        this.clearErrorMessage();
      }
    }
  }
  customElements.define("ecx-gift-card-recipient-form", ECXGiftCardRecipientForm);
}

