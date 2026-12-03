"use strict";
(() => {
  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-web/dist/basic/layout.js
  function applyBasicHook(element2, component) {
    element2.setAttribute("data-a2ui-component", component);
  }
  function mapJustify(value) {
    switch (value) {
      case "center":
        return "center";
      case "end":
        return "flex-end";
      case "spaceBetween":
        return "space-between";
      case "spaceAround":
        return "space-around";
      case "spaceEvenly":
        return "space-evenly";
      case "stretch":
        return "flex-start";
      case "start":
      default:
        return "flex-start";
    }
  }
  function mapAlign(value) {
    switch (value) {
      case "center":
        return "center";
      case "end":
        return "flex-end";
      case "start":
        return "flex-start";
      case "stretch":
      default:
        return "stretch";
    }
  }
  function relationshipChildren(relationships, property) {
    const relationship = relationships.find((candidate) => candidate.property === property);
    if (relationship === void 0)
      return [];
    return relationship.kind === "single" ? relationship.child === void 0 ? [] : [relationship.child] : relationship.children;
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-web/dist/basic/markdown.js
  function appendText(document2, parent, text2) {
    const lines = text2.split("\n");
    lines.forEach((line, index) => {
      if (index > 0)
        parent.appendChild(document2.createElement("br"));
      if (line.length > 0)
        parent.appendChild(document2.createTextNode(line));
    });
  }
  function renderBasicInlineMarkdown(document2, text2) {
    const output = document2.createDocumentFragment();
    let literal = "";
    let marker;
    let formatted = "";
    const flushLiteral = () => {
      appendText(document2, output, literal);
      literal = "";
    };
    const closeFormatting = () => {
      const element2 = document2.createElement(marker === "`" ? "code" : marker === "**" || marker === "__" ? "strong" : "em");
      appendText(document2, element2, formatted);
      output.appendChild(element2);
      marker = void 0;
      formatted = "";
    };
    for (let index = 0; index < text2.length; ) {
      const target = marker === void 0 ? "literal" : "formatted";
      if (text2[index] === "\\" && index + 1 < text2.length && "*_`\\".includes(text2[index + 1])) {
        if (target === "literal")
          literal += text2[index + 1];
        else
          formatted += text2[index + 1];
        index += 2;
        continue;
      }
      if (marker !== void 0) {
        if (text2.startsWith(marker, index)) {
          const markerLength = marker.length;
          closeFormatting();
          index += markerLength;
        } else {
          formatted += text2[index];
          index++;
        }
        continue;
      }
      const candidate = text2.startsWith("**", index) ? "**" : text2.startsWith("__", index) ? "__" : text2[index] === "*" ? "*" : text2[index] === "_" ? "_" : text2[index] === "`" ? "`" : void 0;
      if (candidate === void 0) {
        literal += text2[index];
        index++;
        continue;
      }
      flushLiteral();
      marker = candidate;
      index += candidate.length;
    }
    if (marker !== void 0)
      literal += marker + formatted;
    flushLiteral();
    return [...output.childNodes];
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-web/dist/basic/styles.js
  var basicSpace = "var(--a2ui-space, 8px)";
  var basicRadius = "var(--a2ui-radius, 8px)";
  var basicOutline = "var(--a2ui-color-outline, rgba(0, 0, 0, 0.22))";
  var basicControl = "var(--a2ui-color-control, rgba(127, 127, 127, 0.10))";
  var basicPrimaryFallback = "#0969da";
  var basicCardShadow = "var(--a2ui-card-shadow, 0 1px 3px rgba(0, 0, 0, 0.12))";
  function appendBasicStyle(element2, declarations) {
    const existing = element2.getAttribute("style");
    element2.setAttribute("style", `${existing === null || existing.trim() === "" ? "" : `${existing.trim().replace(/;?$/, ";")} `}${declarations}`);
  }
  function applyBasicMargin(element2) {
    appendBasicStyle(element2, `margin: ${basicSpace}`);
  }
  function applyControlShape(element2) {
    appendBasicStyle(element2, `border: 1px solid ${basicOutline}; border-radius: ${basicRadius}`);
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-web/dist/basic/renderers.js
  var textElements = {
    h1: "h1",
    h2: "h2",
    h3: "h3",
    h4: "h4",
    h5: "h5",
    caption: "small",
    body: "p"
  };
  var renderText = ({ document: document2, properties }) => {
    const variant = typeof properties.variant === "string" && properties.variant in textElements ? properties.variant : "body";
    const element2 = document2.createElement(textElements[variant]);
    applyBasicHook(element2, "Text");
    element2.style.fontSize = variant === "body" ? "1em" : variant === "caption" ? "0.8em" : { h1: "2.5em", h2: "2em", h3: "1.75em", h4: "1.5em", h5: "1.25em" }[variant];
    element2.style.fontWeight = variant === "body" || variant === "caption" ? "normal" : "700";
    if (variant === "caption")
      element2.style.fontStyle = "italic";
    if (variant !== "body" && variant !== "caption")
      element2.style.lineHeight = "1.2";
    applyBasicMargin(element2);
    if (typeof properties.text === "string") {
      try {
        element2.append(...renderBasicInlineMarkdown(document2, properties.text));
      } catch {
        element2.textContent = properties.text;
      }
    }
    return element2;
  };
  var renderDivider = ({ document: document2, properties }) => {
    if (properties.axis !== "vertical") {
      const element3 = document2.createElement("hr");
      applyBasicHook(element3, "Divider");
      element3.style.border = "0";
      element3.style.width = "auto";
      appendBasicStyle(element3, `border-block-start: 1px solid ${basicOutline}`);
      applyBasicMargin(element3);
      return element3;
    }
    const element2 = document2.createElement("div");
    applyBasicHook(element2, "Divider");
    element2.setAttribute("role", "separator");
    element2.setAttribute("aria-orientation", "vertical");
    element2.style.alignSelf = "stretch";
    element2.style.minHeight = "1em";
    element2.style.width = "0px";
    appendBasicStyle(element2, `border-inline-start: 1px solid ${basicOutline}`);
    applyBasicMargin(element2);
    return element2;
  };
  function appendLayoutRelationshipChildren(parent, relationships, stretch) {
    const relationship = relationships.find((candidate) => candidate.property === "children");
    if (relationship === void 0)
      return;
    const apply = (node, weight) => {
      if (node.nodeType !== 1 || !("style" in node))
        return;
      const explicitWeight = typeof weight === "number" && Number.isFinite(weight) && weight >= 0;
      if (!explicitWeight && !stretch)
        return;
      node.style.flexGrow = String(explicitWeight ? weight : 1);
    };
    if (relationship.kind === "single") {
      if (relationship.child !== void 0) {
        apply(relationship.child, relationship.childProperties?.weight);
        parent.append(relationship.child);
      }
      return;
    }
    relationship.children.forEach((child, index) => {
      apply(child, relationship.childProperties?.[index]?.weight);
      parent.append(child);
    });
  }
  function renderLayout(direction, component) {
    return ({ document: document2, properties, relationships }) => {
      const element2 = document2.createElement("div");
      applyBasicHook(element2, component);
      element2.style.display = "flex";
      element2.style.flexDirection = direction;
      const stretch = properties.justify === "stretch";
      element2.style.justifyContent = stretch ? "flex-start" : mapJustify(properties.justify);
      element2.style.alignItems = mapAlign(properties.align);
      appendLayoutRelationshipChildren(element2, relationships, stretch);
      return element2;
    };
  }
  var renderRow = renderLayout("row", "Row");
  var renderColumn = renderLayout("column", "Column");
  var renderList = ({ document: document2, properties, relationships }) => {
    const element2 = document2.createElement("div");
    applyBasicHook(element2, "List");
    element2.setAttribute("role", "list");
    element2.style.display = "flex";
    const horizontal = properties.direction === "horizontal";
    element2.style.flexDirection = horizontal ? "row" : "column";
    element2.style.alignItems = mapAlign(properties.align);
    element2.style.minHeight = "0";
    element2.style.minWidth = "0";
    element2.style.overflowX = horizontal ? "auto" : "hidden";
    element2.style.overflowY = horizontal ? "hidden" : "auto";
    if (horizontal)
      element2.style.flexWrap = "nowrap";
    for (const child of relationshipChildren(relationships, "children")) {
      const item = document2.createElement("div");
      item.setAttribute("role", "listitem");
      if (horizontal) {
        item.style.flexShrink = "0";
        item.style.maxWidth = "100%";
      }
      item.append(child);
      element2.append(item);
    }
    return element2;
  };
  var renderCard = ({ document: document2, relationships }) => {
    const element2 = document2.createElement("div");
    applyBasicHook(element2, "Card");
    element2.style.background = "transparent";
    element2.style.padding = "16px";
    applyControlShape(element2);
    appendBasicStyle(element2, `box-shadow: ${basicCardShadow}`);
    applyBasicMargin(element2);
    element2.append(...relationshipChildren(relationships, "child"));
    return element2;
  };
  function tabChildIndex(relationship) {
    const [tabs, index, child] = relationship.location;
    return relationship.kind === "single" && relationship.location.length === 3 && tabs?.kind === "property" && tabs.name === "tabs" && index?.kind === "arrayIndex" && child?.kind === "property" && child.name === "child" ? index.index : void 0;
  }
  function opaqueId(prefix) {
    const nonce = `${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
    return `weaver-${prefix}-${nonce}`;
  }
  var renderTabs = ({ document: document2, properties, relationships, interactions }) => {
    const container = document2.createElement("div");
    applyBasicHook(container, "Tabs");
    const tabs = Array.isArray(properties.tabs) ? properties.tabs : [];
    if (tabs.length === 0)
      return container;
    const storedIndex = interactions.getLocalState("selectedIndex", 0);
    const selectedIndex = Number.isInteger(storedIndex) && storedIndex >= 0 && storedIndex < tabs.length ? storedIndex : 0;
    const childByIndex = /* @__PURE__ */ new Map();
    for (const relationship of relationships) {
      const index = tabChildIndex(relationship);
      if (index !== void 0 && relationship.kind === "single" && relationship.child !== void 0)
        childByIndex.set(index, relationship.child);
    }
    const tablist = document2.createElement("div");
    tablist.setAttribute("role", "tablist");
    const panel = document2.createElement("div");
    panel.setAttribute("role", "tabpanel");
    const panelId = opaqueId("tabpanel");
    panel.id = panelId;
    tabs.forEach((tab, index) => {
      const button = document2.createElement("button");
      button.type = "button";
      button.setAttribute("role", "tab");
      button.id = opaqueId("tab");
      button.setAttribute("aria-controls", panelId);
      button.setAttribute("aria-selected", index === selectedIndex ? "true" : "false");
      button.tabIndex = index === selectedIndex ? 0 : -1;
      if (index === selectedIndex) {
        button.setAttribute("style", `color: var(--a2ui-color-primary, ${basicPrimaryFallback}); border-block-end: solid var(--a2ui-color-primary, ${basicPrimaryFallback})`);
      }
      if (typeof tab === "object" && tab !== null && !Array.isArray(tab) && typeof tab.title === "string")
        button.textContent = tab.title;
      interactions.registerControl(button, `tab:${index}`);
      const select = (nextIndex, keyboard) => {
        if (keyboard)
          interactions.registerControl(button, `tab:${nextIndex}`);
        else
          button.focus();
        interactions.setLocalState("selectedIndex", nextIndex);
      };
      button.addEventListener("click", () => select(index, false));
      button.addEventListener("keydown", (event) => {
        let nextIndex;
        if (event.key === "ArrowRight")
          nextIndex = (index + 1) % tabs.length;
        else if (event.key === "ArrowLeft")
          nextIndex = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === "Home")
          nextIndex = 0;
        else if (event.key === "End")
          nextIndex = tabs.length - 1;
        if (nextIndex === void 0)
          return;
        event.preventDefault();
        select(nextIndex, true);
      });
      if (index === selectedIndex)
        panel.setAttribute("aria-labelledby", button.id);
      tablist.append(button);
    });
    const selectedChild = childByIndex.get(selectedIndex);
    if (selectedChild !== void 0)
      panel.append(selectedChild);
    container.append(tablist, panel);
    return container;
  };
  function directRelationship(relationships, name) {
    for (const relationship of relationships) {
      const segment = relationship.location[0];
      if (relationship.kind === "single" && relationship.location.length === 1 && segment?.kind === "property" && segment.name === name)
        return relationship.child;
    }
    return void 0;
  }
  var focusableSelector = "button,input,select,textarea,a[href],[tabindex]";
  function usableFocusable(element2) {
    if (!("focus" in element2) || element2.getAttribute("tabindex") === "-1")
      return false;
    if ("disabled" in element2 && element2.disabled)
      return false;
    return !element2.hidden;
  }
  function findFocusable(root) {
    const elements = [];
    if (root.matches(focusableSelector) && usableFocusable(root))
      elements.push(root);
    for (const element2 of root.querySelectorAll(focusableSelector))
      if (usableFocusable(element2))
        elements.push(element2);
    return elements;
  }
  var renderModal = ({ document: document2, relationships, interactions }) => {
    const container = document2.createElement("div");
    applyBasicHook(container, "Modal");
    const trigger = directRelationship(relationships, "trigger");
    if (trigger === void 0)
      return container;
    const storedOpen = interactions.getLocalState("open", false);
    const open = typeof storedOpen === "boolean" ? storedOpen : false;
    if (!open) {
      const wrapper = document2.createElement("div");
      wrapper.setAttribute("data-a2ui-modal-trigger", "");
      wrapper.append(trigger);
      const triggerControl = findFocusable(wrapper)[0];
      const openModal = () => {
        interactions.setLocalState("open", true);
      };
      wrapper.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        openModal();
      }, true);
      if (triggerControl === void 0) {
        wrapper.setAttribute("role", "button");
        wrapper.tabIndex = 0;
        wrapper.addEventListener("keydown", (event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            openModal();
          } else if (event.key === " ")
            event.preventDefault();
        });
        wrapper.addEventListener("keyup", (event) => {
          if (event.key !== " ")
            return;
          event.preventDefault();
          openModal();
        });
        interactions.registerControl(wrapper, "modal-focus");
      } else
        interactions.registerControl(triggerControl, "modal-focus");
      container.append(wrapper);
      return container;
    }
    const backdrop = document2.createElement("div");
    backdrop.setAttribute("data-a2ui-modal-backdrop", "");
    backdrop.style.position = "fixed";
    backdrop.style.inset = "0";
    backdrop.style.zIndex = "1000";
    backdrop.style.display = "flex";
    backdrop.style.alignItems = "center";
    backdrop.style.justifyContent = "center";
    backdrop.style.background = "rgba(0, 0, 0, 0.45)";
    const dialog = document2.createElement("div");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", "Modal dialog");
    dialog.style.background = "Canvas";
    dialog.style.color = "CanvasText";
    dialog.style.maxHeight = "calc(100% - 2rem)";
    dialog.style.maxWidth = "calc(100% - 2rem)";
    dialog.style.overflow = "auto";
    const close = document2.createElement("button");
    close.type = "button";
    close.setAttribute("aria-label", "Close");
    close.textContent = "Close";
    interactions.registerControl(close, "modal-focus");
    const closeModal = () => {
      close.focus({ preventScroll: true });
      interactions.setLocalState("open", false);
    };
    close.addEventListener("click", closeModal);
    const content = directRelationship(relationships, "content");
    dialog.append(close);
    if (content !== void 0)
      dialog.append(content);
    backdrop.append(dialog);
    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop)
        closeModal();
    });
    dialog.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeModal();
        return;
      }
      if (event.key !== "Tab")
        return;
      event.stopPropagation();
      const focusable = findFocusable(dialog);
      const first = focusable[0];
      const last = focusable.at(-1);
      if (first === void 0 || last === void 0)
        return;
      if (event.shiftKey && document2.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document2.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
    container.append(backdrop);
    return container;
  };
  var renderButton = ({ document: document2, properties, relationships, checks, interactions }) => {
    const button = document2.createElement("button");
    applyBasicHook(button, "Button");
    button.type = "button";
    const variant = properties.variant === "primary" || properties.variant === "borderless" ? properties.variant : "default";
    button.setAttribute("data-a2ui-variant", variant);
    button.style.cursor = "pointer";
    if (variant === "primary")
      appendBasicStyle(button, `background-color: var(--a2ui-color-primary, ${basicPrimaryFallback}); color: var(--a2ui-color-on-primary, white); border: 1px solid transparent`);
    else if (variant === "borderless")
      appendBasicStyle(button, "background-color: transparent; color: inherit; border: 1px solid transparent");
    else
      appendBasicStyle(button, `background-color: ${basicControl}; color: inherit; border: 1px solid ${basicOutline}`);
    appendBasicStyle(button, `padding: ${basicSpace} calc(${basicSpace} * 1.5); border-radius: ${basicRadius}`);
    applyBasicMargin(button);
    const children2 = relationshipChildren(relationships, "child");
    button.append(...children2);
    button.disabled = children2.length === 0 || checks !== void 0 && checks.status !== "valid";
    if (button.disabled)
      appendBasicStyle(button, "opacity: 0.6");
    interactions.registerControl(button, "action");
    button.addEventListener("click", () => {
      interactions.dispatchAction("action");
    });
    return button;
  };

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-web/dist/basic/icon.js
  var SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  function createSvg(document2, svgPath) {
    const svg = document2.createElementNS(SVG_NAMESPACE, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "24");
    svg.setAttribute("height", "24");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("data-a2ui-component", "Icon");
    applyBasicMargin(svg);
    if (svgPath === void 0) {
      svg.setAttribute("data-a2ui-icon-state", "unresolved");
      return svg;
    }
    const path = document2.createElementNS(SVG_NAMESPACE, "path");
    path.setAttribute("d", svgPath);
    path.setAttribute("fill", "currentColor");
    svg.append(path);
    return svg;
  }
  function createBasicIconRenderer(resolver) {
    return ({ document: document2, properties }) => {
      const name = properties.name;
      if (typeof name === "string")
        return createSvg(document2, resolver?.({ name }));
      if (name !== null && typeof name === "object" && !Array.isArray(name) && typeof name.svgPath === "string")
        return createSvg(document2, name.svgPath);
      return createSvg(document2, void 0);
    };
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-web/dist/basic/inputs.js
  function createBasicInputRenderers(regexMatcher, dateTimeInputLocalValueResolver) {
    let opaqueId2 = 0;
    const nextId = (kind) => `weaver-basic-${kind}-${++opaqueId2}`;
    const renderTextField = (input) => {
      const { document: document2, properties, interactions } = input;
      const wrapper = componentWrapper(document2, "TextField", properties.variant ?? "shortText");
      const id = nextId("field");
      wrapper.append(labelFor(document2, id, stringOrEmpty(properties.label)));
      const variant = properties.variant === "longText" || properties.variant === "number" || properties.variant === "obscured" ? properties.variant : "shortText";
      const control = variant === "longText" ? document2.createElement("textarea") : document2.createElement("input");
      if (control instanceof document2.defaultView.HTMLInputElement)
        control.type = variant === "number" ? "number" : variant === "obscured" ? "password" : "text";
      control.id = id;
      control.value = typeof properties.value === "string" ? properties.value : "";
      interactions.registerControl(control, "value");
      const regexp = evaluateRegexp(properties.value, properties.validationRegexp, regexMatcher);
      if (regexp !== "absent")
        wrapper.setAttribute("data-a2ui-regexp-state", regexp);
      applyValidation(document2, wrapper, [control], input.checks, nextId, regexp);
      let composing = false;
      control.addEventListener("compositionstart", () => {
        composing = true;
      });
      control.addEventListener("input", () => {
        if (!composing)
          interactions.writeInput("value", control.value);
      });
      control.addEventListener("compositionend", () => {
        composing = false;
        interactions.writeInput("value", control.value);
      });
      wrapper.append(control);
      return wrapper;
    };
    const renderCheckBox = (input) => {
      const { document: document2, properties, interactions } = input;
      const wrapper = componentWrapper(document2, "CheckBox");
      const label = document2.createElement("label");
      const control = document2.createElement("input");
      control.type = "checkbox";
      applyPrimaryAccent(control);
      control.checked = properties.value === true;
      const text2 = document2.createElement("span");
      text2.textContent = stringOrEmpty(properties.label);
      label.append(control, text2);
      interactions.registerControl(control, "value");
      applyValidation(document2, wrapper, [control], input.checks, nextId);
      control.addEventListener("change", () => interactions.writeInput("value", control.checked));
      wrapper.append(label);
      return wrapper;
    };
    const renderSlider = (input) => {
      const { document: document2, properties, interactions } = input;
      const wrapper = componentWrapper(document2, "Slider");
      const id = nextId("slider");
      wrapper.append(labelFor(document2, id, stringOrEmpty(properties.label)));
      const control = document2.createElement("input");
      control.id = id;
      control.type = "range";
      applyPrimaryAccent(control);
      control.min = typeof properties.min === "number" && Number.isFinite(properties.min) ? String(properties.min) : "0";
      if (typeof properties.max === "number" && Number.isFinite(properties.max))
        control.max = String(properties.max);
      control.step = "any";
      if (typeof properties.value === "number" && Number.isFinite(properties.value))
        control.value = String(properties.value);
      else
        control.disabled = true;
      interactions.registerControl(control, "value");
      applyValidation(document2, wrapper, [control], input.checks, nextId);
      control.addEventListener("input", () => {
        const value = Number(control.value);
        if (Number.isFinite(value))
          interactions.writeInput("value", value);
      });
      wrapper.append(control);
      return wrapper;
    };
    const renderChoicePicker = (input) => {
      const { document: document2, properties, interactions } = input;
      const wrapper = componentWrapper(document2, "ChoicePicker");
      const fieldset = document2.createElement("fieldset");
      const legend = document2.createElement("legend");
      legend.textContent = stringOrEmpty(properties.label);
      fieldset.append(legend);
      const displayStyle = properties.displayStyle === "chips" ? "chips" : "checkbox";
      wrapper.setAttribute("data-a2ui-display-style", displayStyle);
      appendBasicStyle(fieldset, `border: 1px solid ${basicOutline}; border-radius: ${basicRadius}; padding: ${basicSpace}`);
      const optionsContainer = document2.createElement("div");
      optionsContainer.setAttribute("data-a2ui-choice-options", "");
      if (displayStyle === "chips") {
        optionsContainer.style.display = "flex";
        optionsContainer.style.flexWrap = "wrap";
      }
      const options = optionList(properties.options);
      const selected = stringList(properties.value);
      const multiple = properties.variant === "multipleSelection";
      const radioSelection = multiple ? void 0 : options.find((option) => selected.includes(option.value))?.value;
      const groupName = nextId("choice-group");
      const optionRows = [];
      const controls = [];
      if (properties.filterable === true) {
        const filterId = nextId("choice-filter");
        const filterLabel = labelFor(document2, filterId, "Filter options");
        const filter = document2.createElement("input");
        filter.id = filterId;
        filter.type = "search";
        interactions.registerControl(filter, "filter");
        filter.addEventListener("input", () => {
          const query = filter.value.toLocaleLowerCase();
          optionRows.forEach((row, index) => {
            row.hidden = !stringOrEmpty(options[index]?.label).toLocaleLowerCase().includes(query);
          });
        });
        fieldset.append(filterLabel, filter);
      }
      options.forEach((option, index) => {
        const row = document2.createElement("label");
        const control = document2.createElement("input");
        control.type = multiple ? "checkbox" : "radio";
        applyPrimaryAccent(control);
        control.name = groupName;
        control.value = option.value;
        control.checked = multiple ? selected.includes(option.value) : radioSelection === option.value;
        const text2 = document2.createElement("span");
        text2.textContent = stringOrEmpty(option.label);
        row.append(control, text2);
        if (displayStyle === "chips") {
          row.style.display = "inline-flex";
          row.style.alignItems = "center";
          appendBasicStyle(row, `border: 1px solid ${control.checked ? `var(--a2ui-color-primary, ${basicPrimaryFallback})` : basicOutline}; border-radius: 999px; padding: calc(${basicSpace} / 2) ${basicSpace}; background: ${control.checked ? "var(--a2ui-color-control, rgba(127, 127, 127, 0.16))" : basicControl}`);
        } else {
          row.style.display = "block";
          appendBasicStyle(row, `padding: calc(${basicSpace} / 2)`);
        }
        optionRows.push(row);
        controls.push(control);
        interactions.registerControl(control, `option:${index}`);
        control.addEventListener("change", () => {
          if (!multiple) {
            if (control.checked)
              interactions.writeInput("value", [option.value]);
            return;
          }
          const current = stringList(properties.value);
          if (control.checked) {
            if (!current.includes(option.value))
              current.push(option.value);
          } else {
            const position = current.indexOf(option.value);
            if (position >= 0)
              current.splice(position, 1);
          }
          interactions.writeInput("value", current);
        });
        optionsContainer.append(row);
      });
      fieldset.append(optionsContainer);
      applyValidation(document2, wrapper, controls, input.checks, nextId);
      wrapper.append(fieldset);
      return wrapper;
    };
    const renderDateTimeInput = (input) => {
      const { document: document2, properties, interactions } = input;
      const wrapper = componentWrapper(document2, "DateTimeInput");
      const id = nextId("datetime");
      wrapper.append(labelFor(document2, id, stringOrEmpty(properties.label)));
      const control = document2.createElement("input");
      control.id = id;
      const date2 = properties.enableDate === true;
      const time2 = properties.enableTime === true;
      const value = typeof properties.value === "string" ? properties.value : "";
      if (!date2 && !time2) {
        control.type = "text";
        control.value = value;
        control.disabled = true;
      } else if (date2 && !time2) {
        control.type = "date";
        control.value = normalizeDate(value);
        setConstraint(control, "min", properties.min, normalizeDate);
        setConstraint(control, "max", properties.max, normalizeDate);
      } else if (!date2 && time2) {
        control.type = "time";
        control.step = "1";
        control.value = normalizeTime(value);
        setConstraint(control, "min", properties.min, normalizeTime);
        setConstraint(control, "max", properties.max, normalizeTime);
      } else {
        control.type = "datetime-local";
        control.value = isoToLocal(value);
        setConstraint(control, "min", properties.min, isoToLocal);
        setConstraint(control, "max", properties.max, isoToLocal);
      }
      interactions.registerControl(control, "value");
      applyValidation(document2, wrapper, date2 || time2 ? [control] : [], input.checks, nextId);
      if (date2 || time2)
        control.addEventListener("change", () => {
          if (date2 && time2 && dateTimeInputLocalValueResolver !== void 0) {
            if (input.surfaceId === void 0) {
              control.setCustomValidity("Local date and time resolution failed.");
              return;
            }
            let resolution;
            try {
              resolution = dateTimeInputLocalValueResolver({
                surfaceId: input.surfaceId,
                sourceComponentId: input.instance.sourceComponentId,
                scopePath: input.instance.scopePath,
                rawValue: control.value,
                currentValue: value
              });
            } catch {
              control.setCustomValidity("Local date and time resolution failed.");
              return;
            }
            if (resolution.status === "reject") {
              control.setCustomValidity(resolution.message);
              return;
            }
            control.setCustomValidity("");
            interactions.writeInput("value", resolution.value);
            return;
          }
          if (!control.value) {
            interactions.writeInput("value", "");
            return;
          }
          if (date2 && time2) {
            const iso = localToIso(control.value);
            if (iso !== void 0)
              interactions.writeInput("value", iso);
          } else
            interactions.writeInput("value", control.value);
        });
      wrapper.append(control);
      return wrapper;
    };
    return { TextField: renderTextField, CheckBox: renderCheckBox, Slider: renderSlider, ChoicePicker: renderChoicePicker, DateTimeInput: renderDateTimeInput };
  }
  function applyPrimaryAccent(control) {
    control.style.accentColor = `var(--a2ui-color-primary, ${basicPrimaryFallback})`;
  }
  function componentWrapper(document2, component, variant) {
    const wrapper = document2.createElement("div");
    applyBasicHook(wrapper, component);
    applyBasicMargin(wrapper);
    if (typeof variant === "string")
      wrapper.setAttribute("data-a2ui-variant", variant);
    return wrapper;
  }
  function labelFor(document2, id, text2) {
    const label = document2.createElement("label");
    label.htmlFor = id;
    label.textContent = text2;
    return label;
  }
  function stringOrEmpty(value) {
    return typeof value === "string" ? value : "";
  }
  function stringList(value) {
    return Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];
  }
  function optionList(value) {
    return Array.isArray(value) ? value.filter((item) => typeof item === "object" && item !== null && typeof item.value === "string") : [];
  }
  function evaluateRegexp(value, pattern, matcher) {
    if (typeof pattern !== "string")
      return "absent";
    if (matcher === void 0)
      return "unavailable";
    if (value === void 0)
      return "pending";
    if (typeof value !== "string")
      return "error";
    try {
      const result = matcher({ value, pattern });
      return typeof result !== "boolean" ? "error" : result ? "passed" : "failed";
    } catch {
      return "error";
    }
  }
  function combinedValidationState(checks, regexp) {
    const core = checks?.status ?? "valid";
    if (core === "invalid" || regexp === "failed")
      return "invalid";
    if (core === "error" || regexp === "error")
      return "error";
    if (core === "pending" || regexp === "pending")
      return "pending";
    return "valid";
  }
  function applyValidation(document2, wrapper, controls, checks, nextId, regexp = "absent") {
    const status = combinedValidationState(checks, regexp);
    if (checks !== void 0 || regexp !== "absent")
      wrapper.setAttribute("data-a2ui-validation-state", status);
    if (status === "invalid")
      controls.forEach((control) => control.setAttribute("aria-invalid", "true"));
    const messages = [];
    const list2 = document2.createElement("div");
    if (checks?.status === "invalid") {
      for (const check of checks.checks) {
        if (check.status !== "failed")
          continue;
        const message = document2.createElement("div");
        message.id = nextId("validation");
        message.textContent = check.message;
        messages.push(message.id);
        list2.append(message);
      }
    }
    if (regexp === "failed") {
      const message = document2.createElement("div");
      message.id = nextId("validation");
      message.textContent = "Value does not match the required format.";
      messages.push(message.id);
      list2.append(message);
    }
    if (messages.length === 0)
      return;
    controls.forEach((control) => mergeDescribedBy(control, messages));
    wrapper.append(list2);
  }
  function mergeDescribedBy(control, messageIds) {
    const tokens = new Set((control.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean));
    messageIds.forEach((id) => tokens.add(id));
    if (tokens.size > 0)
      control.setAttribute("aria-describedby", [...tokens].join(" "));
  }
  function normalizeDate(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (match === null)
      return "";
    const date2 = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    return date2.getUTCFullYear() === Number(match[1]) && date2.getUTCMonth() === Number(match[2]) - 1 && date2.getUTCDate() === Number(match[3]) ? value : "";
  }
  function normalizeTime(value) {
    return /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?$/.test(value) ? value : "";
  }
  function isoToLocal(value) {
    if (!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value))
      return "";
    const date2 = new Date(value);
    if (Number.isNaN(date2.getTime()))
      return "";
    const pad = (number) => String(number).padStart(2, "0");
    return `${date2.getFullYear()}-${pad(date2.getMonth() + 1)}-${pad(date2.getDate())}T${pad(date2.getHours())}:${pad(date2.getMinutes())}:${pad(date2.getSeconds())}`;
  }
  function localToIso(value) {
    const date2 = new Date(value);
    return Number.isNaN(date2.getTime()) ? void 0 : date2.toISOString();
  }
  function setConstraint(control, name, value, normalize) {
    if (typeof value !== "string")
      return;
    const normalized = normalize(value);
    if (normalized)
      control.setAttribute(name, normalized);
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-web/dist/basic/media.js
  var imageFits = {
    contain: "contain",
    cover: "cover",
    fill: "fill",
    none: "none",
    scaleDown: "scale-down"
  };
  var imageVariants = /* @__PURE__ */ new Set([
    "icon",
    "avatar",
    "smallFeature",
    "mediumFeature",
    "largeFeature",
    "header"
  ]);
  function applyResource(element2, kind, value, resourcePolicy) {
    if (typeof value !== "string" || value.trim() === "") {
      element2.setAttribute("data-a2ui-resource-state", "unavailable");
      return;
    }
    const approved = resourcePolicy?.(Object.freeze({ kind, url: value }));
    if (typeof approved !== "string" || approved.trim() === "") {
      element2.setAttribute("data-a2ui-resource-state", "blocked");
      return;
    }
    element2.setAttribute("src", approved);
    element2.setAttribute("data-a2ui-resource-state", "approved");
  }
  function createBasicMediaRenderers(resourcePolicy) {
    const Image = ({ document: document2, properties }) => {
      const image = document2.createElement("img");
      applyBasicHook(image, "Image");
      image.alt = typeof properties.description === "string" ? properties.description : "";
      const fit = typeof properties.fit === "string" && properties.fit in imageFits ? properties.fit : "fill";
      image.style.objectFit = imageFits[fit];
      image.style.display = "block";
      const variant = typeof properties.variant === "string" && imageVariants.has(properties.variant) ? properties.variant : "mediumFeature";
      image.setAttribute("data-a2ui-variant", variant);
      image.style.maxWidth = "100%";
      if (variant === "icon") {
        image.style.width = "24px";
        image.style.height = "24px";
      } else if (variant === "avatar") {
        image.style.width = "40px";
        image.style.height = "40px";
        image.style.borderRadius = "50%";
      } else if (variant === "smallFeature") {
        image.style.width = "100px";
        image.style.height = "100px";
      } else if (variant === "mediumFeature") {
        image.style.width = "100%";
        image.style.maxWidth = "300px";
      } else if (variant === "largeFeature") {
        image.style.width = "100%";
        image.style.maxHeight = "400px";
      } else {
        image.style.width = "100%";
        image.style.height = "200px";
      }
      applyBasicMargin(image);
      applyResource(image, "image", properties.url, resourcePolicy);
      return image;
    };
    const Video = ({ document: document2, properties }) => {
      const video = document2.createElement("video");
      applyBasicHook(video, "Video");
      video.controls = true;
      video.style.width = "100%";
      video.style.maxWidth = "100%";
      applyBasicMargin(video);
      applyResource(video, "video", properties.url, resourcePolicy);
      return video;
    };
    const AudioPlayer = ({ document: document2, properties }) => {
      const figure = document2.createElement("figure");
      applyBasicHook(figure, "AudioPlayer");
      applyBasicMargin(figure);
      const audio = document2.createElement("audio");
      audio.controls = true;
      applyResource(audio, "audio", properties.url, resourcePolicy);
      figure.append(audio);
      if (typeof properties.description === "string") {
        const caption = document2.createElement("figcaption");
        caption.textContent = properties.description;
        figure.append(caption);
      }
      return figure;
    };
    return { Image, Video, AudioPlayer };
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-web/dist/basic/createBasicCatalogRendererRegistrations.js
  function createBasicCatalogRendererRegistrations(options) {
    const inputs = createBasicInputRenderers(options.regexMatcher, options.dateTimeInputLocalValueResolver);
    const media = createBasicMediaRenderers(options.resourcePolicy);
    return [
      { catalogId: options.catalogId, component: "Text", render: renderText },
      { catalogId: options.catalogId, component: "Image", render: media.Image },
      { catalogId: options.catalogId, component: "Icon", render: createBasicIconRenderer(options.iconResolver) },
      { catalogId: options.catalogId, component: "Video", render: media.Video },
      { catalogId: options.catalogId, component: "AudioPlayer", render: media.AudioPlayer },
      { catalogId: options.catalogId, component: "Divider", render: renderDivider },
      { catalogId: options.catalogId, component: "Row", render: renderRow },
      { catalogId: options.catalogId, component: "Column", render: renderColumn },
      { catalogId: options.catalogId, component: "List", render: renderList },
      { catalogId: options.catalogId, component: "Card", render: renderCard },
      { catalogId: options.catalogId, component: "Tabs", render: renderTabs },
      { catalogId: options.catalogId, component: "Modal", render: renderModal },
      { catalogId: options.catalogId, component: "Button", render: renderButton },
      { catalogId: options.catalogId, component: "TextField", render: inputs.TextField },
      { catalogId: options.catalogId, component: "CheckBox", render: inputs.CheckBox },
      { catalogId: options.catalogId, component: "Slider", render: inputs.Slider },
      { catalogId: options.catalogId, component: "ChoicePicker", render: inputs.ChoicePicker },
      { catalogId: options.catalogId, component: "DateTimeInput", render: inputs.DateTimeInput }
    ];
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-web/dist/basic/theme.js
  function createBasicCatalogThemeAdapter(options) {
    return (input) => {
      if (input.catalogId !== options.catalogId)
        return { customProperties: {} };
      const primaryColor = input.theme?.primaryColor;
      const customProperties = {};
      if (typeof primaryColor === "string" && /^#[0-9a-fA-F]{6}$/.test(primaryColor)) {
        customProperties["--a2ui-color-primary"] = primaryColor;
      }
      return { customProperties };
    };
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/data-model/clone.js
  function setObjectValue(target, key3, value) {
    Object.defineProperty(target, key3, {
      configurable: true,
      enumerable: true,
      value,
      writable: true
    });
  }
  function cloneJson(value) {
    if (value === null || typeof value !== "object")
      return value;
    const root = Array.isArray(value) ? [] : {};
    const frames = Array.isArray(value) ? [{ source: value, target: root, index: 0 }] : [
      {
        source: value,
        target: root,
        keys: Object.keys(value),
        index: 0
      }
    ];
    while (frames.length > 0) {
      const frame = frames[frames.length - 1];
      let key3;
      let child;
      if (Array.isArray(frame.source)) {
        if (frame.index === frame.source.length) {
          frames.pop();
          continue;
        }
        key3 = frame.index;
        child = frame.source[frame.index];
        frame.index += 1;
      } else {
        if (!("keys" in frame))
          throw new Error("Invalid clone frame");
        if (frame.index === frame.keys.length) {
          frames.pop();
          continue;
        }
        key3 = frame.keys[frame.index];
        child = frame.source[key3];
        frame.index += 1;
      }
      if (child !== null && typeof child === "object") {
        const childClone = Array.isArray(child) ? [] : {};
        if (Array.isArray(frame.target))
          frame.target[key3] = childClone;
        else
          setObjectValue(frame.target, key3, childClone);
        frames.push(Array.isArray(child) ? { source: child, target: childClone, index: 0 } : {
          source: child,
          target: childClone,
          keys: Object.keys(child),
          index: 0
        });
      } else if (Array.isArray(frame.target)) {
        frame.target[key3] = child;
      } else {
        setObjectValue(frame.target, key3, child);
      }
    }
    return root;
  }
  function equalJson(left, right) {
    const pairs = [{ left, right }];
    while (pairs.length > 0) {
      const pair = pairs.pop();
      if (pair.left === pair.right)
        continue;
      if (pair.left === null || pair.right === null || typeof pair.left !== "object" || typeof pair.right !== "object")
        return false;
      if (Array.isArray(pair.left) !== Array.isArray(pair.right))
        return false;
      if (Array.isArray(pair.left)) {
        if (pair.left.length !== pair.right.length)
          return false;
        for (let index = 0; index < pair.left.length; index += 1)
          pairs.push({
            left: pair.left[index],
            right: pair.right[index]
          });
        continue;
      }
      const leftKeys = Object.keys(pair.left);
      const rightKeys = Object.keys(pair.right);
      if (leftKeys.length !== rightKeys.length)
        return false;
      for (let index = 0; index < leftKeys.length; index += 1) {
        if (leftKeys[index] !== rightKeys[index])
          return false;
        const key3 = leftKeys[index];
        pairs.push({
          left: pair.left[key3],
          right: pair.right[key3]
        });
      }
    }
    return true;
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/data-model/pointer.js
  var success = (value) => ({ ok: true, value });
  function parsePointer(path) {
    if (path === "/")
      return success([]);
    if (!path.startsWith("/") || path.startsWith("#/")) {
      return { ok: false, error: { code: "INVALID_POINTER", path } };
    }
    const tokens = [];
    for (const encoded of path.slice(1).split("/")) {
      const decoded = decodePointerToken(encoded);
      if (decoded === void 0) {
        return { ok: false, error: { code: "INVALID_POINTER_ESCAPE", path } };
      }
      tokens.push(decoded);
    }
    return success(tokens);
  }
  function decodePointerToken(encoded) {
    let token = "";
    for (let index = 0; index < encoded.length; index += 1) {
      const character = encoded[index];
      if (character !== "~") {
        token += character;
        continue;
      }
      const escape = encoded[index + 1];
      if (escape === "0")
        token += "~";
      else if (escape === "1")
        token += "/";
      else
        return void 0;
      index += 1;
    }
    return token;
  }
  function formatPointer(tokens) {
    if (tokens.length === 0)
      return "/";
    return `/${tokens.map((token) => token.replaceAll("~", "~0").replaceAll("/", "~1")).join("/")}`;
  }
  function readTokens(root, tokens) {
    let current = root;
    for (const token of tokens) {
      if (current === null || typeof current !== "object")
        return void 0;
      if (Array.isArray(current)) {
        if (!isArrayIndex(token))
          return void 0;
        const index = Number(token);
        if (index >= current.length)
          return void 0;
        current = current[index];
      } else {
        current = Object.prototype.hasOwnProperty.call(current, token) ? current[token] : void 0;
      }
    }
    return current;
  }
  function isArrayIndex(token) {
    return /^(0|[1-9]\d*)$/.test(token);
  }
  function pointersRelated(left, right) {
    const common = Math.min(left.length, right.length);
    for (let index = 0; index < common; index += 1) {
      if (left[index] !== right[index])
        return false;
    }
    return true;
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/data-context/path.js
  var success2 = (value) => ({ ok: true, value });
  function resolveScopedPath(path, scopeTokens) {
    if (path.startsWith("/")) {
      const parsed = parsePointer(path);
      if (!parsed.ok) {
        return {
          ok: false,
          error: {
            code: parsed.error.code === "INVALID_POINTER_ESCAPE" ? "INVALID_POINTER_ESCAPE" : "INVALID_PATH",
            path
          }
        };
      }
      return success2({ absolutePath: formatPointer(parsed.value), tokens: parsed.value });
    }
    if (path.length === 0 || path.startsWith("#")) {
      return { ok: false, error: { code: "INVALID_PATH", path } };
    }
    if (scopeTokens.length === 0) {
      return { ok: false, error: { code: "RELATIVE_PATH_OUTSIDE_COLLECTION", path } };
    }
    const relativeTokens = [];
    for (const encoded of path.split("/")) {
      const token = decodePointerToken(encoded);
      if (token === void 0) {
        return { ok: false, error: { code: "INVALID_POINTER_ESCAPE", path } };
      }
      relativeTokens.push(token);
    }
    const tokens = [...scopeTokens, ...relativeTokens];
    return success2({ absolutePath: formatPointer(tokens), tokens });
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/data-context/DataContext.js
  var success3 = (value) => ({ ok: true, value });
  var DataContext = class _DataContext {
    #dataModel;
    #scopeTokens;
    #collectionIndex;
    constructor(dataModel, scopeTokens, collectionIndex, owned) {
      this.#dataModel = owned ? dataModel : cloneJson(dataModel);
      this.#scopeTokens = Object.freeze([...scopeTokens]);
      this.#collectionIndex = collectionIndex;
    }
    static root(dataModel) {
      return new _DataContext(dataModel, [], void 0, false);
    }
    get scopePath() {
      return formatPointer(this.#scopeTokens);
    }
    get collectionIndex() {
      return this.#collectionIndex;
    }
    resolvePath(path) {
      const resolved = resolveScopedPath(path, this.#scopeTokens);
      return resolved.ok ? success3(resolved.value.absolutePath) : resolved;
    }
    get(path) {
      const resolved = resolveScopedPath(path, this.#scopeTokens);
      if (!resolved.ok)
        return resolved;
      const value = readTokens(this.#dataModel, resolved.value.tokens);
      return success3(value === void 0 ? void 0 : cloneJson(value));
    }
    resolveBinding(binding) {
      return this.get(binding.path);
    }
    resolveBindingPath(binding) {
      return this.resolvePath(binding.path);
    }
    createCollectionItemContext(collectionPath, index) {
      if (!Number.isSafeInteger(index) || index < 0) {
        return { ok: false, error: { code: "INVALID_COLLECTION_INDEX", index } };
      }
      const resolved = resolveScopedPath(collectionPath, this.#scopeTokens);
      if (!resolved.ok)
        return resolved;
      const collection = readTokens(this.#dataModel, resolved.value.tokens);
      if (collection === void 0) {
        return {
          ok: false,
          error: { code: "COLLECTION_NOT_FOUND", path: resolved.value.absolutePath }
        };
      }
      if (!Array.isArray(collection)) {
        return {
          ok: false,
          error: { code: "COLLECTION_NOT_ARRAY", path: resolved.value.absolutePath }
        };
      }
      if (index >= collection.length) {
        return {
          ok: false,
          error: {
            code: "COLLECTION_INDEX_OUT_OF_RANGE",
            path: resolved.value.absolutePath,
            index,
            length: collection.length
          }
        };
      }
      return success3(new _DataContext(this.#dataModel, [...resolved.value.tokens, String(index)], index, true));
    }
  };

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/data-context/types.js
  function isDataPathBinding(value) {
    if (value === null || typeof value !== "object" || Array.isArray(value))
      return false;
    const keys = Object.keys(value);
    return keys.length === 1 && keys[0] === "path" && typeof value.path === "string";
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/functions/FunctionRegistry.js
  var key = (catalogId, name) => JSON.stringify([catalogId, name]);
  var FunctionRegistry = class {
    #catalogs;
    #implementations = /* @__PURE__ */ new Map();
    constructor(catalogs) {
      this.#catalogs = catalogs;
    }
    register(registration) {
      const declaration = this.#catalogs.getFunctionDefinition(registration.catalogId, registration.name);
      if (!declaration.ok)
        return { ok: false, error: declaration.error };
      const identity = key(registration.catalogId, registration.name);
      if (this.#implementations.has(identity)) {
        return {
          ok: false,
          error: {
            code: "FUNCTION_IMPLEMENTATION_ALREADY_REGISTERED",
            message: "A function implementation is already registered",
            catalogId: registration.catalogId,
            functionName: registration.name
          }
        };
      }
      this.#implementations.set(identity, Object.freeze({ ...registration }));
      return {
        ok: true,
        value: {
          catalogId: registration.catalogId,
          name: registration.name,
          returnType: declaration.value.returnType,
          effect: registration.effect
        }
      };
    }
    has(catalogId, functionName) {
      return this.#implementations.has(key(catalogId, functionName));
    }
    list(catalogId) {
      const result = [];
      for (const [identity] of this.#implementations) {
        const [registeredCatalogId, name] = JSON.parse(identity);
        if (registeredCatalogId !== catalogId)
          continue;
        const definition = this.#catalogs.getFunctionDefinition(catalogId, name);
        const registration = this.#implementations.get(identity);
        if (definition.ok && registration !== void 0) {
          result.push({ catalogId, name, returnType: definition.value.returnType, effect: registration.effect });
        }
      }
      return result;
    }
    /** Internal evaluator seam; listing APIs never expose this reference. */
    getRegistration(catalogId, functionName) {
      return this.#implementations.get(key(catalogId, functionName));
    }
  };

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/functions/types.js
  function isFunctionCall(value) {
    if (value === null || typeof value !== "object" || Array.isArray(value))
      return false;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null)
      return false;
    const record2 = value;
    if (typeof record2.call !== "string" || record2.args === null || typeof record2.args !== "object" || Array.isArray(record2.args)) {
      return false;
    }
    const argsPrototype = Object.getPrototypeOf(record2.args);
    if (argsPrototype !== Object.prototype && argsPrototype !== null)
      return false;
    return !("returnType" in record2) || typeof record2.returnType === "string" && ["string", "number", "boolean", "array", "object", "any", "void"].includes(record2.returnType);
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/functions/FunctionEvaluator.js
  var MAX_DEFAULT_DEPTH = 32;
  var RecursiveFunctionFailure = class {
    error;
    constructor(error2) {
      this.error = error2;
    }
  };
  function isPlainObject(value) {
    if (value === null || typeof value !== "object" || Array.isArray(value))
      return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
  }
  function isJsonSafe(value) {
    if (value === null || typeof value === "string" || typeof value === "boolean")
      return true;
    if (typeof value === "number")
      return Number.isFinite(value);
    if (typeof value !== "object")
      return false;
    const active = /* @__PURE__ */ new Set();
    const stack = [{ value, exit: false }];
    while (stack.length > 0) {
      const frame = stack.pop();
      if (frame.exit) {
        active.delete(frame.value);
        continue;
      }
      const current = frame.value;
      if (current === null || typeof current === "string" || typeof current === "boolean")
        continue;
      if (typeof current === "number") {
        if (!Number.isFinite(current))
          return false;
        continue;
      }
      if (typeof current !== "object" || active.has(current))
        return false;
      if (Array.isArray(current)) {
        if (Object.keys(current).length !== current.length)
          return false;
      } else if (!isPlainObject(current))
        return false;
      active.add(current);
      stack.push({ value: current, exit: true });
      if (Array.isArray(current))
        for (const entry of current)
          stack.push({ value: entry, exit: false });
      else
        for (const entry of Object.values(current))
          stack.push({ value: entry, exit: false });
    }
    return true;
  }
  function defensiveValue(value, catalogId, functionName) {
    if (value === void 0)
      return { ok: true, value: void 0 };
    if (!isJsonSafe(value)) {
      return {
        ok: false,
        error: {
          code: "FUNCTION_ARGUMENT_RESOLUTION_FAILED",
          message: "Function argument is not JSON-compatible",
          catalogId,
          functionName
        }
      };
    }
    return { ok: true, value: cloneJson(value) };
  }
  function actualType(value) {
    if (value === null)
      return "null";
    if (value === void 0)
      return "undefined";
    if (Array.isArray(value))
      return "array";
    if (typeof value === "number" && !Number.isFinite(value))
      return "non-finite number";
    if (typeof value === "object" && !isPlainObject(value))
      return "class instance";
    return typeof value;
  }
  function validReturnValue(value, expected) {
    if (expected === "void")
      return value === void 0;
    if (!isJsonSafe(value))
      return false;
    switch (expected) {
      case "string":
        return typeof value === "string";
      case "number":
        return typeof value === "number" && Number.isFinite(value);
      case "boolean":
        return typeof value === "boolean";
      case "array":
        return Array.isArray(value);
      case "object":
        return isPlainObject(value);
      case "any":
        return true;
    }
  }
  function argumentError(catalogId, functionName, message, cause) {
    return {
      ok: false,
      error: {
        code: "FUNCTION_ARGUMENT_RESOLUTION_FAILED",
        message,
        catalogId,
        functionName,
        ...cause === void 0 ? {} : { cause }
      }
    };
  }
  var FunctionEvaluator = class {
    #catalogs;
    #functions;
    #maxDepth;
    constructor(catalogs, functions, options = {}) {
      this.#catalogs = catalogs;
      this.#functions = functions;
      this.#maxDepth = Number.isSafeInteger(options.maxDepth) && (options.maxDepth ?? 0) > 0 ? options.maxDepth : MAX_DEFAULT_DEPTH;
    }
    evaluate(catalogId, functionCall, dataContext) {
      return this.#evaluate(catalogId, functionCall, dataContext, 0, false);
    }
    /** Executes a direct local-action root; all recursive evaluation remains pure. */
    evaluateAction(catalogId, functionCall, dataContext) {
      return this.#evaluate(catalogId, functionCall, dataContext, 0, true);
    }
    #evaluate(catalogId, functionCall, dataContext, depth, allowActionRoot) {
      let validation;
      try {
        validation = this.#catalogs.validateFunctionCall(catalogId, functionCall);
      } catch {
        return {
          ok: false,
          error: {
            code: "FUNCTION_VALIDATION_FAILED",
            message: "Function call validation failed",
            catalogId,
            issues: [
              {
                path: "/",
                message: "Unable to inspect FunctionCall",
                keyword: "type"
              }
            ]
          }
        };
      }
      if (!validation.ok)
        return { ok: false, error: validation.error };
      if (!isFunctionCall(validation.value)) {
        return {
          ok: false,
          error: {
            code: "FUNCTION_VALIDATION_FAILED",
            message: "Validated value is not a FunctionCall",
            catalogId,
            functionName: "",
            issues: [
              { path: "/", message: "Expected FunctionCall", keyword: "type" }
            ]
          }
        };
      }
      const call = validation.value;
      if (depth >= this.#maxDepth) {
        return {
          ok: false,
          error: {
            code: "FUNCTION_MAX_DEPTH_EXCEEDED",
            message: `Function nesting exceeds the Weaver limit of ${this.#maxDepth}`,
            catalogId,
            functionName: call.call
          }
        };
      }
      const functionName = call.call;
      const definitionResult = this.#catalogs.getFunctionDefinition(catalogId, functionName);
      if (!definitionResult.ok)
        return { ok: false, error: definitionResult.error };
      const definition = definitionResult.value;
      const registration = this.#functions.getRegistration(catalogId, functionName);
      if (registration === void 0) {
        return {
          ok: false,
          error: {
            code: "FUNCTION_IMPLEMENTATION_NOT_FOUND",
            message: "The catalog function has no registered implementation",
            catalogId,
            functionName
          }
        };
      }
      if (registration.effect === "action" && !allowActionRoot) {
        return {
          ok: false,
          error: {
            code: "FUNCTION_EFFECT_NOT_ALLOWED",
            message: "Action-effect functions may execute only as a direct local-action root",
            catalogId,
            functionName
          }
        };
      }
      const resolvedArgs = {};
      for (const [name, value] of Object.entries(call.args)) {
        const resolved = this.#resolveArgument(catalogId, functionName, value, definition.arguments[name] ?? { kind: "literal" }, dataContext, depth);
        if (!resolved.ok)
          return resolved;
        resolvedArgs[name] = resolved.value;
      }
      let result;
      try {
        const context = {
          catalogId,
          dataContext,
          evaluateFunctionCall: (nestedCall) => this.#evaluate(catalogId, nestedCall, dataContext, depth + 1, false),
          propagateFunctionFailure: (error2) => {
            throw new RecursiveFunctionFailure(error2);
          }
        };
        result = registration.implementation(resolvedArgs, context);
      } catch (cause) {
        if (cause instanceof RecursiveFunctionFailure)
          return { ok: false, error: cause.error };
        return {
          ok: false,
          error: {
            code: "FUNCTION_EXECUTION_FAILED",
            message: "Trusted function implementation failed",
            catalogId,
            functionName
          }
        };
      }
      if (!validReturnValue(result, definition.returnType)) {
        return {
          ok: false,
          error: {
            code: "FUNCTION_RETURN_TYPE_MISMATCH",
            message: "Function implementation returned a value outside its catalog contract",
            catalogId,
            functionName,
            expected: definition.returnType,
            actual: actualType(result)
          }
        };
      }
      return {
        ok: true,
        value: result === void 0 ? void 0 : cloneJson(result)
      };
    }
    #resolveArgument(catalogId, functionName, value, definition, dataContext, depth) {
      if (definition.kind === "arrayOfDynamicValues") {
        if (!Array.isArray(value))
          return defensiveValue(value, catalogId, functionName);
        const values = [];
        for (const entry of value) {
          const resolved = this.#resolveArgument(catalogId, functionName, entry, { kind: "dynamicValue" }, dataContext, depth);
          if (!resolved.ok)
            return resolved;
          values.push(resolved.value);
        }
        return { ok: true, value: values };
      }
      if (definition.kind === "literalObject") {
        if (!isPlainObject(value))
          return defensiveValue(value, catalogId, functionName);
        const fields = {};
        for (const [name, entry] of Object.entries(value)) {
          const fieldDefinition = definition.properties?.[name];
          const resolved = fieldDefinition === void 0 ? defensiveValue(entry, catalogId, functionName) : this.#resolveArgument(catalogId, functionName, entry, fieldDefinition, dataContext, depth);
          if (!resolved.ok)
            return resolved;
          fields[name] = resolved.value;
        }
        return { ok: true, value: fields };
      }
      if (definition.kind === "dynamicValue" || definition.kind === "dynamicString" || definition.kind === "dynamicNumber" || definition.kind === "dynamicBoolean" || definition.kind === "dynamicStringList") {
        if (isDataPathBinding(value)) {
          const resolved = dataContext.resolveBinding(value);
          if (!resolved.ok)
            return argumentError(catalogId, functionName, "Data binding could not be resolved", resolved.error);
          return defensiveValue(resolved.value, catalogId, functionName);
        }
        if (isFunctionCall(value))
          return this.#evaluate(catalogId, value, dataContext, depth + 1, false);
      }
      return defensiveValue(value, catalogId, functionName);
    }
  };

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/actions/ActionContextResolver.js
  function isAllowedLiteral(value) {
    return typeof value === "string" || typeof value === "boolean" || typeof value === "number" && Number.isFinite(value) || Array.isArray(value);
  }
  var ActionContextResolver = class {
    catalogs;
    functionEvaluator;
    constructor(catalogs, functionEvaluator) {
      this.catalogs = catalogs;
      this.functionEvaluator = functionEvaluator;
    }
    resolve(catalogId, context, dataContext) {
      const resolved = {};
      for (const [key3, value] of Object.entries(context)) {
        if (isDataPathBinding(value)) {
          const binding = dataContext.resolveBinding(value);
          if (!binding.ok) {
            return {
              ok: false,
              error: {
                code: "ACTION_CONTEXT_RESOLUTION_FAILED",
                message: "Event context binding could not be resolved",
                key: key3
              }
            };
          }
          if (binding.value === void 0) {
            return {
              ok: false,
              error: {
                code: "ACTION_CONTEXT_VALUE_UNAVAILABLE",
                message: "Event context value is unavailable",
                key: key3
              }
            };
          }
          resolved[key3] = cloneJson(binding.value);
          continue;
        }
        if (isFunctionCall(value)) {
          const definition = this.catalogs.getFunctionDefinition(catalogId, value.call);
          if (definition.ok && definition.value.returnType === "void") {
            return {
              ok: false,
              error: {
                code: "ACTION_CONTEXT_VOID_FUNCTION",
                message: "Void functions cannot produce event context",
                key: key3,
                functionName: value.call
              }
            };
          }
          const evaluated = this.functionEvaluator.evaluate(catalogId, value, dataContext);
          if (!evaluated.ok) {
            return {
              ok: false,
              error: {
                code: "ACTION_CONTEXT_RESOLUTION_FAILED",
                message: "Event context function failed",
                key: key3,
                cause: evaluated.error
              }
            };
          }
          if (evaluated.value === void 0) {
            return {
              ok: false,
              error: {
                code: "ACTION_CONTEXT_VALUE_UNAVAILABLE",
                message: "Event context value is unavailable",
                key: key3
              }
            };
          }
          resolved[key3] = cloneJson(evaluated.value);
          continue;
        }
        if (!isAllowedLiteral(value)) {
          return {
            ok: false,
            error: {
              code: "ACTION_CONTEXT_RESOLUTION_FAILED",
              message: "Event context value is not an allowed DynamicValue",
              key: key3
            }
          };
        }
        resolved[key3] = cloneJson(value);
      }
      return { ok: true, value: resolved };
    }
  };

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/checks/CheckEvaluator.js
  function actualType2(value) {
    if (value === null)
      return "null";
    if (Array.isArray(value))
      return "array";
    return typeof value;
  }
  function statusFor(checks) {
    if (checks.some(({ status }) => status === "failed"))
      return "invalid";
    if (checks.some(({ status }) => status === "error"))
      return "error";
    if (checks.some(({ status }) => status === "pending"))
      return "pending";
    return "valid";
  }
  function isCheckRule(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value) && typeof value.message === "string" && Object.hasOwn(value, "condition");
  }
  var CheckEvaluator = class {
    catalogs;
    functionEvaluator;
    constructor(catalogs, functionEvaluator) {
      this.catalogs = catalogs;
      this.functionEvaluator = functionEvaluator;
    }
    evaluate(catalogId, instance, dataContext) {
      const checkable = this.catalogs.isComponentCheckable(catalogId, instance.component);
      if (!checkable)
        return { ok: true, value: this.snapshot(instance, false, []) };
      const definitions = Array.isArray(instance.definition.checks) ? instance.definition.checks : [];
      const checks = definitions.map((definition, index) => this.evaluateCheck(catalogId, definition, index, dataContext));
      return { ok: true, value: this.snapshot(instance, true, checks) };
    }
    evaluateTree(surface, instances) {
      if (!instances.ready || instances.root === void 0) {
        return { ok: true, value: { ready: false, components: [] } };
      }
      const components = [];
      const visit = (instance, context) => {
        const own = this.evaluate(surface.catalogId, instance, context);
        if (!own.ok)
          return own;
        components.push(own.value);
        for (const relationship of instance.relationships) {
          if (relationship.kind === "single") {
            if (relationship.child !== void 0) {
              const failed2 = visit(relationship.child, context);
              if (failed2 !== void 0)
                return failed2;
            }
          } else if (relationship.kind === "list") {
            for (const child of relationship.children) {
              const failed2 = visit(child, context);
              if (failed2 !== void 0)
                return failed2;
            }
          } else {
            for (const child of relationship.children) {
              const childContext = child.collectionIndex === void 0 ? { ok: false, error: { code: "INVALID_COLLECTION_INDEX", index: Number.NaN } } : context.createCollectionItemContext(relationship.collectionPath, child.collectionIndex);
              if (!childContext.ok) {
                return {
                  ok: false,
                  error: {
                    code: "CHECK_DATA_CONTEXT_RECONSTRUCTION_FAILED",
                    message: "Could not reconstruct the component check data scope",
                    sourceComponentId: child.sourceComponentId,
                    scopePath: child.scopePath,
                    cause: { ...childContext.error }
                  }
                };
              }
              const failed2 = visit(child, childContext.value);
              if (failed2 !== void 0)
                return failed2;
            }
          }
        }
        return void 0;
      };
      const failed = visit(instances.root, DataContext.root(surface.dataModel));
      return failed ?? { ok: true, value: { ready: true, components } };
    }
    snapshot(instance, checkable, checks) {
      return {
        sourceComponentId: instance.sourceComponentId,
        scopePath: instance.scopePath,
        ...instance.collectionIndex === void 0 ? {} : { collectionIndex: instance.collectionIndex },
        checkable,
        status: statusFor(checks),
        checks
      };
    }
    evaluateCheck(catalogId, definition, index, dataContext) {
      if (!isCheckRule(definition))
        return this.typeError(index, "", definition);
      const { condition, message } = definition;
      if (typeof condition === "boolean")
        return this.booleanResult(index, message, condition);
      if (isDataPathBinding(condition)) {
        const resolved = dataContext.resolveBinding(condition);
        if (!resolved.ok) {
          return this.issueResult(index, message, {
            code: "CHECK_BINDING_RESOLUTION_FAILED",
            error: { ...resolved.error }
          });
        }
        return this.valueResult(index, message, resolved.value);
      }
      if (isFunctionCall(condition)) {
        const evaluated = this.functionEvaluator.evaluate(catalogId, condition, dataContext);
        if (!evaluated.ok) {
          return this.issueResult(index, message, {
            code: "CHECK_FUNCTION_EVALUATION_FAILED",
            error: { ...evaluated.error }
          });
        }
        return this.valueResult(index, message, evaluated.value);
      }
      return this.typeError(index, message, condition);
    }
    valueResult(index, message, value) {
      if (value === void 0)
        return { index, status: "pending", message, issues: [] };
      if (typeof value === "boolean")
        return this.booleanResult(index, message, value);
      return this.typeError(index, message, value);
    }
    booleanResult(index, message, value) {
      return { index, status: value ? "passed" : "failed", message, issues: [] };
    }
    typeError(index, message, value) {
      return this.issueResult(index, message, {
        code: "CHECK_CONDITION_TYPE_MISMATCH",
        expected: "boolean",
        actual: actualType2(value)
      });
    }
    issueResult(index, message, issue3) {
      return { index, status: "error", message, issues: [issue3] };
    }
  };

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/actions/ActionDispatcher.js
  function cloneActionJson(value) {
    return cloneJson(value);
  }
  function isPlainObject2(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  function contextFor(surface, instance) {
    const root = DataContext.root(surface.dataModel);
    if (instance.scopePath === "/")
      return { ok: true, value: root };
    const index = instance.collectionIndex;
    const separator = instance.scopePath.lastIndexOf("/");
    if (index === void 0 || separator < 0 || instance.scopePath.slice(separator + 1) !== String(index)) {
      return {
        ok: false,
        error: {
          code: "INVALID_COLLECTION_INDEX",
          index: index ?? Number.NaN
        }
      };
    }
    const collectionPath = instance.scopePath.slice(0, separator) || "/";
    return root.createCollectionItemContext(collectionPath, index);
  }
  var ActionDispatcher = class {
    catalogs;
    functionEvaluator;
    checkEvaluator;
    #contextResolver;
    #now;
    constructor(catalogs, functionEvaluator, checkEvaluator, options = {}) {
      this.catalogs = catalogs;
      this.functionEvaluator = functionEvaluator;
      this.checkEvaluator = checkEvaluator;
      this.#contextResolver = new ActionContextResolver(catalogs, functionEvaluator);
      this.#now = options.now ?? (() => /* @__PURE__ */ new Date());
    }
    dispatch({ surface, instance, actionProperty }) {
      const metadata = this.catalogs.getActionProperties(surface.catalogId, instance.component);
      if (!metadata.ok || !metadata.value.includes(actionProperty)) {
        return {
          ok: false,
          error: {
            code: "ACTION_PROPERTY_NOT_ALLOWED",
            message: "Property is not a catalog-declared Action",
            actionProperty,
            ...metadata.ok ? {} : { cause: metadata.error }
          }
        };
      }
      if (!Object.hasOwn(instance.definition, actionProperty)) {
        return {
          ok: false,
          error: {
            code: "ACTION_NOT_FOUND",
            message: "Requested action is absent",
            actionProperty
          }
        };
      }
      const action = instance.definition[actionProperty];
      if (!isPlainObject2(action)) {
        return {
          ok: false,
          error: {
            code: "ACTION_INVALID",
            message: "Action definition is invalid",
            actionProperty
          }
        };
      }
      const dataContext = contextFor(surface, instance);
      if (!dataContext.ok) {
        return {
          ok: false,
          error: {
            code: "ACTION_DATA_CONTEXT_FAILED",
            message: "Instance data scope could not be reconstructed",
            cause: dataContext.error
          }
        };
      }
      const checks = this.checkEvaluator.evaluate(surface.catalogId, instance, dataContext.value);
      if (!checks.ok) {
        return {
          ok: false,
          error: {
            code: "ACTION_CHECK_EVALUATION_FAILED",
            message: "Component checks could not be evaluated",
            cause: checks.error
          }
        };
      }
      if (checks.value.status !== "valid") {
        return {
          ok: false,
          error: {
            code: "ACTION_BLOCKED_BY_CHECKS",
            message: "Only valid components may dispatch actions",
            checks: cloneActionJson(checks.value)
          }
        };
      }
      const hasFunction = Object.hasOwn(action, "functionCall");
      const hasEvent = Object.hasOwn(action, "event");
      if (hasFunction === hasEvent) {
        return {
          ok: false,
          error: {
            code: "ACTION_INVALID",
            message: "Action must have exactly one path",
            actionProperty
          }
        };
      }
      if (hasFunction) {
        const call = action.functionCall;
        if (!isFunctionCall(call)) {
          return {
            ok: false,
            error: {
              code: "ACTION_INVALID",
              message: "Local function action is invalid",
              actionProperty
            }
          };
        }
        const evaluated = this.functionEvaluator.evaluateAction(surface.catalogId, call, dataContext.value);
        if (!evaluated.ok) {
          return {
            ok: false,
            error: {
              code: "LOCAL_FUNCTION_FAILED",
              message: "Local action function failed",
              cause: evaluated.error
            }
          };
        }
        return {
          ok: true,
          value: {
            kind: "localFunction",
            value: evaluated.value === void 0 ? void 0 : cloneJson(evaluated.value)
          }
        };
      }
      const event = action.event;
      if (!isPlainObject2(event) || typeof event.name !== "string" || !isPlainObject2(event.context)) {
        return {
          ok: false,
          error: {
            code: "ACTION_INVALID",
            message: "Server event action is invalid",
            actionProperty
          }
        };
      }
      const context = this.#contextResolver.resolve(surface.catalogId, event.context, dataContext.value);
      if (!context.ok)
        return context;
      if (surface.sendDataModel && !isPlainObject2(surface.dataModel)) {
        return {
          ok: false,
          error: {
            code: "CLIENT_DATA_MODEL_NOT_OBJECT",
            message: "Synchronized surface data must be a JSON object"
          }
        };
      }
      const message = {
        version: "v0.9.1",
        action: {
          name: event.name,
          surfaceId: surface.surfaceId,
          sourceComponentId: instance.sourceComponentId,
          timestamp: this.#now().toISOString(),
          context: cloneJson(context.value)
        }
      };
      let transportMetadata;
      if (surface.sendDataModel) {
        transportMetadata = {
          a2uiClientDataModel: {
            version: "v0.9.1",
            surfaces: {
              [surface.surfaceId]: cloneJson(surface.dataModel)
            }
          }
        };
      }
      return {
        ok: true,
        value: {
          kind: "serverEvent",
          message,
          ...transportMetadata === void 0 ? {} : { metadata: transportMetadata }
        }
      };
    }
  };

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/basic-functions/formatString.js
  var _a;
  var ExpressionParser = class {
    source;
    #index = 0;
    constructor(source) {
      this.source = source;
    }
    parse() {
      const value = this.#expression();
      this.#space();
      if (this.#index !== this.source.length)
        throw new Error("Unexpected interpolation input");
      return value;
    }
    #expression() {
      this.#space();
      if (this.source.startsWith("${", this.#index)) {
        const end = findInterpolationEnd(this.source, this.#index + 2);
        const value = new _a(this.source.slice(this.#index + 2, end)).parse();
        this.#index = end + 1;
        return value;
      }
      const character = this.source[this.#index];
      if (character === "'" || character === '"')
        return this.#string(character);
      const remaining = this.source.slice(this.#index);
      for (const [word, value] of [["true", true], ["false", false], ["null", null]]) {
        if (remaining.startsWith(word) && this.#boundary(this.#index + word.length)) {
          this.#index += word.length;
          return value;
        }
      }
      const number = remaining.match(/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/u)?.[0];
      if (number !== void 0 && this.#boundary(this.#index + number.length)) {
        this.#index += number.length;
        return Number(number);
      }
      const start = this.#index;
      while (this.#index < this.source.length && !/[\s():,]/.test(this.source[this.#index]))
        this.#index++;
      const name = this.source.slice(start, this.#index);
      if (name === "")
        throw new Error("Expected expression");
      this.#space();
      if (this.source[this.#index] === "(")
        return this.#call(name);
      return { path: name };
    }
    #call(name) {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name))
        throw new Error("Invalid function name");
      this.#index++;
      const args = {};
      this.#space();
      if (this.source[this.#index] === ")") {
        this.#index++;
        return { call: name, args };
      }
      while (true) {
        this.#space();
        const match = this.source.slice(this.#index).match(/^[A-Za-z_][A-Za-z0-9_]*/u);
        if (match === null)
          throw new Error("Missing function argument name");
        const argumentName = match[0];
        this.#index += argumentName.length;
        this.#space();
        if (this.source[this.#index] !== ":")
          throw new Error("Missing function argument colon");
        this.#index++;
        args[argumentName] = this.#expression();
        this.#space();
        if (this.source[this.#index] === ")") {
          this.#index++;
          break;
        }
        if (this.source[this.#index] !== ",")
          throw new Error("Expected comma or closing parenthesis");
        this.#index++;
      }
      return { call: name, args };
    }
    #string(quote) {
      this.#index++;
      let output = "";
      while (this.#index < this.source.length) {
        const character = this.source[this.#index++];
        if (character === quote)
          return output;
        if (character === "\\") {
          if (this.#index >= this.source.length)
            throw new Error("Unterminated string escape");
          const escaped = this.source[this.#index++];
          if (escaped !== quote && escaped !== "\\")
            throw new Error("Unsupported string escape");
          output += escaped;
        } else
          output += character;
      }
      throw new Error("Unterminated string");
    }
    #space() {
      while (/\s/.test(this.source[this.#index] ?? ""))
        this.#index++;
    }
    #boundary(index) {
      return index === this.source.length || /[\s,)]/.test(this.source[index]);
    }
  };
  _a = ExpressionParser;
  function findInterpolationEnd(source, start) {
    let parentheses = 0;
    let interpolation = 0;
    let quote;
    for (let index = start; index < source.length; index++) {
      const character = source[index];
      if (quote !== void 0) {
        if (character === "\\")
          index++;
        else if (character === quote)
          quote = void 0;
        continue;
      }
      if (character === "'" || character === '"') {
        quote = character;
        continue;
      }
      if (source.startsWith("${", index)) {
        interpolation++;
        index++;
        continue;
      }
      if (character === "(")
        parentheses++;
      else if (character === ")") {
        if (parentheses === 0)
          throw new Error("Invalid nesting");
        parentheses--;
      } else if (character === "}") {
        if (interpolation > 0)
          interpolation--;
        else if (parentheses === 0)
          return index;
      }
    }
    throw new Error("Unterminated interpolation");
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/basic-catalog/generated-basic-catalog.js
  var A2UI_V091_BASIC_CATALOG_ID = "https://a2ui.org/specification/v0_9/catalogs/basic/catalog.json";
  var A2UI_V091_BASIC_CATALOG = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "https://a2ui.org/specification/v0_9/catalogs/basic/catalog.json",
    "title": "A2UI Basic Catalog",
    "description": "Unified catalog of basic A2UI components and functions.",
    "catalogId": "https://a2ui.org/specification/v0_9/catalogs/basic/catalog.json",
    "components": {
      "Text": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "accessibility": {
            "$ref": "common_types.json#/$defs/AccessibilityAttributes"
          },
          "weight": {
            "type": "number",
            "description": "The relative weight of this component within a Row or Column. This is similar to the CSS 'flex-grow' property. Note: this may ONLY be set when the component is a direct descendant of a Row or Column."
          },
          "component": {
            "const": "Text"
          },
          "text": {
            "$ref": "common_types.json#/$defs/DynamicString",
            "description": "The text content to display. While simple Markdown formatting is supported (i.e. without HTML, images, or links), utilizing dedicated UI components is generally preferred for a richer and more structured presentation."
          },
          "variant": {
            "type": "string",
            "description": "A hint for the base text style.",
            "enum": [
              "h1",
              "h2",
              "h3",
              "h4",
              "h5",
              "caption",
              "body"
            ],
            "default": "body"
          }
        },
        "required": [
          "id",
          "component",
          "text"
        ],
        "additionalProperties": false
      },
      "Image": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "accessibility": {
            "$ref": "common_types.json#/$defs/AccessibilityAttributes"
          },
          "weight": {
            "type": "number",
            "description": "The relative weight of this component within a Row or Column. This is similar to the CSS 'flex-grow' property. Note: this may ONLY be set when the component is a direct descendant of a Row or Column."
          },
          "component": {
            "const": "Image"
          },
          "url": {
            "$ref": "common_types.json#/$defs/DynamicString",
            "description": "The URL of the image to display."
          },
          "description": {
            "$ref": "common_types.json#/$defs/DynamicString",
            "description": "Accessibility text for the image."
          },
          "fit": {
            "type": "string",
            "description": "Specifies how the image should be resized to fit its container. This corresponds to the CSS 'object-fit' property.",
            "enum": [
              "contain",
              "cover",
              "fill",
              "none",
              "scaleDown"
            ],
            "default": "fill"
          },
          "variant": {
            "type": "string",
            "description": "A hint for the image size and style.",
            "enum": [
              "icon",
              "avatar",
              "smallFeature",
              "mediumFeature",
              "largeFeature",
              "header"
            ],
            "default": "mediumFeature"
          }
        },
        "required": [
          "id",
          "component",
          "url"
        ],
        "additionalProperties": false
      },
      "Icon": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "accessibility": {
            "$ref": "common_types.json#/$defs/AccessibilityAttributes"
          },
          "weight": {
            "type": "number",
            "description": "The relative weight of this component within a Row or Column. This is similar to the CSS 'flex-grow' property. Note: this may ONLY be set when the component is a direct descendant of a Row or Column."
          },
          "component": {
            "const": "Icon"
          },
          "name": {
            "description": "The name of the icon to display.",
            "oneOf": [
              {
                "type": "string",
                "enum": [
                  "accountCircle",
                  "add",
                  "arrowBack",
                  "arrowForward",
                  "attachFile",
                  "calendarToday",
                  "call",
                  "camera",
                  "check",
                  "close",
                  "delete",
                  "download",
                  "edit",
                  "event",
                  "error",
                  "fastForward",
                  "favorite",
                  "favoriteOff",
                  "folder",
                  "help",
                  "home",
                  "info",
                  "locationOn",
                  "lock",
                  "lockOpen",
                  "mail",
                  "menu",
                  "moreVert",
                  "moreHoriz",
                  "notificationsOff",
                  "notifications",
                  "pause",
                  "payment",
                  "person",
                  "phone",
                  "photo",
                  "play",
                  "print",
                  "refresh",
                  "rewind",
                  "search",
                  "send",
                  "settings",
                  "share",
                  "shoppingCart",
                  "skipNext",
                  "skipPrevious",
                  "star",
                  "starHalf",
                  "starOff",
                  "stop",
                  "upload",
                  "visibility",
                  "visibilityOff",
                  "volumeDown",
                  "volumeMute",
                  "volumeOff",
                  "volumeUp",
                  "warning"
                ]
              },
              {
                "type": "object",
                "properties": {
                  "svgPath": {
                    "type": "string"
                  }
                },
                "required": [
                  "svgPath"
                ],
                "additionalProperties": false
              },
              {
                "$ref": "common_types.json#/$defs/DataBinding"
              }
            ]
          }
        },
        "required": [
          "id",
          "component",
          "name"
        ],
        "additionalProperties": false
      },
      "Video": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "accessibility": {
            "$ref": "common_types.json#/$defs/AccessibilityAttributes"
          },
          "weight": {
            "type": "number",
            "description": "The relative weight of this component within a Row or Column. This is similar to the CSS 'flex-grow' property. Note: this may ONLY be set when the component is a direct descendant of a Row or Column."
          },
          "component": {
            "const": "Video"
          },
          "url": {
            "$ref": "common_types.json#/$defs/DynamicString",
            "description": "The URL of the video to display."
          }
        },
        "required": [
          "id",
          "component",
          "url"
        ],
        "additionalProperties": false
      },
      "AudioPlayer": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "accessibility": {
            "$ref": "common_types.json#/$defs/AccessibilityAttributes"
          },
          "weight": {
            "type": "number",
            "description": "The relative weight of this component within a Row or Column. This is similar to the CSS 'flex-grow' property. Note: this may ONLY be set when the component is a direct descendant of a Row or Column."
          },
          "component": {
            "const": "AudioPlayer"
          },
          "url": {
            "$ref": "common_types.json#/$defs/DynamicString",
            "description": "The URL of the audio to be played."
          },
          "description": {
            "description": "A description of the audio, such as a title or summary.",
            "$ref": "common_types.json#/$defs/DynamicString"
          }
        },
        "required": [
          "id",
          "component",
          "url"
        ],
        "additionalProperties": false
      },
      "Row": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "accessibility": {
            "$ref": "common_types.json#/$defs/AccessibilityAttributes"
          },
          "weight": {
            "type": "number",
            "description": "The relative weight of this component within a Row or Column. This is similar to the CSS 'flex-grow' property. Note: this may ONLY be set when the component is a direct descendant of a Row or Column."
          },
          "component": {
            "const": "Row"
          },
          "children": {
            "description": "Defines the children. Use an array of strings for a fixed set of children, or a template object to generate children from a data list. Children cannot be defined inline, they must be referred to by ID.",
            "$ref": "common_types.json#/$defs/ChildList"
          },
          "justify": {
            "type": "string",
            "description": "Defines the arrangement of children along the main axis (horizontally). Use 'spaceBetween' to push items to the edges, or 'start'/'end'/'center' to pack them together.",
            "enum": [
              "center",
              "end",
              "spaceAround",
              "spaceBetween",
              "spaceEvenly",
              "start",
              "stretch"
            ],
            "default": "start"
          },
          "align": {
            "type": "string",
            "description": "Defines the alignment of children along the cross axis (vertically). This is similar to the CSS 'align-items' property, but uses camelCase values (e.g., 'start').",
            "enum": [
              "start",
              "center",
              "end",
              "stretch"
            ],
            "default": "stretch"
          }
        },
        "required": [
          "id",
          "component",
          "children"
        ],
        "additionalProperties": false
      },
      "Column": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "accessibility": {
            "$ref": "common_types.json#/$defs/AccessibilityAttributes"
          },
          "weight": {
            "type": "number",
            "description": "The relative weight of this component within a Row or Column. This is similar to the CSS 'flex-grow' property. Note: this may ONLY be set when the component is a direct descendant of a Row or Column."
          },
          "component": {
            "const": "Column"
          },
          "children": {
            "description": "Defines the children. Use an array of strings for a fixed set of children, or a template object to generate children from a data list. Children cannot be defined inline, they must be referred to by ID.",
            "$ref": "common_types.json#/$defs/ChildList"
          },
          "justify": {
            "type": "string",
            "description": "Defines the arrangement of children along the main axis (vertically). Use 'spaceBetween' to push items to the edges (e.g. header at top, footer at bottom), or 'start'/'end'/'center' to pack them together.",
            "enum": [
              "start",
              "center",
              "end",
              "spaceBetween",
              "spaceAround",
              "spaceEvenly",
              "stretch"
            ],
            "default": "start"
          },
          "align": {
            "type": "string",
            "description": "Defines the alignment of children along the cross axis (horizontally). This is similar to the CSS 'align-items' property.",
            "enum": [
              "center",
              "end",
              "start",
              "stretch"
            ],
            "default": "stretch"
          }
        },
        "required": [
          "id",
          "component",
          "children"
        ],
        "additionalProperties": false
      },
      "List": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "accessibility": {
            "$ref": "common_types.json#/$defs/AccessibilityAttributes"
          },
          "weight": {
            "type": "number",
            "description": "The relative weight of this component within a Row or Column. This is similar to the CSS 'flex-grow' property. Note: this may ONLY be set when the component is a direct descendant of a Row or Column."
          },
          "component": {
            "const": "List"
          },
          "children": {
            "description": "Defines the children. Use an array of strings for a fixed set of children, or a template object to generate children from a data list.",
            "$ref": "common_types.json#/$defs/ChildList"
          },
          "direction": {
            "type": "string",
            "description": "The direction in which the list items are laid out.",
            "enum": [
              "vertical",
              "horizontal"
            ],
            "default": "vertical"
          },
          "align": {
            "type": "string",
            "description": "Defines the alignment of children along the cross axis.",
            "enum": [
              "start",
              "center",
              "end",
              "stretch"
            ],
            "default": "stretch"
          }
        },
        "required": [
          "id",
          "component",
          "children"
        ],
        "additionalProperties": false
      },
      "Card": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "accessibility": {
            "$ref": "common_types.json#/$defs/AccessibilityAttributes"
          },
          "weight": {
            "type": "number",
            "description": "The relative weight of this component within a Row or Column. This is similar to the CSS 'flex-grow' property. Note: this may ONLY be set when the component is a direct descendant of a Row or Column."
          },
          "component": {
            "const": "Card"
          },
          "child": {
            "$ref": "common_types.json#/$defs/ComponentId",
            "description": "The ID of the single child component to be rendered inside the card. To display multiple elements, you MUST wrap them in a layout component (like Column or Row) and pass that container's ID here. Do NOT pass multiple IDs or a non-existent ID."
          }
        },
        "required": [
          "id",
          "component",
          "child"
        ],
        "additionalProperties": false
      },
      "Tabs": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "accessibility": {
            "$ref": "common_types.json#/$defs/AccessibilityAttributes"
          },
          "weight": {
            "type": "number",
            "description": "The relative weight of this component within a Row or Column. This is similar to the CSS 'flex-grow' property. Note: this may ONLY be set when the component is a direct descendant of a Row or Column."
          },
          "component": {
            "const": "Tabs"
          },
          "tabs": {
            "type": "array",
            "description": "An array of objects, where each object defines a tab with a title and a child component.",
            "minItems": 1,
            "items": {
              "type": "object",
              "properties": {
                "title": {
                  "description": "The tab title.",
                  "$ref": "common_types.json#/$defs/DynamicString"
                },
                "child": {
                  "$ref": "common_types.json#/$defs/ComponentId",
                  "description": "The ID of the child component."
                }
              },
              "required": [
                "title",
                "child"
              ],
              "additionalProperties": false
            }
          }
        },
        "required": [
          "id",
          "component",
          "tabs"
        ],
        "additionalProperties": false
      },
      "Modal": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "accessibility": {
            "$ref": "common_types.json#/$defs/AccessibilityAttributes"
          },
          "weight": {
            "type": "number",
            "description": "The relative weight of this component within a Row or Column. This is similar to the CSS 'flex-grow' property. Note: this may ONLY be set when the component is a direct descendant of a Row or Column."
          },
          "component": {
            "const": "Modal"
          },
          "trigger": {
            "$ref": "common_types.json#/$defs/ComponentId",
            "description": "The ID of the component that opens the modal when interacted with (e.g., a button)."
          },
          "content": {
            "$ref": "common_types.json#/$defs/ComponentId",
            "description": "The ID of the component to be displayed inside the modal."
          }
        },
        "required": [
          "id",
          "component",
          "trigger",
          "content"
        ],
        "additionalProperties": false
      },
      "Divider": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "accessibility": {
            "$ref": "common_types.json#/$defs/AccessibilityAttributes"
          },
          "weight": {
            "type": "number",
            "description": "The relative weight of this component within a Row or Column. This is similar to the CSS 'flex-grow' property. Note: this may ONLY be set when the component is a direct descendant of a Row or Column."
          },
          "component": {
            "const": "Divider"
          },
          "axis": {
            "type": "string",
            "description": "The orientation of the divider.",
            "enum": [
              "horizontal",
              "vertical"
            ],
            "default": "horizontal"
          }
        },
        "required": [
          "id",
          "component"
        ],
        "additionalProperties": false
      },
      "Button": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "accessibility": {
            "$ref": "common_types.json#/$defs/AccessibilityAttributes"
          },
          "weight": {
            "type": "number",
            "description": "The relative weight of this component within a Row or Column. This is similar to the CSS 'flex-grow' property. Note: this may ONLY be set when the component is a direct descendant of a Row or Column."
          },
          "checks": {
            "type": "array",
            "description": "A list of checks to perform. These are function calls that must return a boolean indicating validity.",
            "items": {
              "$ref": "common_types.json#/$defs/CheckRule"
            }
          },
          "component": {
            "const": "Button"
          },
          "child": {
            "$ref": "common_types.json#/$defs/ComponentId",
            "description": "The ID of the child component. Use a 'Text' component for a labeled button. Only use an 'Icon' if the requirements explicitly ask for an icon-only button."
          },
          "variant": {
            "type": "string",
            "description": "A hint for the button style. If omitted, a default button style is used. 'primary' indicates this is the main call-to-action button. 'borderless' means the button has no visual border or background, making its child content appear like a clickable link.",
            "enum": [
              "default",
              "primary",
              "borderless"
            ],
            "default": "default"
          },
          "action": {
            "$ref": "common_types.json#/$defs/Action"
          }
        },
        "required": [
          "id",
          "component",
          "child",
          "action"
        ],
        "additionalProperties": false,
        "allOf": [
          {
            "$ref": "common_types.json#/$defs/Checkable"
          }
        ]
      },
      "TextField": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "accessibility": {
            "$ref": "common_types.json#/$defs/AccessibilityAttributes"
          },
          "weight": {
            "type": "number",
            "description": "The relative weight of this component within a Row or Column. This is similar to the CSS 'flex-grow' property. Note: this may ONLY be set when the component is a direct descendant of a Row or Column."
          },
          "checks": {
            "type": "array",
            "description": "A list of checks to perform. These are function calls that must return a boolean indicating validity.",
            "items": {
              "$ref": "common_types.json#/$defs/CheckRule"
            }
          },
          "component": {
            "const": "TextField"
          },
          "label": {
            "$ref": "common_types.json#/$defs/DynamicString",
            "description": "The text label for the input field."
          },
          "value": {
            "$ref": "common_types.json#/$defs/DynamicString",
            "description": "The value of the text field."
          },
          "variant": {
            "type": "string",
            "description": "The type of input field to display.",
            "enum": [
              "longText",
              "number",
              "shortText",
              "obscured"
            ],
            "default": "shortText"
          },
          "validationRegexp": {
            "type": "string",
            "description": "A regular expression used for client-side validation of the input."
          }
        },
        "required": [
          "id",
          "component",
          "label"
        ],
        "additionalProperties": false,
        "allOf": [
          {
            "$ref": "common_types.json#/$defs/Checkable"
          }
        ]
      },
      "CheckBox": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "accessibility": {
            "$ref": "common_types.json#/$defs/AccessibilityAttributes"
          },
          "weight": {
            "type": "number",
            "description": "The relative weight of this component within a Row or Column. This is similar to the CSS 'flex-grow' property. Note: this may ONLY be set when the component is a direct descendant of a Row or Column."
          },
          "checks": {
            "type": "array",
            "description": "A list of checks to perform. These are function calls that must return a boolean indicating validity.",
            "items": {
              "$ref": "common_types.json#/$defs/CheckRule"
            }
          },
          "component": {
            "const": "CheckBox"
          },
          "label": {
            "$ref": "common_types.json#/$defs/DynamicString",
            "description": "The text to display next to the checkbox."
          },
          "value": {
            "$ref": "common_types.json#/$defs/DynamicBoolean",
            "description": "The current state of the checkbox (true for checked, false for unchecked)."
          }
        },
        "required": [
          "id",
          "component",
          "label",
          "value"
        ],
        "additionalProperties": false,
        "allOf": [
          {
            "$ref": "common_types.json#/$defs/Checkable"
          }
        ]
      },
      "ChoicePicker": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "accessibility": {
            "$ref": "common_types.json#/$defs/AccessibilityAttributes"
          },
          "weight": {
            "type": "number",
            "description": "The relative weight of this component within a Row or Column. This is similar to the CSS 'flex-grow' property. Note: this may ONLY be set when the component is a direct descendant of a Row or Column."
          },
          "checks": {
            "type": "array",
            "description": "A list of checks to perform. These are function calls that must return a boolean indicating validity.",
            "items": {
              "$ref": "common_types.json#/$defs/CheckRule"
            }
          },
          "component": {
            "const": "ChoicePicker"
          },
          "label": {
            "$ref": "common_types.json#/$defs/DynamicString",
            "description": "The label for the group of options."
          },
          "variant": {
            "type": "string",
            "description": "A hint for how the choice picker should be displayed and behave.",
            "enum": [
              "multipleSelection",
              "mutuallyExclusive"
            ],
            "default": "mutuallyExclusive"
          },
          "options": {
            "type": "array",
            "description": "The list of available options to choose from.",
            "items": {
              "type": "object",
              "properties": {
                "label": {
                  "description": "The text to display for this option.",
                  "$ref": "common_types.json#/$defs/DynamicString"
                },
                "value": {
                  "type": "string",
                  "description": "The stable value associated with this option."
                }
              },
              "required": [
                "label",
                "value"
              ],
              "additionalProperties": false
            }
          },
          "value": {
            "$ref": "common_types.json#/$defs/DynamicStringList",
            "description": "The list of currently selected values. This should be bound to a string array in the data model."
          },
          "displayStyle": {
            "type": "string",
            "description": "The display style of the component.",
            "enum": [
              "checkbox",
              "chips"
            ],
            "default": "checkbox"
          },
          "filterable": {
            "type": "boolean",
            "description": "If true, displays a search input to filter the options.",
            "default": false
          }
        },
        "required": [
          "id",
          "component",
          "options",
          "value"
        ],
        "additionalProperties": false,
        "allOf": [
          {
            "$ref": "common_types.json#/$defs/Checkable"
          }
        ]
      },
      "Slider": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "accessibility": {
            "$ref": "common_types.json#/$defs/AccessibilityAttributes"
          },
          "weight": {
            "type": "number",
            "description": "The relative weight of this component within a Row or Column. This is similar to the CSS 'flex-grow' property. Note: this may ONLY be set when the component is a direct descendant of a Row or Column."
          },
          "checks": {
            "type": "array",
            "description": "A list of checks to perform. These are function calls that must return a boolean indicating validity.",
            "items": {
              "$ref": "common_types.json#/$defs/CheckRule"
            }
          },
          "component": {
            "const": "Slider"
          },
          "label": {
            "$ref": "common_types.json#/$defs/DynamicString",
            "description": "The label for the slider."
          },
          "min": {
            "type": "number",
            "description": "The minimum value of the slider.",
            "default": 0
          },
          "max": {
            "type": "number",
            "description": "The maximum value of the slider."
          },
          "value": {
            "$ref": "common_types.json#/$defs/DynamicNumber",
            "description": "The current value of the slider."
          }
        },
        "required": [
          "id",
          "component",
          "value",
          "max"
        ],
        "additionalProperties": false,
        "allOf": [
          {
            "$ref": "common_types.json#/$defs/Checkable"
          }
        ]
      },
      "DateTimeInput": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string"
          },
          "accessibility": {
            "$ref": "common_types.json#/$defs/AccessibilityAttributes"
          },
          "weight": {
            "type": "number",
            "description": "The relative weight of this component within a Row or Column. This is similar to the CSS 'flex-grow' property. Note: this may ONLY be set when the component is a direct descendant of a Row or Column."
          },
          "checks": {
            "type": "array",
            "description": "A list of checks to perform. These are function calls that must return a boolean indicating validity.",
            "items": {
              "$ref": "common_types.json#/$defs/CheckRule"
            }
          },
          "component": {
            "const": "DateTimeInput"
          },
          "value": {
            "$ref": "common_types.json#/$defs/DynamicString",
            "description": "The selected date and/or time value in ISO 8601 format. If not yet set, initialize with an empty string."
          },
          "enableDate": {
            "type": "boolean",
            "description": "If true, allows the user to select a date.",
            "default": false
          },
          "enableTime": {
            "type": "boolean",
            "description": "If true, allows the user to select a time.",
            "default": false
          },
          "min": {
            "allOf": [
              {
                "$ref": "common_types.json#/$defs/DynamicString"
              },
              {
                "if": {
                  "type": "string"
                },
                "then": {
                  "oneOf": [
                    {
                      "format": "date"
                    },
                    {
                      "format": "time"
                    },
                    {
                      "format": "date-time"
                    }
                  ]
                }
              }
            ],
            "description": "The minimum allowed date/time in ISO 8601 format."
          },
          "max": {
            "allOf": [
              {
                "$ref": "common_types.json#/$defs/DynamicString"
              },
              {
                "if": {
                  "type": "string"
                },
                "then": {
                  "oneOf": [
                    {
                      "format": "date"
                    },
                    {
                      "format": "time"
                    },
                    {
                      "format": "date-time"
                    }
                  ]
                }
              }
            ],
            "description": "The maximum allowed date/time in ISO 8601 format."
          },
          "label": {
            "$ref": "common_types.json#/$defs/DynamicString",
            "description": "The text label for the input field."
          }
        },
        "required": [
          "id",
          "component",
          "value"
        ],
        "additionalProperties": false,
        "allOf": [
          {
            "$ref": "common_types.json#/$defs/Checkable"
          }
        ]
      }
    },
    "functions": {
      "required": {
        "type": "object",
        "description": "Checks that the value is not null, undefined, or empty.",
        "properties": {
          "call": {
            "const": "required"
          },
          "args": {
            "type": "object",
            "properties": {
              "value": {
                "description": "The value to check."
              }
            },
            "required": [
              "value"
            ],
            "additionalProperties": false
          },
          "returnType": {
            "const": "boolean"
          }
        },
        "required": [
          "call",
          "args"
        ],
        "unevaluatedProperties": false
      },
      "regex": {
        "type": "object",
        "description": "Checks that the value matches a regular expression string.",
        "properties": {
          "call": {
            "const": "regex"
          },
          "args": {
            "type": "object",
            "properties": {
              "value": {
                "$ref": "common_types.json#/$defs/DynamicString"
              },
              "pattern": {
                "type": "string",
                "description": "The regex pattern to match against."
              }
            },
            "required": [
              "value",
              "pattern"
            ],
            "unevaluatedProperties": false
          },
          "returnType": {
            "const": "boolean"
          }
        },
        "required": [
          "call",
          "args"
        ],
        "unevaluatedProperties": false
      },
      "length": {
        "type": "object",
        "description": "Checks string length constraints.",
        "properties": {
          "call": {
            "const": "length"
          },
          "args": {
            "type": "object",
            "properties": {
              "value": {
                "$ref": "common_types.json#/$defs/DynamicString"
              },
              "min": {
                "type": "integer",
                "minimum": 0,
                "description": "The minimum allowed length."
              },
              "max": {
                "type": "integer",
                "minimum": 0,
                "description": "The maximum allowed length."
              }
            },
            "required": [
              "value"
            ],
            "anyOf": [
              {
                "required": [
                  "min"
                ]
              },
              {
                "required": [
                  "max"
                ]
              }
            ],
            "unevaluatedProperties": false
          },
          "returnType": {
            "const": "boolean"
          }
        },
        "required": [
          "call",
          "args"
        ],
        "unevaluatedProperties": false
      },
      "numeric": {
        "type": "object",
        "description": "Checks numeric range constraints.",
        "properties": {
          "call": {
            "const": "numeric"
          },
          "args": {
            "type": "object",
            "properties": {
              "value": {
                "$ref": "common_types.json#/$defs/DynamicNumber"
              },
              "min": {
                "type": "number",
                "description": "The minimum allowed value."
              },
              "max": {
                "type": "number",
                "description": "The maximum allowed value."
              }
            },
            "required": [
              "value"
            ],
            "anyOf": [
              {
                "required": [
                  "min"
                ]
              },
              {
                "required": [
                  "max"
                ]
              }
            ],
            "unevaluatedProperties": false
          },
          "returnType": {
            "const": "boolean"
          }
        },
        "required": [
          "call",
          "args"
        ],
        "unevaluatedProperties": false
      },
      "email": {
        "type": "object",
        "description": "Checks that the value is a valid email address.",
        "properties": {
          "call": {
            "const": "email"
          },
          "args": {
            "type": "object",
            "properties": {
              "value": {
                "$ref": "common_types.json#/$defs/DynamicString"
              }
            },
            "required": [
              "value"
            ],
            "unevaluatedProperties": false
          },
          "returnType": {
            "const": "boolean"
          }
        },
        "required": [
          "call",
          "args"
        ],
        "unevaluatedProperties": false
      },
      "formatString": {
        "type": "object",
        "description": "Performs string interpolation of data model values and other functions in the catalog functions list and returns the resulting string. The value string can contain interpolated expressions in the `${expression}` format. Supported expression types include: JSON Pointer paths to the data model (e.g., `${/absolute/path}` or `${relative/path}`), and client-side function calls (e.g., `${now()}`). Function arguments must be named (e.g., `${formatDate(value:${/currentDate}, format:'MM-dd')}`). To include a literal `${` sequence, escape it as `\\${`.",
        "properties": {
          "call": {
            "const": "formatString"
          },
          "args": {
            "type": "object",
            "properties": {
              "value": {
                "$ref": "common_types.json#/$defs/DynamicString"
              }
            },
            "required": [
              "value"
            ],
            "unevaluatedProperties": false
          },
          "returnType": {
            "const": "string"
          }
        },
        "required": [
          "call",
          "args"
        ],
        "unevaluatedProperties": false
      },
      "formatNumber": {
        "type": "object",
        "description": "Formats a number with the specified grouping and decimal precision.",
        "properties": {
          "call": {
            "const": "formatNumber"
          },
          "args": {
            "type": "object",
            "properties": {
              "value": {
                "$ref": "common_types.json#/$defs/DynamicNumber",
                "description": "The number to format."
              },
              "decimals": {
                "$ref": "common_types.json#/$defs/DynamicNumber",
                "description": "Optional. The number of decimal places to show. Defaults to 0 or 2 depending on locale."
              },
              "grouping": {
                "$ref": "common_types.json#/$defs/DynamicBoolean",
                "description": "Optional. If true, uses locale-specific grouping separators (e.g. '1,000'). If false, returns raw digits (e.g. '1000'). Defaults to true."
              }
            },
            "required": [
              "value"
            ],
            "unevaluatedProperties": false
          },
          "returnType": {
            "const": "string"
          }
        },
        "required": [
          "call",
          "args"
        ],
        "unevaluatedProperties": false
      },
      "formatCurrency": {
        "type": "object",
        "description": "Formats a number as a currency string.",
        "properties": {
          "call": {
            "const": "formatCurrency"
          },
          "args": {
            "type": "object",
            "properties": {
              "value": {
                "$ref": "common_types.json#/$defs/DynamicNumber",
                "description": "The monetary amount."
              },
              "currency": {
                "$ref": "common_types.json#/$defs/DynamicString",
                "description": "The ISO 4217 currency code (e.g., 'USD', 'EUR')."
              },
              "decimals": {
                "$ref": "common_types.json#/$defs/DynamicNumber",
                "description": "Optional. The number of decimal places to show. Defaults to 0 or 2 depending on locale."
              },
              "grouping": {
                "$ref": "common_types.json#/$defs/DynamicBoolean",
                "description": "Optional. If true, uses locale-specific grouping separators (e.g. '1,000'). If false, returns raw digits (e.g. '1000'). Defaults to true."
              }
            },
            "required": [
              "currency",
              "value"
            ],
            "unevaluatedProperties": false
          },
          "returnType": {
            "const": "string"
          }
        },
        "required": [
          "call",
          "args"
        ],
        "unevaluatedProperties": false
      },
      "formatDate": {
        "type": "object",
        "description": "Formats a timestamp into a string using a pattern.",
        "properties": {
          "call": {
            "const": "formatDate"
          },
          "args": {
            "type": "object",
            "properties": {
              "value": {
                "$ref": "common_types.json#/$defs/DynamicValue",
                "description": "The date to format."
              },
              "format": {
                "$ref": "common_types.json#/$defs/DynamicString",
                "description": "A Unicode TR35 date pattern string.\n\nToken Reference:\n- Year: 'yy' (26), 'yyyy' (2026)\n- Month: 'M' (1), 'MM' (01), 'MMM' (Jan), 'MMMM' (January)\n- Day: 'd' (1), 'dd' (01), 'E' (Tue), 'EEEE' (Tuesday)\n- Hour (12h): 'h' (1-12), 'hh' (01-12) - requires 'a' for AM/PM\n- Hour (24h): 'H' (0-23), 'HH' (00-23) - Military Time\n- Minute: 'mm' (00-59)\n- Second: 'ss' (00-59)\n- Period: 'a' (AM/PM)\n\nExamples:\n- 'MMM dd, yyyy' -> 'Jan 16, 2026'\n- 'HH:mm' -> '14:30' (Military)\n- 'h:mm a' -> '2:30 PM'\n- 'EEEE, d MMMM' -> 'Friday, 16 January'"
              }
            },
            "required": [
              "format",
              "value"
            ],
            "unevaluatedProperties": false
          },
          "returnType": {
            "const": "string"
          }
        },
        "required": [
          "call",
          "args"
        ],
        "unevaluatedProperties": false
      },
      "pluralize": {
        "type": "object",
        "description": "Returns a localized string based on the Common Locale Data Repository (CLDR) plural category of the count (zero, one, two, few, many, other). Requires an 'other' fallback. For English, just use 'one' and 'other'.",
        "properties": {
          "call": {
            "const": "pluralize"
          },
          "args": {
            "type": "object",
            "properties": {
              "value": {
                "$ref": "common_types.json#/$defs/DynamicNumber",
                "description": "The numeric value used to determine the plural category."
              },
              "zero": {
                "$ref": "common_types.json#/$defs/DynamicString",
                "description": "String for the 'zero' category (e.g., 0 items)."
              },
              "one": {
                "$ref": "common_types.json#/$defs/DynamicString",
                "description": "String for the 'one' category (e.g., 1 item)."
              },
              "two": {
                "$ref": "common_types.json#/$defs/DynamicString",
                "description": "String for the 'two' category (used in Arabic, Welsh, etc.)."
              },
              "few": {
                "$ref": "common_types.json#/$defs/DynamicString",
                "description": "String for the 'few' category (e.g., small groups in Slavic languages)."
              },
              "many": {
                "$ref": "common_types.json#/$defs/DynamicString",
                "description": "String for the 'many' category (e.g., large groups in various languages)."
              },
              "other": {
                "$ref": "common_types.json#/$defs/DynamicString",
                "description": "The default/fallback string (used for general plural cases)."
              }
            },
            "required": [
              "value",
              "other"
            ],
            "unevaluatedProperties": false
          },
          "returnType": {
            "const": "string"
          }
        },
        "required": [
          "call",
          "args"
        ],
        "unevaluatedProperties": false
      },
      "openUrl": {
        "type": "object",
        "description": "Opens the specified URL in a browser or handler. This function has no return value.",
        "properties": {
          "call": {
            "const": "openUrl"
          },
          "args": {
            "type": "object",
            "properties": {
              "url": {
                "type": "string",
                "format": "uri",
                "description": "The URL to open."
              }
            },
            "required": [
              "url"
            ],
            "additionalProperties": false
          },
          "returnType": {
            "const": "void"
          }
        },
        "required": [
          "call",
          "args"
        ],
        "unevaluatedProperties": false
      },
      "and": {
        "type": "object",
        "description": "Performs a logical AND operation on a list of boolean values.",
        "properties": {
          "call": {
            "const": "and"
          },
          "args": {
            "type": "object",
            "properties": {
              "values": {
                "type": "array",
                "description": "The list of boolean values to evaluate.",
                "items": {
                  "$ref": "common_types.json#/$defs/DynamicBoolean"
                },
                "minItems": 2
              }
            },
            "required": [
              "values"
            ],
            "unevaluatedProperties": false
          },
          "returnType": {
            "const": "boolean"
          }
        },
        "required": [
          "call",
          "args"
        ],
        "unevaluatedProperties": false
      },
      "or": {
        "type": "object",
        "description": "Performs a logical OR operation on a list of boolean values.",
        "properties": {
          "call": {
            "const": "or"
          },
          "args": {
            "type": "object",
            "properties": {
              "values": {
                "type": "array",
                "description": "The list of boolean values to evaluate.",
                "items": {
                  "$ref": "common_types.json#/$defs/DynamicBoolean"
                },
                "minItems": 2
              }
            },
            "required": [
              "values"
            ],
            "unevaluatedProperties": false
          },
          "returnType": {
            "const": "boolean"
          }
        },
        "required": [
          "call",
          "args"
        ],
        "unevaluatedProperties": false
      },
      "not": {
        "type": "object",
        "description": "Performs a logical NOT operation on a boolean value.",
        "properties": {
          "call": {
            "const": "not"
          },
          "args": {
            "type": "object",
            "properties": {
              "value": {
                "$ref": "common_types.json#/$defs/DynamicBoolean",
                "description": "The boolean value to negate."
              }
            },
            "required": [
              "value"
            ],
            "unevaluatedProperties": false
          },
          "returnType": {
            "const": "boolean"
          }
        },
        "required": [
          "call",
          "args"
        ],
        "unevaluatedProperties": false
      }
    },
    "$defs": {
      "CatalogComponentCommon": {
        "type": "object",
        "properties": {
          "weight": {
            "type": "number",
            "description": "The relative weight of this component within a Row or Column. This is similar to the CSS 'flex-grow' property. Note: this may ONLY be set when the component is a direct descendant of a Row or Column."
          }
        }
      },
      "theme": {
        "type": "object",
        "properties": {
          "primaryColor": {
            "type": "string",
            "description": "The primary brand color used for highlights (e.g., primary buttons, active borders). Renderers may generate variants of this color for different contexts. Format: Hexadecimal code (e.g., '#00BFFF').",
            "pattern": "^#[0-9a-fA-F]{6}$"
          },
          "iconUrl": {
            "type": "string",
            "format": "uri",
            "description": "A URL for an image that identifies the agent or tool associated with the surface."
          },
          "agentDisplayName": {
            "type": "string",
            "description": "Text to be displayed next to the surface to identify the agent or tool that created it."
          }
        },
        "additionalProperties": true
      },
      "anyComponent": {
        "oneOf": [
          {
            "$ref": "#/components/Text"
          },
          {
            "$ref": "#/components/Image"
          },
          {
            "$ref": "#/components/Icon"
          },
          {
            "$ref": "#/components/Video"
          },
          {
            "$ref": "#/components/AudioPlayer"
          },
          {
            "$ref": "#/components/Row"
          },
          {
            "$ref": "#/components/Column"
          },
          {
            "$ref": "#/components/List"
          },
          {
            "$ref": "#/components/Card"
          },
          {
            "$ref": "#/components/Tabs"
          },
          {
            "$ref": "#/components/Modal"
          },
          {
            "$ref": "#/components/Divider"
          },
          {
            "$ref": "#/components/Button"
          },
          {
            "$ref": "#/components/TextField"
          },
          {
            "$ref": "#/components/CheckBox"
          },
          {
            "$ref": "#/components/ChoicePicker"
          },
          {
            "$ref": "#/components/Slider"
          },
          {
            "$ref": "#/components/DateTimeInput"
          }
        ],
        "discriminator": {
          "propertyName": "component"
        }
      },
      "anyFunction": {
        "oneOf": [
          {
            "$ref": "#/functions/required"
          },
          {
            "$ref": "#/functions/regex"
          },
          {
            "$ref": "#/functions/length"
          },
          {
            "$ref": "#/functions/numeric"
          },
          {
            "$ref": "#/functions/email"
          },
          {
            "$ref": "#/functions/formatString"
          },
          {
            "$ref": "#/functions/formatNumber"
          },
          {
            "$ref": "#/functions/formatCurrency"
          },
          {
            "$ref": "#/functions/formatDate"
          },
          {
            "$ref": "#/functions/pluralize"
          },
          {
            "$ref": "#/functions/openUrl"
          },
          {
            "$ref": "#/functions/and"
          },
          {
            "$ref": "#/functions/or"
          },
          {
            "$ref": "#/functions/not"
          }
        ]
      },
      "commonTypes": {
        "$id": "common_types.json",
        "$defs": {
          "ComponentId": {
            "type": "string",
            "description": "The unique identifier for a component, used for both definitions and references within the same surface."
          },
          "AccessibilityAttributes": {
            "type": "object",
            "description": "Attributes to enhance accessibility when using assistive technologies like screen readers.",
            "properties": {
              "label": {
                "$ref": "common_types.json#/$defs/DynamicString",
                "description": "A short string, typically 1 to 3 words, used by assistive technologies to convey the purpose or intent of an element. For example, an input field might have an accessible label of 'User ID' or a button might be labeled 'Submit'."
              },
              "description": {
                "$ref": "common_types.json#/$defs/DynamicString",
                "description": "Additional information provided by assistive technologies about an element such as instructions, format requirements, or result of an action. For example, a mute button might have a label of 'Mute' and a description of 'Silences notifications about this conversation'."
              }
            }
          },
          "ComponentCommon": {
            "type": "object",
            "properties": {
              "id": {
                "$ref": "common_types.json#/$defs/ComponentId"
              },
              "accessibility": {
                "$ref": "common_types.json#/$defs/AccessibilityAttributes"
              }
            },
            "required": [
              "id"
            ]
          },
          "ChildList": {
            "oneOf": [
              {
                "type": "array",
                "items": {
                  "$ref": "common_types.json#/$defs/ComponentId"
                },
                "description": "A static list of child component IDs."
              },
              {
                "type": "object",
                "description": "A template for generating a dynamic list of children from a data model list. The `componentId` is the component to use as a template.",
                "properties": {
                  "componentId": {
                    "$ref": "common_types.json#/$defs/ComponentId"
                  },
                  "path": {
                    "type": "string",
                    "description": "The path to the list of component property objects in the data model."
                  }
                },
                "required": [
                  "componentId",
                  "path"
                ],
                "additionalProperties": false
              }
            ]
          },
          "DataBinding": {
            "type": "object",
            "properties": {
              "path": {
                "type": "string",
                "description": "A JSON Pointer path to a value in the data model."
              }
            },
            "required": [
              "path"
            ],
            "additionalProperties": false
          },
          "DynamicValue": {
            "description": "A value that can be a literal, a path, or a function call returning any type.",
            "oneOf": [
              {
                "type": "string"
              },
              {
                "type": "number"
              },
              {
                "type": "boolean"
              },
              {
                "type": "array"
              },
              {
                "$ref": "common_types.json#/$defs/DataBinding"
              },
              {
                "$ref": "common_types.json#/$defs/FunctionCall"
              }
            ]
          },
          "DynamicString": {
            "description": "Represents a string",
            "oneOf": [
              {
                "type": "string"
              },
              {
                "$ref": "common_types.json#/$defs/DataBinding"
              },
              {
                "allOf": [
                  {
                    "$ref": "common_types.json#/$defs/FunctionCall"
                  },
                  {
                    "properties": {
                      "returnType": {
                        "const": "string"
                      }
                    }
                  }
                ]
              }
            ]
          },
          "DynamicNumber": {
            "description": "Represents a value that can be either a literal number, a path to a number in the data model, or a function call returning a number.",
            "oneOf": [
              {
                "type": "number"
              },
              {
                "$ref": "common_types.json#/$defs/DataBinding"
              },
              {
                "allOf": [
                  {
                    "$ref": "common_types.json#/$defs/FunctionCall"
                  },
                  {
                    "properties": {
                      "returnType": {
                        "const": "number"
                      }
                    }
                  }
                ]
              }
            ]
          },
          "DynamicBoolean": {
            "description": "A boolean value that can be a literal, a path, or a function call returning a boolean.",
            "oneOf": [
              {
                "type": "boolean"
              },
              {
                "$ref": "common_types.json#/$defs/DataBinding"
              },
              {
                "allOf": [
                  {
                    "$ref": "common_types.json#/$defs/FunctionCall"
                  },
                  {
                    "properties": {
                      "returnType": {
                        "const": "boolean"
                      }
                    }
                  }
                ]
              }
            ]
          },
          "DynamicStringList": {
            "description": "Represents a value that can be either a literal array of strings, a path to a string array in the data model, or a function call returning a string array.",
            "oneOf": [
              {
                "type": "array",
                "items": {
                  "type": "string"
                }
              },
              {
                "$ref": "common_types.json#/$defs/DataBinding"
              },
              {
                "allOf": [
                  {
                    "$ref": "common_types.json#/$defs/FunctionCall"
                  },
                  {
                    "properties": {
                      "returnType": {
                        "const": "array"
                      }
                    }
                  }
                ]
              }
            ]
          },
          "FunctionCall": {
            "type": "object",
            "description": "Invokes a named function on the client.",
            "properties": {
              "call": {
                "type": "string",
                "description": "The name of the function to call."
              },
              "args": {
                "type": "object",
                "description": "Arguments passed to the function.",
                "additionalProperties": {
                  "anyOf": [
                    {
                      "$ref": "common_types.json#/$defs/DynamicValue"
                    },
                    {
                      "type": "object",
                      "description": "A literal object argument (e.g. configuration)."
                    }
                  ]
                }
              },
              "returnType": {
                "type": "string",
                "description": "The expected return type of the function call.",
                "enum": [
                  "string",
                  "number",
                  "boolean",
                  "array",
                  "object",
                  "any",
                  "void"
                ],
                "default": "boolean"
              }
            },
            "required": [
              "call"
            ],
            "oneOf": [
              {
                "$ref": "basic_functions.json#/$defs/anyFunction"
              }
            ]
          },
          "CheckRule": {
            "type": "object",
            "description": "A single validation rule applied to an input component.",
            "properties": {
              "condition": {
                "$ref": "common_types.json#/$defs/DynamicBoolean"
              },
              "message": {
                "type": "string",
                "description": "The error message to display if the check fails."
              }
            },
            "required": [
              "condition",
              "message"
            ],
            "additionalProperties": false
          },
          "Checkable": {
            "description": "Properties for components that support client-side checks.",
            "type": "object",
            "properties": {
              "checks": {
                "type": "array",
                "description": "A list of checks to perform. These are function calls that must return a boolean indicating validity.",
                "items": {
                  "$ref": "common_types.json#/$defs/CheckRule"
                }
              }
            }
          },
          "Action": {
            "description": "Defines an interaction handler that can either trigger a server-side event or execute a local client-side function.",
            "oneOf": [
              {
                "type": "object",
                "description": "Triggers a server-side event.",
                "properties": {
                  "event": {
                    "type": "object",
                    "description": "The event to dispatch to the server.",
                    "properties": {
                      "name": {
                        "type": "string",
                        "description": "The name of the action to be dispatched to the server."
                      },
                      "context": {
                        "type": "object",
                        "description": "A JSON object containing the key-value pairs for the action context. Values can be literals or paths. Use literal values unless the value must be dynamically bound to the data model. Do NOT use paths for static IDs.",
                        "additionalProperties": {
                          "$ref": "common_types.json#/$defs/DynamicValue"
                        }
                      }
                    },
                    "required": [
                      "name"
                    ],
                    "additionalProperties": false
                  }
                },
                "required": [
                  "event"
                ],
                "additionalProperties": false
              },
              {
                "type": "object",
                "description": "Executes a local client-side function.",
                "properties": {
                  "functionCall": {
                    "$ref": "common_types.json#/$defs/FunctionCall"
                  }
                },
                "required": [
                  "functionCall"
                ],
                "additionalProperties": false
              }
            ]
          }
        }
      },
      "basicFunctions": {
        "$id": "basic_functions.json",
        "$defs": {
          "required": {
            "type": "object",
            "description": "Checks that the value is not null, undefined, or empty.",
            "properties": {
              "call": {
                "const": "required"
              },
              "args": {
                "type": "object",
                "properties": {
                  "value": {
                    "description": "The value to check."
                  }
                },
                "required": [
                  "value"
                ],
                "additionalProperties": false
              },
              "returnType": {
                "const": "boolean"
              }
            },
            "required": [
              "call",
              "args"
            ],
            "unevaluatedProperties": false
          },
          "regex": {
            "type": "object",
            "description": "Checks that the value matches a regular expression string.",
            "properties": {
              "call": {
                "const": "regex"
              },
              "args": {
                "type": "object",
                "properties": {
                  "value": {
                    "$ref": "common_types.json#/$defs/DynamicString"
                  },
                  "pattern": {
                    "type": "string",
                    "description": "The regex pattern to match against."
                  }
                },
                "required": [
                  "value",
                  "pattern"
                ],
                "unevaluatedProperties": false
              },
              "returnType": {
                "const": "boolean"
              }
            },
            "required": [
              "call",
              "args"
            ],
            "unevaluatedProperties": false
          },
          "length": {
            "type": "object",
            "description": "Checks string length constraints.",
            "properties": {
              "call": {
                "const": "length"
              },
              "args": {
                "type": "object",
                "properties": {
                  "value": {
                    "$ref": "common_types.json#/$defs/DynamicString"
                  },
                  "min": {
                    "type": "integer",
                    "minimum": 0,
                    "description": "The minimum allowed length."
                  },
                  "max": {
                    "type": "integer",
                    "minimum": 0,
                    "description": "The maximum allowed length."
                  }
                },
                "required": [
                  "value"
                ],
                "anyOf": [
                  {
                    "required": [
                      "min"
                    ]
                  },
                  {
                    "required": [
                      "max"
                    ]
                  }
                ],
                "unevaluatedProperties": false
              },
              "returnType": {
                "const": "boolean"
              }
            },
            "required": [
              "call",
              "args"
            ],
            "unevaluatedProperties": false
          },
          "numeric": {
            "type": "object",
            "description": "Checks numeric range constraints.",
            "properties": {
              "call": {
                "const": "numeric"
              },
              "args": {
                "type": "object",
                "properties": {
                  "value": {
                    "$ref": "common_types.json#/$defs/DynamicNumber"
                  },
                  "min": {
                    "type": "number",
                    "description": "The minimum allowed value."
                  },
                  "max": {
                    "type": "number",
                    "description": "The maximum allowed value."
                  }
                },
                "required": [
                  "value"
                ],
                "anyOf": [
                  {
                    "required": [
                      "min"
                    ]
                  },
                  {
                    "required": [
                      "max"
                    ]
                  }
                ],
                "unevaluatedProperties": false
              },
              "returnType": {
                "const": "boolean"
              }
            },
            "required": [
              "call",
              "args"
            ],
            "unevaluatedProperties": false
          },
          "email": {
            "type": "object",
            "description": "Checks that the value is a valid email address.",
            "properties": {
              "call": {
                "const": "email"
              },
              "args": {
                "type": "object",
                "properties": {
                  "value": {
                    "$ref": "common_types.json#/$defs/DynamicString"
                  }
                },
                "required": [
                  "value"
                ],
                "unevaluatedProperties": false
              },
              "returnType": {
                "const": "boolean"
              }
            },
            "required": [
              "call",
              "args"
            ],
            "unevaluatedProperties": false
          },
          "formatString": {
            "type": "object",
            "description": "Performs string interpolation of data model values and other functions in the catalog functions list and returns the resulting string. The value string can contain interpolated expressions in the `${expression}` format. Supported expression types include: JSON Pointer paths to the data model (e.g., `${/absolute/path}` or `${relative/path}`), and client-side function calls (e.g., `${now()}`). Function arguments must be named (e.g., `${formatDate(value:${/currentDate}, format:'MM-dd')}`). To include a literal `${` sequence, escape it as `\\${`.",
            "properties": {
              "call": {
                "const": "formatString"
              },
              "args": {
                "type": "object",
                "properties": {
                  "value": {
                    "$ref": "common_types.json#/$defs/DynamicString"
                  }
                },
                "required": [
                  "value"
                ],
                "unevaluatedProperties": false
              },
              "returnType": {
                "const": "string"
              }
            },
            "required": [
              "call",
              "args"
            ],
            "unevaluatedProperties": false
          },
          "formatNumber": {
            "type": "object",
            "description": "Formats a number with the specified grouping and decimal precision.",
            "properties": {
              "call": {
                "const": "formatNumber"
              },
              "args": {
                "type": "object",
                "properties": {
                  "value": {
                    "$ref": "common_types.json#/$defs/DynamicNumber",
                    "description": "The number to format."
                  },
                  "decimals": {
                    "$ref": "common_types.json#/$defs/DynamicNumber",
                    "description": "Optional. The number of decimal places to show. Defaults to 0 or 2 depending on locale."
                  },
                  "grouping": {
                    "$ref": "common_types.json#/$defs/DynamicBoolean",
                    "description": "Optional. If true, uses locale-specific grouping separators (e.g. '1,000'). If false, returns raw digits (e.g. '1000'). Defaults to true."
                  }
                },
                "required": [
                  "value"
                ],
                "unevaluatedProperties": false
              },
              "returnType": {
                "const": "string"
              }
            },
            "required": [
              "call",
              "args"
            ],
            "unevaluatedProperties": false
          },
          "formatCurrency": {
            "type": "object",
            "description": "Formats a number as a currency string.",
            "properties": {
              "call": {
                "const": "formatCurrency"
              },
              "args": {
                "type": "object",
                "properties": {
                  "value": {
                    "$ref": "common_types.json#/$defs/DynamicNumber",
                    "description": "The monetary amount."
                  },
                  "currency": {
                    "$ref": "common_types.json#/$defs/DynamicString",
                    "description": "The ISO 4217 currency code (e.g., 'USD', 'EUR')."
                  },
                  "decimals": {
                    "$ref": "common_types.json#/$defs/DynamicNumber",
                    "description": "Optional. The number of decimal places to show. Defaults to 0 or 2 depending on locale."
                  },
                  "grouping": {
                    "$ref": "common_types.json#/$defs/DynamicBoolean",
                    "description": "Optional. If true, uses locale-specific grouping separators (e.g. '1,000'). If false, returns raw digits (e.g. '1000'). Defaults to true."
                  }
                },
                "required": [
                  "currency",
                  "value"
                ],
                "unevaluatedProperties": false
              },
              "returnType": {
                "const": "string"
              }
            },
            "required": [
              "call",
              "args"
            ],
            "unevaluatedProperties": false
          },
          "formatDate": {
            "type": "object",
            "description": "Formats a timestamp into a string using a pattern.",
            "properties": {
              "call": {
                "const": "formatDate"
              },
              "args": {
                "type": "object",
                "properties": {
                  "value": {
                    "$ref": "common_types.json#/$defs/DynamicValue",
                    "description": "The date to format."
                  },
                  "format": {
                    "$ref": "common_types.json#/$defs/DynamicString",
                    "description": "A Unicode TR35 date pattern string.\n\nToken Reference:\n- Year: 'yy' (26), 'yyyy' (2026)\n- Month: 'M' (1), 'MM' (01), 'MMM' (Jan), 'MMMM' (January)\n- Day: 'd' (1), 'dd' (01), 'E' (Tue), 'EEEE' (Tuesday)\n- Hour (12h): 'h' (1-12), 'hh' (01-12) - requires 'a' for AM/PM\n- Hour (24h): 'H' (0-23), 'HH' (00-23) - Military Time\n- Minute: 'mm' (00-59)\n- Second: 'ss' (00-59)\n- Period: 'a' (AM/PM)\n\nExamples:\n- 'MMM dd, yyyy' -> 'Jan 16, 2026'\n- 'HH:mm' -> '14:30' (Military)\n- 'h:mm a' -> '2:30 PM'\n- 'EEEE, d MMMM' -> 'Friday, 16 January'"
                  }
                },
                "required": [
                  "format",
                  "value"
                ],
                "unevaluatedProperties": false
              },
              "returnType": {
                "const": "string"
              }
            },
            "required": [
              "call",
              "args"
            ],
            "unevaluatedProperties": false
          },
          "pluralize": {
            "type": "object",
            "description": "Returns a localized string based on the Common Locale Data Repository (CLDR) plural category of the count (zero, one, two, few, many, other). Requires an 'other' fallback. For English, just use 'one' and 'other'.",
            "properties": {
              "call": {
                "const": "pluralize"
              },
              "args": {
                "type": "object",
                "properties": {
                  "value": {
                    "$ref": "common_types.json#/$defs/DynamicNumber",
                    "description": "The numeric value used to determine the plural category."
                  },
                  "zero": {
                    "$ref": "common_types.json#/$defs/DynamicString",
                    "description": "String for the 'zero' category (e.g., 0 items)."
                  },
                  "one": {
                    "$ref": "common_types.json#/$defs/DynamicString",
                    "description": "String for the 'one' category (e.g., 1 item)."
                  },
                  "two": {
                    "$ref": "common_types.json#/$defs/DynamicString",
                    "description": "String for the 'two' category (used in Arabic, Welsh, etc.)."
                  },
                  "few": {
                    "$ref": "common_types.json#/$defs/DynamicString",
                    "description": "String for the 'few' category (e.g., small groups in Slavic languages)."
                  },
                  "many": {
                    "$ref": "common_types.json#/$defs/DynamicString",
                    "description": "String for the 'many' category (e.g., large groups in various languages)."
                  },
                  "other": {
                    "$ref": "common_types.json#/$defs/DynamicString",
                    "description": "The default/fallback string (used for general plural cases)."
                  }
                },
                "required": [
                  "value",
                  "other"
                ],
                "unevaluatedProperties": false
              },
              "returnType": {
                "const": "string"
              }
            },
            "required": [
              "call",
              "args"
            ],
            "unevaluatedProperties": false
          },
          "openUrl": {
            "type": "object",
            "description": "Opens the specified URL in a browser or handler. This function has no return value.",
            "properties": {
              "call": {
                "const": "openUrl"
              },
              "args": {
                "type": "object",
                "properties": {
                  "url": {
                    "type": "string",
                    "format": "uri",
                    "description": "The URL to open."
                  }
                },
                "required": [
                  "url"
                ],
                "additionalProperties": false
              },
              "returnType": {
                "const": "void"
              }
            },
            "required": [
              "call",
              "args"
            ],
            "unevaluatedProperties": false
          },
          "and": {
            "type": "object",
            "description": "Performs a logical AND operation on a list of boolean values.",
            "properties": {
              "call": {
                "const": "and"
              },
              "args": {
                "type": "object",
                "properties": {
                  "values": {
                    "type": "array",
                    "description": "The list of boolean values to evaluate.",
                    "items": {
                      "$ref": "common_types.json#/$defs/DynamicBoolean"
                    },
                    "minItems": 2
                  }
                },
                "required": [
                  "values"
                ],
                "unevaluatedProperties": false
              },
              "returnType": {
                "const": "boolean"
              }
            },
            "required": [
              "call",
              "args"
            ],
            "unevaluatedProperties": false
          },
          "or": {
            "type": "object",
            "description": "Performs a logical OR operation on a list of boolean values.",
            "properties": {
              "call": {
                "const": "or"
              },
              "args": {
                "type": "object",
                "properties": {
                  "values": {
                    "type": "array",
                    "description": "The list of boolean values to evaluate.",
                    "items": {
                      "$ref": "common_types.json#/$defs/DynamicBoolean"
                    },
                    "minItems": 2
                  }
                },
                "required": [
                  "values"
                ],
                "unevaluatedProperties": false
              },
              "returnType": {
                "const": "boolean"
              }
            },
            "required": [
              "call",
              "args"
            ],
            "unevaluatedProperties": false
          },
          "not": {
            "type": "object",
            "description": "Performs a logical NOT operation on a boolean value.",
            "properties": {
              "call": {
                "const": "not"
              },
              "args": {
                "type": "object",
                "properties": {
                  "value": {
                    "$ref": "common_types.json#/$defs/DynamicBoolean",
                    "description": "The boolean value to negate."
                  }
                },
                "required": [
                  "value"
                ],
                "unevaluatedProperties": false
              },
              "returnType": {
                "const": "boolean"
              }
            },
            "required": [
              "call",
              "args"
            ],
            "unevaluatedProperties": false
          },
          "anyFunction": {
            "oneOf": [
              {
                "$ref": "#/$defs/required"
              },
              {
                "$ref": "#/$defs/regex"
              },
              {
                "$ref": "#/$defs/length"
              },
              {
                "$ref": "#/$defs/numeric"
              },
              {
                "$ref": "#/$defs/email"
              },
              {
                "$ref": "#/$defs/formatString"
              },
              {
                "$ref": "#/$defs/formatNumber"
              },
              {
                "$ref": "#/$defs/formatCurrency"
              },
              {
                "$ref": "#/$defs/formatDate"
              },
              {
                "$ref": "#/$defs/pluralize"
              },
              {
                "$ref": "#/$defs/openUrl"
              },
              {
                "$ref": "#/$defs/and"
              },
              {
                "$ref": "#/$defs/or"
              },
              {
                "$ref": "#/$defs/not"
              }
            ]
          }
        }
      }
    }
  };

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/basic-catalog/index.js
  function createBasicCatalogV091Registration() {
    return {
      catalogId: A2UI_V091_BASIC_CATALOG_ID,
      schema: cloneJson(A2UI_V091_BASIC_CATALOG)
    };
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/catalog/schema.js
  var A2UI_CATALOG_SCHEMA = {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    required: ["$schema", "catalogId", "components"],
    properties: {
      $schema: { const: "https://json-schema.org/draft/2020-12/schema" },
      $id: { type: "string" },
      catalogId: { type: "string" },
      components: {
        type: "object",
        minProperties: 1,
        additionalProperties: { type: "object" }
      },
      functions: { type: "object" },
      $defs: { type: "object" }
    },
    additionalProperties: true
  };

  // ../chat-marketplace-partners-v2/node_modules/@cfworker/json-schema/dist/esm/deep-compare-strict.js
  function deepCompareStrict(a, b) {
    const typeofa = typeof a;
    if (typeofa !== typeof b) {
      return false;
    }
    if (Array.isArray(a)) {
      if (!Array.isArray(b)) {
        return false;
      }
      const length2 = a.length;
      if (length2 !== b.length) {
        return false;
      }
      for (let i = 0; i < length2; i++) {
        if (!deepCompareStrict(a[i], b[i])) {
          return false;
        }
      }
      return true;
    }
    if (typeofa === "object") {
      if (!a || !b) {
        return a === b;
      }
      const aKeys = Object.keys(a);
      const bKeys = Object.keys(b);
      const length2 = aKeys.length;
      if (length2 !== bKeys.length) {
        return false;
      }
      for (const k of aKeys) {
        if (!deepCompareStrict(a[k], b[k])) {
          return false;
        }
      }
      return true;
    }
    return a === b;
  }

  // ../chat-marketplace-partners-v2/node_modules/@cfworker/json-schema/dist/esm/pointer.js
  function encodePointer(p) {
    return encodeURI(escapePointer(p));
  }
  function escapePointer(p) {
    return p.replace(/~/g, "~0").replace(/\//g, "~1");
  }

  // ../chat-marketplace-partners-v2/node_modules/@cfworker/json-schema/dist/esm/dereference.js
  var schemaArrayKeyword = {
    prefixItems: true,
    items: true,
    allOf: true,
    anyOf: true,
    oneOf: true
  };
  var schemaMapKeyword = {
    $defs: true,
    definitions: true,
    properties: true,
    patternProperties: true,
    dependentSchemas: true
  };
  var ignoredKeyword = {
    id: true,
    $id: true,
    $ref: true,
    $schema: true,
    $anchor: true,
    $vocabulary: true,
    $comment: true,
    default: true,
    enum: true,
    const: true,
    required: true,
    type: true,
    maximum: true,
    minimum: true,
    exclusiveMaximum: true,
    exclusiveMinimum: true,
    multipleOf: true,
    maxLength: true,
    minLength: true,
    pattern: true,
    format: true,
    maxItems: true,
    minItems: true,
    uniqueItems: true,
    maxProperties: true,
    minProperties: true
  };
  var initialBaseURI = typeof self !== "undefined" && self.location && self.location.origin !== "null" ? new URL(self.location.origin + self.location.pathname + location.search) : new URL("https://github.com/cfworker");
  function dereference(schema, lookup = /* @__PURE__ */ Object.create(null), baseURI = initialBaseURI, basePointer = "") {
    if (schema && typeof schema === "object" && !Array.isArray(schema)) {
      const id = schema.$id || schema.id;
      if (id) {
        const url = new URL(id, baseURI.href);
        if (url.hash.length > 1) {
          lookup[url.href] = schema;
        } else {
          url.hash = "";
          if (basePointer === "") {
            baseURI = url;
          } else {
            dereference(schema, lookup, baseURI);
          }
        }
      }
    } else if (schema !== true && schema !== false) {
      return lookup;
    }
    const schemaURI = baseURI.href + (basePointer ? "#" + basePointer : "");
    if (lookup[schemaURI] !== void 0) {
      throw new Error(`Duplicate schema URI "${schemaURI}".`);
    }
    lookup[schemaURI] = schema;
    if (schema === true || schema === false) {
      return lookup;
    }
    if (schema.__absolute_uri__ === void 0) {
      Object.defineProperty(schema, "__absolute_uri__", {
        enumerable: false,
        value: schemaURI
      });
    }
    if (schema.$ref && schema.__absolute_ref__ === void 0) {
      const url = new URL(schema.$ref, baseURI.href);
      url.hash = url.hash;
      Object.defineProperty(schema, "__absolute_ref__", {
        enumerable: false,
        value: url.href
      });
    }
    if (schema.$recursiveRef && schema.__absolute_recursive_ref__ === void 0) {
      const url = new URL(schema.$recursiveRef, baseURI.href);
      url.hash = url.hash;
      Object.defineProperty(schema, "__absolute_recursive_ref__", {
        enumerable: false,
        value: url.href
      });
    }
    if (schema.$anchor) {
      const url = new URL("#" + schema.$anchor, baseURI.href);
      lookup[url.href] = schema;
    }
    for (let key3 in schema) {
      if (ignoredKeyword[key3]) {
        continue;
      }
      const keyBase = `${basePointer}/${encodePointer(key3)}`;
      const subSchema = schema[key3];
      if (Array.isArray(subSchema)) {
        if (schemaArrayKeyword[key3]) {
          const length2 = subSchema.length;
          for (let i = 0; i < length2; i++) {
            dereference(subSchema[i], lookup, baseURI, `${keyBase}/${i}`);
          }
        }
      } else if (schemaMapKeyword[key3]) {
        for (let subKey in subSchema) {
          dereference(subSchema[subKey], lookup, baseURI, `${keyBase}/${encodePointer(subKey)}`);
        }
      } else {
        dereference(subSchema, lookup, baseURI, keyBase);
      }
    }
    return lookup;
  }

  // ../chat-marketplace-partners-v2/node_modules/@cfworker/json-schema/dist/esm/format.js
  var DATE = /^(\d\d\d\d)-(\d\d)-(\d\d)$/;
  var DAYS = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  var TIME = /^(\d\d):(\d\d):(\d\d)(\.\d+)?(z|[+-]\d\d(?::?\d\d)?)?$/i;
  var HOSTNAME = /^(?=.{1,253}\.?$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[-0-9a-z]{0,61}[0-9a-z])?)*\.?$/i;
  var URIREF = /^(?:[a-z][a-z0-9+\-.]*:)?(?:\/?\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:]|%[0-9a-f]{2})*@)?(?:\[(?:(?:(?:(?:[0-9a-f]{1,4}:){6}|::(?:[0-9a-f]{1,4}:){5}|(?:[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){4}|(?:(?:[0-9a-f]{1,4}:){0,1}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){3}|(?:(?:[0-9a-f]{1,4}:){0,2}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){2}|(?:(?:[0-9a-f]{1,4}:){0,3}[0-9a-f]{1,4})?::[0-9a-f]{1,4}:|(?:(?:[0-9a-f]{1,4}:){0,4}[0-9a-f]{1,4})?::)(?:[0-9a-f]{1,4}:[0-9a-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?))|(?:(?:[0-9a-f]{1,4}:){0,5}[0-9a-f]{1,4})?::[0-9a-f]{1,4}|(?:(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4})?::)|[Vv][0-9a-f]+\.[a-z0-9\-._~!$&'()*+,;=:]+)\]|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)|(?:[a-z0-9\-._~!$&'"()*+,;=]|%[0-9a-f]{2})*)(?::\d*)?(?:\/(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})*)*|\/(?:(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})*)*)?|(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})*)*)?(?:\?(?:[a-z0-9\-._~!$&'"()*+,;=:@/?]|%[0-9a-f]{2})*)?(?:#(?:[a-z0-9\-._~!$&'"()*+,;=:@/?]|%[0-9a-f]{2})*)?$/i;
  var URITEMPLATE = /^(?:(?:[^\x00-\x20"'<>%\\^`{|}]|%[0-9a-f]{2})|\{[+#./;?&=,!@|]?(?:[a-z0-9_]|%[0-9a-f]{2})+(?::[1-9][0-9]{0,3}|\*)?(?:,(?:[a-z0-9_]|%[0-9a-f]{2})+(?::[1-9][0-9]{0,3}|\*)?)*\})*$/i;
  var URL_ = /^(?:(?:https?|ftp):\/\/)(?:\S+(?::\S*)?@)?(?:(?!10(?:\.\d{1,3}){3})(?!127(?:\.\d{1,3}){3})(?!169\.254(?:\.\d{1,3}){2})(?!192\.168(?:\.\d{1,3}){2})(?!172\.(?:1[6-9]|2\d|3[0-1])(?:\.\d{1,3}){2})(?:[1-9]\d?|1\d\d|2[01]\d|22[0-3])(?:\.(?:1?\d{1,2}|2[0-4]\d|25[0-5])){2}(?:\.(?:[1-9]\d?|1\d\d|2[0-4]\d|25[0-4]))|(?:(?:[a-z\u{00a1}-\u{ffff}0-9]+-?)*[a-z\u{00a1}-\u{ffff}0-9]+)(?:\.(?:[a-z\u{00a1}-\u{ffff}0-9]+-?)*[a-z\u{00a1}-\u{ffff}0-9]+)*(?:\.(?:[a-z\u{00a1}-\u{ffff}]{2,})))(?::\d{2,5})?(?:\/[^\s]*)?$/iu;
  var UUID = /^(?:urn:uuid:)?[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  var JSON_POINTER = /^(?:\/(?:[^~/]|~0|~1)*)*$/;
  var JSON_POINTER_URI_FRAGMENT = /^#(?:\/(?:[a-z0-9_\-.!$&'()*+,;:=@]|%[0-9a-f]{2}|~0|~1)*)*$/i;
  var RELATIVE_JSON_POINTER = /^(?:0|[1-9][0-9]*)(?:#|(?:\/(?:[^~/]|~0|~1)*)*)$/;
  var EMAIL = (input) => {
    if (input[0] === '"')
      return false;
    const [name, host, ...rest] = input.split("@");
    if (!name || !host || rest.length !== 0 || name.length > 64 || host.length > 253)
      return false;
    if (name[0] === "." || name.endsWith(".") || name.includes(".."))
      return false;
    if (!/^[a-z0-9.-]+$/i.test(host) || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(name))
      return false;
    return host.split(".").every((part) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i.test(part));
  };
  var IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)$/;
  var IPV6 = /^((([0-9a-f]{1,4}:){7}([0-9a-f]{1,4}|:))|(([0-9a-f]{1,4}:){6}(:[0-9a-f]{1,4}|((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3})|:))|(([0-9a-f]{1,4}:){5}(((:[0-9a-f]{1,4}){1,2})|:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3})|:))|(([0-9a-f]{1,4}:){4}(((:[0-9a-f]{1,4}){1,3})|((:[0-9a-f]{1,4})?:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(([0-9a-f]{1,4}:){3}(((:[0-9a-f]{1,4}){1,4})|((:[0-9a-f]{1,4}){0,2}:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(([0-9a-f]{1,4}:){2}(((:[0-9a-f]{1,4}){1,5})|((:[0-9a-f]{1,4}){0,3}:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(([0-9a-f]{1,4}:){1}(((:[0-9a-f]{1,4}){1,6})|((:[0-9a-f]{1,4}){0,4}:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(:(((:[0-9a-f]{1,4}){1,7})|((:[0-9a-f]{1,4}){0,5}:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:)))$/i;
  var DURATION = (input) => input.length > 1 && input.length < 80 && (/^P\d+([.,]\d+)?W$/.test(input) || /^P[\dYMDTHS]*(\d[.,]\d+)?[YMDHS]$/.test(input) && /^P([.,\d]+Y)?([.,\d]+M)?([.,\d]+D)?(T([.,\d]+H)?([.,\d]+M)?([.,\d]+S)?)?$/.test(input));
  function bind(r) {
    return r.test.bind(r);
  }
  var format = {
    date,
    time: time.bind(void 0, false),
    "date-time": date_time,
    duration: DURATION,
    uri,
    "uri-reference": bind(URIREF),
    "uri-template": bind(URITEMPLATE),
    url: bind(URL_),
    email: EMAIL,
    hostname: bind(HOSTNAME),
    ipv4: bind(IPV4),
    ipv6: bind(IPV6),
    regex,
    uuid: bind(UUID),
    "json-pointer": bind(JSON_POINTER),
    "json-pointer-uri-fragment": bind(JSON_POINTER_URI_FRAGMENT),
    "relative-json-pointer": bind(RELATIVE_JSON_POINTER)
  };
  function isLeapYear(year) {
    return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  }
  function date(str) {
    const matches = str.match(DATE);
    if (!matches)
      return false;
    const year = +matches[1];
    const month = +matches[2];
    const day = +matches[3];
    return month >= 1 && month <= 12 && day >= 1 && day <= (month == 2 && isLeapYear(year) ? 29 : DAYS[month]);
  }
  function time(full, str) {
    const matches = str.match(TIME);
    if (!matches)
      return false;
    const hour = +matches[1];
    const minute = +matches[2];
    const second = +matches[3];
    const timeZone = !!matches[5];
    return (hour <= 23 && minute <= 59 && second <= 59 || hour == 23 && minute == 59 && second == 60) && (!full || timeZone);
  }
  var DATE_TIME_SEPARATOR = /t|\s/i;
  function date_time(str) {
    const dateTime = str.split(DATE_TIME_SEPARATOR);
    return dateTime.length == 2 && date(dateTime[0]) && time(true, dateTime[1]);
  }
  var NOT_URI_FRAGMENT = /\/|:/;
  var URI_PATTERN = /^(?:[a-z][a-z0-9+\-.]*:)(?:\/?\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:]|%[0-9a-f]{2})*@)?(?:\[(?:(?:(?:(?:[0-9a-f]{1,4}:){6}|::(?:[0-9a-f]{1,4}:){5}|(?:[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){4}|(?:(?:[0-9a-f]{1,4}:){0,1}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){3}|(?:(?:[0-9a-f]{1,4}:){0,2}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){2}|(?:(?:[0-9a-f]{1,4}:){0,3}[0-9a-f]{1,4})?::[0-9a-f]{1,4}:|(?:(?:[0-9a-f]{1,4}:){0,4}[0-9a-f]{1,4})?::)(?:[0-9a-f]{1,4}:[0-9a-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?))|(?:(?:[0-9a-f]{1,4}:){0,5}[0-9a-f]{1,4})?::[0-9a-f]{1,4}|(?:(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4})?::)|[Vv][0-9a-f]+\.[a-z0-9\-._~!$&'()*+,;=:]+)\]|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)|(?:[a-z0-9\-._~!$&'()*+,;=]|%[0-9a-f]{2})*)(?::\d*)?(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*|\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)?|(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)(?:\?(?:[a-z0-9\-._~!$&'()*+,;=:@/?]|%[0-9a-f]{2})*)?(?:#(?:[a-z0-9\-._~!$&'()*+,;=:@/?]|%[0-9a-f]{2})*)?$/i;
  function uri(str) {
    return NOT_URI_FRAGMENT.test(str) && URI_PATTERN.test(str);
  }
  var Z_ANCHOR = /[^\\]\\Z/;
  function regex(str) {
    if (Z_ANCHOR.test(str))
      return false;
    try {
      new RegExp(str, "u");
      return true;
    } catch (e) {
      return false;
    }
  }

  // ../chat-marketplace-partners-v2/node_modules/@cfworker/json-schema/dist/esm/types.js
  var OutputFormat;
  (function(OutputFormat2) {
    OutputFormat2[OutputFormat2["Flag"] = 1] = "Flag";
    OutputFormat2[OutputFormat2["Basic"] = 2] = "Basic";
    OutputFormat2[OutputFormat2["Detailed"] = 4] = "Detailed";
  })(OutputFormat || (OutputFormat = {}));

  // ../chat-marketplace-partners-v2/node_modules/@cfworker/json-schema/dist/esm/ucs2-length.js
  function ucs2length(s) {
    let result = 0;
    let length2 = s.length;
    let index = 0;
    let charCode;
    while (index < length2) {
      result++;
      charCode = s.charCodeAt(index++);
      if (charCode >= 55296 && charCode <= 56319 && index < length2) {
        charCode = s.charCodeAt(index);
        if ((charCode & 64512) == 56320) {
          index++;
        }
      }
    }
    return result;
  }

  // ../chat-marketplace-partners-v2/node_modules/@cfworker/json-schema/dist/esm/validate.js
  function validate(instance, schema, draft = "2019-09", lookup = dereference(schema), shortCircuit = true, recursiveAnchor = null, instanceLocation = "#", schemaLocation = "#", evaluated = /* @__PURE__ */ Object.create(null)) {
    if (schema === true) {
      return { valid: true, errors: [] };
    }
    if (schema === false) {
      return {
        valid: false,
        errors: [
          {
            instanceLocation,
            keyword: "false",
            keywordLocation: instanceLocation,
            error: "False boolean schema."
          }
        ]
      };
    }
    const rawInstanceType = typeof instance;
    let instanceType;
    switch (rawInstanceType) {
      case "boolean":
      case "number":
      case "string":
        instanceType = rawInstanceType;
        break;
      case "object":
        if (instance === null) {
          instanceType = "null";
        } else if (Array.isArray(instance)) {
          instanceType = "array";
        } else {
          instanceType = "object";
        }
        break;
      default:
        throw new Error(`Instances of "${rawInstanceType}" type are not supported.`);
    }
    const { $ref, $recursiveRef, $recursiveAnchor, type: $type, const: $const, enum: $enum, required: $required, not: $not, anyOf: $anyOf, allOf: $allOf, oneOf: $oneOf, if: $if, then: $then, else: $else, format: $format, properties: $properties, patternProperties: $patternProperties, additionalProperties: $additionalProperties, unevaluatedProperties: $unevaluatedProperties, minProperties: $minProperties, maxProperties: $maxProperties, propertyNames: $propertyNames, dependentRequired: $dependentRequired, dependentSchemas: $dependentSchemas, dependencies: $dependencies, prefixItems: $prefixItems, items: $items, additionalItems: $additionalItems, unevaluatedItems: $unevaluatedItems, contains: $contains, minContains: $minContains, maxContains: $maxContains, minItems: $minItems, maxItems: $maxItems, uniqueItems: $uniqueItems, minimum: $minimum, maximum: $maximum, exclusiveMinimum: $exclusiveMinimum, exclusiveMaximum: $exclusiveMaximum, multipleOf: $multipleOf, minLength: $minLength, maxLength: $maxLength, pattern: $pattern, __absolute_ref__, __absolute_recursive_ref__ } = schema;
    const errors = [];
    if ($recursiveAnchor === true && recursiveAnchor === null) {
      recursiveAnchor = schema;
    }
    if ($recursiveRef === "#") {
      const refSchema = recursiveAnchor === null ? lookup[__absolute_recursive_ref__] : recursiveAnchor;
      const keywordLocation = `${schemaLocation}/$recursiveRef`;
      const result = validate(instance, recursiveAnchor === null ? schema : recursiveAnchor, draft, lookup, shortCircuit, refSchema, instanceLocation, keywordLocation, evaluated);
      if (!result.valid) {
        errors.push({
          instanceLocation,
          keyword: "$recursiveRef",
          keywordLocation,
          error: "A subschema had errors."
        }, ...result.errors);
      }
    }
    if ($ref !== void 0) {
      const uri2 = __absolute_ref__ || $ref;
      const refSchema = lookup[uri2];
      if (refSchema === void 0) {
        let message = `Unresolved $ref "${$ref}".`;
        if (__absolute_ref__ && __absolute_ref__ !== $ref) {
          message += `  Absolute URI "${__absolute_ref__}".`;
        }
        message += `
Known schemas:
- ${Object.keys(lookup).join("\n- ")}`;
        throw new Error(message);
      }
      const keywordLocation = `${schemaLocation}/$ref`;
      const result = validate(instance, refSchema, draft, lookup, shortCircuit, recursiveAnchor, instanceLocation, keywordLocation, evaluated);
      if (!result.valid) {
        errors.push({
          instanceLocation,
          keyword: "$ref",
          keywordLocation,
          error: "A subschema had errors."
        }, ...result.errors);
      }
      if (draft === "4" || draft === "7") {
        return { valid: errors.length === 0, errors };
      }
    }
    if (Array.isArray($type)) {
      let length2 = $type.length;
      let valid = false;
      for (let i = 0; i < length2; i++) {
        if (instanceType === $type[i] || $type[i] === "integer" && instanceType === "number" && instance % 1 === 0 && instance === instance) {
          valid = true;
          break;
        }
      }
      if (!valid) {
        errors.push({
          instanceLocation,
          keyword: "type",
          keywordLocation: `${schemaLocation}/type`,
          error: `Instance type "${instanceType}" is invalid. Expected "${$type.join('", "')}".`
        });
      }
    } else if ($type === "integer") {
      if (instanceType !== "number" || instance % 1 || instance !== instance) {
        errors.push({
          instanceLocation,
          keyword: "type",
          keywordLocation: `${schemaLocation}/type`,
          error: `Instance type "${instanceType}" is invalid. Expected "${$type}".`
        });
      }
    } else if ($type !== void 0 && instanceType !== $type) {
      errors.push({
        instanceLocation,
        keyword: "type",
        keywordLocation: `${schemaLocation}/type`,
        error: `Instance type "${instanceType}" is invalid. Expected "${$type}".`
      });
    }
    if ($const !== void 0) {
      if (instanceType === "object" || instanceType === "array") {
        if (!deepCompareStrict(instance, $const)) {
          errors.push({
            instanceLocation,
            keyword: "const",
            keywordLocation: `${schemaLocation}/const`,
            error: `Instance does not match ${JSON.stringify($const)}.`
          });
        }
      } else if (instance !== $const) {
        errors.push({
          instanceLocation,
          keyword: "const",
          keywordLocation: `${schemaLocation}/const`,
          error: `Instance does not match ${JSON.stringify($const)}.`
        });
      }
    }
    if ($enum !== void 0) {
      if (instanceType === "object" || instanceType === "array") {
        if (!$enum.some((value) => deepCompareStrict(instance, value))) {
          errors.push({
            instanceLocation,
            keyword: "enum",
            keywordLocation: `${schemaLocation}/enum`,
            error: `Instance does not match any of ${JSON.stringify($enum)}.`
          });
        }
      } else if (!$enum.some((value) => instance === value)) {
        errors.push({
          instanceLocation,
          keyword: "enum",
          keywordLocation: `${schemaLocation}/enum`,
          error: `Instance does not match any of ${JSON.stringify($enum)}.`
        });
      }
    }
    if ($not !== void 0) {
      const keywordLocation = `${schemaLocation}/not`;
      const result = validate(instance, $not, draft, lookup, shortCircuit, recursiveAnchor, instanceLocation, keywordLocation);
      if (result.valid) {
        errors.push({
          instanceLocation,
          keyword: "not",
          keywordLocation,
          error: 'Instance matched "not" schema.'
        });
      }
    }
    let subEvaluateds = [];
    if ($anyOf !== void 0) {
      const keywordLocation = `${schemaLocation}/anyOf`;
      const errorsLength = errors.length;
      let anyValid = false;
      for (let i = 0; i < $anyOf.length; i++) {
        const subSchema = $anyOf[i];
        const subEvaluated = Object.create(evaluated);
        const result = validate(instance, subSchema, draft, lookup, shortCircuit, $recursiveAnchor === true ? recursiveAnchor : null, instanceLocation, `${keywordLocation}/${i}`, subEvaluated);
        errors.push(...result.errors);
        anyValid = anyValid || result.valid;
        if (result.valid) {
          subEvaluateds.push(subEvaluated);
        }
      }
      if (anyValid) {
        errors.length = errorsLength;
      } else {
        errors.splice(errorsLength, 0, {
          instanceLocation,
          keyword: "anyOf",
          keywordLocation,
          error: "Instance does not match any subschemas."
        });
      }
    }
    if ($allOf !== void 0) {
      const keywordLocation = `${schemaLocation}/allOf`;
      const errorsLength = errors.length;
      let allValid = true;
      for (let i = 0; i < $allOf.length; i++) {
        const subSchema = $allOf[i];
        const subEvaluated = Object.create(evaluated);
        const result = validate(instance, subSchema, draft, lookup, shortCircuit, $recursiveAnchor === true ? recursiveAnchor : null, instanceLocation, `${keywordLocation}/${i}`, subEvaluated);
        errors.push(...result.errors);
        allValid = allValid && result.valid;
        if (result.valid) {
          subEvaluateds.push(subEvaluated);
        }
      }
      if (allValid) {
        errors.length = errorsLength;
      } else {
        errors.splice(errorsLength, 0, {
          instanceLocation,
          keyword: "allOf",
          keywordLocation,
          error: `Instance does not match every subschema.`
        });
      }
    }
    if ($oneOf !== void 0) {
      const keywordLocation = `${schemaLocation}/oneOf`;
      const errorsLength = errors.length;
      const matches = $oneOf.filter((subSchema, i) => {
        const subEvaluated = Object.create(evaluated);
        const result = validate(instance, subSchema, draft, lookup, shortCircuit, $recursiveAnchor === true ? recursiveAnchor : null, instanceLocation, `${keywordLocation}/${i}`, subEvaluated);
        errors.push(...result.errors);
        if (result.valid) {
          subEvaluateds.push(subEvaluated);
        }
        return result.valid;
      }).length;
      if (matches === 1) {
        errors.length = errorsLength;
      } else {
        errors.splice(errorsLength, 0, {
          instanceLocation,
          keyword: "oneOf",
          keywordLocation,
          error: `Instance does not match exactly one subschema (${matches} matches).`
        });
      }
    }
    if (instanceType === "object" || instanceType === "array") {
      Object.assign(evaluated, ...subEvaluateds);
    }
    if ($if !== void 0) {
      const keywordLocation = `${schemaLocation}/if`;
      const conditionResult = validate(instance, $if, draft, lookup, shortCircuit, recursiveAnchor, instanceLocation, keywordLocation, evaluated).valid;
      if (conditionResult) {
        if ($then !== void 0) {
          const thenResult = validate(instance, $then, draft, lookup, shortCircuit, recursiveAnchor, instanceLocation, `${schemaLocation}/then`, evaluated);
          if (!thenResult.valid) {
            errors.push({
              instanceLocation,
              keyword: "if",
              keywordLocation,
              error: `Instance does not match "then" schema.`
            }, ...thenResult.errors);
          }
        }
      } else if ($else !== void 0) {
        const elseResult = validate(instance, $else, draft, lookup, shortCircuit, recursiveAnchor, instanceLocation, `${schemaLocation}/else`, evaluated);
        if (!elseResult.valid) {
          errors.push({
            instanceLocation,
            keyword: "if",
            keywordLocation,
            error: `Instance does not match "else" schema.`
          }, ...elseResult.errors);
        }
      }
    }
    if (instanceType === "object") {
      if ($required !== void 0) {
        for (const key3 of $required) {
          if (!(key3 in instance)) {
            errors.push({
              instanceLocation,
              keyword: "required",
              keywordLocation: `${schemaLocation}/required`,
              error: `Instance does not have required property "${key3}".`
            });
          }
        }
      }
      const keys = Object.keys(instance);
      if ($minProperties !== void 0 && keys.length < $minProperties) {
        errors.push({
          instanceLocation,
          keyword: "minProperties",
          keywordLocation: `${schemaLocation}/minProperties`,
          error: `Instance does not have at least ${$minProperties} properties.`
        });
      }
      if ($maxProperties !== void 0 && keys.length > $maxProperties) {
        errors.push({
          instanceLocation,
          keyword: "maxProperties",
          keywordLocation: `${schemaLocation}/maxProperties`,
          error: `Instance does not have at least ${$maxProperties} properties.`
        });
      }
      if ($propertyNames !== void 0) {
        const keywordLocation = `${schemaLocation}/propertyNames`;
        for (const key3 in instance) {
          const subInstancePointer = `${instanceLocation}/${encodePointer(key3)}`;
          const result = validate(key3, $propertyNames, draft, lookup, shortCircuit, recursiveAnchor, subInstancePointer, keywordLocation);
          if (!result.valid) {
            errors.push({
              instanceLocation,
              keyword: "propertyNames",
              keywordLocation,
              error: `Property name "${key3}" does not match schema.`
            }, ...result.errors);
          }
        }
      }
      if ($dependentRequired !== void 0) {
        const keywordLocation = `${schemaLocation}/dependantRequired`;
        for (const key3 in $dependentRequired) {
          if (key3 in instance) {
            const required2 = $dependentRequired[key3];
            for (const dependantKey of required2) {
              if (!(dependantKey in instance)) {
                errors.push({
                  instanceLocation,
                  keyword: "dependentRequired",
                  keywordLocation,
                  error: `Instance has "${key3}" but does not have "${dependantKey}".`
                });
              }
            }
          }
        }
      }
      if ($dependentSchemas !== void 0) {
        for (const key3 in $dependentSchemas) {
          const keywordLocation = `${schemaLocation}/dependentSchemas`;
          if (key3 in instance) {
            const result = validate(instance, $dependentSchemas[key3], draft, lookup, shortCircuit, recursiveAnchor, instanceLocation, `${keywordLocation}/${encodePointer(key3)}`, evaluated);
            if (!result.valid) {
              errors.push({
                instanceLocation,
                keyword: "dependentSchemas",
                keywordLocation,
                error: `Instance has "${key3}" but does not match dependant schema.`
              }, ...result.errors);
            }
          }
        }
      }
      if ($dependencies !== void 0) {
        const keywordLocation = `${schemaLocation}/dependencies`;
        for (const key3 in $dependencies) {
          if (key3 in instance) {
            const propsOrSchema = $dependencies[key3];
            if (Array.isArray(propsOrSchema)) {
              for (const dependantKey of propsOrSchema) {
                if (!(dependantKey in instance)) {
                  errors.push({
                    instanceLocation,
                    keyword: "dependencies",
                    keywordLocation,
                    error: `Instance has "${key3}" but does not have "${dependantKey}".`
                  });
                }
              }
            } else {
              const result = validate(instance, propsOrSchema, draft, lookup, shortCircuit, recursiveAnchor, instanceLocation, `${keywordLocation}/${encodePointer(key3)}`);
              if (!result.valid) {
                errors.push({
                  instanceLocation,
                  keyword: "dependencies",
                  keywordLocation,
                  error: `Instance has "${key3}" but does not match dependant schema.`
                }, ...result.errors);
              }
            }
          }
        }
      }
      const thisEvaluated = /* @__PURE__ */ Object.create(null);
      let stop = false;
      if ($properties !== void 0) {
        const keywordLocation = `${schemaLocation}/properties`;
        for (const key3 in $properties) {
          if (!(key3 in instance)) {
            continue;
          }
          const subInstancePointer = `${instanceLocation}/${encodePointer(key3)}`;
          const result = validate(instance[key3], $properties[key3], draft, lookup, shortCircuit, recursiveAnchor, subInstancePointer, `${keywordLocation}/${encodePointer(key3)}`);
          if (result.valid) {
            evaluated[key3] = thisEvaluated[key3] = true;
          } else {
            stop = shortCircuit;
            errors.push({
              instanceLocation,
              keyword: "properties",
              keywordLocation,
              error: `Property "${key3}" does not match schema.`
            }, ...result.errors);
            if (stop)
              break;
          }
        }
      }
      if (!stop && $patternProperties !== void 0) {
        const keywordLocation = `${schemaLocation}/patternProperties`;
        for (const pattern in $patternProperties) {
          const regex2 = new RegExp(pattern, "u");
          const subSchema = $patternProperties[pattern];
          for (const key3 in instance) {
            if (!regex2.test(key3)) {
              continue;
            }
            const subInstancePointer = `${instanceLocation}/${encodePointer(key3)}`;
            const result = validate(instance[key3], subSchema, draft, lookup, shortCircuit, recursiveAnchor, subInstancePointer, `${keywordLocation}/${encodePointer(pattern)}`);
            if (result.valid) {
              evaluated[key3] = thisEvaluated[key3] = true;
            } else {
              stop = shortCircuit;
              errors.push({
                instanceLocation,
                keyword: "patternProperties",
                keywordLocation,
                error: `Property "${key3}" matches pattern "${pattern}" but does not match associated schema.`
              }, ...result.errors);
            }
          }
        }
      }
      if (!stop && $additionalProperties !== void 0) {
        const keywordLocation = `${schemaLocation}/additionalProperties`;
        for (const key3 in instance) {
          if (thisEvaluated[key3]) {
            continue;
          }
          const subInstancePointer = `${instanceLocation}/${encodePointer(key3)}`;
          const result = validate(instance[key3], $additionalProperties, draft, lookup, shortCircuit, recursiveAnchor, subInstancePointer, keywordLocation);
          if (result.valid) {
            evaluated[key3] = true;
          } else {
            stop = shortCircuit;
            errors.push({
              instanceLocation,
              keyword: "additionalProperties",
              keywordLocation,
              error: `Property "${key3}" does not match additional properties schema.`
            }, ...result.errors);
          }
        }
      } else if (!stop && $unevaluatedProperties !== void 0) {
        const keywordLocation = `${schemaLocation}/unevaluatedProperties`;
        for (const key3 in instance) {
          if (!evaluated[key3]) {
            const subInstancePointer = `${instanceLocation}/${encodePointer(key3)}`;
            const result = validate(instance[key3], $unevaluatedProperties, draft, lookup, shortCircuit, recursiveAnchor, subInstancePointer, keywordLocation);
            if (result.valid) {
              evaluated[key3] = true;
            } else {
              errors.push({
                instanceLocation,
                keyword: "unevaluatedProperties",
                keywordLocation,
                error: `Property "${key3}" does not match unevaluated properties schema.`
              }, ...result.errors);
            }
          }
        }
      }
    } else if (instanceType === "array") {
      if ($maxItems !== void 0 && instance.length > $maxItems) {
        errors.push({
          instanceLocation,
          keyword: "maxItems",
          keywordLocation: `${schemaLocation}/maxItems`,
          error: `Array has too many items (${instance.length} > ${$maxItems}).`
        });
      }
      if ($minItems !== void 0 && instance.length < $minItems) {
        errors.push({
          instanceLocation,
          keyword: "minItems",
          keywordLocation: `${schemaLocation}/minItems`,
          error: `Array has too few items (${instance.length} < ${$minItems}).`
        });
      }
      const length2 = instance.length;
      let i = 0;
      let stop = false;
      if ($prefixItems !== void 0) {
        const keywordLocation = `${schemaLocation}/prefixItems`;
        const length22 = Math.min($prefixItems.length, length2);
        for (; i < length22; i++) {
          const result = validate(instance[i], $prefixItems[i], draft, lookup, shortCircuit, recursiveAnchor, `${instanceLocation}/${i}`, `${keywordLocation}/${i}`);
          evaluated[i] = true;
          if (!result.valid) {
            stop = shortCircuit;
            errors.push({
              instanceLocation,
              keyword: "prefixItems",
              keywordLocation,
              error: `Items did not match schema.`
            }, ...result.errors);
            if (stop)
              break;
          }
        }
      }
      if ($items !== void 0) {
        const keywordLocation = `${schemaLocation}/items`;
        if (Array.isArray($items)) {
          const length22 = Math.min($items.length, length2);
          for (; i < length22; i++) {
            const result = validate(instance[i], $items[i], draft, lookup, shortCircuit, recursiveAnchor, `${instanceLocation}/${i}`, `${keywordLocation}/${i}`);
            evaluated[i] = true;
            if (!result.valid) {
              stop = shortCircuit;
              errors.push({
                instanceLocation,
                keyword: "items",
                keywordLocation,
                error: `Items did not match schema.`
              }, ...result.errors);
              if (stop)
                break;
            }
          }
        } else {
          for (; i < length2; i++) {
            const result = validate(instance[i], $items, draft, lookup, shortCircuit, recursiveAnchor, `${instanceLocation}/${i}`, keywordLocation);
            evaluated[i] = true;
            if (!result.valid) {
              stop = shortCircuit;
              errors.push({
                instanceLocation,
                keyword: "items",
                keywordLocation,
                error: `Items did not match schema.`
              }, ...result.errors);
              if (stop)
                break;
            }
          }
        }
        if (!stop && $additionalItems !== void 0) {
          const keywordLocation2 = `${schemaLocation}/additionalItems`;
          for (; i < length2; i++) {
            const result = validate(instance[i], $additionalItems, draft, lookup, shortCircuit, recursiveAnchor, `${instanceLocation}/${i}`, keywordLocation2);
            evaluated[i] = true;
            if (!result.valid) {
              stop = shortCircuit;
              errors.push({
                instanceLocation,
                keyword: "additionalItems",
                keywordLocation: keywordLocation2,
                error: `Items did not match additional items schema.`
              }, ...result.errors);
            }
          }
        }
      }
      if ($contains !== void 0) {
        if (length2 === 0 && $minContains === void 0) {
          errors.push({
            instanceLocation,
            keyword: "contains",
            keywordLocation: `${schemaLocation}/contains`,
            error: `Array is empty. It must contain at least one item matching the schema.`
          });
        } else if ($minContains !== void 0 && length2 < $minContains) {
          errors.push({
            instanceLocation,
            keyword: "minContains",
            keywordLocation: `${schemaLocation}/minContains`,
            error: `Array has less items (${length2}) than minContains (${$minContains}).`
          });
        } else {
          const keywordLocation = `${schemaLocation}/contains`;
          const errorsLength = errors.length;
          let contained = 0;
          for (let j = 0; j < length2; j++) {
            const result = validate(instance[j], $contains, draft, lookup, shortCircuit, recursiveAnchor, `${instanceLocation}/${j}`, keywordLocation);
            if (result.valid) {
              evaluated[j] = true;
              contained++;
            } else {
              errors.push(...result.errors);
            }
          }
          if (contained >= ($minContains || 0)) {
            errors.length = errorsLength;
          }
          if ($minContains === void 0 && $maxContains === void 0 && contained === 0) {
            errors.splice(errorsLength, 0, {
              instanceLocation,
              keyword: "contains",
              keywordLocation,
              error: `Array does not contain item matching schema.`
            });
          } else if ($minContains !== void 0 && contained < $minContains) {
            errors.push({
              instanceLocation,
              keyword: "minContains",
              keywordLocation: `${schemaLocation}/minContains`,
              error: `Array must contain at least ${$minContains} items matching schema. Only ${contained} items were found.`
            });
          } else if ($maxContains !== void 0 && contained > $maxContains) {
            errors.push({
              instanceLocation,
              keyword: "maxContains",
              keywordLocation: `${schemaLocation}/maxContains`,
              error: `Array may contain at most ${$maxContains} items matching schema. ${contained} items were found.`
            });
          }
        }
      }
      if (!stop && $unevaluatedItems !== void 0) {
        const keywordLocation = `${schemaLocation}/unevaluatedItems`;
        for (i; i < length2; i++) {
          if (evaluated[i]) {
            continue;
          }
          const result = validate(instance[i], $unevaluatedItems, draft, lookup, shortCircuit, recursiveAnchor, `${instanceLocation}/${i}`, keywordLocation);
          evaluated[i] = true;
          if (!result.valid) {
            errors.push({
              instanceLocation,
              keyword: "unevaluatedItems",
              keywordLocation,
              error: `Items did not match unevaluated items schema.`
            }, ...result.errors);
          }
        }
      }
      if ($uniqueItems) {
        for (let j = 0; j < length2; j++) {
          const a = instance[j];
          const ao = typeof a === "object" && a !== null;
          for (let k = 0; k < length2; k++) {
            if (j === k) {
              continue;
            }
            const b = instance[k];
            const bo = typeof b === "object" && b !== null;
            if (a === b || ao && bo && deepCompareStrict(a, b)) {
              errors.push({
                instanceLocation,
                keyword: "uniqueItems",
                keywordLocation: `${schemaLocation}/uniqueItems`,
                error: `Duplicate items at indexes ${j} and ${k}.`
              });
              j = Number.MAX_SAFE_INTEGER;
              k = Number.MAX_SAFE_INTEGER;
            }
          }
        }
      }
    } else if (instanceType === "number") {
      if (draft === "4") {
        if ($minimum !== void 0 && ($exclusiveMinimum === true && instance <= $minimum || instance < $minimum)) {
          errors.push({
            instanceLocation,
            keyword: "minimum",
            keywordLocation: `${schemaLocation}/minimum`,
            error: `${instance} is less than ${$exclusiveMinimum ? "or equal to " : ""} ${$minimum}.`
          });
        }
        if ($maximum !== void 0 && ($exclusiveMaximum === true && instance >= $maximum || instance > $maximum)) {
          errors.push({
            instanceLocation,
            keyword: "maximum",
            keywordLocation: `${schemaLocation}/maximum`,
            error: `${instance} is greater than ${$exclusiveMaximum ? "or equal to " : ""} ${$maximum}.`
          });
        }
      } else {
        if ($minimum !== void 0 && instance < $minimum) {
          errors.push({
            instanceLocation,
            keyword: "minimum",
            keywordLocation: `${schemaLocation}/minimum`,
            error: `${instance} is less than ${$minimum}.`
          });
        }
        if ($maximum !== void 0 && instance > $maximum) {
          errors.push({
            instanceLocation,
            keyword: "maximum",
            keywordLocation: `${schemaLocation}/maximum`,
            error: `${instance} is greater than ${$maximum}.`
          });
        }
        if ($exclusiveMinimum !== void 0 && instance <= $exclusiveMinimum) {
          errors.push({
            instanceLocation,
            keyword: "exclusiveMinimum",
            keywordLocation: `${schemaLocation}/exclusiveMinimum`,
            error: `${instance} is less than ${$exclusiveMinimum}.`
          });
        }
        if ($exclusiveMaximum !== void 0 && instance >= $exclusiveMaximum) {
          errors.push({
            instanceLocation,
            keyword: "exclusiveMaximum",
            keywordLocation: `${schemaLocation}/exclusiveMaximum`,
            error: `${instance} is greater than or equal to ${$exclusiveMaximum}.`
          });
        }
      }
      if ($multipleOf !== void 0) {
        const remainder = instance % $multipleOf;
        if (Math.abs(0 - remainder) >= 11920929e-14 && Math.abs($multipleOf - remainder) >= 11920929e-14) {
          errors.push({
            instanceLocation,
            keyword: "multipleOf",
            keywordLocation: `${schemaLocation}/multipleOf`,
            error: `${instance} is not a multiple of ${$multipleOf}.`
          });
        }
      }
    } else if (instanceType === "string") {
      const length2 = $minLength === void 0 && $maxLength === void 0 ? 0 : ucs2length(instance);
      if ($minLength !== void 0 && length2 < $minLength) {
        errors.push({
          instanceLocation,
          keyword: "minLength",
          keywordLocation: `${schemaLocation}/minLength`,
          error: `String is too short (${length2} < ${$minLength}).`
        });
      }
      if ($maxLength !== void 0 && length2 > $maxLength) {
        errors.push({
          instanceLocation,
          keyword: "maxLength",
          keywordLocation: `${schemaLocation}/maxLength`,
          error: `String is too long (${length2} > ${$maxLength}).`
        });
      }
      if ($pattern !== void 0 && !new RegExp($pattern, "u").test(instance)) {
        errors.push({
          instanceLocation,
          keyword: "pattern",
          keywordLocation: `${schemaLocation}/pattern`,
          error: `String does not match pattern.`
        });
      }
      if ($format !== void 0 && format[$format] && !format[$format](instance)) {
        errors.push({
          instanceLocation,
          keyword: "format",
          keywordLocation: `${schemaLocation}/format`,
          error: `String does not match format "${$format}".`
        });
      }
    }
    return { valid: errors.length === 0, errors };
  }

  // ../chat-marketplace-partners-v2/node_modules/@cfworker/json-schema/dist/esm/validator.js
  var Validator = class {
    schema;
    draft;
    shortCircuit;
    lookup;
    constructor(schema, draft = "2019-09", shortCircuit = true) {
      this.schema = schema;
      this.draft = draft;
      this.shortCircuit = shortCircuit;
      this.lookup = dereference(schema);
    }
    validate(instance) {
      return validate(instance, this.schema, this.draft, this.lookup, this.shortCircuit);
    }
    addSchema(schema, id) {
      if (id) {
        schema = { ...schema, $id: id };
      }
      dereference(schema, this.lookup);
    }
  };

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/catalog/schema-validator.js
  var DRAFT = "2020-12";
  var TYPES = /* @__PURE__ */ new Set(["null", "boolean", "object", "array", "number", "string", "integer"]);
  function pointer(location2) {
    if (location2 === "#" || location2 === "")
      return "/";
    return location2.startsWith("#/") ? location2.slice(1) : location2;
  }
  function requiredProperty(error2) {
    return error2.keyword === "required" ? /required property "([^"]+)"/.exec(error2.error)?.[1] : void 0;
  }
  function escapePointerSegment(value) {
    return value.replaceAll("~", "~0").replaceAll("/", "~1");
  }
  function issue(error2) {
    const base = pointer(error2.instanceLocation);
    const missing = requiredProperty(error2);
    return {
      path: missing === void 0 ? base : `${base === "/" ? "" : base}/${escapePointerSegment(missing)}`,
      message: error2.error || "Validation failed",
      keyword: error2.keyword
    };
  }
  var SchemaValidator = class {
    #validator;
    constructor(schema) {
      this.#validator = new Validator(schema, DRAFT, false);
    }
    validate(value) {
      const result = this.#validator.validate(value);
      const errors = result.errors.filter((error2) => !(["properties", "items"].includes(error2.keyword) && result.errors.some((candidate) => candidate !== error2 && candidate.instanceLocation.startsWith(`${error2.instanceLocation}/`))));
      errors.sort((left, right) => right.instanceLocation.length - left.instanceLocation.length);
      return { valid: result.valid, issues: errors.map(issue) };
    }
  };
  function object(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  function isValidSchema(schema) {
    const visit = (value) => {
      if (typeof value === "boolean")
        return true;
      if (!object(value))
        return false;
      const type = value.type;
      if (type !== void 0 && !(typeof type === "string" ? TYPES.has(type) : Array.isArray(type) && type.length > 0 && type.every((entry) => typeof entry === "string" && TYPES.has(entry))))
        return false;
      for (const key3 of ["required"]) {
        if (value[key3] !== void 0 && (!Array.isArray(value[key3]) || !value[key3].every((entry) => typeof entry === "string")))
          return false;
      }
      for (const key3 of ["oneOf", "anyOf", "allOf"]) {
        if (value[key3] !== void 0 && (!Array.isArray(value[key3]) || !value[key3].every(visit)))
          return false;
      }
      if (value.items !== void 0 && !visit(value.items))
        return false;
      if (value.not !== void 0 && !visit(value.not))
        return false;
      if (value.additionalProperties !== void 0 && typeof value.additionalProperties !== "boolean" && !visit(value.additionalProperties))
        return false;
      for (const key3 of ["properties", "$defs"]) {
        if (value[key3] !== void 0 && (!object(value[key3]) || !Object.values(value[key3]).every(visit)))
          return false;
      }
      if (value.pattern !== void 0) {
        if (typeof value.pattern !== "string")
          return false;
        try {
          new RegExp(value.pattern, "u");
        } catch {
          return false;
        }
      }
      for (const key3 of ["minimum", "maximum"]) {
        if (value[key3] !== void 0 && (typeof value[key3] !== "number" || !Number.isFinite(value[key3])))
          return false;
      }
      for (const key3 of ["minItems", "maxItems", "minProperties", "maxProperties"]) {
        if (value[key3] !== void 0 && (typeof value[key3] !== "number" || !Number.isInteger(value[key3]) || value[key3] < 0))
          return false;
      }
      return true;
    };
    return visit(schema);
  }
  function resolvesPointer(root, fragment) {
    if (fragment === "" || fragment === "#")
      return true;
    if (!fragment.startsWith("#/"))
      return false;
    let current = root;
    for (const encoded of fragment.slice(2).split("/")) {
      const segment = encoded.replaceAll("~1", "/").replaceAll("~0", "~");
      if (!object(current) || !(segment in current))
        return false;
      current = current[segment];
    }
    return true;
  }
  function referencesResolve(schema) {
    const resources = /* @__PURE__ */ new Map();
    const collect = (value) => {
      if (!object(value)) {
        if (Array.isArray(value))
          for (const entry of value)
            collect(entry);
        return;
      }
      if (typeof value.$id === "string")
        resources.set(value.$id, value);
      for (const child of Object.values(value))
        collect(child);
    };
    collect(schema);
    const visit = (value, resource) => {
      if (Array.isArray(value))
        return value.every((entry) => visit(entry, resource));
      if (!object(value))
        return true;
      const current = typeof value.$id === "string" ? value : resource;
      if (typeof value.$ref === "string") {
        const hash = value.$ref.indexOf("#");
        const document2 = hash < 0 ? value.$ref : value.$ref.slice(0, hash);
        const fragment = hash < 0 ? "" : value.$ref.slice(hash);
        const target = document2 === "" ? current : resources.get(document2) ?? [...resources].find(([id]) => id.endsWith(document2))?.[1];
        if (target === void 0 || !resolvesPointer(target, fragment))
          return false;
      }
      return Object.values(value).every((child) => visit(child, current));
    };
    return visit(schema, schema);
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/catalog/CatalogRegistry.js
  var COMPONENT_ID_REF = "common_types.json#/$defs/ComponentId";
  var CHILD_LIST_REF = "common_types.json#/$defs/ChildList";
  var CHECKABLE_REF = "common_types.json#/$defs/Checkable";
  var ACTION_REF = "common_types.json#/$defs/Action";
  var DATA_BINDING_REFS = /* @__PURE__ */ new Set([
    "common_types.json#/$defs/DataBinding",
    "common_types.json#/$defs/PathBinding",
    "https://a2ui.org/specification/v0_9/common_types.json#/$defs/DataBinding",
    "https://a2ui.org/specification/v0_9_1/common_types.json#/$defs/DataBinding"
  ]);
  var FUNCTION_CALL_REFS = /* @__PURE__ */ new Set([
    "common_types.json#/$defs/FunctionCall",
    "https://a2ui.org/specification/v0_9/common_types.json#/$defs/FunctionCall",
    "https://a2ui.org/specification/v0_9_1/common_types.json#/$defs/FunctionCall"
  ]);
  var DYNAMIC_PROPERTY_REFS = {
    "common_types.json#/$defs/DynamicString": "dynamicString",
    "common_types.json#/$defs/DynamicNumber": "dynamicNumber",
    "common_types.json#/$defs/DynamicBoolean": "dynamicBoolean",
    "common_types.json#/$defs/DynamicStringList": "dynamicStringList"
  };
  var DYNAMIC_FUNCTION_ARGUMENT_REFS = {
    ...DYNAMIC_PROPERTY_REFS,
    "common_types.json#/$defs/DynamicValue": "dynamicValue",
    "https://a2ui.org/specification/v0_9/common_types.json#/$defs/DynamicString": "dynamicString",
    "https://a2ui.org/specification/v0_9/common_types.json#/$defs/DynamicNumber": "dynamicNumber",
    "https://a2ui.org/specification/v0_9/common_types.json#/$defs/DynamicBoolean": "dynamicBoolean",
    "https://a2ui.org/specification/v0_9/common_types.json#/$defs/DynamicStringList": "dynamicStringList",
    "https://a2ui.org/specification/v0_9/common_types.json#/$defs/DynamicValue": "dynamicValue",
    "https://a2ui.org/specification/v0_9_1/common_types.json#/$defs/DynamicString": "dynamicString",
    "https://a2ui.org/specification/v0_9_1/common_types.json#/$defs/DynamicNumber": "dynamicNumber",
    "https://a2ui.org/specification/v0_9_1/common_types.json#/$defs/DynamicBoolean": "dynamicBoolean",
    "https://a2ui.org/specification/v0_9_1/common_types.json#/$defs/DynamicStringList": "dynamicStringList",
    "https://a2ui.org/specification/v0_9_1/common_types.json#/$defs/DynamicValue": "dynamicValue",
    "#/$defs/DynamicString": "dynamicString",
    "#/$defs/DynamicNumber": "dynamicNumber",
    "#/$defs/DynamicBoolean": "dynamicBoolean",
    "#/$defs/DynamicStringList": "dynamicStringList",
    "#/$defs/DynamicValue": "dynamicValue"
  };
  var FUNCTION_RETURN_TYPES = [
    "string",
    "number",
    "boolean",
    "array",
    "object",
    "any",
    "void"
  ];
  function isPlainObject3(value) {
    if (value === null || typeof value !== "object" || Array.isArray(value))
      return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
  }
  function functionArgumentDefinition(schema) {
    if (schema === void 0)
      return { kind: "dynamicValue" };
    const reference = typeof schema.$ref === "string" ? DYNAMIC_FUNCTION_ARGUMENT_REFS[schema.$ref] : void 0;
    if (reference !== void 0)
      return { kind: reference };
    if (schema.type === "array" && isPlainObject3(schema.items)) {
      const item = functionArgumentDefinition(schema.items);
      if (item.kind === "dynamicValue" || item.kind === "dynamicString" || item.kind === "dynamicNumber" || item.kind === "dynamicBoolean" || item.kind === "dynamicStringList") {
        return { kind: "arrayOfDynamicValues" };
      }
    }
    if (schema.type === "object") {
      const properties = isPlainObject3(schema.properties) ? schema.properties : void 0;
      if (properties !== void 0) {
        const fields = {};
        for (const [name, value] of Object.entries(properties)) {
          if (isPlainObject3(value))
            fields[name] = functionArgumentDefinition(value);
        }
        return { kind: "literalObject", properties: fields };
      }
      return { kind: "literalObject" };
    }
    if (schema.type === void 0 && schema.$ref === void 0 && schema.oneOf === void 0 && schema.anyOf === void 0) {
      return { kind: "dynamicValue" };
    }
    return { kind: "literal" };
  }
  function discoverFunctionDefinition(catalogId, name, functionSchema) {
    const properties = isPlainObject3(functionSchema.properties) ? functionSchema.properties : void 0;
    const returnTypeSchema = properties !== void 0 && isPlainObject3(properties.returnType) ? properties.returnType : void 0;
    const returnType = returnTypeSchema?.const;
    if (returnType !== void 0 && (typeof returnType !== "string" || !FUNCTION_RETURN_TYPES.includes(returnType))) {
      return void 0;
    }
    const argsSchema = properties !== void 0 && isPlainObject3(properties.args) ? properties.args : void 0;
    const argsProperties = argsSchema !== void 0 && isPlainObject3(argsSchema.properties) ? argsSchema.properties : void 0;
    const args = {};
    for (const [argName, schema] of Object.entries(argsProperties ?? {})) {
      if (isPlainObject3(schema))
        args[argName] = functionArgumentDefinition(schema);
    }
    return {
      catalogId,
      name,
      returnType: returnType ?? "any",
      arguments: args
    };
  }
  function cloneFunctionDefinition(definition) {
    const argumentsCopy = {};
    for (const [name, argument] of Object.entries(definition.arguments)) {
      argumentsCopy[name] = {
        kind: argument.kind,
        ...argument.properties === void 0 ? {} : { properties: cloneArgumentDefinitions(argument.properties) }
      };
    }
    return { ...definition, arguments: argumentsCopy };
  }
  function cloneArgumentDefinitions(definitions) {
    const result = {};
    for (const [name, definition] of Object.entries(definitions)) {
      result[name] = {
        kind: definition.kind,
        ...definition.properties === void 0 ? {} : { properties: cloneArgumentDefinitions(definition.properties) }
      };
    }
    return result;
  }
  function discoverStructure(componentSchema2) {
    const structure = {
      singleChildFields: [],
      childListFields: []
    };
    const properties = componentSchema2.properties;
    if (properties === null || Array.isArray(properties) || typeof properties !== "object")
      return structure;
    for (const [property, propertySchema] of Object.entries(properties)) {
      if (propertySchema === null || Array.isArray(propertySchema) || typeof propertySchema !== "object")
        continue;
      if (propertySchema.$ref === COMPONENT_ID_REF)
        structure.singleChildFields.push(property);
      if (propertySchema.$ref === CHILD_LIST_REF)
        structure.childListFields.push(property);
    }
    return structure;
  }
  function discoverStructureLocations(componentSchema2) {
    const locations = [];
    const visit = (schema, path) => {
      if (schema.$ref === COMPONENT_ID_REF) {
        locations.push({
          path: path.map((segment) => ({ ...segment })),
          kind: "single"
        });
        return;
      }
      if (schema.$ref === CHILD_LIST_REF) {
        locations.push({
          path: path.map((segment) => ({ ...segment })),
          kind: "list"
        });
        return;
      }
      if (isPlainObject3(schema.properties)) {
        for (const [name, child] of Object.entries(schema.properties)) {
          if (isPlainObject3(child))
            visit(child, [...path, { kind: "property", name }]);
        }
      }
      if (isPlainObject3(schema.items))
        visit(schema.items, [...path, { kind: "arrayItems" }]);
    };
    visit(componentSchema2, []);
    locations.sort((left, right) => left.path.length === 1 && right.path.length === 1 ? left.kind === right.kind ? 0 : left.kind === "single" ? -1 : 1 : 0);
    return locations;
  }
  function discoverActionProperties(componentSchema2) {
    const properties = componentSchema2.properties;
    if (!isPlainObject3(properties))
      return [];
    return Object.entries(properties).flatMap(([property, schema]) => isPlainObject3(schema) && schema.$ref === ACTION_REF ? [property] : []);
  }
  function isCheckable(componentSchema2) {
    return Array.isArray(componentSchema2.allOf) && componentSchema2.allOf.some((entry) => isPlainObject3(entry) && entry.$ref === CHECKABLE_REF);
  }
  function dynamicKind(schema) {
    const direct = typeof schema.$ref === "string" ? DYNAMIC_PROPERTY_REFS[schema.$ref] : void 0;
    if (direct !== void 0)
      return direct;
    if (!Array.isArray(schema.allOf))
      return void 0;
    for (const member of schema.allOf) {
      if (!isPlainObject3(member) || typeof member.$ref !== "string")
        continue;
      const wrapped = DYNAMIC_PROPERTY_REFS[member.$ref];
      if (wrapped !== void 0)
        return wrapped;
    }
    return void 0;
  }
  function discoverDynamicValueLocations(componentSchema2) {
    const locations = [];
    const visit = (schema, path) => {
      const valueKind = dynamicKind(schema);
      if (valueKind !== void 0) {
        locations.push({
          path: path.map((segment) => ({ ...segment })),
          valueKind
        });
        return;
      }
      if (isPlainObject3(schema.properties)) {
        for (const [name, child] of Object.entries(schema.properties)) {
          if (isPlainObject3(child))
            visit(child, [...path, { kind: "property", name }]);
        }
      }
      if (isPlainObject3(schema.items))
        visit(schema.items, [...path, { kind: "arrayItems" }]);
    };
    visit(componentSchema2, []);
    return locations;
  }
  function discoverBindableValues(componentSchema2) {
    const locations = [];
    const visit = (schema, path) => {
      if (Array.isArray(schema.oneOf)) {
        const branches = schema.oneOf.filter(isPlainObject3);
        const bindingBranches = branches.filter((branch) => typeof branch.$ref === "string" && DATA_BINDING_REFS.has(branch.$ref));
        const hasFunctionCall = branches.some((branch) => typeof branch.$ref === "string" && FUNCTION_CALL_REFS.has(branch.$ref));
        if (branches.length === schema.oneOf.length && bindingBranches.length === 1 && !hasFunctionCall) {
          locations.push({
            path: path.map((segment) => ({ ...segment })),
            literalSchemas: branches.filter((branch) => branch !== bindingBranches[0]).map(cloneJson)
          });
          return;
        }
      }
      if (isPlainObject3(schema.properties)) {
        for (const [name, child] of Object.entries(schema.properties)) {
          if (isPlainObject3(child))
            visit(child, [...path, { kind: "property", name }]);
        }
      }
      if (isPlainObject3(schema.items))
        visit(schema.items, [...path, { kind: "arrayItems" }]);
    };
    visit(componentSchema2, []);
    return locations.filter(({ literalSchemas }) => literalSchemas.length > 0);
  }
  function bindableLocationKey(path) {
    return JSON.stringify(path);
  }
  function discoverDynamicProperties(componentSchema2) {
    const definitions = [];
    const properties = componentSchema2.properties;
    if (properties === null || Array.isArray(properties) || typeof properties !== "object")
      return definitions;
    for (const [property, propertySchema] of Object.entries(properties)) {
      if (propertySchema === null || Array.isArray(propertySchema) || typeof propertySchema !== "object")
        continue;
      const valueKind = typeof propertySchema.$ref === "string" ? DYNAMIC_PROPERTY_REFS[propertySchema.$ref] : void 0;
      if (valueKind !== void 0)
        definitions.push({ property, valueKind });
    }
    return definitions;
  }
  function error(code, catalogId, message) {
    return { code, catalogId, message };
  }
  function normalizeErrors(errors) {
    return errors.map(({ path, message, keyword }) => ({
      path,
      message,
      keyword
    }));
  }
  var CatalogRegistry = class {
    #validateCatalogShape = new SchemaValidator(A2UI_CATALOG_SCHEMA);
    #catalogs = /* @__PURE__ */ new Map();
    #registrationSequence = 0;
    register(registration) {
      const { catalogId } = registration;
      if (this.#catalogs.has(catalogId)) {
        return {
          ok: false,
          error: error("CATALOG_ALREADY_REGISTERED", catalogId, "Catalog is already registered")
        };
      }
      let schema;
      try {
        schema = cloneJson(registration.schema);
      } catch {
        return {
          ok: false,
          error: error("INVALID_CATALOG_SCHEMA", catalogId, "Catalog schema must be JSON data")
        };
      }
      const catalogShape = this.#validateCatalogShape.validate(schema);
      if (!catalogShape.valid || schema.catalogId !== catalogId) {
        const issues = normalizeErrors(catalogShape.issues);
        if (schema.catalogId !== catalogId) {
          issues.push({
            path: "/catalogId",
            message: "Must match the registration catalogId",
            keyword: "const"
          });
        }
        return {
          ok: false,
          error: {
            ...error("INVALID_CATALOG_SCHEMA", catalogId, "Catalog schema is invalid"),
            issues
          }
        };
      }
      const themeSchema = schema.$defs?.theme;
      if (themeSchema === void 0) {
        return {
          ok: false,
          error: error("THEME_SCHEMA_NOT_FOUND", catalogId, "Catalog does not define $defs.theme")
        };
      }
      if (themeSchema === null || Array.isArray(themeSchema) || typeof themeSchema !== "object") {
        return {
          ok: false,
          error: error("INVALID_CATALOG_SCHEMA", catalogId, "Catalog theme schema is invalid")
        };
      }
      const components = schema.components;
      const validators2 = /* @__PURE__ */ new Map();
      const functionValidators = /* @__PURE__ */ new Map();
      const functionDefinitions = /* @__PURE__ */ new Map();
      const structures = /* @__PURE__ */ new Map();
      const structureLocations = /* @__PURE__ */ new Map();
      const dynamicProperties = /* @__PURE__ */ new Map();
      const dynamicValueLocations = /* @__PURE__ */ new Map();
      const bindableValueLocations = /* @__PURE__ */ new Map();
      const bindableValueValidators = /* @__PURE__ */ new Map();
      const actionProperties = /* @__PURE__ */ new Map();
      const checkableComponents = /* @__PURE__ */ new Set();
      const functions = schema.functions === void 0 ? {} : schema.functions;
      if (!isPlainObject3(functions)) {
        return {
          ok: false,
          error: error("INVALID_CATALOG_SCHEMA", catalogId, "Catalog functions must be an object")
        };
      }
      let themeValidator;
      try {
        for (const [componentName, componentSchema2] of Object.entries(components)) {
          if (componentSchema2 === null || Array.isArray(componentSchema2) || typeof componentSchema2 !== "object") {
            throw new Error("invalid component schema");
          }
          if (!isValidSchema(componentSchema2))
            throw new Error("invalid component schema");
          structures.set(componentName, discoverStructure(componentSchema2));
          structureLocations.set(componentName, discoverStructureLocations(componentSchema2));
          dynamicProperties.set(componentName, discoverDynamicProperties(componentSchema2));
          dynamicValueLocations.set(componentName, discoverDynamicValueLocations(componentSchema2));
          const bindableValues = discoverBindableValues(componentSchema2);
          bindableValueLocations.set(componentName, bindableValues.map(({ path }) => ({ path })));
          for (const [index, bindable] of bindableValues.entries()) {
            const compilationSchema2 = cloneJson(schema);
            compilationSchema2.$id = `https://weaver.invalid/catalog/${this.#registrationSequence}/${encodeURIComponent(componentName)}/bindable-${index}/catalog.json`;
            compilationSchema2.$defs[`weaverBindable${index}`] = {
              oneOf: bindable.literalSchemas
            };
            compilationSchema2.$ref = `#/$defs/weaverBindable${index}`;
            if (!referencesResolve(compilationSchema2))
              throw new Error("unresolved schema reference");
            bindableValueValidators.set(`${componentName}:${bindableLocationKey(bindable.path)}`, new SchemaValidator(compilationSchema2));
          }
          actionProperties.set(componentName, discoverActionProperties(componentSchema2));
          if (isCheckable(componentSchema2))
            checkableComponents.add(componentName);
          const compilationSchema = cloneJson(schema);
          compilationSchema.$id = `https://weaver.invalid/catalog/${this.#registrationSequence}/${encodeURIComponent(componentName)}/catalog.json`;
          compilationSchema.$defs.weaverComponent = cloneJson(componentSchema2);
          compilationSchema.$ref = "#/$defs/weaverComponent";
          if (!referencesResolve(compilationSchema))
            throw new Error("unresolved schema reference");
          validators2.set(componentName, new SchemaValidator(compilationSchema));
        }
        for (const [functionName, functionSchema] of Object.entries(functions)) {
          if (!isPlainObject3(functionSchema) || !isValidSchema(functionSchema)) {
            throw new Error("invalid function schema");
          }
          const definition = discoverFunctionDefinition(catalogId, functionName, functionSchema);
          if (definition === void 0)
            throw new Error("unsupported function return type");
          const compilationSchema = cloneJson(schema);
          compilationSchema.$id = `https://weaver.invalid/catalog/${this.#registrationSequence}/${encodeURIComponent(functionName)}/function.json`;
          compilationSchema.$defs.weaverFunction = cloneJson(functionSchema);
          compilationSchema.$ref = "#/$defs/weaverFunction";
          if (!referencesResolve(compilationSchema))
            throw new Error("unresolved schema reference");
          functionValidators.set(functionName, new SchemaValidator(compilationSchema));
          functionDefinitions.set(functionName, definition);
        }
        const themeCompilationSchema = cloneJson(schema);
        themeCompilationSchema.$id = `https://weaver.invalid/catalog/${this.#registrationSequence}/theme/catalog.json`;
        themeCompilationSchema.$ref = "#/$defs/theme";
        if (!referencesResolve(themeCompilationSchema))
          throw new Error("unresolved schema reference");
        themeValidator = new SchemaValidator(themeCompilationSchema);
      } catch {
        return {
          ok: false,
          error: error("INVALID_CATALOG_SCHEMA", catalogId, "Catalog schemas could not be compiled")
        };
      }
      this.#registrationSequence += 1;
      this.#catalogs.set(catalogId, {
        schema,
        validators: validators2,
        functionValidators,
        functionDefinitions,
        structures,
        structureLocations,
        dynamicProperties,
        dynamicValueLocations,
        bindableValueLocations,
        bindableValueValidators,
        actionProperties,
        checkableComponents,
        themeValidator
      });
      return { ok: true, value: { catalogId, schema: cloneJson(schema) } };
    }
    has(catalogId) {
      return this.#catalogs.has(catalogId);
    }
    get(catalogId) {
      const catalog = this.#catalogs.get(catalogId);
      return catalog === void 0 ? void 0 : { catalogId, schema: cloneJson(catalog.schema) };
    }
    list() {
      return [...this.#catalogs].map(([catalogId, catalog]) => ({
        catalogId,
        schema: cloneJson(catalog.schema)
      }));
    }
    getSupportedCatalogIds() {
      return [...this.#catalogs.keys()];
    }
    hasFunction(catalogId, functionName) {
      return this.#catalogs.get(catalogId)?.functionValidators.has(functionName) ?? false;
    }
    /** Detects only the direct standard A2UI Checkable allOf mixin reference. */
    isComponentCheckable(catalogId, componentName) {
      return this.#catalogs.get(catalogId)?.checkableComponents.has(componentName) ?? false;
    }
    getFunctionDefinition(catalogId, functionName) {
      const catalog = this.#catalogs.get(catalogId);
      if (catalog === void 0) {
        return {
          ok: false,
          error: error("CATALOG_NOT_FOUND", catalogId, "Catalog is not registered")
        };
      }
      const definition = catalog.functionDefinitions.get(functionName);
      if (definition === void 0) {
        return {
          ok: false,
          error: {
            ...error("FUNCTION_NOT_ALLOWED", catalogId, "Function is not allowed by the catalog"),
            functionName
          }
        };
      }
      return { ok: true, value: cloneFunctionDefinition(definition) };
    }
    validateFunctionCall(catalogId, functionCall) {
      const catalog = this.#catalogs.get(catalogId);
      if (catalog === void 0) {
        return {
          ok: false,
          error: error("CATALOG_NOT_FOUND", catalogId, "Catalog is not registered")
        };
      }
      const functionName = isPlainObject3(functionCall) && typeof functionCall.call === "string" ? functionCall.call : void 0;
      if (functionName === void 0 || !catalog.functionValidators.has(functionName)) {
        return {
          ok: false,
          error: {
            ...error("FUNCTION_NOT_ALLOWED", catalogId, "Function is not allowed by the catalog"),
            ...functionName === void 0 ? {} : { functionName }
          }
        };
      }
      const issues = [];
      if (!isPlainObject3(functionCall) || !isPlainObject3(functionCall.args) || "returnType" in functionCall && (typeof functionCall.returnType !== "string" || !FUNCTION_RETURN_TYPES.includes(functionCall.returnType))) {
        issues.push({
          path: "/",
          message: "FunctionCall must contain a call name and object args",
          keyword: "type"
        });
      }
      const validator = catalog.functionValidators.get(functionName);
      if (issues.length === 0) {
        const validation = validator.validate(functionCall);
        if (!validation.valid)
          issues.push(...normalizeErrors(validation.issues));
      }
      if (issues.length > 0) {
        return {
          ok: false,
          error: {
            ...error("FUNCTION_VALIDATION_FAILED", catalogId, "Function call does not satisfy the catalog schema"),
            functionName,
            issues
          }
        };
      }
      return { ok: true, value: functionCall };
    }
    getComponentStructure(catalogId, componentName) {
      const catalog = this.#catalogs.get(catalogId);
      if (catalog === void 0) {
        return {
          ok: false,
          error: error("CATALOG_NOT_FOUND", catalogId, "Catalog is not registered")
        };
      }
      const structure = catalog.structures.get(componentName);
      if (structure === void 0) {
        return {
          ok: false,
          error: {
            ...error("COMPONENT_STRUCTURE_NOT_FOUND", catalogId, "Component structural metadata is not available"),
            component: componentName
          }
        };
      }
      return {
        ok: true,
        value: {
          singleChildFields: [...structure.singleChildFields],
          childListFields: [...structure.childListFields]
        }
      };
    }
    getComponentStructureLocations(catalogId, componentName) {
      const catalog = this.#catalogs.get(catalogId);
      if (catalog === void 0) {
        return {
          ok: false,
          error: error("CATALOG_NOT_FOUND", catalogId, "Catalog is not registered")
        };
      }
      const locations = catalog.structureLocations.get(componentName);
      if (locations === void 0) {
        return {
          ok: false,
          error: {
            ...error("COMPONENT_STRUCTURE_NOT_FOUND", catalogId, "Component structural metadata is not available"),
            component: componentName
          }
        };
      }
      return {
        ok: true,
        value: locations.map(({ path, kind }) => ({
          path: path.map((segment) => ({ ...segment })),
          kind
        }))
      };
    }
    getDynamicProperties(catalogId, componentName) {
      const catalog = this.#catalogs.get(catalogId);
      if (catalog === void 0) {
        return {
          ok: false,
          error: error("CATALOG_NOT_FOUND", catalogId, "Catalog is not registered")
        };
      }
      const definitions = catalog.dynamicProperties.get(componentName);
      if (definitions === void 0) {
        return {
          ok: false,
          error: {
            ...error("COMPONENT_STRUCTURE_NOT_FOUND", catalogId, "Component property metadata is not available"),
            component: componentName
          }
        };
      }
      return {
        ok: true,
        value: definitions.map((definition) => ({ ...definition }))
      };
    }
    getDynamicValueLocations(catalogId, componentName) {
      const catalog = this.#catalogs.get(catalogId);
      if (catalog === void 0) {
        return {
          ok: false,
          error: error("CATALOG_NOT_FOUND", catalogId, "Catalog is not registered")
        };
      }
      const locations = catalog.dynamicValueLocations.get(componentName);
      if (locations === void 0) {
        return {
          ok: false,
          error: {
            ...error("COMPONENT_STRUCTURE_NOT_FOUND", catalogId, "Component property metadata is not available"),
            component: componentName
          }
        };
      }
      return {
        ok: true,
        value: locations.map(({ path, valueKind }) => ({
          path: path.map((segment) => ({ ...segment })),
          valueKind
        }))
      };
    }
    getBindableValueLocations(catalogId, componentName) {
      const catalog = this.#catalogs.get(catalogId);
      if (catalog === void 0)
        return {
          ok: false,
          error: error("CATALOG_NOT_FOUND", catalogId, "Catalog is not registered")
        };
      const locations = catalog.bindableValueLocations.get(componentName);
      if (locations === void 0)
        return {
          ok: false,
          error: {
            ...error("COMPONENT_STRUCTURE_NOT_FOUND", catalogId, "Component property metadata is not available"),
            component: componentName
          }
        };
      return {
        ok: true,
        value: locations.map(({ path }) => ({
          path: path.map((segment) => ({ ...segment }))
        }))
      };
    }
    /** Validates a hydrated bindable value without exposing the private schema validator. */
    validateBindableValue(catalogId, componentName, location2, value) {
      const validator = this.#catalogs.get(catalogId)?.bindableValueValidators.get(`${componentName}:${bindableLocationKey(location2.path)}`);
      return validator?.validate(value).valid ?? false;
    }
    /** Detects only direct common_types.json#/$defs/Action property references. */
    getActionProperties(catalogId, componentName) {
      const catalog = this.#catalogs.get(catalogId);
      if (catalog === void 0) {
        return {
          ok: false,
          error: error("CATALOG_NOT_FOUND", catalogId, "Catalog is not registered")
        };
      }
      const properties = catalog.actionProperties.get(componentName);
      if (properties === void 0) {
        return {
          ok: false,
          error: {
            ...error("COMPONENT_STRUCTURE_NOT_FOUND", catalogId, "Component action metadata is not available"),
            component: componentName
          }
        };
      }
      return { ok: true, value: [...properties] };
    }
    validateTheme(catalogId, theme) {
      const catalog = this.#catalogs.get(catalogId);
      if (catalog === void 0) {
        return {
          ok: false,
          error: error("CATALOG_NOT_FOUND", catalogId, "Catalog is not registered")
        };
      }
      const validation = catalog.themeValidator.validate(theme);
      if (!validation.valid) {
        return {
          ok: false,
          error: {
            ...error("THEME_VALIDATION_FAILED", catalogId, "Theme does not satisfy the catalog schema"),
            issues: normalizeErrors(validation.issues)
          }
        };
      }
      return { ok: true, value: theme };
    }
    validateComponent(catalogId, component) {
      const catalog = this.#catalogs.get(catalogId);
      if (catalog === void 0) {
        return {
          ok: false,
          error: error("CATALOG_NOT_FOUND", catalogId, "Catalog is not registered")
        };
      }
      const validator = catalog.validators.get(component.component);
      if (validator === void 0) {
        return {
          ok: false,
          error: {
            ...error("COMPONENT_NOT_ALLOWED", catalogId, "Component type is not allowed by the catalog"),
            componentId: component.id,
            component: component.component
          }
        };
      }
      const componentId = component.id;
      const componentName = component.component;
      const validation = validator.validate(component);
      if (!validation.valid) {
        return {
          ok: false,
          error: {
            ...error("COMPONENT_VALIDATION_FAILED", catalogId, "Component does not satisfy the catalog schema"),
            componentId,
            component: componentName,
            issues: normalizeErrors(validation.issues)
          }
        };
      }
      return { ok: true, value: component };
    }
  };

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/runtime/safety.js
  var DEFAULT_MAX_RESOLUTION_DEPTH = 32;
  var DEFAULT_MAX_RESOLVED_INSTANCES = 1e3;
  var MAX_CONFIGURED_RESOLUTION_DEPTH = 256;
  var MAX_CONFIGURED_RESOLVED_INSTANCES = 1e5;
  var MAX_ERROR_COMPONENT_ID_LENGTH = 128;
  function boundedComponentId(componentId) {
    return componentId.length <= MAX_ERROR_COMPONENT_ID_LENGTH ? componentId : `${componentId.slice(0, MAX_ERROR_COMPONENT_ID_LENGTH - 3)}...`;
  }
  function invalidLimit(limit, reason) {
    return { code: "INVALID_SAFETY_LIMIT", limit, reason };
  }
  function normalizeLimit(limit, value, maximum) {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) {
      return {
        ok: false,
        error: invalidLimit(limit, "MUST_BE_POSITIVE_SAFE_INTEGER")
      };
    }
    if (value > maximum) {
      return { ok: false, error: invalidLimit(limit, "EXCEEDS_HOST_MAXIMUM") };
    }
    return { ok: true, value };
  }
  function normalizeResolutionSafety(config) {
    if (config !== void 0 && (config === null || typeof config !== "object" || Array.isArray(config))) {
      return {
        ok: false,
        error: { code: "INVALID_SAFETY_CONFIGURATION", reason: "MUST_BE_OBJECT" }
      };
    }
    const depth = normalizeLimit("maxResolutionDepth", config?.maxResolutionDepth ?? DEFAULT_MAX_RESOLUTION_DEPTH, MAX_CONFIGURED_RESOLUTION_DEPTH);
    if (!depth.ok)
      return depth;
    const instances = normalizeLimit("maxResolvedInstances", config?.maxResolvedInstances ?? DEFAULT_MAX_RESOLVED_INSTANCES, MAX_CONFIGURED_RESOLVED_INSTANCES);
    if (!instances.ok)
      return instances;
    return {
      ok: true,
      value: Object.freeze({
        maxResolutionDepth: depth.value,
        maxResolvedInstances: instances.value
      })
    };
  }
  var ResolutionBudget = class {
    policy;
    #treeNodes = 0;
    #instances = 0;
    constructor(policy) {
      this.policy = policy;
    }
    checkDepth(depth, phase, componentId) {
      if (depth <= this.policy.maxResolutionDepth)
        return void 0;
      return {
        code: "RESOLUTION_BUDGET_EXCEEDED",
        message: `Maximum ${phase} resolution depth exceeded`,
        budget: "depth",
        limit: this.policy.maxResolutionDepth,
        observed: depth,
        phase,
        componentId: boundedComponentId(componentId)
      };
    }
    consumeTreeNode(componentId) {
      const observed = this.#treeNodes + 1;
      if (observed > this.policy.maxResolvedInstances) {
        return {
          code: "RESOLUTION_BUDGET_EXCEEDED",
          message: "Maximum resolved component-tree node count exceeded",
          budget: "instances",
          limit: this.policy.maxResolvedInstances,
          observed,
          phase: "component-tree",
          componentId: boundedComponentId(componentId)
        };
      }
      this.#treeNodes = observed;
      return void 0;
    }
    consumeInstance(componentId) {
      const observed = this.#instances + 1;
      if (observed > this.policy.maxResolvedInstances) {
        return {
          code: "RESOLUTION_BUDGET_EXCEEDED",
          message: "Maximum resolved component-instance count exceeded",
          budget: "instances",
          limit: this.policy.maxResolvedInstances,
          observed,
          phase: "component-instances",
          componentId: boundedComponentId(componentId)
        };
      }
      this.#instances = observed;
      return void 0;
    }
  };
  function createResolutionBudget(policy) {
    return new ResolutionBudget(policy);
  }
  function isResolutionBudgetExceededError(value) {
    return value !== null && typeof value === "object" && value.code === "RESOLUTION_BUDGET_EXCEEDED";
  }
  function defaultResolutionSafetyPolicy() {
    return Object.freeze({
      maxResolutionDepth: DEFAULT_MAX_RESOLUTION_DEPTH,
      maxResolvedInstances: DEFAULT_MAX_RESOLVED_INSTANCES
    });
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/component-tree/ComponentTreeResolver.js
  function resolverError(error2) {
    return {
      code: error2.code === "CATALOG_NOT_FOUND" ? "CATALOG_NOT_FOUND" : "COMPONENT_STRUCTURE_NOT_FOUND",
      message: error2.message,
      catalogId: error2.catalogId,
      ...error2.component === void 0 ? {} : { component: error2.component },
      cause: {
        ...error2,
        ...error2.issues === void 0 ? {} : { issues: error2.issues.map((issue3) => ({ ...issue3 })) }
      }
    };
  }
  function dynamicChildList(value) {
    if (value === null || Array.isArray(value) || typeof value !== "object")
      return void 0;
    const object2 = value;
    return typeof object2.path === "string" && typeof object2.componentId === "string" ? { path: object2.path, componentId: object2.componentId } : void 0;
  }
  function pointer2(location2) {
    return "/" + location2.map((segment) => segment.kind === "property" ? segment.name.replaceAll("~", "~0").replaceAll("/", "~1") : String(segment.index)).join("/");
  }
  function* runtimeValues(value, metadata) {
    function* visit(current, offset, location2) {
      if (offset === metadata.path.length) {
        const leaf = location2.at(-1);
        if (leaf?.kind === "property")
          yield { value: current, location: location2, property: leaf.name };
        return;
      }
      const segment = metadata.path[offset];
      if (segment.kind === "property") {
        if (current !== null && !Array.isArray(current) && typeof current === "object" && Object.hasOwn(current, segment.name)) {
          yield* visit(current[segment.name], offset + 1, [
            ...location2,
            { kind: "property", name: segment.name }
          ]);
        }
        return;
      }
      if (!Array.isArray(current))
        return;
      for (let index = 0; index < current.length; index += 1) {
        yield* visit(current[index], offset + 1, [
          ...location2,
          { kind: "arrayIndex", index }
        ]);
      }
    }
    yield* visit(value, 0, []);
  }
  var ComponentTreeResolver = class {
    catalogs;
    constructor(catalogs) {
      this.catalogs = catalogs;
    }
    resolve(surface, budget = createResolutionBudget(defaultResolutionSafetyPolicy())) {
      return this.resolveFrom(surface, "root", budget);
    }
    resolveFrom(surface, componentId, budget = createResolutionBudget(defaultResolutionSafetyPolicy())) {
      if (!this.catalogs.has(surface.catalogId)) {
        const missing = this.catalogs.getComponentStructureLocations(surface.catalogId, componentId);
        if (!missing.ok)
          return { ok: false, error: resolverError(missing.error) };
      }
      const startingComponent = surface.components[componentId];
      if (startingComponent === void 0)
        return { ok: true, value: { ready: false, issues: [] } };
      const issues = [];
      const resolveNode = (component, ancestry, depth, counted = false) => {
        const depthError = budget.checkDepth(depth, "component-tree", component.id);
        if (depthError !== void 0)
          return depthError;
        if (!counted) {
          const countError = budget.consumeTreeNode(component.id);
          if (countError !== void 0)
            return countError;
        }
        const metadata = this.catalogs.getComponentStructureLocations(surface.catalogId, component.component);
        if (!metadata.ok)
          return resolverError(metadata.error);
        const relationships = [];
        const ancestryPath = [...ancestry, component.id];
        const resolveTarget = (property, location2, targetId) => {
          const issueLocation = {
            location: location2.map((segment) => ({ ...segment })),
            propertyPath: pointer2(location2)
          };
          const countError = budget.consumeTreeNode(targetId);
          if (countError !== void 0)
            return countError;
          const target = surface.components[targetId];
          if (target === void 0) {
            issues.push({
              code: "MISSING_COMPONENT_REFERENCE",
              sourceId: component.id,
              property,
              targetId,
              ...issueLocation
            });
            return void 0;
          }
          if (ancestryPath.includes(targetId)) {
            issues.push({
              code: "CIRCULAR_COMPONENT_REFERENCE",
              sourceId: component.id,
              property,
              targetId,
              path: [...ancestryPath, targetId],
              ...issueLocation
            });
            return void 0;
          }
          return resolveNode(target, ancestryPath, depth + 1, true);
        };
        for (const structural of metadata.value) {
          for (const runtime of runtimeValues(component, structural)) {
            const { property, location: location2, value } = runtime;
            if (structural.kind === "single") {
              if (typeof value !== "string")
                continue;
              const node = resolveTarget(property, location2, value);
              if (node !== void 0 && "code" in node)
                return node;
              relationships.push({
                kind: "single",
                property,
                location: location2,
                targetId: value,
                ...node === void 0 ? {} : { node }
              });
              continue;
            }
            if (Array.isArray(value)) {
              const targetIds = [];
              const nodes = [];
              for (const entry of value) {
                if (typeof entry !== "string")
                  continue;
                targetIds.push(entry);
                const node = resolveTarget(property, location2, entry);
                if (node !== void 0 && "code" in node)
                  return node;
                if (node !== void 0)
                  nodes.push(node);
              }
              relationships.push({
                kind: "list",
                property,
                location: location2,
                targetIds,
                nodes
              });
              continue;
            }
            const template = dynamicChildList(value);
            if (template === void 0)
              continue;
            if (surface.components[template.componentId] === void 0) {
              issues.push({
                code: "MISSING_COMPONENT_REFERENCE",
                sourceId: component.id,
                property,
                targetId: template.componentId,
                location: location2.map((segment) => ({ ...segment })),
                propertyPath: pointer2(location2)
              });
            }
            relationships.push({
              kind: "template",
              property,
              location: location2,
              ...template
            });
          }
        }
        return {
          id: component.id,
          component: component.component,
          definition: cloneJson(component),
          relationships
        };
      };
      const root = resolveNode(startingComponent, [], 1);
      if ("code" in root)
        return { ok: false, error: root };
      return { ok: true, value: { ready: true, root, issues } };
    }
  };

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/component-instances/ComponentInstanceResolver.js
  function treeFailure(cause) {
    return {
      ok: false,
      error: {
        code: "COMPONENT_TREE_RESOLUTION_FAILED",
        message: cause.message,
        cause
      }
    };
  }
  function cloneStructuralIssue(issue3) {
    return issue3.code === "CIRCULAR_COMPONENT_REFERENCE" ? { ...issue3, path: [...issue3.path] } : { ...issue3 };
  }
  function isTemplateReferenceIssue(node, issue3) {
    if (issue3.code !== "MISSING_COMPONENT_REFERENCE")
      return false;
    const visit = (current) => {
      if (current.id === issue3.sourceId && current.relationships.some((relationship) => relationship.kind === "template" && relationship.property === issue3.property && relationship.componentId === issue3.targetId))
        return true;
      return current.relationships.some((relationship) => {
        if (relationship.kind === "single")
          return relationship.node === void 0 ? false : visit(relationship.node);
        if (relationship.kind === "list")
          return relationship.nodes.some(visit);
        return false;
      });
    };
    return visit(node);
  }
  var ComponentInstanceResolver = class {
    componentTrees;
    constructor(componentTrees) {
      this.componentTrees = componentTrees;
    }
    resolve(surface, budget = createResolutionBudget(defaultResolutionSafetyPolicy())) {
      const tree = this.componentTrees.resolve(surface, budget);
      if (!tree.ok)
        return treeFailure(tree.error);
      return this.resolveFromTree(surface, tree.value, budget);
    }
    resolveFromTree(surface, tree, budget = createResolutionBudget(defaultResolutionSafetyPolicy())) {
      if (!tree.ready || tree.root === void 0) {
        return { ok: true, value: { ready: false, issues: [] } };
      }
      const issues = [];
      const issueKeys = /* @__PURE__ */ new Set();
      const addIssue = (issue3) => {
        const key3 = JSON.stringify(issue3);
        if (!issueKeys.has(key3)) {
          issueKeys.add(key3);
          issues.push(issue3);
        }
      };
      const addStructuralIssues = (root, structural) => {
        for (const issue3 of structural) {
          if (!isTemplateReferenceIssue(root, issue3))
            addIssue({
              code: "STRUCTURAL_ISSUE",
              issue: cloneStructuralIssue(issue3)
            });
        }
      };
      addStructuralIssues(tree.root, tree.issues);
      const active = /* @__PURE__ */ new Set();
      const instantiate = (node, context, incomingProperty, depth) => {
        const identity = `${node.id}\0${context.scopePath}`;
        if (active.has(identity)) {
          addIssue({
            code: "CIRCULAR_TEMPLATE_EXPANSION",
            sourceComponentId: node.id,
            scopePath: context.scopePath,
            property: incomingProperty
          });
          return void 0;
        }
        const depthError = budget.checkDepth(depth, "component-instances", node.id);
        if (depthError !== void 0)
          throw depthError;
        const countError = budget.consumeInstance(node.id);
        if (countError !== void 0)
          throw countError;
        active.add(identity);
        const relationships = [];
        for (const relationship of node.relationships) {
          if (relationship.kind === "single") {
            const child = relationship.node === void 0 ? void 0 : instantiate(relationship.node, context, relationship.property, depth + 1);
            relationships.push({
              kind: "single",
              property: relationship.property,
              location: relationship.location.map((segment) => ({ ...segment })),
              ...child === void 0 ? {} : { child }
            });
            continue;
          }
          if (relationship.kind === "list") {
            relationships.push({
              kind: "list",
              property: relationship.property,
              location: relationship.location.map((segment) => ({ ...segment })),
              children: relationship.nodes.flatMap((childNode) => {
                const child = instantiate(childNode, context, relationship.property, depth + 1);
                return child === void 0 ? [] : [child];
              })
            });
            continue;
          }
          const children2 = [];
          relationships.push({
            kind: "template",
            property: relationship.property,
            location: relationship.location.map((segment) => ({ ...segment })),
            collectionPath: relationship.path,
            children: children2
          });
          const collection = context.get(relationship.path);
          if (!collection.ok) {
            addIssue({
              code: "INVALID_TEMPLATE_COLLECTION_PATH",
              sourceComponentId: node.id,
              property: relationship.property,
              collectionPath: relationship.path,
              cause: { ...collection.error }
            });
            continue;
          }
          const resolvedPath = context.resolvePath(relationship.path);
          if (!resolvedPath.ok)
            continue;
          if (collection.value === void 0) {
            const cause = {
              code: "COLLECTION_NOT_FOUND",
              path: resolvedPath.value
            };
            addIssue({
              code: "TEMPLATE_COLLECTION_NOT_FOUND",
              sourceComponentId: node.id,
              property: relationship.property,
              collectionPath: relationship.path,
              resolvedPath: resolvedPath.value,
              cause
            });
            continue;
          }
          if (!Array.isArray(collection.value)) {
            const cause = {
              code: "COLLECTION_NOT_ARRAY",
              path: resolvedPath.value
            };
            addIssue({
              code: "TEMPLATE_COLLECTION_NOT_ARRAY",
              sourceComponentId: node.id,
              property: relationship.property,
              collectionPath: relationship.path,
              resolvedPath: resolvedPath.value,
              cause
            });
            continue;
          }
          if (surface.components[relationship.componentId] === void 0) {
            addIssue({
              code: "MISSING_TEMPLATE_COMPONENT",
              sourceComponentId: node.id,
              property: relationship.property,
              templateComponentId: relationship.componentId
            });
            continue;
          }
          const subtree = this.componentTrees.resolveFrom(surface, relationship.componentId, budget);
          if (!subtree.ok) {
            active.delete(identity);
            throw subtree.error;
          }
          if (!subtree.value.ready || subtree.value.root === void 0)
            continue;
          addStructuralIssues(subtree.value.root, subtree.value.issues);
          for (let index = 0; index < collection.value.length; index += 1) {
            const childContext = context.createCollectionItemContext(relationship.path, index);
            if (!childContext.ok)
              continue;
            const child = instantiate(subtree.value.root, childContext.value, relationship.property, depth + 1);
            if (child !== void 0)
              children2.push(child);
          }
        }
        active.delete(identity);
        return {
          sourceComponentId: node.id,
          component: node.component,
          scopePath: context.scopePath,
          ...context.collectionIndex === void 0 ? {} : { collectionIndex: context.collectionIndex },
          definition: cloneJson(node.definition),
          relationships
        };
      };
      try {
        const root = instantiate(tree.root, DataContext.root(surface.dataModel), "root", 1);
        return {
          ok: true,
          value: { ready: true, ...root === void 0 ? {} : { root }, issues }
        };
      } catch (error2) {
        if (isResolutionBudgetExceededError(error2) && error2.phase === "component-instances")
          return { ok: false, error: error2 };
        return treeFailure(error2);
      }
    }
  };

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/component-properties/ComponentPropertyResolver.js
  function clonePlain(value) {
    return cloneJson(value);
  }
  function isFunctionCall2(value) {
    return value !== null && !Array.isArray(value) && typeof value === "object" && typeof value.call === "string" && value.args !== null && !Array.isArray(value.args) && typeof value.args === "object";
  }
  function readablePath(location2) {
    return "/" + location2.map((segment) => segment.kind === "property" ? segment.name.replaceAll("~", "~0").replaceAll("/", "~1") : String(segment.index)).join("/");
  }
  function nestedLocation(location2) {
    return location2.length <= 1 ? {} : {
      location: location2.map((segment) => ({ ...segment })),
      path: readablePath(location2)
    };
  }
  function functionError(sourceComponentId, property, error2, location2) {
    return {
      code: "FUNCTION_EVALUATION_FAILED",
      sourceComponentId,
      property,
      error: error2,
      ...nestedLocation(location2)
    };
  }
  function compatible(kind, value) {
    switch (kind) {
      case "dynamicString":
        return typeof value === "string";
      case "dynamicNumber":
        return typeof value === "number" && Number.isFinite(value);
      case "dynamicBoolean":
        return typeof value === "boolean";
      case "dynamicStringList":
        return Array.isArray(value) && value.every((entry) => typeof entry === "string");
    }
  }
  function catalogFailure(cause) {
    return {
      code: "CATALOG_PROPERTY_METADATA_FAILED",
      message: cause.message,
      cause
    };
  }
  var ComponentPropertyResolver = class {
    catalogs;
    functionEvaluator;
    constructor(catalogs, functionEvaluator) {
      this.catalogs = catalogs;
      this.functionEvaluator = functionEvaluator;
    }
    resolve(instance, dataContext, catalogId) {
      const structure = this.catalogs.getComponentStructure(catalogId, instance.component);
      if (!structure.ok)
        return { ok: false, error: catalogFailure(structure.error) };
      const structuralMetadata = this.catalogs.getComponentStructureLocations(catalogId, instance.component);
      if (!structuralMetadata.ok)
        return { ok: false, error: catalogFailure(structuralMetadata.error) };
      const metadata = this.catalogs.getDynamicValueLocations(catalogId, instance.component);
      if (!metadata.ok)
        return { ok: false, error: catalogFailure(metadata.error) };
      const bindableMetadata = this.catalogs.getBindableValueLocations(catalogId, instance.component);
      if (!bindableMetadata.ok)
        return { ok: false, error: catalogFailure(bindableMetadata.error) };
      const properties = {};
      const unresolved = [];
      const issues = [];
      for (const [property, original] of Object.entries(instance.definition)) {
        if (property === "id" || property === "component")
          continue;
        properties[property] = cloneJson(original);
      }
      const hydrateValue = (original, valueKind, location2) => {
        const property = location2[0]?.kind === "property" ? location2[0].name : "";
        let value;
        let functionOwned = false;
        if (isFunctionCall2(original)) {
          const evaluated = this.functionEvaluator.evaluate(catalogId, original, dataContext);
          if (!evaluated.ok) {
            unresolved.push({
              property,
              reason: "FUNCTION_EVALUATION_FAILED",
              functionCall: cloneJson(original),
              ...nestedLocation(location2)
            });
            issues.push(functionError(instance.sourceComponentId, property, evaluated.error, location2));
            return void 0;
          }
          value = evaluated.value;
          functionOwned = true;
        } else if (isDataPathBinding(original)) {
          const resolved = dataContext.resolveBinding(original);
          value = resolved.ok ? resolved.value : void 0;
        } else {
          value = cloneJson(original);
        }
        if (value !== void 0 && !compatible(valueKind, value)) {
          issues.push({
            code: "DYNAMIC_VALUE_TYPE_MISMATCH",
            sourceComponentId: instance.sourceComponentId,
            property,
            expected: valueKind,
            ...nestedLocation(location2)
          });
          return value === null ? null : void 0;
        }
        return value === void 0 ? void 0 : functionOwned ? clonePlain(value) : cloneJson(value);
      };
      const apply = (schemaPath, offset, original, target, runtimePath, valueKind) => {
        if (offset === schemaPath.length)
          return hydrateValue(original, valueKind, runtimePath);
        const segment = schemaPath[offset];
        if (segment.kind === "property") {
          if (original === null || Array.isArray(original) || typeof original !== "object" || target === null || Array.isArray(target) || typeof target !== "object" || !Object.hasOwn(original, segment.name))
            return target;
          const originalChild = original[segment.name];
          const targetObject = target;
          targetObject[segment.name] = apply(schemaPath, offset + 1, originalChild, targetObject[segment.name], [...runtimePath, { kind: "property", name: segment.name }], valueKind);
          return target;
        }
        if (!Array.isArray(original) || !Array.isArray(target))
          return target;
        for (let index = 0; index < original.length; index += 1) {
          target[index] = apply(schemaPath, offset + 1, original[index], target[index], [...runtimePath, { kind: "arrayIndex", index }], valueKind);
        }
        return target;
      };
      for (const location2 of metadata.value) {
        const first = location2.path[0];
        if (first?.kind !== "property" || !Object.hasOwn(instance.definition, first.name))
          continue;
        properties[first.name] = apply(location2.path, 1, instance.definition[first.name], properties[first.name], [{ kind: "property", name: first.name }], location2.valueKind);
      }
      const applyBindable = (schemaPath, offset, original, target, runtimePath) => {
        if (offset === schemaPath.length) {
          if (!isDataPathBinding(original))
            return cloneJson(original);
          const property = runtimePath[0]?.kind === "property" ? runtimePath[0].name : "";
          const resolved = dataContext.resolveBinding(original);
          if (!resolved.ok) {
            issues.push({
              code: "BINDABLE_VALUE_RESOLUTION_FAILED",
              sourceComponentId: instance.sourceComponentId,
              property,
              error: { ...resolved.error },
              location: runtimePath.map((segment2) => ({ ...segment2 })),
              path: readablePath(runtimePath)
            });
            return void 0;
          }
          if (resolved.value === void 0)
            return void 0;
          if (!this.catalogs.validateBindableValue(catalogId, instance.component, { path: schemaPath }, resolved.value)) {
            issues.push({
              code: "BINDABLE_VALUE_TYPE_MISMATCH",
              sourceComponentId: instance.sourceComponentId,
              property,
              location: runtimePath.map((segment2) => ({ ...segment2 })),
              path: readablePath(runtimePath)
            });
            return resolved.value === null ? null : void 0;
          }
          return cloneJson(resolved.value);
        }
        const segment = schemaPath[offset];
        if (segment.kind === "property") {
          if (original === null || Array.isArray(original) || typeof original !== "object" || target === null || Array.isArray(target) || typeof target !== "object" || !Object.hasOwn(original, segment.name))
            return target;
          const targetObject = target;
          targetObject[segment.name] = applyBindable(schemaPath, offset + 1, original[segment.name], targetObject[segment.name], [...runtimePath, { kind: "property", name: segment.name }]);
          return target;
        }
        if (!Array.isArray(original) || !Array.isArray(target))
          return target;
        for (let index = 0; index < original.length; index += 1) {
          target[index] = applyBindable(schemaPath, offset + 1, original[index], target[index], [...runtimePath, { kind: "arrayIndex", index }]);
        }
        return target;
      };
      for (const location2 of bindableMetadata.value) {
        const first = location2.path[0];
        if (first?.kind !== "property" || !Object.hasOwn(instance.definition, first.name))
          continue;
        properties[first.name] = applyBindable(location2.path, 1, instance.definition[first.name], properties[first.name], [{ kind: "property", name: first.name }]);
      }
      const removeStructural = (target, path, offset) => {
        const segment = path[offset];
        if (segment === void 0)
          return;
        if (segment.kind === "property") {
          if (target === null || Array.isArray(target) || typeof target !== "object")
            return;
          if (offset === path.length - 1) {
            delete target[segment.name];
            return;
          }
          if (Object.hasOwn(target, segment.name))
            removeStructural(target[segment.name], path, offset + 1);
          return;
        }
        if (!Array.isArray(target))
          return;
        for (const item of target)
          removeStructural(item, path, offset + 1);
      };
      for (const location2 of structuralMetadata.value)
        removeStructural(properties, location2.path, 0);
      return { ok: true, value: { properties, unresolved, issues } };
    }
    resolveTree(surface, instances) {
      if (!instances.ready || instances.root === void 0) {
        return {
          ok: true,
          value: {
            ready: false,
            instanceIssues: clonePlain(instances.issues),
            issues: []
          }
        };
      }
      const issues = [];
      const hydrate = (instance, context) => {
        const own = this.resolve(instance, context, surface.catalogId);
        if (!own.ok)
          return own;
        issues.push(...own.value.issues.map((issue3) => ({ ...issue3 })));
        const relationships = [];
        for (const relationship of instance.relationships) {
          if (relationship.kind === "single") {
            if (relationship.child === void 0) {
              relationships.push({
                kind: "single",
                property: relationship.property,
                location: relationship.location.map((segment) => ({
                  ...segment
                }))
              });
            } else {
              const child = hydrate(relationship.child, context);
              if (!child.ok)
                return child;
              relationships.push({
                kind: "single",
                property: relationship.property,
                location: relationship.location.map((segment) => ({
                  ...segment
                })),
                child: child.value
              });
            }
            continue;
          }
          if (relationship.kind === "list") {
            const children3 = [];
            for (const childInstance of relationship.children) {
              const child = hydrate(childInstance, context);
              if (!child.ok)
                return child;
              children3.push(child.value);
            }
            relationships.push({
              kind: "list",
              property: relationship.property,
              location: relationship.location.map((segment) => ({ ...segment })),
              children: children3
            });
            continue;
          }
          const children2 = [];
          for (const childInstance of relationship.children) {
            const index = childInstance.collectionIndex;
            const childContext = index === void 0 ? {
              ok: false,
              error: {
                code: "INVALID_COLLECTION_INDEX",
                index: Number.NaN
              }
            } : context.createCollectionItemContext(relationship.collectionPath, index);
            if (!childContext.ok) {
              return {
                ok: false,
                error: {
                  code: "DATA_CONTEXT_RECONSTRUCTION_FAILED",
                  message: "Could not reconstruct the component instance data scope",
                  cause: {
                    sourceComponentId: childInstance.sourceComponentId,
                    scopePath: childInstance.scopePath,
                    cause: { ...childContext.error }
                  }
                }
              };
            }
            const child = hydrate(childInstance, childContext.value);
            if (!child.ok)
              return child;
            children2.push(child.value);
          }
          relationships.push({
            kind: "template",
            property: relationship.property,
            location: relationship.location.map((segment) => ({ ...segment })),
            collectionPath: relationship.collectionPath,
            children: children2
          });
        }
        return {
          ok: true,
          value: {
            sourceComponentId: instance.sourceComponentId,
            component: instance.component,
            scopePath: instance.scopePath,
            ...instance.collectionIndex === void 0 ? {} : { collectionIndex: instance.collectionIndex },
            properties: own.value.properties,
            relationships,
            unresolved: own.value.unresolved
          }
        };
      };
      const root = hydrate(instances.root, DataContext.root(surface.dataModel));
      if (!root.ok)
        return root;
      return {
        ok: true,
        value: {
          ready: true,
          root: root.value,
          instanceIssues: clonePlain(instances.issues),
          issues
        }
      };
    }
  };

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/input-binding/InputBindingWriter.js
  function compatible2(kind, value) {
    switch (kind) {
      case "dynamicString":
        return typeof value === "string";
      case "dynamicNumber":
        return typeof value === "number" && Number.isFinite(value);
      case "dynamicBoolean":
        return typeof value === "boolean";
      case "dynamicStringList":
        return Array.isArray(value) && value.every((entry) => typeof entry === "string");
    }
  }
  function actualType3(value) {
    if (value === null)
      return "null";
    if (Array.isArray(value))
      return "array";
    return typeof value;
  }
  function contextFor2(surface, instance) {
    const root = DataContext.root(surface.dataModel);
    if (instance.scopePath === "/")
      return { ok: true, value: root };
    const separator = instance.scopePath.lastIndexOf("/");
    const indexToken = instance.scopePath.slice(separator + 1);
    const index = instance.collectionIndex;
    if (separator < 0 || index === void 0 || indexToken !== String(index)) {
      return { ok: false, error: { code: "INVALID_COLLECTION_INDEX", index: index ?? Number.NaN } };
    }
    return root.createCollectionItemContext(instance.scopePath.slice(0, separator) || "/", index);
  }
  var InputBindingWriter = class {
    surfaceStore;
    catalogRegistry;
    constructor(surfaceStore, catalogRegistry) {
      this.surfaceStore = surfaceStore;
      this.catalogRegistry = catalogRegistry;
    }
    write({ surfaceId, instance, property, value }) {
      const surface = this.surfaceStore.get(surfaceId);
      if (surface === void 0)
        return { ok: false, error: { code: "SURFACE_NOT_FOUND", surfaceId } };
      const component = surface.components[instance.sourceComponentId];
      if (component === void 0) {
        return { ok: false, error: { code: "SOURCE_COMPONENT_NOT_FOUND", surfaceId, sourceComponentId: instance.sourceComponentId } };
      }
      if (!Object.hasOwn(component, property)) {
        return { ok: false, error: { code: "INPUT_PROPERTY_NOT_FOUND", sourceComponentId: instance.sourceComponentId, property } };
      }
      const metadata = this.catalogRegistry.getDynamicProperties(surface.catalogId, component.component);
      if (!metadata.ok)
        return { ok: false, error: { code: "CATALOG_REGISTRY_ERROR", cause: metadata.error } };
      const dynamic = metadata.value.find((definition) => definition.property === property);
      if (dynamic === void 0) {
        return { ok: false, error: { code: "INPUT_PROPERTY_NOT_DYNAMIC", sourceComponentId: instance.sourceComponentId, property } };
      }
      const binding = component[property];
      if (!isDataPathBinding(binding)) {
        return { ok: false, error: { code: "INPUT_PROPERTY_NOT_BOUND", sourceComponentId: instance.sourceComponentId, property } };
      }
      const context = contextFor2(surface, instance);
      if (!context.ok)
        return { ok: false, error: { code: "BINDING_PATH_RESOLUTION_FAILED", cause: context.error } };
      const path = context.value.resolveBindingPath(binding);
      if (!path.ok)
        return { ok: false, error: { code: "BINDING_PATH_RESOLUTION_FAILED", cause: path.error } };
      if (!compatible2(dynamic.valueKind, value)) {
        return { ok: false, error: {
          code: "INPUT_VALUE_TYPE_MISMATCH",
          sourceComponentId: instance.sourceComponentId,
          property,
          expected: dynamic.valueKind,
          actual: actualType3(value)
        } };
      }
      const mutation = this.surfaceStore.setData(surfaceId, path.value, value);
      if (!mutation.ok)
        return { ok: false, error: { code: "SURFACE_STORE_ERROR", cause: mutation.error } };
      return { ok: true, value: {
        surfaceId,
        sourceComponentId: instance.sourceComponentId,
        property,
        path: path.value,
        value: Array.isArray(value) ? [...value] : value
      } };
    }
  };

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/data-model/DataModel.js
  var success4 = (value) => ({ ok: true, value });
  var DataModel = class {
    #state = {};
    #subscriptions = /* @__PURE__ */ new Set();
    get(path = "/") {
      const parsed = parsePointer(path);
      if (!parsed.ok)
        return parsed;
      const resolved = this.#readValidated(this.#state, parsed.value, path);
      if (!resolved.ok)
        return resolved;
      return success4(resolved.value === void 0 ? void 0 : cloneJson(resolved.value));
    }
    replace(value) {
      return this.set("/", value);
    }
    set(path, value) {
      const parsed = parsePointer(path);
      if (!parsed.ok)
        return parsed;
      const beforeState = this.#state;
      const nextState = cloneJson(this.#state);
      const storedValue = cloneJson(value);
      const previousValue = readTokens(beforeState, parsed.value);
      let committed;
      if (parsed.value.length === 0) {
        committed = storedValue;
      } else {
        const applied = this.#applySet(nextState, parsed.value, storedValue, path);
        if (!applied.ok)
          return applied;
        committed = nextState;
      }
      this.#state = committed;
      const change = this.#change(path, previousValue, value);
      this.#notify(parsed.value, beforeState, change);
      return success4(this.#cloneChange(change));
    }
    delete(path) {
      const parsed = parsePointer(path);
      if (!parsed.ok)
        return parsed;
      const beforeState = this.#state;
      if (parsed.value.length === 0) {
        if (equalJson(beforeState, {}))
          return success4(void 0);
        this.#state = {};
        const change2 = this.#change(path, beforeState, {});
        this.#notify(parsed.value, beforeState, change2);
        return success4(this.#cloneChange(change2));
      }
      const nextState = cloneJson(this.#state);
      const removed = this.#applyDelete(nextState, parsed.value, path);
      if (!removed.ok)
        return removed;
      if (!removed.value)
        return success4(void 0);
      this.#state = nextState;
      const previousValue = readTokens(beforeState, parsed.value);
      const change = this.#change(path, previousValue, void 0);
      this.#notify(parsed.value, beforeState, change);
      return success4(this.#cloneChange(change));
    }
    subscribe(pathOrSubscriber, possibleSubscriber) {
      const path = typeof pathOrSubscriber === "string" ? pathOrSubscriber : "/";
      const subscriber = typeof pathOrSubscriber === "function" ? pathOrSubscriber : possibleSubscriber;
      if (subscriber === void 0)
        throw new TypeError("A subscriber is required");
      const parsed = parsePointer(path);
      if (!parsed.ok)
        throw new DataModelSubscriptionError(parsed.error.code, path);
      const subscription = { tokens: parsed.value, subscriber };
      this.#subscriptions.add(subscription);
      return () => this.#subscriptions.delete(subscription);
    }
    #readValidated(root, tokens, path) {
      let current = root;
      for (const token of tokens) {
        if (current === null || typeof current !== "object")
          return success4(void 0);
        if (Array.isArray(current)) {
          if (!isArrayIndex(token)) {
            return { ok: false, error: { code: "INVALID_ARRAY_INDEX", path } };
          }
          const index = Number(token);
          if (!Number.isSafeInteger(index)) {
            return { ok: false, error: { code: "ARRAY_INDEX_TOO_LARGE", path, index } };
          }
          if (index >= current.length)
            return success4(void 0);
          current = current[index];
        } else {
          current = Object.prototype.hasOwnProperty.call(current, token) ? current[token] : void 0;
        }
      }
      return success4(current);
    }
    #applySet(root, tokens, value, path) {
      let current = root;
      for (let position = 0; position < tokens.length; position += 1) {
        const token = tokens[position];
        const final = position === tokens.length - 1;
        if (current === null || typeof current !== "object") {
          return { ok: false, error: { code: "TYPE_MISMATCH", path } };
        }
        if (Array.isArray(current)) {
          if (!isArrayIndex(token)) {
            return { ok: false, error: { code: "INVALID_ARRAY_INDEX", path } };
          }
          const index = Number(token);
          if (!Number.isSafeInteger(index) || index > current.length) {
            return { ok: false, error: { code: "ARRAY_INDEX_TOO_LARGE", path, index } };
          }
          if (final) {
            if (index === current.length)
              current.push(value);
            else
              current[index] = value;
            return success4(void 0);
          }
          if (index === current.length) {
            const container = isArrayIndex(tokens[position + 1]) ? [] : {};
            current.push(container);
            current = container;
          } else {
            current = current[index];
          }
          continue;
        }
        if (final) {
          current[token] = value;
          return success4(void 0);
        }
        if (!Object.prototype.hasOwnProperty.call(current, token)) {
          current[token] = isArrayIndex(tokens[position + 1]) ? [] : {};
        }
        current = current[token];
      }
      return success4(void 0);
    }
    #applyDelete(root, tokens, path) {
      let current = root;
      for (let position = 0; position < tokens.length - 1; position += 1) {
        const token = tokens[position];
        if (current === null || typeof current !== "object")
          return success4(false);
        if (Array.isArray(current)) {
          if (!isArrayIndex(token)) {
            return { ok: false, error: { code: "INVALID_ARRAY_INDEX", path } };
          }
          const index = Number(token);
          if (!Number.isSafeInteger(index)) {
            return { ok: false, error: { code: "ARRAY_INDEX_TOO_LARGE", path, index } };
          }
          if (index >= current.length)
            return success4(false);
          current = current[index];
        } else {
          if (!Object.prototype.hasOwnProperty.call(current, token))
            return success4(false);
          current = current[token];
        }
      }
      if (current === null || typeof current !== "object")
        return success4(false);
      const target = tokens[tokens.length - 1];
      if (Array.isArray(current)) {
        if (!isArrayIndex(target)) {
          return { ok: false, error: { code: "INVALID_ARRAY_INDEX", path } };
        }
        const index = Number(target);
        if (!Number.isSafeInteger(index)) {
          return { ok: false, error: { code: "ARRAY_INDEX_TOO_LARGE", path, index } };
        }
        if (index >= current.length)
          return success4(false);
        return { ok: false, error: { code: "ARRAY_INDEX_DELETE_UNSUPPORTED", path } };
      }
      if (!Object.prototype.hasOwnProperty.call(current, target))
        return success4(false);
      delete current[target];
      return success4(true);
    }
    #change(path, previousValue, value) {
      return {
        path,
        previousValue: previousValue === void 0 ? void 0 : cloneJson(previousValue),
        value: value === void 0 ? void 0 : cloneJson(value)
      };
    }
    #cloneChange(change) {
      return this.#change(change.path, change.previousValue, change.value);
    }
    #notify(tokens, beforeState, change) {
      for (const subscription of [...this.#subscriptions]) {
        if (!pointersRelated(tokens, subscription.tokens))
          continue;
        const before = readTokens(beforeState, subscription.tokens);
        const after = readTokens(this.#state, subscription.tokens);
        if (equalJson(before, after))
          continue;
        try {
          subscription.subscriber(after === void 0 ? void 0 : cloneJson(after), this.#cloneChange(change));
        } catch {
        }
      }
    }
  };
  var DataModelSubscriptionError = class extends Error {
    code;
    path;
    constructor(code, path) {
      super(`${code}: ${path}`);
      this.code = code;
      this.path = path;
      this.name = "DataModelSubscriptionError";
    }
  };

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/protocol/a2ui/v0_9_1/validation.js
  var MESSAGE_KEYS = [
    "createSurface",
    "updateComponents",
    "updateDataModel",
    "deleteSurface"
  ];
  function isRecord(value) {
    if (typeof value !== "object" || value === null || Array.isArray(value))
      return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
  }
  function issue2(path, message, surfaceId) {
    return surfaceId === void 0 ? { code: "VALIDATION_FAILED", path, message } : { code: "VALIDATION_FAILED", path, message, surfaceId };
  }
  function getSurfaceId(payload) {
    if (!isRecord(payload))
      return void 0;
    return typeof payload.surfaceId === "string" ? payload.surfaceId : void 0;
  }
  function validateExactKeys(value, allowed, path, issues, surfaceId) {
    for (const key3 of Object.keys(value)) {
      if (!allowed.includes(key3)) {
        issues.push(issue2(`${path}/${key3}`, "Unexpected property", surfaceId));
      }
    }
  }
  function validateString(value, path, issues, surfaceId) {
    if (typeof value !== "string") {
      issues.push(issue2(path, "Expected string", surfaceId));
    }
  }
  function isJsonValue(value) {
    if (value === null || typeof value === "string" || typeof value === "boolean")
      return true;
    if (typeof value === "number")
      return Number.isFinite(value);
    if (typeof value !== "object")
      return false;
    const active = /* @__PURE__ */ new Set();
    const stack = [{ value, exit: false }];
    while (stack.length > 0) {
      const frame = stack.pop();
      if (frame.exit) {
        active.delete(frame.value);
        continue;
      }
      const current = frame.value;
      if (current === null || typeof current === "string" || typeof current === "boolean")
        continue;
      if (typeof current === "number") {
        if (!Number.isFinite(current))
          return false;
        continue;
      }
      if (typeof current !== "object" || active.has(current))
        return false;
      if (Array.isArray(current)) {
        if (Object.keys(current).length !== current.length)
          return false;
      } else if (!isRecord(current))
        return false;
      active.add(current);
      stack.push({ value: current, exit: true });
      if (Array.isArray(current))
        for (const entry of current)
          stack.push({ value: entry, exit: false });
      else
        for (const entry of Object.values(current))
          stack.push({ value: entry, exit: false });
    }
    return true;
  }
  function validateCreateSurface(payload, issues) {
    if (!isRecord(payload)) {
      issues.push(issue2("/createSurface", "Expected object"));
      return;
    }
    const surfaceId = getSurfaceId(payload);
    validateExactKeys(payload, ["surfaceId", "catalogId", "theme", "sendDataModel"], "/createSurface", issues, surfaceId);
    validateString(payload.surfaceId, "/createSurface/surfaceId", issues, surfaceId);
    validateString(payload.catalogId, "/createSurface/catalogId", issues, surfaceId);
    if ("theme" in payload && (!isRecord(payload.theme) || !isJsonValue(payload.theme))) {
      issues.push(issue2("/createSurface/theme", "Expected JSON object", surfaceId));
    }
    if ("sendDataModel" in payload && typeof payload.sendDataModel !== "boolean") {
      issues.push(issue2("/createSurface/sendDataModel", "Expected boolean", surfaceId));
    }
  }
  function validateUpdateComponents(payload, issues) {
    if (!isRecord(payload)) {
      issues.push(issue2("/updateComponents", "Expected object"));
      return;
    }
    const surfaceId = getSurfaceId(payload);
    validateExactKeys(payload, ["surfaceId", "components"], "/updateComponents", issues, surfaceId);
    validateString(payload.surfaceId, "/updateComponents/surfaceId", issues, surfaceId);
    if (!Array.isArray(payload.components)) {
      issues.push(issue2("/updateComponents/components", "Expected array", surfaceId));
      return;
    }
    if (payload.components.length === 0) {
      issues.push(issue2("/updateComponents/components", "Expected at least one component", surfaceId));
    }
    payload.components.forEach((component, index) => {
      const path = `/updateComponents/components/${index}`;
      if (!isRecord(component)) {
        issues.push(issue2(path, "Expected object", surfaceId));
        return;
      }
      validateString(component.id, `${path}/id`, issues, surfaceId);
      validateString(component.component, `${path}/component`, issues, surfaceId);
      for (const [key3, value] of Object.entries(component)) {
        if (!isJsonValue(value)) {
          issues.push(issue2(`${path}/${key3}`, "Expected JSON value", surfaceId));
        }
      }
    });
  }
  function validateUpdateDataModel(payload, issues) {
    if (!isRecord(payload)) {
      issues.push(issue2("/updateDataModel", "Expected object"));
      return;
    }
    const surfaceId = getSurfaceId(payload);
    validateExactKeys(payload, ["surfaceId", "path", "value"], "/updateDataModel", issues, surfaceId);
    validateString(payload.surfaceId, "/updateDataModel/surfaceId", issues, surfaceId);
    if ("path" in payload)
      validateString(payload.path, "/updateDataModel/path", issues, surfaceId);
    if ("value" in payload && !isJsonValue(payload.value)) {
      issues.push(issue2("/updateDataModel/value", "Expected JSON value", surfaceId));
    }
  }
  function validateDeleteSurface(payload, issues) {
    if (!isRecord(payload)) {
      issues.push(issue2("/deleteSurface", "Expected object"));
      return;
    }
    const surfaceId = getSurfaceId(payload);
    validateExactKeys(payload, ["surfaceId"], "/deleteSurface", issues, surfaceId);
    validateString(payload.surfaceId, "/deleteSurface/surfaceId", issues, surfaceId);
  }
  var validators = {
    createSurface: validateCreateSurface,
    updateComponents: validateUpdateComponents,
    updateDataModel: validateUpdateDataModel,
    deleteSurface: validateDeleteSurface
  };
  function validateA2UIServerMessage(input) {
    const issues = [];
    try {
      if (!isRecord(input))
        return { ok: false, issues: [issue2("/", "Expected object")] };
      if (input.version !== "v0.9" && input.version !== "v0.9.1") {
        issues.push(issue2("/version", "Expected v0.9 or v0.9.1"));
      }
      const presentMessageKeys = MESSAGE_KEYS.filter((key3) => key3 in input);
      if (presentMessageKeys.length !== 1) {
        issues.push(issue2("/", "Expected exactly one A2UI message type"));
      }
      validateExactKeys(input, ["version", ...MESSAGE_KEYS], "", issues);
      if (presentMessageKeys.length === 1) {
        const key3 = presentMessageKeys[0];
        validators[key3](input[key3], issues);
      }
      return issues.length === 0 ? { ok: true, value: input } : { ok: false, issues };
    } catch {
      return { ok: false, issues: [issue2("/", "Unable to inspect input")] };
    }
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/protocol/a2ui/v0_9_1/producer.js
  var VERSION = "v0.9.1";
  function createA2UIV091Producer() {
    return {
      createSurface: buildCreateSurface,
      updateComponents: buildUpdateComponents,
      updateDataModel: buildUpdateDataModel,
      deleteSurface: buildDeleteSurface
    };
  }
  function buildCreateSurface(input) {
    assertInputObject(input, "createSurface");
    const payload = {
      surfaceId: input.surfaceId,
      catalogId: input.catalogId
    };
    if (hasOwn(input, "theme"))
      payload.theme = input.theme;
    if (hasOwn(input, "sendDataModel"))
      payload.sendDataModel = input.sendDataModel;
    return validateAndOwn({
      version: VERSION,
      createSurface: payload
    });
  }
  function buildUpdateComponents(input) {
    assertInputObject(input, "updateComponents");
    return validateAndOwn({
      version: VERSION,
      updateComponents: {
        surfaceId: input.surfaceId,
        components: input.components
      }
    });
  }
  function buildUpdateDataModel(input) {
    assertInputObject(input, "updateDataModel");
    const payload = { surfaceId: input.surfaceId };
    if (hasOwn(input, "path"))
      payload.path = input.path;
    if (hasOwn(input, "value"))
      payload.value = input.value;
    return validateAndOwn({
      version: VERSION,
      updateDataModel: payload
    });
  }
  function buildDeleteSurface(input) {
    assertInputObject(input, "deleteSurface");
    return validateAndOwn({
      version: VERSION,
      deleteSurface: { surfaceId: input.surfaceId }
    });
  }
  function validateAndOwn(input) {
    const owned = cloneJsonValue(input);
    const validation = validateA2UIServerMessage(owned);
    if (!validation.ok) {
      const firstIssue = validation.issues[0];
      throw new TypeError(`Invalid A2UI v0.9.1 producer input at ${firstIssue.path}: ${firstIssue.message}`);
    }
    return owned;
  }
  function cloneJsonValue(value) {
    if (value === null || typeof value === "string" || typeof value === "boolean")
      return value;
    if (typeof value === "number") {
      if (Number.isFinite(value))
        return value;
      throw new TypeError("A2UI producer input must contain finite JSON numbers");
    }
    if (typeof value !== "object") {
      throw new TypeError("A2UI producer input must contain JSON values");
    }
    const root = Array.isArray(value) ? [] : {};
    const active = /* @__PURE__ */ new Set([value]);
    const frames = [
      Array.isArray(value) ? { source: value, target: root, index: 0 } : {
        source: value,
        target: root,
        keys: Object.keys(value),
        index: 0
      }
    ];
    while (frames.length > 0) {
      const frame = frames[frames.length - 1];
      let key3;
      let entry;
      if (Array.isArray(frame.source)) {
        if (frame.index === frame.source.length) {
          active.delete(frame.source);
          frames.pop();
          continue;
        }
        key3 = frame.index;
        entry = frame.source[frame.index];
        frame.index += 1;
      } else {
        if (frame.keys === void 0)
          throw new TypeError("A2UI producer input must contain JSON values");
        if (frame.index === frame.keys.length) {
          active.delete(frame.source);
          frames.pop();
          continue;
        }
        key3 = frame.keys[frame.index];
        entry = frame.source[key3];
        frame.index += 1;
      }
      let cloned;
      if (entry === null || typeof entry === "string" || typeof entry === "boolean")
        cloned = entry;
      else if (typeof entry === "number") {
        if (!Number.isFinite(entry))
          throw new TypeError("A2UI producer input must contain finite JSON numbers");
        cloned = entry;
      } else {
        if (typeof entry !== "object")
          throw new TypeError("A2UI producer input must contain JSON values");
        if (active.has(entry))
          throw new TypeError("A2UI producer input must not contain cycles");
        if (!Array.isArray(entry)) {
          const prototype = Object.getPrototypeOf(entry);
          if (prototype !== Object.prototype && prototype !== null) {
            throw new TypeError("A2UI producer input must contain plain JSON objects");
          }
        }
        const child = Array.isArray(entry) ? [] : {};
        if (Array.isArray(frame.target))
          frame.target[key3] = child;
        else
          Object.defineProperty(frame.target, key3, {
            configurable: true,
            enumerable: true,
            value: child,
            writable: true
          });
        active.add(entry);
        frames.push(Array.isArray(entry) ? { source: entry, target: child, index: 0 } : {
          source: entry,
          target: child,
          keys: Object.keys(entry),
          index: 0
        });
        continue;
      }
      if (Array.isArray(frame.target))
        frame.target[key3] = cloned;
      else
        Object.defineProperty(frame.target, key3, {
          configurable: true,
          enumerable: true,
          value: cloned,
          writable: true
        });
    }
    return root;
  }
  function assertInputObject(value, name) {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      throw new TypeError(`${name} producer input must be an object`);
    }
  }
  function hasOwn(value, key3) {
    return Object.hasOwn(value, key3);
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/protocol/a2ui/v0_9_1/outbound/client-capabilities.js
  function buildA2UIClientCapabilities(input) {
    return { "v0.9": { supportedCatalogIds: [...input.supportedCatalogIds] } };
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/protocol/a2ui/v0_9_1/outbound/validation-error.js
  function buildA2UIValidationFailedClientMessage(input) {
    if (input.surfaceId.length === 0)
      throw new TypeError("surfaceId must not be empty");
    return {
      version: input.version ?? "v0.9.1",
      error: {
        code: "VALIDATION_FAILED",
        surfaceId: input.surfaceId,
        path: input.path,
        message: input.message
      }
    };
  }
  function mapA2UIValidationFailure(input) {
    if (input.result.ok)
      return { ok: false, error: { code: "NOT_A_VALIDATION_FAILURE" } };
    const failure = input.result.error;
    let issue3;
    if (failure.code === "PROTOCOL_VALIDATION_FAILED") {
      issue3 = failure.issues[0];
    } else if (failure.code === "CATALOG_REGISTRY_ERROR") {
      issue3 = mapCatalogFailure(failure.catalogError, input.input);
    }
    if (issue3 === void 0)
      return { ok: false, error: { code: "NOT_A_VALIDATION_FAILURE" } };
    const surfaceId = extractInboundSurfaceId(input.input) ?? input.surfaceId;
    if (surfaceId === void 0 || surfaceId.length === 0) {
      return { ok: false, error: { code: "VALIDATION_ERROR_SURFACE_ID_REQUIRED" } };
    }
    return {
      ok: true,
      value: buildA2UIValidationFailedClientMessage({
        surfaceId,
        path: issue3.path,
        message: issue3.message,
        ...input.version === void 0 ? {} : { version: input.version }
      })
    };
  }
  function mapCatalogFailure(error2, input) {
    if (error2.code === "THEME_VALIDATION_FAILED") {
      const issue4 = error2.issues?.[0];
      return {
        path: prefixPath("/createSurface/theme", issue4?.path),
        message: issue4?.message ?? "Theme does not satisfy the catalog schema"
      };
    }
    if (error2.code !== "COMPONENT_VALIDATION_FAILED" && error2.code !== "COMPONENT_NOT_ALLOWED")
      return void 0;
    const componentIndex = findComponentIndex(input, error2.componentId);
    const base = `/updateComponents/components/${componentIndex ?? 0}`;
    const issue3 = error2.issues?.[0];
    return {
      path: prefixPath(base, issue3?.path),
      message: issue3?.message ?? (error2.code === "COMPONENT_NOT_ALLOWED" ? "Component type is not allowed by the catalog" : "Component does not satisfy the catalog schema")
    };
  }
  function extractInboundSurfaceId(input) {
    if (!isRecord2(input))
      return void 0;
    for (const key3 of ["createSurface", "updateComponents", "updateDataModel", "deleteSurface"]) {
      const payload = input[key3];
      if (isRecord2(payload) && typeof payload.surfaceId === "string" && payload.surfaceId.length > 0) {
        return payload.surfaceId;
      }
    }
    return void 0;
  }
  function findComponentIndex(input, componentId) {
    if (!isRecord2(input) || !isRecord2(input.updateComponents) || !Array.isArray(input.updateComponents.components))
      return void 0;
    if (componentId === void 0)
      return 0;
    const index = input.updateComponents.components.findIndex((component) => isRecord2(component) && component.id === componentId);
    return index < 0 ? void 0 : index;
  }
  function prefixPath(base, path) {
    if (path === void 0 || path === "" || path === "/")
      return base;
    return `${base}${path.startsWith("/") ? path : `/${path}`}`;
  }
  function isRecord2(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/surfaces/SurfaceStore.js
  var success5 = (value) => ({ ok: true, value });
  var SurfaceStore = class {
    #surfaces = /* @__PURE__ */ new Map();
    #subscribers = /* @__PURE__ */ new Map();
    create(input) {
      if (this.#surfaces.has(input.surfaceId)) {
        return {
          ok: false,
          error: { code: "SURFACE_ALREADY_EXISTS", surfaceId: input.surfaceId }
        };
      }
      const surface = {
        surfaceId: input.surfaceId,
        catalogId: input.catalogId,
        ...input.theme === void 0 ? {} : { theme: cloneJson(input.theme) },
        sendDataModel: input.sendDataModel ?? false,
        components: /* @__PURE__ */ new Map(),
        dataModel: new DataModel()
      };
      this.#surfaces.set(input.surfaceId, surface);
      const snapshot = this.#snapshot(surface);
      this.#notify(input.surfaceId, () => ({
        type: "created",
        surface: this.#snapshot(surface)
      }));
      return success5(snapshot);
    }
    has(surfaceId) {
      return this.#surfaces.has(surfaceId);
    }
    get(surfaceId) {
      const surface = this.#surfaces.get(surfaceId);
      return surface === void 0 ? void 0 : this.#snapshot(surface);
    }
    list() {
      return Array.from(this.#surfaces.values(), (surface) => this.#snapshot(surface));
    }
    hasRoot(surfaceId) {
      return this.#surfaces.get(surfaceId)?.components.has("root") ?? false;
    }
    getData(surfaceId, path = "/") {
      const surface = this.#surfaces.get(surfaceId);
      if (surface === void 0) {
        return { ok: false, error: { code: "SURFACE_NOT_FOUND", surfaceId } };
      }
      return this.#mapDataModelResult(surface.dataModel.get(path));
    }
    replaceData(surfaceId, value) {
      return this.#mutateData(surfaceId, "/", (dataModel) => dataModel.replace(value));
    }
    setData(surfaceId, path, value) {
      return this.#mutateData(surfaceId, path, (dataModel) => dataModel.set(path, value));
    }
    deleteData(surfaceId, path) {
      return this.#mutateData(surfaceId, path, (dataModel) => dataModel.delete(path));
    }
    updateComponents(surfaceId, components) {
      const surface = this.#surfaces.get(surfaceId);
      if (surface === void 0) {
        return { ok: false, error: { code: "SURFACE_NOT_FOUND", surfaceId } };
      }
      const ids = /* @__PURE__ */ new Set();
      for (const component of components) {
        if (ids.has(component.id)) {
          return {
            ok: false,
            error: {
              code: "DUPLICATE_COMPONENT_ID",
              surfaceId,
              componentId: component.id
            }
          };
        }
        ids.add(component.id);
      }
      for (const component of components) {
        surface.components.set(component.id, cloneJson(component));
      }
      const componentIds = [...ids];
      const snapshot = this.#snapshot(surface);
      this.#notify(surfaceId, () => ({
        type: "componentsUpdated",
        surface: this.#snapshot(surface),
        componentIds: [...componentIds]
      }));
      return success5(snapshot);
    }
    delete(surfaceId) {
      if (!this.#surfaces.delete(surfaceId)) {
        return { ok: false, error: { code: "SURFACE_NOT_FOUND", surfaceId } };
      }
      this.#notify(surfaceId, () => ({ type: "deleted", surfaceId }));
      this.#subscribers.delete(surfaceId);
      return success5(void 0);
    }
    subscribe(surfaceId, subscriber) {
      let subscribers = this.#subscribers.get(surfaceId);
      if (subscribers === void 0) {
        subscribers = /* @__PURE__ */ new Set();
        this.#subscribers.set(surfaceId, subscribers);
      }
      subscribers.add(subscriber);
      return () => {
        subscribers.delete(subscriber);
        if (subscribers.size === 0)
          this.#subscribers.delete(surfaceId);
      };
    }
    #snapshot(surface) {
      const components = {};
      for (const [id, component] of surface.components) {
        components[id] = cloneJson(component);
      }
      return {
        surfaceId: surface.surfaceId,
        catalogId: surface.catalogId,
        ...surface.theme === void 0 ? {} : { theme: cloneJson(surface.theme) },
        sendDataModel: surface.sendDataModel,
        components,
        dataModel: this.#dataSnapshot(surface.dataModel)
      };
    }
    #dataSnapshot(dataModel) {
      const result = dataModel.get();
      if (!result.ok || result.value === void 0) {
        throw new Error("DataModel root invariant violated");
      }
      return result.value;
    }
    #mapDataModelResult(result) {
      return result.ok ? success5(result.value) : {
        ok: false,
        error: { code: "DATA_MODEL_ERROR", dataModelError: result.error }
      };
    }
    #mutateData(surfaceId, path, mutate) {
      const surface = this.#surfaces.get(surfaceId);
      if (surface === void 0) {
        return { ok: false, error: { code: "SURFACE_NOT_FOUND", surfaceId } };
      }
      const mutation = this.#mapDataModelResult(mutate(surface.dataModel));
      if (!mutation.ok)
        return mutation;
      const snapshot = this.#snapshot(surface);
      const change = mutation.value;
      const changed = change !== void 0 && !equalJson(change.previousValue, change.value);
      if (changed) {
        this.#notify(surfaceId, () => ({
          type: "dataModelUpdated",
          surface: this.#snapshot(surface),
          path
        }));
      }
      return success5(snapshot);
    }
    #notify(surfaceId, createChange) {
      const subscribers = this.#subscribers.get(surfaceId);
      if (subscribers === void 0)
        return;
      for (const subscriber of [...subscribers]) {
        try {
          subscriber(createChange());
        } catch {
        }
      }
    }
  };

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/message-processor/A2UIMessageProcessor.js
  var A2UIMessageProcessor = class {
    store;
    catalogs;
    constructor(store, catalogs) {
      this.store = store;
      this.catalogs = catalogs;
    }
    process(input) {
      const validation = validateA2UIServerMessage(input);
      if (!validation.ok) {
        return {
          ok: false,
          error: { code: "PROTOCOL_VALIDATION_FAILED", issues: validation.issues }
        };
      }
      return this.dispatch(validation.value);
    }
    dispatch(message) {
      if ("createSurface" in message) {
        const create = message.createSurface;
        if (!this.catalogs.has(create.catalogId)) {
          return this.catalogError({
            code: "CATALOG_NOT_FOUND",
            catalogId: create.catalogId,
            message: "Catalog is not registered"
          });
        }
        if (this.store.has(create.surfaceId)) {
          return this.storeError({ code: "SURFACE_ALREADY_EXISTS", surfaceId: create.surfaceId });
        }
        if (create.theme !== void 0) {
          const validation = this.catalogs.validateTheme(create.catalogId, create.theme);
          if (!validation.ok)
            return this.catalogError(validation.error);
        }
        return this.withSurface("surfaceCreated", create.surfaceId, this.store.create({
          surfaceId: create.surfaceId,
          catalogId: create.catalogId,
          ...create.theme === void 0 ? {} : { theme: create.theme },
          ...create.sendDataModel === void 0 ? {} : { sendDataModel: create.sendDataModel }
        }));
      }
      if ("updateComponents" in message) {
        const update = message.updateComponents;
        const surface = this.store.get(update.surfaceId);
        if (surface === void 0) {
          return this.storeError({ code: "SURFACE_NOT_FOUND", surfaceId: update.surfaceId });
        }
        for (const component of update.components) {
          const validation = this.catalogs.validateComponent(surface.catalogId, component);
          if (!validation.ok)
            return this.catalogError(validation.error);
        }
        return this.withSurface("componentsUpdated", update.surfaceId, this.store.updateComponents(update.surfaceId, update.components));
      }
      if ("updateDataModel" in message) {
        const update = message.updateDataModel;
        const path = update.path ?? "/";
        const hasValue = Object.prototype.hasOwnProperty.call(update, "value");
        const result = hasValue ? path === "/" ? this.store.replaceData(update.surfaceId, update.value) : this.store.setData(update.surfaceId, path, update.value) : this.store.deleteData(update.surfaceId, path);
        return this.withSurface("dataModelUpdated", update.surfaceId, result);
      }
      const deletion = this.store.delete(message.deleteSurface.surfaceId);
      if (!deletion.ok)
        return this.storeError(deletion.error);
      return {
        ok: true,
        value: { operation: "surfaceDeleted", surfaceId: message.deleteSurface.surfaceId }
      };
    }
    withSurface(operation, surfaceId, result) {
      if (!result.ok)
        return this.storeError(result.error);
      const value = { operation, surfaceId, surface: result.value };
      return { ok: true, value };
    }
    storeError(error2) {
      return { ok: false, error: { code: "SURFACE_STORE_ERROR", storeError: error2 } };
    }
    catalogError(error2) {
      return { ok: false, error: { code: "CATALOG_REGISTRY_ERROR", catalogError: error2 } };
    }
  };

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/runtime/WeaverRuntime.js
  function cloneRuntimeJson(value) {
    return cloneJson(value);
  }
  function isJsonValue2(root, allowUndefined = false) {
    const stack = [
      { value: root, leave: false }
    ];
    const ancestors = /* @__PURE__ */ new Set();
    while (stack.length > 0) {
      const frame = stack.pop();
      if (frame.leave) {
        ancestors.delete(frame.value);
        continue;
      }
      const value = frame.value;
      if (value === void 0 && allowUndefined)
        continue;
      if (value === null || typeof value === "string" || typeof value === "boolean")
        continue;
      if (typeof value === "number") {
        if (Number.isFinite(value))
          continue;
        return false;
      }
      if (typeof value !== "object" || ancestors.has(value))
        return false;
      const isArray = Array.isArray(value);
      const prototype = Object.getPrototypeOf(value);
      if (!isArray && prototype !== Object.prototype && prototype !== null)
        return false;
      ancestors.add(value);
      stack.push({ value, leave: true });
      const children2 = isArray ? Array.from(value) : Object.keys(value).map((key3) => value[key3]);
      for (const child of children2)
        stack.push({ value: child, leave: false });
    }
    return true;
  }
  function observedValue(value) {
    if (!isJsonValue2(value))
      return { unserializable: true };
    return cloneRuntimeJson(value);
  }
  function observedResult(result) {
    if (!isJsonValue2(result, true))
      throw new TypeError("Core result is not JSON-safe");
    return cloneRuntimeJson(result);
  }
  function observedField(value) {
    return isJsonValue2(value) ? value : "";
  }
  function observedActionRequest(request) {
    if (isJsonValue2(request))
      return cloneRuntimeJson(request);
    return {
      surfaceId: observedField(request.surfaceId),
      sourceComponentId: observedField(request.sourceComponentId),
      scopePath: observedField(request.scopePath),
      actionProperty: observedField(request.actionProperty)
    };
  }
  function observedInputResult(result) {
    return result.ok ? { ok: true, value: { ...result.value, value: observedValue(result.value.value) } } : result;
  }
  function observedActionResult(result) {
    if (!result.ok || result.value.kind !== "localFunction")
      return result;
    const value = result.value.value;
    return {
      ok: true,
      value: {
        kind: "localFunction",
        value: value === void 0 ? void 0 : observedValue(value)
      }
    };
  }
  var WeaverRuntime = class {
    #services;
    /** @internal Construct runtimes through createWeaverRuntime(). */
    constructor(services) {
      this.#services = services;
    }
    /**
     * Delivers an event to the observer. The event is built lazily, so nothing is
     * copied when no observer is configured. Observer exceptions are ignored.
     */
    #observe(build) {
      const observer = this.#services.observer;
      if (observer === void 0)
        return;
      try {
        observer(build());
      } catch {
      }
    }
    process(input) {
      const result = this.#services.processor.process(input);
      this.#observe(() => ({
        kind: "message",
        input: observedValue(input),
        result: observedResult(result)
      }));
      return result;
    }
    processMany(inputs) {
      return inputs.map((input) => this.process(input));
    }
    getSurface(surfaceId) {
      return this.#services.store.get(surfaceId);
    }
    resolveSurface(surfaceId) {
      const surface = this.#services.store.get(surfaceId);
      if (surface === void 0)
        return { ok: false, error: { code: "SURFACE_NOT_FOUND", surfaceId } };
      const budget = createResolutionBudget(this.#services.safety);
      const tree = this.#services.trees.resolve(surface, budget);
      if (!tree.ok)
        return {
          ok: false,
          error: { code: "COMPONENT_TREE_RESOLUTION_FAILED", cause: tree.error }
        };
      const instances = this.#services.instances.resolveFromTree(surface, tree.value, budget);
      if (!instances.ok)
        return {
          ok: false,
          error: {
            code: "COMPONENT_INSTANCE_RESOLUTION_FAILED",
            cause: instances.error
          }
        };
      const hydrated = this.#services.properties.resolveTree(surface, instances.value);
      if (!hydrated.ok)
        return {
          ok: false,
          error: {
            code: "COMPONENT_PROPERTY_RESOLUTION_FAILED",
            cause: hydrated.error
          }
        };
      const checks = this.#services.checks.evaluateTree(surface, instances.value);
      if (!checks.ok)
        return {
          ok: false,
          error: { code: "CHECK_EVALUATION_FAILED", cause: checks.error }
        };
      return {
        ok: true,
        value: {
          surfaceId: surface.surfaceId,
          catalogId: surface.catalogId,
          ...surface.theme === void 0 ? {} : { theme: cloneJson(surface.theme) },
          sendDataModel: surface.sendDataModel,
          tree: hydrated.value,
          checks: checks.value,
          issues: {
            tree: cloneRuntimeJson(tree.value.issues),
            instances: cloneRuntimeJson(instances.value.issues),
            properties: cloneRuntimeJson(hydrated.value.issues)
          }
        }
      };
    }
    writeInput(request) {
      const result = this.#writeInput(request);
      this.#observe(() => ({
        kind: "input",
        request: {
          surfaceId: observedField(request.surfaceId),
          sourceComponentId: observedField(request.sourceComponentId),
          scopePath: observedField(request.scopePath),
          property: observedField(request.property),
          value: observedValue(request.value)
        },
        result: observedResult(observedInputResult(result))
      }));
      return result;
    }
    dispatchAction(request) {
      const result = this.#dispatchAction(request);
      this.#observe(() => ({
        kind: "action",
        request: observedActionRequest(request),
        result: observedResult(observedActionResult(result))
      }));
      return result;
    }
    #writeInput(request) {
      const current = this.#resolveCurrentInstance(request);
      if (!current.ok)
        return current;
      const written = this.#services.inputs.write({
        surfaceId: request.surfaceId,
        instance: current.value.instance,
        property: request.property,
        value: request.value
      });
      return written.ok ? written : {
        ok: false,
        error: { code: "INPUT_WRITE_FAILED", cause: written.error }
      };
    }
    #dispatchAction(request) {
      const current = this.#resolveCurrentInstance(request);
      if (!current.ok)
        return current;
      const dispatched = this.#services.actions.dispatch({
        surface: current.value.surface,
        instance: current.value.instance,
        actionProperty: request.actionProperty
      });
      return dispatched.ok ? dispatched : {
        ok: false,
        error: { code: "ACTION_DISPATCH_FAILED", cause: dispatched.error }
      };
    }
    subscribeSurface(surfaceId, subscriber) {
      return this.#services.store.subscribe(surfaceId, () => subscriber(this.resolveSurface(surfaceId)));
    }
    getClientCapabilities() {
      return buildA2UIClientCapabilities({
        supportedCatalogIds: this.#services.catalogs.getSupportedCatalogIds()
      });
    }
    mapProcessFailureToValidationMessage(input) {
      return mapA2UIValidationFailure(input);
    }
    #resolveCurrentInstance(identity) {
      const surface = this.#services.store.get(identity.surfaceId);
      if (surface === void 0)
        return {
          ok: false,
          error: { code: "SURFACE_NOT_FOUND", surfaceId: identity.surfaceId }
        };
      const instances = this.#services.instances.resolve(surface, createResolutionBudget(this.#services.safety));
      if (!instances.ok)
        return {
          ok: false,
          error: { code: "INSTANCE_RESOLUTION_FAILED", cause: instances.error }
        };
      const instance = instances.value.root === void 0 ? void 0 : findInstance(instances.value.root, identity.sourceComponentId, identity.scopePath);
      if (instance === void 0) {
        return {
          ok: false,
          error: {
            code: "INSTANCE_NOT_FOUND",
            surfaceId: identity.surfaceId,
            sourceComponentId: identity.sourceComponentId,
            scopePath: identity.scopePath
          }
        };
      }
      return { ok: true, value: { surface, instance } };
    }
  };
  function findInstance(root, sourceComponentId, scopePath) {
    if (root.sourceComponentId === sourceComponentId && root.scopePath === scopePath)
      return root;
    for (const relationship of root.relationships) {
      const children2 = relationship.kind === "single" ? relationship.child === void 0 ? [] : [relationship.child] : relationship.children;
      for (const child of children2) {
        const found = findInstance(child, sourceComponentId, scopePath);
        if (found !== void 0)
          return found;
      }
    }
    return void 0;
  }
  function createWeaverRuntime(config = { catalogs: [] }) {
    const safety = normalizeResolutionSafety(config.safety);
    if (!safety.ok)
      return {
        ok: false,
        error: { code: "SAFETY_CONFIGURATION_FAILED", safetyError: safety.error }
      };
    const catalogs = new CatalogRegistry();
    for (const registration of config.catalogs) {
      const result = catalogs.register(registration);
      if (!result.ok)
        return {
          ok: false,
          error: {
            code: "CATALOG_CONFIGURATION_FAILED",
            catalogError: result.error
          }
        };
    }
    const functions = new FunctionRegistry(catalogs);
    for (const registration of config.functions ?? []) {
      const result = functions.register(registration);
      if (!result.ok)
        return {
          ok: false,
          error: {
            code: "FUNCTION_CONFIGURATION_FAILED",
            functionError: result.error
          }
        };
    }
    const store = new SurfaceStore();
    const functionEvaluator = new FunctionEvaluator(catalogs, functions);
    const trees = new ComponentTreeResolver(catalogs);
    const instances = new ComponentInstanceResolver(trees);
    const checks = new CheckEvaluator(catalogs, functionEvaluator);
    return {
      ok: true,
      value: new WeaverRuntime({
        catalogs,
        functions,
        store,
        processor: new A2UIMessageProcessor(store, catalogs),
        trees,
        instances,
        properties: new ComponentPropertyResolver(catalogs, functionEvaluator),
        checks,
        inputs: new InputBindingWriter(store, catalogs),
        actions: new ActionDispatcher(catalogs, functionEvaluator, checks, {
          ...config.now === void 0 ? {} : { now: config.now }
        }),
        safety: safety.value,
        ...config.observer === void 0 ? {} : { observer: config.observer }
      })
    };
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-core/dist/prompt/basicExamples.js
  var producer = createA2UIV091Producer();
  function deepFreeze(value) {
    if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
      Object.freeze(value);
      for (const child of Object.values(value))
        deepFreeze(child);
    }
    return value;
  }
  var A2UI_V091_BASIC_PROMPT_EXAMPLES = deepFreeze([
    {
      title: "Simple card",
      messages: [
        producer.createSurface({
          surfaceId: "notice",
          catalogId: A2UI_V091_BASIC_CATALOG_ID
        }),
        producer.updateComponents({
          surfaceId: "notice",
          components: [
            { id: "root", component: "Card", child: "message" },
            {
              id: "message",
              component: "Text",
              text: "Your order has shipped.",
              variant: "h3"
            }
          ]
        })
      ]
    },
    {
      title: "Form with a bound field and a button action",
      messages: [
        producer.createSurface({
          surfaceId: "signup",
          catalogId: A2UI_V091_BASIC_CATALOG_ID
        }),
        producer.updateDataModel({
          surfaceId: "signup",
          path: "/form/name",
          value: ""
        }),
        producer.updateComponents({
          surfaceId: "signup",
          components: [
            { id: "root", component: "Column", children: ["name-field", "submit"] },
            {
              id: "name-field",
              component: "TextField",
              label: "Name",
              value: { path: "/form/name" }
            },
            {
              id: "submit",
              component: "Button",
              variant: "primary",
              child: "submit-label",
              action: {
                event: {
                  name: "submit_signup",
                  context: { name: { path: "/form/name" } }
                }
              }
            },
            { id: "submit-label", component: "Text", text: "Sign up" }
          ]
        })
      ]
    },
    {
      title: "Edit mode: change one value with updateDataModel",
      messages: [
        producer.createSurface({
          surfaceId: "order",
          catalogId: A2UI_V091_BASIC_CATALOG_ID
        }),
        producer.updateComponents({
          surfaceId: "order",
          components: [
            { id: "root", component: "Text", text: { path: "/status" } }
          ]
        }),
        producer.updateDataModel({
          surfaceId: "order",
          path: "/status",
          value: "Packed"
        }),
        // The edit: only this updateDataModel is sent for the change.
        producer.updateDataModel({
          surfaceId: "order",
          path: "/status",
          value: "Shipped"
        })
      ]
    }
  ]);

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-web/dist/renderers/errors.js
  var RendererRegistryConfigurationError = class extends Error {
    code = "RENDERER_ALREADY_REGISTERED";
    catalogId;
    component;
    constructor(catalogId, component) {
      super(`A renderer is already registered for ${catalogId} / ${component}`);
      this.name = "RendererRegistryConfigurationError";
      this.catalogId = catalogId;
      this.component = component;
    }
  };

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-web/dist/renderers/RendererRegistry.js
  var key2 = (catalogId, component) => JSON.stringify([catalogId, component]);
  var RendererRegistry = class {
    #renderers = /* @__PURE__ */ new Map();
    #metadata;
    constructor(registrations) {
      const metadata = [];
      for (const registration of registrations) {
        const identity = key2(registration.catalogId, registration.component);
        if (this.#renderers.has(identity)) {
          throw new RendererRegistryConfigurationError(registration.catalogId, registration.component);
        }
        this.#renderers.set(identity, registration.render);
        metadata.push({ catalogId: registration.catalogId, component: registration.component });
      }
      this.#metadata = metadata;
    }
    get(catalogId, component) {
      return this.#renderers.get(key2(catalogId, component));
    }
    has(catalogId, component) {
      return this.#renderers.has(key2(catalogId, component));
    }
    list() {
      return this.#metadata.map((entry) => ({ ...entry }));
    }
  };

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-web/dist/surface/WebSurfaceRenderer.js
  var identityKey = (sourceComponentId, scopePath) => JSON.stringify([sourceComponentId, scopePath]);
  var controlIdentityKey = (sourceComponentId, scopePath, localKey) => JSON.stringify([sourceComponentId, scopePath, localKey]);
  var WebSurfaceRenderer = class {
    #runtime;
    #renderers;
    #themeAdapter;
    #attributionProvider;
    #onServerEvent;
    constructor(config) {
      this.#runtime = config.runtime;
      this.#renderers = config.renderers;
      this.#themeAdapter = config.themeAdapter;
      this.#attributionProvider = config.attributionProvider;
      this.#onServerEvent = config.onServerEvent;
    }
    mount(options) {
      const document2 = options.target.ownerDocument;
      const container = document2.createElement("div");
      container.setAttribute("data-weaver-mount", "");
      let mounted = true;
      let generation = 0;
      let controlMetadata = /* @__PURE__ */ new WeakMap();
      let controls = /* @__PURE__ */ new Map();
      const localState = /* @__PURE__ */ new Map();
      const appliedThemeProperties = /* @__PURE__ */ new Set();
      const render = () => {
        const focus = captureFocus(container, document2, controlMetadata);
        const renderGeneration = ++generation;
        const nextControlMetadata = /* @__PURE__ */ new WeakMap();
        const nextControls = /* @__PURE__ */ new Map();
        const renderedIdentities = /* @__PURE__ */ new Set();
        const result = this.#render(options.surfaceId, container, document2, renderGeneration, () => mounted && generation === renderGeneration, () => render(), localState, renderedIdentities, nextControlMetadata, nextControls, appliedThemeProperties);
        if (result.ok) {
          controlMetadata = nextControlMetadata;
          controls = nextControls;
          if (!result.value.ready)
            localState.clear();
          else
            for (const identity of localState.keys())
              if (!renderedIdentities.has(identity))
                localState.delete(identity);
          if (mounted)
            restoreFocus(focus, controls);
        }
        return result;
      };
      let lastResult = render();
      if (!lastResult.ok) {
        mounted = false;
        generation++;
        localState.clear();
        return lastResult;
      }
      options.target.append(container);
      const unsubscribe = this.#runtime.subscribeSurface(options.surfaceId, () => {
        if (!mounted)
          return;
        lastResult = render();
        if (!lastResult.ok && options.onError !== void 0) {
          try {
            options.onError(lastResult.error);
          } catch {
          }
        }
      });
      return {
        ok: true,
        value: {
          refresh: () => {
            if (!mounted)
              return lastResult;
            lastResult = render();
            return lastResult;
          },
          unmount: () => {
            if (!mounted)
              return;
            mounted = false;
            generation++;
            localState.clear();
            unsubscribe();
            container.remove();
          },
          getLastResult: () => cloneResult(lastResult)
        }
      };
    }
    #render(surfaceId, container, document2, generation, isCurrent, requestRefresh, localState, renderedIdentities, controlMetadata, controls, appliedThemeProperties) {
      const resolved = this.#runtime.resolveSurface(surfaceId);
      if (!resolved.ok)
        return { ok: false, error: { code: "SURFACE_RESOLUTION_FAILED", surfaceId, cause: resolved.error } };
      const theme = this.#resolveTheme(resolved.value);
      if (!theme.ok)
        return theme;
      const attribution = this.#resolveAttribution(resolved.value, document2);
      if (!attribution.ok)
        return attribution;
      let renderedNode;
      const ready = resolved.value.tree.ready && resolved.value.tree.root !== void 0;
      if (ready) {
        const rendered = this.#renderTree(resolved.value, document2, generation, isCurrent, requestRefresh, localState, renderedIdentities, controlMetadata, controls);
        if (!rendered.ok)
          return rendered;
        renderedNode = rendered.value;
      }
      applyThemeProperties(container, appliedThemeProperties, theme.value);
      container.replaceChildren(...[
        attribution.value,
        renderedNode
      ].filter((node) => node !== void 0));
      return { ok: true, value: { ready } };
    }
    #resolveAttribution(surface, document2) {
      if (this.#attributionProvider === void 0)
        return { ok: true, value: void 0 };
      let result;
      try {
        result = this.#attributionProvider(Object.freeze({
          surfaceId: surface.surfaceId,
          catalogId: surface.catalogId,
          theme: surface.theme === void 0 ? void 0 : structuredClone(surface.theme)
        }));
      } catch {
        return { ok: false, error: { code: "ATTRIBUTION_PROVIDER_FAILED" } };
      }
      if (result === void 0)
        return { ok: true, value: void 0 };
      if (result === null || typeof result !== "object" || typeof result.displayName !== "string" || result.displayName.trim() === "" || "iconUrl" in result && typeof result.iconUrl !== "string") {
        return { ok: false, error: { code: "INVALID_VERIFIED_ATTRIBUTION" } };
      }
      const verified = result;
      const chrome = document2.createElement("div");
      chrome.setAttribute("data-weaver-surface-attribution", "");
      chrome.style.display = "flex";
      chrome.style.alignItems = "center";
      chrome.style.gap = "var(--a2ui-space, 8px)";
      chrome.style.marginBottom = "var(--a2ui-space, 8px)";
      if (verified.iconUrl !== void 0) {
        const icon2 = document2.createElement("img");
        icon2.alt = "";
        icon2.width = 24;
        icon2.height = 24;
        icon2.style.objectFit = "contain";
        icon2.src = verified.iconUrl;
        chrome.append(icon2);
      }
      const name = document2.createElement("span");
      name.textContent = verified.displayName;
      chrome.append(name);
      return { ok: true, value: chrome };
    }
    #resolveTheme(surface) {
      if (this.#themeAdapter === void 0)
        return { ok: true, value: {} };
      try {
        const result = this.#themeAdapter(Object.freeze({
          catalogId: surface.catalogId,
          theme: surface.theme === void 0 ? void 0 : structuredClone(surface.theme)
        }));
        if (result === null || typeof result !== "object" || result.customProperties === null || typeof result.customProperties !== "object" || Array.isArray(result.customProperties))
          return { ok: false, error: { code: "THEME_ADAPTER_FAILED" } };
        const properties = {};
        for (const [name, value] of Object.entries(result.customProperties)) {
          if (!/^--[A-Za-z_][A-Za-z0-9_-]*$/.test(name) || typeof value !== "string") {
            return { ok: false, error: { code: "THEME_ADAPTER_FAILED" } };
          }
          properties[name] = value;
        }
        return { ok: true, value: properties };
      } catch {
        return { ok: false, error: { code: "THEME_ADAPTER_FAILED" } };
      }
    }
    #renderTree(surface, document2, generation, isCurrent, requestRefresh, localState, renderedIdentities, controlMetadata, controls) {
      const checks = /* @__PURE__ */ new Map();
      for (const snapshot of surface.checks.components) {
        checks.set(identityKey(snapshot.sourceComponentId, snapshot.scopePath), snapshot);
      }
      return this.#renderInstance(surface.surfaceId, surface.catalogId, surface.tree.root, checks, document2, generation, isCurrent, requestRefresh, localState, renderedIdentities, controlMetadata, controls);
    }
    #renderInstance(surfaceId, catalogId, instance, checks, document2, generation, isCurrent, requestRefresh, localState, renderedIdentities, controlMetadata, controls) {
      const instanceIdentity = identityKey(instance.sourceComponentId, instance.scopePath);
      renderedIdentities.add(instanceIdentity);
      const relationships = [];
      for (const relationship of instance.relationships) {
        if (relationship.kind === "single") {
          if (relationship.child === void 0) {
            relationships.push({
              kind: "single",
              property: relationship.property,
              location: relationship.location.map((segment) => ({ ...segment }))
            });
            continue;
          }
          const child = this.#renderInstance(surfaceId, catalogId, relationship.child, checks, document2, generation, isCurrent, requestRefresh, localState, renderedIdentities, controlMetadata, controls);
          if (!child.ok)
            return child;
          relationships.push({
            kind: "single",
            property: relationship.property,
            location: relationship.location.map((segment) => ({ ...segment })),
            child: child.value,
            childComponent: relationship.child.component,
            childProperties: cloneHydratedProperties(relationship.child.properties)
          });
          continue;
        }
        const children2 = [];
        const childComponents = [];
        const childProperties = [];
        for (const childInstance of relationship.children) {
          const child = this.#renderInstance(surfaceId, catalogId, childInstance, checks, document2, generation, isCurrent, requestRefresh, localState, renderedIdentities, controlMetadata, controls);
          if (!child.ok)
            return child;
          children2.push(child.value);
          childComponents.push(childInstance.component);
          childProperties.push(cloneHydratedProperties(childInstance.properties));
        }
        relationships.push({
          kind: relationship.kind,
          property: relationship.property,
          location: relationship.location.map((segment) => ({ ...segment })),
          children: children2,
          childComponents,
          childProperties
        });
      }
      const renderer = this.#renderers.get(catalogId, instance.component);
      const metadata = { catalogId, component: instance.component, sourceComponentId: instance.sourceComponentId, scopePath: instance.scopePath };
      if (renderer === void 0)
        return { ok: false, error: { code: "RENDERER_NOT_FOUND", ...metadata } };
      const renderedState = cloneStateEntries(localState.get(instanceIdentity));
      const interactions = {
        writeInput: (property, value) => {
          if (!isCurrent())
            return { ok: false, error: { code: "STALE_RENDER_INTERACTION" } };
          return this.#runtime.writeInput({ surfaceId, sourceComponentId: instance.sourceComponentId, scopePath: instance.scopePath, property, value });
        },
        getLocalState: (key3, fallback2) => cloneJsonValue2(renderedState.get(key3) ?? fallback2),
        setLocalState: (key3, value) => {
          if (!isCurrent())
            return { ok: false, error: { code: "STALE_RENDER_INTERACTION" } };
          if (!isJsonValue3(value))
            return { ok: false, error: { code: "INVALID_LOCAL_STATE_VALUE" } };
          let state = localState.get(instanceIdentity);
          if (state === void 0) {
            state = /* @__PURE__ */ new Map();
            localState.set(instanceIdentity, state);
          }
          state.set(key3, cloneJsonValue2(value));
          requestRefresh();
          return { ok: true };
        },
        registerControl: (element2, localKey) => {
          const identity = controlIdentityKey(instance.sourceComponentId, instance.scopePath, localKey);
          controlMetadata.set(element2, identity);
          controls.set(identity, element2);
        },
        dispatchAction: (actionProperty) => {
          if (!isCurrent())
            return { ok: false, error: { code: "STALE_RENDER_INTERACTION" } };
          const result = this.#runtime.dispatchAction({ surfaceId, sourceComponentId: instance.sourceComponentId, scopePath: instance.scopePath, actionProperty });
          if (result.ok && result.value.kind === "serverEvent" && this.#onServerEvent !== void 0) {
            try {
              this.#onServerEvent(structuredClone({ message: result.value.message, ...result.value.metadata === void 0 ? {} : { metadata: result.value.metadata } }));
            } catch {
              return { ok: false, error: { code: "SERVER_EVENT_HANDOFF_FAILED" } };
            }
          }
          return result;
        }
      };
      let node;
      try {
        node = renderer({ document: document2, surfaceId, catalogId, instance, properties: Object.freeze({ ...instance.properties }), relationships: Object.freeze(relationships), checks: checks.get(instanceIdentity), interactions });
      } catch {
        return { ok: false, error: { code: "RENDERER_EXECUTION_FAILED", ...metadata } };
      }
      if (!isNode(node, document2))
        return { ok: false, error: { code: "INVALID_RENDERER_RESULT", ...metadata } };
      return { ok: true, value: node };
    }
  };
  function applyThemeProperties(container, applied, next) {
    for (const name of applied)
      if (!(name in next))
        container.style.removeProperty(name);
    for (const [name, value] of Object.entries(next))
      container.style.setProperty(name, value);
    applied.clear();
    for (const name of Object.keys(next))
      applied.add(name);
  }
  function cloneHydratedProperties(properties) {
    return structuredClone(properties);
  }
  function cloneStateEntries(state) {
    const clone = /* @__PURE__ */ new Map();
    if (state !== void 0)
      for (const [key3, value] of state)
        clone.set(key3, cloneJsonValue2(value));
    return clone;
  }
  function cloneJsonValue2(value) {
    return structuredClone(value);
  }
  function isJsonValue3(value, seen = /* @__PURE__ */ new Set()) {
    if (value === null || typeof value === "string" || typeof value === "boolean")
      return true;
    if (typeof value === "number")
      return Number.isFinite(value);
    if (typeof value !== "object" || seen.has(value))
      return false;
    seen.add(value);
    let valid;
    if (Array.isArray(value))
      valid = value.every((entry) => isJsonValue3(entry, seen));
    else {
      const prototype = Object.getPrototypeOf(value);
      valid = (prototype === Object.prototype || prototype === null) && Object.values(value).every((entry) => isJsonValue3(entry, seen));
    }
    seen.delete(value);
    return valid;
  }
  function isNode(value, document2) {
    const NodeConstructor = document2.defaultView?.Node;
    if (NodeConstructor !== void 0)
      return value instanceof NodeConstructor;
    if (typeof value !== "object" && typeof value !== "function" || value === null)
      return false;
    const probe = document2.createDocumentFragment();
    return Object.getPrototypeOf(probe).isPrototypeOf(value);
  }
  function captureFocus(container, document2, metadata) {
    const active = document2.activeElement;
    if (active === null || !container.contains(active))
      return void 0;
    const identity = metadata.get(active);
    if (identity === void 0)
      return void 0;
    const snapshot = { identity };
    try {
      const control = active;
      if (typeof control.selectionStart === "number" && typeof control.selectionEnd === "number") {
        snapshot.start = control.selectionStart;
        snapshot.end = control.selectionEnd;
        if (control.selectionDirection !== null)
          snapshot.direction = control.selectionDirection;
      }
    } catch {
    }
    return snapshot;
  }
  function restoreFocus(snapshot, controls) {
    if (snapshot === void 0)
      return;
    const replacement = controls.get(snapshot.identity);
    if (replacement === void 0 || !("focus" in replacement))
      return;
    const focusable = replacement;
    try {
      focusable.focus({ preventScroll: true });
    } catch {
      return;
    }
    if (snapshot.start === void 0 || snapshot.end === void 0)
      return;
    try {
      replacement.setSelectionRange(snapshot.start, snapshot.end, snapshot.direction);
    } catch {
    }
  }
  function cloneResult(result) {
    return result.ok ? { ok: true, value: { ...result.value } } : structuredClone(result);
  }

  // ../chat-marketplace-partners-v2/node_modules/@cylayo/weaver-web/dist/basic-web-runtime/createBasicWebRuntime.js
  function createBasicWebRuntime(config = {}) {
    const catalogId = A2UI_V091_BASIC_CATALOG_ID;
    const runtimeCreated = createWeaverRuntime({
      ...config.runtime,
      catalogs: [createBasicCatalogV091Registration(), ...config.additionalCatalogs ?? []]
    });
    if (!runtimeCreated.ok)
      return runtimeCreated;
    const basic = config.basic;
    const registrations = [
      ...createBasicCatalogRendererRegistrations({
        catalogId,
        ...basic?.resourcePolicy === void 0 ? {} : { resourcePolicy: basic.resourcePolicy },
        ...basic?.iconResolver === void 0 ? {} : { iconResolver: basic.iconResolver },
        ...basic?.regexMatcher === void 0 ? {} : { regexMatcher: basic.regexMatcher },
        ...basic?.dateTimeInputLocalValueResolver === void 0 ? {} : { dateTimeInputLocalValueResolver: basic.dateTimeInputLocalValueResolver }
      }),
      ...config.additionalRenderers ?? []
    ];
    let renderers;
    try {
      renderers = new RendererRegistry(registrations);
    } catch (error2) {
      if (error2 instanceof RendererRegistryConfigurationError) {
        return { ok: false, error: { code: "RENDERER_CONFIGURATION_FAILED", rendererError: error2 } };
      }
      throw error2;
    }
    const surface = new WebSurfaceRenderer({
      runtime: runtimeCreated.value,
      renderers,
      themeAdapter: createBasicCatalogThemeAdapter({ catalogId }),
      ...config.rendering?.attributionProvider === void 0 ? {} : { attributionProvider: config.rendering.attributionProvider },
      ...config.rendering?.onServerEvent === void 0 ? {} : { onServerEvent: config.rendering.onServerEvent }
    });
    const runtime = runtimeCreated.value;
    const facade = {
      catalogId,
      runtime,
      mount: (options) => surface.mount(options)
    };
    return { ok: true, value: facade };
  }

  // packages/surface-kit/src/json.ts
  function isJsonObject(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
  function isJsonValue4(value) {
    if (value === null || typeof value === "string" || typeof value === "boolean") return true;
    if (typeof value === "number") return Number.isFinite(value);
    if (Array.isArray(value)) return value.every(isJsonValue4);
    if (typeof value === "object") {
      const proto = Object.getPrototypeOf(value);
      if (proto !== Object.prototype && proto !== null) return false;
      return Object.values(value).every(isJsonValue4);
    }
    return false;
  }
  function cloneJson2(value) {
    if (Array.isArray(value)) return value.map((item) => cloneJson2(item));
    if (isJsonObject(value)) {
      const copy = {};
      for (const [key3, item] of Object.entries(value)) copy[key3] = cloneJson2(item);
      return copy;
    }
    return value;
  }
  function deepFreeze2(value) {
    if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
      Object.freeze(value);
      for (const item of Object.values(value)) deepFreeze2(item);
    }
    return value;
  }

  // packages/surface-kit/src/define.ts
  var SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
  var MANIFEST_ID = /^urn:chat-marketplace:[a-z][a-z0-9-]*\/[a-z][a-z0-9-]*\/v[1-9][0-9]*$/;
  var PASCAL_CASE = /^[A-Z][A-Za-z0-9]*$/;
  var COMMON_TYPES_REF = /^common_types\.json#\/\$defs\/[A-Za-z][A-Za-z0-9]*$/;
  var LOCAL_REF = /^#\/\$defs\/[A-Za-z][A-Za-z0-9]*$/;
  var STRUCTURAL_PROPERTIES = /* @__PURE__ */ new Set(["component", "id"]);
  function collectRefs(value, found) {
    if (Array.isArray(value)) {
      for (const item of value) collectRefs(item, found);
    } else if (isJsonObject(value)) {
      for (const [key3, item] of Object.entries(value)) {
        if (key3 === "$ref" && typeof item === "string") found.push(item);
        else collectRefs(item, found);
      }
    }
  }
  function stringArray(value) {
    return Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];
  }
  function defineSurfaceComponent(input) {
    const { name, version, schema } = input;
    if (!PASCAL_CASE.test(name)) throw new Error(`Surface Component name must be PascalCase: ${name}`);
    if (!SEMVER.test(version)) throw new Error(`Surface Component ${name}: version must be <major>.<minor>.<patch>, got ${version}`);
    if (schema["additionalProperties"] !== false) {
      throw new Error(`Surface Component ${name}: schema must set additionalProperties to false (ADR 0073)`);
    }
    const properties = schema["properties"];
    if (!isJsonObject(properties) || !isJsonObject(properties["component"])) {
      throw new Error(`Surface Component ${name}: schema must declare a component property`);
    }
    if (!isJsonObject(properties["id"])) throw new Error(`Surface Component ${name}: schema must declare an id property`);
    const refs = [];
    collectRefs(schema, refs);
    for (const ref of refs) {
      if (!COMMON_TYPES_REF.test(ref) && !LOCAL_REF.test(ref)) {
        throw new Error(`Surface Component ${name}: $ref ${ref} is outside common_types.json#/$defs and local #/$defs`);
      }
    }
    for (const fixture of [...input.fixtures.valid, ...input.fixtures.invalid]) {
      if (!isJsonValue4(fixture)) throw new Error(`Surface Component ${name}: every fixture must be valid JSON`);
    }
    const required2 = new Set(stringArray(schema["required"]));
    const slots = Object.keys(properties).filter((key3) => !required2.has(key3) && !STRUCTURAL_PROPERTIES.has(key3));
    return deepFreeze2({
      ...input,
      schema: cloneJson2(schema),
      fixtures: { valid: [...input.fixtures.valid], invalid: [...input.fixtures.invalid] },
      slots,
      major: Number(version.split(".")[0])
    });
  }
  function defineCatalogueManifest(input) {
    if (!MANIFEST_ID.test(input.id)) throw new Error(`Catalogue manifest id is malformed: ${input.id}`);
    for (const [alias, entry] of Object.entries(input.components)) {
      if (!PASCAL_CASE.test(alias)) throw new Error(`Alias must be PascalCase: ${alias}`);
      if (alias === "Surface" || alias.toLowerCase().startsWith("a2ui")) {
        throw new Error(`Alias ${alias} is reserved by A2UI`);
      }
      if (entry.major !== entry.component.major) {
        throw new Error(`Alias ${alias}: pinned major ${entry.major} differs from component ${entry.component.name} major ${entry.component.major}`);
      }
      for (const slot of Object.keys(entry.slots ?? {})) {
        if (!entry.component.slots.includes(slot)) {
          throw new Error(`Alias ${alias}: ${slot} is not an optional property of ${entry.component.name}`);
        }
      }
    }
    if (new Set(input.actions).size !== input.actions.length) throw new Error("Catalogue manifest actions contain a duplicate");
    const components = {};
    for (const [alias, entry] of Object.entries(input.components)) {
      components[alias] = Object.freeze({
        ...entry,
        ...entry.slots === void 0 ? {} : { slots: Object.freeze({ ...entry.slots }) }
      });
    }
    return Object.freeze({ ...input, components: Object.freeze(components), actions: Object.freeze([...input.actions]) });
  }

  // packages/surface-kit/src/compose.ts
  var COMMON_TYPES_PREFIX = "common_types.json#/$defs/";
  var LOCAL_PREFIX = "#/$defs/";
  function objectAt(value, label) {
    if (!isJsonObject(value)) throw new Error(`Base catalogue schema has no ${label}`);
    return value;
  }
  function commonTypeNames(root) {
    const defs = isJsonObject(root["$defs"]) ? root["$defs"] : void 0;
    const commonTypes = defs === void 0 ? void 0 : defs["commonTypes"];
    const commonDefs = isJsonObject(commonTypes) ? commonTypes["$defs"] : void 0;
    return new Set(isJsonObject(commonDefs) ? Object.keys(commonDefs) : []);
  }
  function composeCatalogueSchema(manifest, baseSchema) {
    const schema = cloneJson2(baseSchema);
    schema["$id"] = manifest.id;
    schema["catalogId"] = manifest.id;
    const aliases = Object.entries(manifest.components);
    if (aliases.length === 0) return { manifest, schema, components: [] };
    const components = objectAt(schema["components"], "components");
    const rootDefs = objectAt(schema["$defs"], "$defs");
    const known = commonTypeNames(schema);
    const anyComponent = objectAt(rootDefs["anyComponent"], "$defs.anyComponent");
    const union = anyComponent["oneOf"];
    if (!Array.isArray(union)) throw new Error("Base catalogue schema has no $defs.anyComponent.oneOf");
    const unionRefs = [...union];
    const composed = [];
    for (const [alias, entry] of aliases) {
      if (alias in components) throw new Error(`Alias ${alias} collides with a component in the base catalogue`);
      const piece = cloneJson2(entry.component.schema);
      const properties = { ...objectAt(piece["properties"], "component properties") };
      properties["component"] = { const: alias };
      let required2 = Array.isArray(piece["required"]) ? [...piece["required"]] : [];
      for (const [slot, choice] of Object.entries(entry.slots ?? {})) {
        if (choice === "absent") {
          delete properties[slot];
          required2 = required2.filter((name) => name !== slot);
        } else if (choice === "required" && !required2.includes(slot)) {
          required2.push(slot);
        }
      }
      piece["properties"] = properties;
      piece["required"] = required2;
      const ownDefs = piece["$defs"];
      delete piece["$defs"];
      if (isJsonObject(ownDefs)) {
        for (const [name, def] of Object.entries(ownDefs)) {
          const existing = rootDefs[name];
          if (existing !== void 0 && JSON.stringify(existing) !== JSON.stringify(def)) {
            throw new Error(`Alias ${alias}: $defs.${name} clashes with a different definition already in the catalogue`);
          }
          rootDefs[name] = cloneJson2(def);
        }
      }
      const refs = [];
      collectRefs(piece, refs);
      for (const ref of refs) {
        const missing = ref.startsWith(COMMON_TYPES_PREFIX) ? !known.has(ref.slice(COMMON_TYPES_PREFIX.length)) : ref.startsWith(LOCAL_PREFIX) ? rootDefs[ref.slice(LOCAL_PREFIX.length)] === void 0 : true;
        if (missing) throw new Error(`Alias ${alias}: $ref ${ref} does not resolve in the composed catalogue`);
      }
      components[alias] = piece;
      unionRefs.push({ $ref: `#/components/${alias}` });
      composed.push({ alias, definition: entry.component });
    }
    anyComponent["oneOf"] = unionRefs;
    return { manifest, schema, components: composed };
  }
  function catalogueIds(composed) {
    const ids = composed.map((catalogue) => catalogue.manifest.id);
    const duplicate = ids.find((id, index) => ids.indexOf(id) !== index);
    if (duplicate !== void 0) throw new Error(`Duplicate catalogue id: ${duplicate}`);
    return ids;
  }

  // apps/web-agent/src/catalogues/weaver-catalogues.ts
  function asWeaverSchema(schema) {
    return schema;
  }
  function catalogRegistrationFor(composed) {
    return { catalogId: composed.manifest.id, schema: asWeaverSchema(composed.schema) };
  }
  function composeWeaverCatalogue(manifest) {
    const basic = createBasicCatalogV091Registration();
    const composed = composeCatalogueSchema(manifest, basic.schema);
    return { composed, registration: catalogRegistrationFor(composed) };
  }

  // apps/web/src/ui-kit.ts
  function escapeHtml(value) {
    return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  }
  function formatWatDateTime(iso) {
    const date2 = new Date(iso);
    if (!Number.isFinite(date2.getTime())) return "time unavailable";
    const parts = new Intl.DateTimeFormat("en-NG", {
      timeZone: "Africa/Lagos",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true
    }).formatToParts(date2);
    const value = (type) => parts.find((part) => part.type === type)?.value ?? "";
    const dateText = `${value("day")} ${value("month")} ${value("year")}`;
    const timeText = `${value("hour")}:${value("minute")} ${value("dayPeriod")}`;
    return `${timeText} WAT, ${dateText}`;
  }
  function formatMoney(kobo) {
    const sign = kobo < 0 ? "-" : "";
    const absoluteKobo = Math.abs(kobo);
    const wholeNaira = Math.floor(absoluteKobo / 100);
    const remainderKobo = absoluteKobo % 100;
    const digits = String(wholeNaira);
    const firstGroupLength = digits.length % 3 || 3;
    const grouped = [digits.slice(0, firstGroupLength), ...digits.slice(firstGroupLength).match(/.{3}/g) ?? []].join(",");
    const fraction = remainderKobo === 0 ? "" : `.${String(remainderKobo).padStart(2, "0")}`;
    return `${sign}\u20A6${grouped}${fraction}`;
  }
  var ICON_PATHS = {
    "arrow-left": '<path d="M19 12H5M11 18l-6-6 6-6"/>',
    "arrow-right": '<path d="M5 12h14M13 18l6-6M13 6l6 6"/>',
    "arrow-up": '<path d="M12 19V5M6 11l6-6 6 6"/>',
    alert: '<path d="M12 3.5 2.5 20h19Z"/><path d="M12 10v4.5M12 17.2v.1"/>',
    bank: '<path d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11M8 14v3M12 14v3M16 14v3"/>',
    bath: '<path d="M4 12h16a1 1 0 0 1 1 1v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5v-2a1 1 0 0 1 1-1zM6 12V5a2 2 0 0 1 2-2h1M7 20l-1 2M17 20l1 2"/>',
    bed: '<path d="M3 7v11M21 18v-6a3 3 0 0 0-3-3h-8v6M3 15h18"/><circle cx="6.5" cy="11.5" r="1.5"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    card: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6.5 15h4"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    "chevron-right": '<path d="M9 6l6 6-6 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    doc: '<path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2zM9 13h6M9 17h6"/>',
    grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 1 1 3.7 2.4c-.8.4-1.2 1-1.2 1.8M12 17v.01"/>',
    home: '<path d="M3.5 11 12 4l8.5 7M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8v.1"/>',
    inbox: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5.5 5h13L21 13v6H3v-6Z"/>',
    "message-plus": '<path d="M8 9h8M8 13h5M12 21l-3-3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v6M16 19h6M19 16v6"/>',
    photo: '<path d="M15 8h.01"/><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 16l5-5c.9-.9 2.1-.9 3 0l5 5M14 14l1-1c.9-.9 2.1-.9 3 0l3 3"/>',
    pin: '<path d="M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>',
    person: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20.5c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    "stays-mark": '<path d="M4 19.5V11c0-4 3.6-7 8-7s8 3 8 7v8.5"/><path d="M9.5 19.5v-4a2.5 2.5 0 0 1 5 0v4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    upload: '<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2M7 9l5-5 5 5M12 4v12"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.5 3.2-5.5 6.5-5.5s5.9 2 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.5 3.5 5.2"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>'
  };
  var ICON_NAMES = Object.freeze(Object.keys(ICON_PATHS));
  function icon(name) {
    return `<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICON_PATHS[name]}</svg>`;
  }
  function statusBadge(label, tone) {
    return `<span class="ui-status ui-status--${tone}">${escapeHtml(label)}</span>`;
  }

  // apps/web-agent/src/discovery-actions.ts
  var VIEW_UNIT_EVENT = "shortlet.discovery.view-unit";
  var SEE_ALL_DISCOVERY_EVENT = "shortlet.discovery.see-all";
  var COMPARE_UNIT_EVENT = "shortlet.discovery.compare";
  var COMPARE_BACK_EVENT = "shortlet.discovery.compare.back-to-results";

  // apps/web-agent/src/unit-detail-actions.ts
  var REQUEST_TO_BOOK_EVENT = "shortlet.unit-detail.request-to-book";
  var BACK_TO_RESULTS_EVENT = "shortlet.unit-detail.back-to-results";

  // apps/web-agent/src/request-draft-actions.ts
  var REQUEST_DRAFT_REVIEW_EVENT = "shortlet.request-draft.review";
  var REQUEST_DRAFT_SUBMIT_EVENT = "shortlet.request-draft.submit";

  // apps/web-agent/src/draft-replacement-actions.ts
  var DRAFT_REPLACEMENT_ACCEPT_EVENT = "shortlet.request-draft.replacement.accept";
  var DRAFT_REPLACEMENT_KEEP_EVENT = "shortlet.request-draft.replacement.keep";

  // apps/web-agent/src/booking-contract-actions.ts
  var NOTICE_OPEN_EVENT = "shortlet.assistant.open-notice";
  var EXTENSION_OPEN_EVENT = "shortlet.assistant.open-extension";

  // apps/web/src/bank-transfer-events.ts
  var BANK_TRANSFER_INITIALIZE_EVENT = "shortlet.bank-transfer.initialize";

  // apps/web/src/card-payment-events.ts
  var CARD_PAYMENT_INITIALIZE_CHECKOUT_EVENT = "shortlet.card-payment.initialize-checkout";
  var CARD_PAYMENT_VERIFY_RETURN_EVENT = "shortlet.card-payment.verify-return";

  // apps/web/src/conditional-offer-events.ts
  var CONDITIONAL_OFFER_ACCEPT_EVENT = "shortlet.conditional-offer.accept";

  // apps/web-agent/src/shortlet-catalogs.ts
  var SHORTLET_CATALOG_NAMESPACE = "urn:chat-marketplace:shortlet";
  var SHORTLET_DISCOVERY_CATALOG_ID = `${SHORTLET_CATALOG_NAMESPACE}/discovery/v1`;
  var SHORTLET_BOOKING_CATALOG_ID = `${SHORTLET_CATALOG_NAMESPACE}/booking/v1`;
  var UNIT_DETAIL_COMPONENT = "UnitDetail";
  var UNIT_GALLERY_COMPONENT = "UnitGallery";
  var UNIT_DETAIL_SHEET_COMPONENT = "UnitDetailSheet";
  var UNIT_ACTION_BAR_COMPONENT = "UnitActionBar";
  var STAY_CARD_COMPONENT = "StayCard";
  var STAY_RESULTS_COMPONENT = "StayResults";
  var STAY_COMPARISON_COMPONENT = "StayComparison";
  var STAY_TICKET_COMPONENT = "StayTicket";
  var PRICE_BREAKDOWN_COMPONENT = "PriceBreakdown";
  var COMPONENT_ID = { $ref: "common_types.json#/$defs/ComponentId" };
  var CHILD_LIST = { $ref: "common_types.json#/$defs/ChildList" };
  var TEXT = { type: "string", minLength: 1 };
  function componentSchema(component, properties, required2) {
    return {
      type: "object",
      properties: {
        id: { type: "string" },
        accessibility: { $ref: "common_types.json#/$defs/AccessibilityAttributes" },
        weight: { type: "number" },
        component: { const: component },
        ...properties
      },
      required: ["id", "component", ...required2],
      additionalProperties: false
    };
  }
  var TILE = {
    type: "object",
    properties: { icon: { enum: ["bed", "bath", "users"] }, text: TEXT },
    required: ["icon", "text"],
    additionalProperties: false
  };
  var UNIT_BREAKDOWN = {
    type: "object",
    properties: { total: TEXT, totalLabel: TEXT, deposit: TEXT },
    required: ["total", "totalLabel"],
    additionalProperties: false
  };
  var RESULT_ROW = {
    type: "object",
    properties: { unitId: TEXT, title: TEXT, total: TEXT, totalLabel: TEXT, photoUrl: TEXT },
    required: ["unitId", "title", "total", "totalLabel"],
    additionalProperties: false
  };
  var COMPARE_CELL = {
    type: "object",
    properties: { value: { type: "string" }, unit: TEXT },
    required: ["value"],
    additionalProperties: false
  };
  var COMPARE_ROW = {
    type: "object",
    properties: { key: TEXT, cells: { type: "array", items: COMPARE_CELL, minItems: 1 } },
    required: ["key", "cells"],
    additionalProperties: false
  };
  var PHOTO = {
    type: "object",
    properties: { url: TEXT, alt: TEXT },
    required: ["url", "alt"],
    additionalProperties: false
  };
  var TICKET_DATE = {
    type: "object",
    properties: { day: TEXT, date: TEXT, datetime: TEXT },
    required: ["day", "date"],
    additionalProperties: false
  };
  function ticketDateText(date2) {
    return [`${date2.day} ${date2.date}`, date2.datetime].filter((part) => part !== void 0).join(" ");
  }
  function shortletComponent(name, required2, properties, html, text2, fixtures) {
    return defineSurfaceComponent({
      name,
      version: "1.0.0",
      tier: 3,
      schema: componentSchema(name, properties, required2),
      html,
      text: text2,
      fixtures
    });
  }
  var UNIT_DETAIL = shortletComponent(
    UNIT_DETAIL_COMPONENT,
    ["gallery", "sheet", "amenities", "supporting", "actionBar"],
    { gallery: COMPONENT_ID, sheet: COMPONENT_ID, amenities: CHILD_LIST, supporting: CHILD_LIST, actionBar: COMPONENT_ID },
    () => `<div class="unit-detail-root"></div>`,
    () => "",
    {
      valid: [
        { id: "unit-detail", component: "UnitDetail", gallery: "gallery", sheet: "sheet", amenities: ["a1"], supporting: [], actionBar: "action-bar" }
      ],
      invalid: [
        { id: "unit-detail", component: "UnitDetail", gallery: "gallery", sheet: "sheet", amenities: ["a1"], supporting: [], actionBar: "action-bar", extra: 1 },
        { id: "unit-detail", component: "UnitDetail", gallery: "gallery", sheet: "sheet", amenities: [], supporting: [], actionBar: "action-bar" }
      ]
    }
  );
  var UNIT_GALLERY = shortletComponent(
    UNIT_GALLERY_COMPONENT,
    ["title", "photos"],
    { title: TEXT, photos: { type: "array", items: PHOTO } },
    (props) => `<div class="unit-gallery" role="group">${props.photos.map((photo) => `<img src="${escapeHtml(photo.url)}" alt="${escapeHtml(photo.alt)}">`).join("")}</div>`,
    (props) => [props.title, ...props.photos.map((photo) => photo.alt)].join("\n"),
    {
      valid: [
        { id: "gallery", component: "UnitGallery", title: "Photos", photos: [{ url: "https://example.test/a.jpg", alt: "Living room" }] }
      ],
      invalid: [
        { id: "gallery", component: "UnitGallery", title: "Photos", photos: [{ url: "https://example.test/a.jpg", alt: "Living room" }], extra: 1 },
        { id: "gallery", component: "UnitGallery", title: "Photos", photos: [] }
      ]
    }
  );
  var UNIT_DETAIL_SHEET = shortletComponent(
    UNIT_DETAIL_SHEET_COMPONENT,
    ["where", "title", "tiles"],
    { where: TEXT, title: TEXT, demo: { type: "boolean" }, tiles: { type: "array", items: TILE, minItems: 1 }, breakdown: UNIT_BREAKDOWN, extended: { type: "array", items: TEXT }, about: TEXT },
    (props) => `<section class="unit-detail-sheet"><p class="unit-detail-location">${escapeHtml(props.where)}</p><h2 class="unit-detail-title">${escapeHtml(props.title)}</h2><ul class="ui-tiles">${props.tiles.map((tile) => `<li class="ui-tiles__tile">${escapeHtml(tile.text)}</li>`).join("")}</ul>${props.breakdown === void 0 ? "" : `<p class="ui-money-total">${escapeHtml(props.breakdown.total)}</p>`}${(props.extended ?? []).map((entry) => `<p class="ui-money-metadata">${escapeHtml(entry)}</p>`).join("")}${props.about === void 0 ? "" : `<p class="unit-detail-description">${escapeHtml(props.about)}</p>`}</section>`,
    (props) => [
      props.where,
      props.title,
      ...props.tiles.map((tile) => tile.text),
      props.breakdown === void 0 ? void 0 : [props.breakdown.total, props.breakdown.totalLabel, props.breakdown.deposit].filter((part) => part !== void 0).join(" "),
      ...props.extended ?? [],
      props.about
    ].filter((part) => part !== void 0 && part !== "").join("\n"),
    {
      valid: [
        { id: "sheet", component: "UnitDetailSheet", where: "Ikoyi, Lagos", title: "Sunny flat", tiles: [{ icon: "bed", text: "2 bedrooms" }] },
        { id: "sheet-full", component: "UnitDetailSheet", where: "Ikoyi, Lagos", title: "Sunny flat", demo: true, tiles: [{ icon: "bed", text: "2 bedrooms" }], breakdown: { total: "NGN 80,000", totalLabel: "total", deposit: "NGN 40,000" }, extended: ["Utilities included"], about: "A bright flat." }
      ],
      invalid: [
        { id: "sheet", component: "UnitDetailSheet", where: "Ikoyi, Lagos", title: "Sunny flat", tiles: [{ icon: "bed", text: "2 bedrooms" }], extra: 1 },
        { id: "sheet", component: "UnitDetailSheet", where: "Ikoyi, Lagos", title: "Sunny flat", tiles: [] }
      ]
    }
  );
  var UNIT_ACTION_BAR = shortletComponent(
    UNIT_ACTION_BAR_COMPONENT,
    ["child"],
    { total: TEXT, totalLabel: TEXT, child: COMPONENT_ID },
    (props) => `<div class="ui-action-bar unit-action-bar"><p class="ui-action-bar__sum">${escapeHtml(props.total ?? "")} ${escapeHtml(props.totalLabel ?? "")}</p></div>`,
    (props) => [props.total, props.totalLabel].filter((part) => part !== void 0).join(" "),
    {
      valid: [
        { id: "action-bar", component: "UnitActionBar", total: "NGN 80,000", totalLabel: "total", child: "actions" }
      ],
      invalid: [
        { id: "action-bar", component: "UnitActionBar", total: "NGN 80,000", totalLabel: "total", child: "actions", extra: 1 },
        { id: "action-bar", component: "UnitActionBar", child: "actions", total: 8e4 }
      ]
    }
  );
  var STAY_CARD = shortletComponent(
    STAY_CARD_COMPONENT,
    ["unitId", "title", "where", "facts", "total", "totalLabel"],
    {
      unitId: TEXT,
      title: TEXT,
      where: TEXT,
      demo: { type: "boolean" },
      facts: { type: "array", items: TILE, minItems: 1 },
      total: TEXT,
      totalLabel: TEXT,
      deposit: TEXT,
      photoUrl: TEXT,
      photoCount: { type: "integer", minimum: 0 },
      view: COMPONENT_ID,
      compare: COMPONENT_ID,
      fit: COMPONENT_ID,
      notes: CHILD_LIST
    },
    (props) => `<article class="stay-card ui-stay-card"><h2 class="ui-stay-card__title">${escapeHtml(props.title)}</h2><p>${escapeHtml(props.where)}</p><p class="ui-stay-card__price">${escapeHtml(props.total)} ${escapeHtml(props.totalLabel)}</p></article>`,
    (props) => [props.title, props.where, ...props.facts.map((fact) => fact.text), props.total, props.totalLabel, props.deposit].filter((part) => part !== void 0).join("\n"),
    {
      valid: [
        { id: "stay-card", component: "StayCard", unitId: "unit-1", title: "Sunny flat", where: "Ikoyi, Lagos", facts: [{ icon: "bed", text: "2 bedrooms" }], total: "NGN 80,000", totalLabel: "total", view: "view", compare: "compare", fit: "fit", notes: [] }
      ],
      invalid: [
        { id: "stay-card", component: "StayCard", unitId: "unit-1", title: "Sunny flat", where: "Ikoyi, Lagos", facts: [{ icon: "bed", text: "2 bedrooms" }], total: "NGN 80,000", totalLabel: "total", view: "view", compare: "compare", fit: "fit", notes: [], extra: 1 },
        { id: "stay-card", component: "StayCard", unitId: "unit-1", title: "Sunny flat", where: "Ikoyi, Lagos", facts: [], total: "NGN 80,000", totalLabel: "total", view: "view", compare: "compare", fit: "fit", notes: [] }
      ]
    }
  );
  var STAY_RESULTS = shortletComponent(
    STAY_RESULTS_COMPONENT,
    ["rows", "cards"],
    { rows: { type: "array", items: RESULT_ROW, minItems: 1 }, cards: CHILD_LIST },
    (props) => `<div class="stay-results"><div class="ui-result-rows">${props.rows.map((row) => `<a class="ui-result-row" href="/stays/${escapeHtml(row.unitId)}"><span class="ui-result-row__body"><span class="ui-result-row__title">${escapeHtml(row.title)}</span><span class="ui-result-row__price">${escapeHtml(row.total)} ${escapeHtml(row.totalLabel)}</span></span></a>`).join("")}</div></div>`,
    (props) => props.rows.map((row) => [row.title, row.total, row.totalLabel].join(" ")).join("\n"),
    {
      valid: [
        { id: "stay-results", component: "StayResults", rows: [{ unitId: "unit-1", title: "Sunny flat", total: "NGN 80,000", totalLabel: "total" }], cards: ["card-1"] }
      ],
      invalid: [
        { id: "stay-results", component: "StayResults", rows: [{ unitId: "unit-1", title: "Sunny flat", total: "NGN 80,000", totalLabel: "total" }], cards: ["card-1"], extra: 1 },
        { id: "stay-results", component: "StayResults", rows: [], cards: ["card-1"] }
      ]
    }
  );
  var STAY_COMPARISON = shortletComponent(
    STAY_COMPARISON_COMPONENT,
    ["heads", "rows"],
    { heads: { type: "array", items: TEXT, minItems: 1 }, rows: { type: "array", items: COMPARE_ROW, minItems: 1 }, actions: CHILD_LIST },
    (props) => `<div class="ui-compare" role="table"><div role="row">${props.heads.map((head) => `<span role="columnheader">${escapeHtml(head)}</span>`).join("")}</div>${props.rows.map((row) => `<div role="row"><span role="rowheader">${escapeHtml(row.key)}</span>${row.cells.map((cell) => `<span role="cell">${escapeHtml(cell.value)}</span>`).join("")}</div>`).join("")}</div>`,
    (props) => [props.heads.join(" "), ...props.rows.map((row) => [row.key, ...row.cells.map((cell) => cell.value)].join(" "))].join("\n"),
    {
      valid: [
        { id: "stay-comparison", component: "StayComparison", heads: ["Stay"], rows: [{ key: "Total", cells: [{ value: "NGN 80,000" }] }], actions: ["view-1"] }
      ],
      invalid: [
        { id: "stay-comparison", component: "StayComparison", heads: ["Stay"], rows: [{ key: "Total", cells: [{ value: "NGN 80,000" }] }], actions: ["view-1"], extra: 1 },
        { id: "stay-comparison", component: "StayComparison", heads: [], rows: [{ key: "Total", cells: [{ value: "NGN 80,000" }] }], actions: ["view-1"] }
      ]
    }
  );
  var STAY_TICKET = shortletComponent(
    STAY_TICKET_COMPONENT,
    ["title", "checkIn", "checkOut", "foot"],
    { title: TEXT, checkIn: TICKET_DATE, checkOut: TICKET_DATE, foot: TEXT },
    (props) => `<section class="ui-ticket"><h2 class="ui-ticket__name">${escapeHtml(props.title)}</h2><div class="ui-ticket__dates">${escapeHtml(ticketDateText(props.checkIn))} \u2192 ${escapeHtml(ticketDateText(props.checkOut))}</div><p class="ui-ticket__foot">${escapeHtml(props.foot)}</p></section>`,
    (props) => [props.title, ticketDateText(props.checkIn), ticketDateText(props.checkOut), props.foot].join("\n"),
    {
      valid: [
        { id: "stay-ticket", component: "StayTicket", title: "Sunny flat", checkIn: { day: "Thu", date: "10 Sept" }, checkOut: { day: "Sun", date: "13 Sept" }, foot: "3 nights" }
      ],
      invalid: [
        { id: "stay-ticket", component: "StayTicket", title: "Sunny flat", checkIn: { day: "Thu", date: "10 Sept" }, checkOut: { day: "Sun", date: "13 Sept" }, foot: "3 nights", extra: 1 },
        { id: "stay-ticket", component: "StayTicket", title: "Sunny flat", checkIn: {}, checkOut: { day: "Sun", date: "13 Sept" }, foot: "3 nights" }
      ]
    }
  );
  var PRICE_BREAKDOWN = shortletComponent(
    PRICE_BREAKDOWN_COMPONENT,
    [],
    { condition: TEXT, total: TEXT, totalLabel: TEXT, deposit: TEXT, depositCollected: { type: "boolean" }, due: TEXT, thisPayment: TEXT, paid: TEXT, next: TEXT },
    (props) => `<div class="ui-price-breakdown">${[props.condition, props.total, props.totalLabel, props.deposit, props.due, props.thisPayment, props.paid, props.next].filter((part) => part !== void 0).map((part) => `<p>${escapeHtml(part)}</p>`).join("")}</div>`,
    (props) => [props.condition, props.total, props.totalLabel, props.deposit, props.due, props.thisPayment, props.paid, props.next].filter((part) => part !== void 0).join("\n"),
    {
      valid: [
        { id: "price-breakdown", component: "PriceBreakdown", total: "NGN 80,000", totalLabel: "total", deposit: "NGN 40,000", due: "NGN 40,000" }
      ],
      invalid: [
        { id: "price-breakdown", component: "PriceBreakdown", total: "NGN 80,000", totalLabel: "total", deposit: "NGN 40,000", due: "NGN 40,000", extra: 1 },
        { id: "price-breakdown", component: "PriceBreakdown", total: 8e4 }
      ]
    }
  );
  var SHORTLET_DISCOVERY_MANIFEST = defineCatalogueManifest({
    id: SHORTLET_DISCOVERY_CATALOG_ID,
    owner: "shortlet",
    base: "basic/v0.9.1",
    components: {
      [UNIT_DETAIL_COMPONENT]: { major: UNIT_DETAIL.major, component: UNIT_DETAIL },
      [UNIT_GALLERY_COMPONENT]: { major: UNIT_GALLERY.major, component: UNIT_GALLERY },
      [UNIT_DETAIL_SHEET_COMPONENT]: { major: UNIT_DETAIL_SHEET.major, component: UNIT_DETAIL_SHEET },
      [UNIT_ACTION_BAR_COMPONENT]: { major: UNIT_ACTION_BAR.major, component: UNIT_ACTION_BAR },
      [STAY_CARD_COMPONENT]: { major: STAY_CARD.major, component: STAY_CARD },
      [STAY_RESULTS_COMPONENT]: { major: STAY_RESULTS.major, component: STAY_RESULTS },
      [STAY_COMPARISON_COMPONENT]: { major: STAY_COMPARISON.major, component: STAY_COMPARISON }
    },
    actions: [VIEW_UNIT_EVENT, SEE_ALL_DISCOVERY_EVENT, COMPARE_UNIT_EVENT, COMPARE_BACK_EVENT, REQUEST_TO_BOOK_EVENT, BACK_TO_RESULTS_EVENT]
  });
  var SHORTLET_BOOKING_MANIFEST = defineCatalogueManifest({
    id: SHORTLET_BOOKING_CATALOG_ID,
    owner: "shortlet",
    base: "basic/v0.9.1",
    components: {
      [STAY_TICKET_COMPONENT]: { major: STAY_TICKET.major, component: STAY_TICKET },
      [PRICE_BREAKDOWN_COMPONENT]: { major: PRICE_BREAKDOWN.major, component: PRICE_BREAKDOWN }
    },
    actions: [
      REQUEST_DRAFT_REVIEW_EVENT,
      REQUEST_DRAFT_SUBMIT_EVENT,
      DRAFT_REPLACEMENT_ACCEPT_EVENT,
      DRAFT_REPLACEMENT_KEEP_EVENT,
      CONDITIONAL_OFFER_ACCEPT_EVENT,
      BANK_TRANSFER_INITIALIZE_EVENT,
      CARD_PAYMENT_INITIALIZE_CHECKOUT_EVENT,
      CARD_PAYMENT_VERIFY_RETURN_EVENT,
      NOTICE_OPEN_EVENT,
      EXTENSION_OPEN_EVENT
    ]
  });
  var DISCOVERY = composeWeaverCatalogue(SHORTLET_DISCOVERY_MANIFEST);
  var BOOKING = composeWeaverCatalogue(SHORTLET_BOOKING_MANIFEST);
  var SHORTLET_DISCOVERY_CATALOG = DISCOVERY.registration;
  var SHORTLET_BOOKING_CATALOG = BOOKING.registration;
  var SHORTLET_COMPOSED_CATALOGUES = [DISCOVERY.composed, BOOKING.composed];

  // apps/local-guest/src/catalogue-renderers.ts
  function carriesExecutableMarkup(content) {
    if (content.querySelector("script, iframe, object, embed") !== null) return true;
    for (const element2 of content.querySelectorAll("*")) {
      for (const attribute of element2.getAttributeNames()) {
        if (attribute.toLowerCase().startsWith("on")) return true;
        if (/^\s*javascript:/i.test(element2.getAttribute(attribute) ?? "")) return true;
      }
    }
    return false;
  }
  function renderAlias(definition, input) {
    const props = input.properties;
    const template = input.document.createElement("template");
    template.innerHTML = definition.html(props);
    if (carriesExecutableMarkup(template.content)) {
      const fallback2 = input.document.createElement("p");
      fallback2.textContent = definition.text(props);
      return fallback2;
    }
    const root = template.content.firstElementChild;
    if (root === null) return input.document.createTextNode(definition.text(props));
    for (const marked of root.querySelectorAll("[data-surface-action]")) {
      const actionProperty = marked.getAttribute("data-surface-action");
      if (actionProperty === null || actionProperty === "") continue;
      marked.addEventListener("click", () => {
        input.interactions.dispatchAction(actionProperty);
      });
    }
    return root;
  }
  function rendererRegistrationsFor(composed, resourcePolicy, hostRenderers = []) {
    const catalogId = composed.manifest.id;
    const trusted = new Map(hostRenderers.filter((renderer) => renderer.catalogId === catalogId).map((renderer) => [renderer.component, renderer.render]));
    return [
      ...createBasicCatalogRendererRegistrations({ catalogId, resourcePolicy }),
      ...composed.components.map(({ alias, definition }) => ({
        catalogId,
        component: alias,
        render: trusted.get(alias) ?? ((input) => renderAlias(definition, input))
      }))
    ];
  }

  // apps/web-agent/src/guest-content.ts
  var GUEST_GLOSSARY = Object.freeze({
    // ADR-0015 and ADR-0016: canonical money labels, never shortened.
    allInStayTotal: "All-In Stay Total",
    refundableSecurityDeposit: "Refundable Security Deposit",
    // ADR-0005: a Booking Request is never presented as a Reservation.
    bookingRequest: "Booking Request",
    reservation: "Reservation",
    conditionalBookingOffer: "Conditional Booking Offer",
    offerReadyHeading: "Your offer is ready",
    // CONTEXT.md defines a Unit as a self-contained apartment or house. Launch
    // inventory is apartments; derive the noun from the Unit type if houses appear.
    unit: "apartment",
    units: "apartments",
    viewUnit: "View apartment",
    requestDraftStatus: "Not sent yet",
    // ADR-0015 revalidation before request submission, stated plainly.
    revalidation: "We re-check price and availability when you send",
    operatorFallback: "the Operator"
  });
  var GUEST_MODE_SUGGESTION = Object.freeze({
    message: (label) => `I can help with that as Concierge \xB7 ${label}. Your stay details are saved.`,
    chip: (label) => `Switch to Concierge \xB7 ${label}`
  });
  var GUEST_REFUSAL_DEFAULT = Object.freeze({
    stale: "These options have changed. Here are the current ones.",
    forbidden: "That action isn't available here. Please use the options shown.",
    invalid: "That action could not be completed here. Please try again from the current screen.",
    unavailable: "Something went wrong. Please try again.",
    busy: "That's still being processed. Please wait a moment and try again."
  });
  var GUEST_REFUSAL = Object.freeze({
    // stale: the guest's view or action no longer matches the server, so the client refreshes.
    STALE_SURFACE: { class: "stale" },
    STALE_ACTION: { class: "stale" },
    EXPIRED_SURFACE: { class: "stale" },
    ARTIFACT_MISMATCH: { class: "stale" },
    INVALID_ARTIFACT: { class: "stale" },
    OFFER_MISMATCH: { class: "stale" },
    QUOTE_CHANGED: { class: "stale" },
    REQUEST_MISMATCH: { class: "stale" },
    // forbidden: the action is not permitted here. ACTION_NOT_AUTHORIZED carries mixed server messages (some internal), so it keeps a
    // message only when it is one of the closed guest-copy constants in `KEPT_ACTION_NOT_AUTHORIZED_COPY` (see guestRefusalFor).
    ACTION_NOT_AUTHORIZED: { class: "forbidden" },
    UNSUPPORTED_ACTION: { class: "forbidden" },
    UNSUPPORTED_EVENT: { class: "forbidden" },
    ACTIVE_TASK: { class: "forbidden" },
    // invalid: the request itself is malformed.
    INVALID_CONTEXT: { class: "invalid" },
    INVALID_EVENT: { class: "invalid" },
    INVALID_INPUT: { class: "invalid" },
    INVALID_CRITERIA: { class: "invalid" },
    INVALID_ROUTE: { class: "invalid" },
    INVALID_THREAD: { class: "invalid" },
    UNKNOWN_TASK: { class: "invalid" },
    // busy: a run is already in flight on this thread.
    THREAD_BUSY: { class: "busy" },
    // unavailable: the platform could not complete the action. These server messages are already closed guest copy, so keep them.
    CONCIERGE_UNAVAILABLE: { class: "unavailable", keepServerMessage: true },
    REQUEST_NOT_SUBMITTED: { class: "unavailable", keepServerMessage: true },
    PAYMENT_NOT_CONFIRMED: { class: "unavailable", keepServerMessage: true },
    CARD_CHECKOUT_FAILED: { class: "unavailable", keepServerMessage: true },
    PAYSTACK_UNAVAILABLE: { class: "unavailable", keepServerMessage: true },
    TURN_CANCELLED: { class: "unavailable", copy: "This request was cancelled." },
    UNKNOWN_DOMAIN: { class: "unavailable", keepServerMessage: true },
    UNKNOWN_THREAD: { class: "unavailable" },
    // A task start or switch the platform could not complete (the task tool returned TASK_UNAVAILABLE, e.g. an unknown domain or task).
    // It is a platform action that could not be performed in the current state, not a malformed request, so it is unavailable.
    TASK_UNAVAILABLE: { class: "unavailable" },
    // Already guest copy built from closed guest content; the server's message is kept.
    CRITERIA_REJECTED: { class: "invalid", keepServerMessage: true },
    CRITERIA_LOCKED: { class: "busy", keepServerMessage: true },
    CONTINUOUS_OCCUPANCY_REFUSED: { class: "invalid", keepServerMessage: true },
    NOTHING_TO_UNDO: { class: "invalid", keepServerMessage: true }
  });
  function guestStayMonthsWords(count) {
    return count === 1 ? "(1 month)" : `(${count} months)`;
  }
  var GUEST_ASSISTANT_COPY = Object.freeze({
    stayClarification: "How many nights will you be staying, and for how many guests?",
    nightsClarification: "How many nights will you be staying?",
    guestsClarification: "How many guests will you be staying?",
    // Issue 19 (ADR 0106): a model's nights that differ from the length the guest typed are refused, and that length is shown back.
    // Owner decision (8 Nov 2026): the wording of the denial sentence. A months length shows its months in brackets.
    statedStay: (nights, stated) => `Just to check: you\u2019d like ${nights} nights${stated?.unit === "month" ? ` ${guestStayMonthsWords(stated.count)}` : ""}. Shall I search for that?`,
    // Issue 08 (ADR 0106): an area the server does not know is refused with the closed list of areas it can search.
    areaClarification: (examples) => `I couldn't find that area. Which area should I search? For example: ${examples}.`,
    // Issue 07 (ADR 0106, ADR 0015): a budget the server cannot read from the guest's own words is refused, never searched as a guessed amount.
    budgetClarification: "I could not read that budget. Please give an amount, for example 150k a night or 500k for the stay.",
    // ADR 0106: a planner date that the guest's text does not state is rejected and the guest is asked for dates in a form the server reads.
    datesClarification: "I need your check-in and checkout dates before I can search. Please write them with the day, month and year, for example 20 November 2026 to 23 November 2026.",
    // ADR 0015: a Unit's all-in price is quoted for the stay's dates, so opening one without dates asks for them.
    unitDatesClarification: "Add your check-in and checkout dates to see this apartment's price for your stay. Please write them with the day, month and year, for example 20 November 2026 to 23 November 2026.",
    // Issue 04 (ADR 0106 2 Nov 2026, ADR 0080, ADR 0077): the show-back of a relative date the guest must confirm. The deterministic
    // path says the same sentence (concierge.ts), so both paths show the same dates before a search.
    // Issue 19: a stay the guest stated in months shows its nights first and the months in brackets ("60 nights (2 months)").
    dateShowBack: (arriving, leaving, nights, guests, place, stated) => `Just to check: arriving ${arriving} and leaving ${leaving}${stated?.unit === "month" ? `, ${nights} nights ${guestStayMonthsWords(stated.count)}` : ` (${nights} ${nights === 1 ? "night" : "nights"})`}, ${guests} ${guests === 1 ? "guest" : "guests"} in ${place}. Shall I search these dates? Reply "yes", or tell me different dates.`,
    // Issue 04: an ambiguous phrase names its candidate days; one chip per day, and a tap chooses it.
    // Issue 13b (ADR 0106, 2 Nov 2026; ADR 0080): the same date check while a Request Draft is open. "yes" updates the draft; nothing is searched.
    draftDateShowBack: (arriving, leaving, nights, guests) => `Just to check: arriving ${arriving} and leaving ${leaving} (${nights} ${nights === 1 ? "night" : "nights"}), ${guests} ${guests === 1 ? "guest" : "guests"}. Shall I show your Request Draft with these dates? Reply "yes", or tell me different dates.`,
    dateChoice: (days) => `Which day do you mean: ${days.join(" or ")}?`,
    dateConfirmChip: "Yes",
    dateChangeChip: "Change dates",
    safeClarification: "I can help you find and compare stays, explain pricing, or check a booking status. What would you like to do?",
    // Issue 59 (ADR 0106 amendment, ADR 0075): the fixed copy that re-asks the closed question the assistant last asked, when a terse
    // answer was not understood. One sentence per code; no guest text is echoed and no model output is used.
    openQuestion: Object.freeze({
      where: "Which area would you like to stay in?",
      party_size: "How many guests are staying?",
      check_in: "Which day would you like to check in?",
      nights: "How many nights would you like to stay?",
      stay_length: "How long would you like to stay?",
      pick_result: "Which one would you like to see?",
      date_confirm: 'Shall I use that date? Reply "yes", or tell me different dates.',
      location_confirm: 'Shall I search that area instead? Reply "yes", or tell me another area.'
    }),
    // Shown when a turn is slower than a normal one; the guest is not told the request failed.
    stillWorking: "Still working on your request. A stay search can take a little longer, so please keep this page open.",
    // Issue 21: the browser stopped waiting; the server may still answer. Never claim a server-side cancellation.
    stoppedWaiting: "Stopped waiting. Your message may still be answered.",
    // ADR 0067 governs the support window and active-stay on-call coverage.
    generalSupport: "General human support is available daily from 8:00 AM to 8:00 PM WAT. Use the existing support channel provided with your stay.",
    activeStayEmergencySupport: "Active stays have 24/7 Human Incident Support. Use Active-Stay Emergency Support through your existing booking support route.",
    detailsReady: "The current stay details are ready below.",
    statusReady: "The current booking information is ready below.",
    results: (count, location2) => `I found ${count} matching ${count === 1 ? "stay" : "stays"} in ${location2}.`,
    noResults: (location2) => `I couldn't find any eligible stays matching those requirements in ${location2}.`,
    noResultsWithAlternatives: (location2, alternatives) => `I couldn't find any eligible stays matching those requirements in ${location2}, but I have matching options in ${alternatives}.`,
    priceUnavailable: "Current price facts are not available. Review the current stay details before you continue.",
    details: (title, amenities, inspectionPassed) => `${title} offers ${amenities || "the listed amenities"}, entire place possession${inspectionPassed ? " and passed physical inspection" : ""}.`,
    comparedAllIn: (first, firstTotal, firstNight, second, secondTotal, secondNight) => `Comparing both options: ${first} has an All-In Stay Total of ${firstTotal}, with a nightly rate of ${firstNight}/night; ${second} has an All-In Stay Total of ${secondTotal}, with a nightly rate of ${secondNight}/night.`,
    comparedAllInOnly: (first, firstTotal, second, secondTotal) => `Comparing both options: ${first} has an All-In Stay Total of ${firstTotal}; ${second} has an All-In Stay Total of ${secondTotal}.`,
    comparedIndicative: (first, firstNight, second, secondNight) => `Comparing both options: ${first} has an indicative nightly rate of ${firstNight}, while ${second} has an indicative nightly rate of ${secondNight}. Current All-In Stay Totals are not available for this comparison.`,
    comparisonNoPrice: "I can compare the stays, but current price facts are not available.",
    priceBreakdown: (title, total, fees, deposit) => `For ${title}, the All-In Stay Total is ${total}, including mandatory fees of ${fees}. The refundable security deposit is shown separately as ${deposit}.`,
    draftReady: "Your Request Draft is ready to review. It has not been submitted.",
    offerInactive: "This Conditional Booking Offer is no longer active. Review the current booking details before continuing.",
    offerAmount: (total, due, deposit) => `The offer's All-In Stay Total is ${total}. The amount due now is ${due}. The refundable security deposit is shown separately as ${deposit}. Review the offer before accepting it.`,
    confirmedBooking: "Your booking is confirmed. Your reservation is in your stay details.",
    issuedOffer: "The Accommodation Provider has issued a Conditional Booking Offer. Review it in your stay details.",
    disclosedRequest: "Request sent. Waiting for the Operator to respond.",
    noCurrentBooking: "You currently have no active booking or pending request.",
    preferencesSaved: "I've saved your stay preferences to your account. You can view or clear them anytime on your Account page.",
    preferencesSignInRequired: "Sign in to your account to save stay preferences across conversations."
  });
  var GUEST_PROACTIVE_COPY = Object.freeze({
    offerReady: "Your Conditional Booking Offer is ready to review and accept before the payment window closes.",
    paymentWindowWarning: "Your payment window is closing soon. Complete payment now to confirm your Reservation, or start a new search if you need different dates.",
    checkinDayReady: "Today is your check-in day (2:00 PM\u201310:00 PM WAT). Human support is ready to help with your arrival whenever you need it."
  });
  var GUEST_COMMERCE_ASSISTANT_COPY = Object.freeze({
    searchResults: (count) => `I found ${count} current product ${count === 1 ? "offer" : "offers"}. Review the Commerce results below.`,
    offer: "I found the current Merchant Offer. Review its details below.",
    delivery: (count) => `I found ${count} current delivery ${count === 1 ? "option" : "options"}. Review the quotes below.`,
    cart: "I updated the Store Cart. Review its current quantities and prices below.",
    orderStatus: (status) => `The current Merchant Order status is ${status}.`,
    safeClarification: "I can help you search products, review an offer, check delivery options, or review an order status. What would you like to do?"
  });
  var GUEST_FORBIDDEN_TERMS = Object.freeze([
    /\brevalidated\b/i,
    /\bcontrolled catalogue\b/i,
    /\bguest liability\b/i,
    /\bescrow\b/i,
    /\bhosts?\b/i,
    // Issue 06 (guideline §9): internal state names and UI jargon never reach the guest. Two phrases stay legal or
    // descriptive guest copy: "Dedicated workspace" is a real amenity, and "disclosed"/"undisclosed" appear in counsel's
    // contract terms ("Undisclosed commercial use", "disclosed Pet Friendly terms"), so the forbidden form is the internal
    // request state sentence.
    /\bhas been disclosed\b/i,
    /\bsurface\b/i,
    /\bthe workspace\b/i,
    /\bartifact\b/i
  ]);
  var GUEST_RECEIPTS = Object.freeze({
    draftCreated: "Draft created",
    // Issue 14: the Guest accepted a replacement Request Draft.
    draftUpdated: "Draft updated",
    requestSent: "Booking Request sent",
    offerAccepted: "Offer accepted",
    paymentVerified: "Payment verified"
  });
  var GUEST_JOURNEY = Object.freeze({
    railLabel: "Booking progress",
    search: "Search",
    stay: "Stay",
    request: "Request",
    offer: "Offer",
    pay: "Pay",
    confirmed: "Confirmed",
    backToResults: "Back to results"
  });
  var GUEST_TASK_RAIL = Object.freeze({
    railLabel: "Conversation tasks",
    currentTask: "Current task",
    openTask: "Open task",
    updates: "updates"
  });
  var GUEST_VERTICALS = Object.freeze({
    heading: "What would you like to do?",
    staysDescription: "Find an inspected apartment in Lagos or Abuja and book it.",
    shopDescription: "Browse products from verified merchants."
  });
  var GUEST_MODE_CHOOSER = Object.freeze({
    conciergeLabel: (modeLabel) => `Concierge \xB7 ${modeLabel}`,
    changeConcierge: "Change concierge",
    close: "Close",
    heading: "Choose your concierge",
    // Owner-approved on 16 Nov 2026 (issue 03g step 5). Shown when the current task has an open proposal, before a switch.
    openProposalWarning: "Changing concierge now cancels the step waiting for your answer."
  });
  function guestModeSwitchAnnouncement(personaName) {
    return `You\u2019re now talking to ${personaName}.`;
  }
  var COMMITTED_WORK_NAMES = {
    request: GUEST_GLOSSARY.bookingRequest,
    offer: GUEST_GLOSSARY.conditionalBookingOffer,
    reservation: GUEST_GLOSSARY.reservation
  };
  function guestNewConversationCopy(kind, unitTitle) {
    const name = COMMITTED_WORK_NAMES[kind];
    const item = `${name}${unitTitle === void 0 ? "" : ` for ${unitTitle}`}`;
    return {
      confirm: `Starting a new conversation doesn't withdraw or cancel your ${item}. It stays as it is, and you can still open it.`,
      stillActive: `Your ${item} is still active. Starting this conversation didn't change it.`,
      link: `View your ${name}`
    };
  }
  var GUEST_NEW_CONVERSATION = Object.freeze({
    control: "New conversation",
    confirmHeading: "Start a new conversation?",
    confirm: "Start new conversation",
    cancel: "Stay here",
    // Shown when the live-work check can't be read; still true under ADR-0079.
    unknown: "Starting a new conversation doesn't withdraw or cancel anything you've already sent."
  });
  var GUEST_CONTINUE_CONVERSATION = Object.freeze({
    heading: "You already have a conversation open",
    lede: "Pick up where you left off, or start a new conversation with the message you just typed.",
    continue: "Continue your conversation",
    startNewHeading: GUEST_NEW_CONVERSATION.confirmHeading,
    startNew: GUEST_NEW_CONVERSATION.confirm,
    reassurance: GUEST_NEW_CONVERSATION.unknown,
    failed: "The concierge could not answer just now. Your message is kept below; send it again."
  });
  function guestOperatorName(name) {
    return name?.trim() || GUEST_GLOSSARY.operatorFallback;
  }
  var GUEST_LOCATION_CONFLICT = Object.freeze({
    question: (wanted, incumbent) => `Do you want ${wanted}, or should I keep searching in ${incumbent}?`
  });
  var GUEST_CHANGE_EXPLANATION = Object.freeze({
    request: (operatorName) => {
      const operator = guestOperatorName(operatorName);
      return `A sent ${GUEST_GLOSSARY.bookingRequest} can't be changed while ${operator} reviews it. If ${operator} confirms, you can choose not to accept the offer at no cost and search again with new details. Nothing has been changed.`;
    },
    offer: () => `A ${GUEST_GLOSSARY.conditionalBookingOffer} can't be changed. You can choose not to accept it at no cost and search again with new details. Nothing has been changed.`,
    payment: () => "An accepted offer can't be changed from this conversation. Nothing has been changed.",
    booking: () => `Changes to a confirmed ${GUEST_GLOSSARY.reservation} are made as a booking amendment, which re-checks availability and price. I can't start one from this conversation yet. Nothing has been changed.`
  });
  var GUEST_FACILITY_COPY = Object.freeze({
    listed: (title, amenityLabel) => `Yes: ${title} lists ${amenityLabel}.`,
    notListed: (title, facilityLabel) => `${facilityLabel} isn't listed for ${title}, so I can't confirm it.`
  });
  var GUEST_DISCLOSURE_WORDING = [
    { domain: /^Refundable Security Deposit is quoted separately and held as guest liability\.?$/, guest: `${GUEST_GLOSSARY.refundableSecurityDeposit} is quoted and collected separately from the stay payment.` },
    { domain: /^Optional services come strictly from the controlled catalogue with no off-platform payment\.?$/, guest: "Optional services are added only when you select them, with no off-platform payment." }
  ];
  var AMENITY_LABELS = {
    "24_7_power_generator": "24/7 backup power",
    air_conditioning: "Air conditioning",
    generator: "Backup power",
    parking: "Secure parking",
    security_guard: "On-site security",
    swimming_pool: "Swimming pool",
    wifi: "Wi-Fi",
    workspace: "Dedicated workspace"
  };
  var GUEST_AMENITY_IDS = Object.freeze(Object.keys(AMENITY_LABELS));
  function formatGuestDate(value) {
    const date2 = /* @__PURE__ */ new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}/.test(value) || Number.isNaN(date2.getTime())) return void 0;
    return new Intl.DateTimeFormat("en-NG", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC"
    }).format(date2);
  }
  var GUEST_FACT_LABELS = Object.freeze({
    checkIn: "Check-in",
    checkOut: "Check-out",
    /** "Stay: 3 nights · 2 guests": the length of the stay and the party, as the ticket's foot line. */
    stay: "Stay",
    stayDates: "Stay dates",
    where: "Where",
    bedrooms: "Bedrooms",
    bathrooms: "Bathrooms",
    sleeps: "Sleeps",
    /** Named occupants, shown under the ticket only when the Guest gave real names. */
    guests: "Guests",
    allInStayTotal: GUEST_GLOSSARY.allInStayTotal,
    refundableSecurityDeposit: `${GUEST_GLOSSARY.refundableSecurityDeposit} (separate)`,
    /** Stands alone above the money facts while the amount is due only once the Operator accepts. */
    ifRequestAccepted: "If your request is accepted",
    /** Issue 12: everything the Guest pays to complete the booking: the stay payment plus any Refundable Security Deposit. */
    amountDueNow: "Total to complete booking",
    /** Issue 12: the one payment a payment screen asks for now (the stay payment, or the deposit when it is next). */
    thisPayment: "This payment",
    /** Issue 12: the stay payment collected; the Refundable Security Deposit has its own "collected" row. */
    amountPaid: "Stay payment paid",
    nextPayment: "Next payment",
    fitReason: "Why it fits",
    /** "Photos: 7" on a discovery card; the stay card shows it as the "1 / 7" badge over the photo. */
    photos: "Photos",
    /** ADR 0105: the chip on every synthetic stay in the staging demo (stay cards and the unit detail). */
    demoListing: "Demo listing",
    /** Demo-launch issue 12: the Extended Stay's monthly price, one Billing Period's guest amount (ADR 0092). */
    monthlyPrice: "Monthly price",
    /** Demo-launch issue 12: the utilities and servicing statement the unit publishes (ADR 0092). */
    utilitiesIncluded: "Utilities and servicing",
    /** Demo-launch issue 12: the payment schedule heading and each period's label (CONTEXT.md term). */
    paymentSchedule: "Payment schedule",
    billingPeriod: "Billing Period",
    /** Demo-launch issue 12: says the amount due now is the first Billing Period, not the whole stay (ADR 0092). */
    firstPeriodOnly: "This is the first Billing Period only. Later Billing Periods are paid separately on their due dates; they are not charged automatically."
  });
  var GUEST_DEMO_NOTICE = "Demo: illustrative listings, not live bookings.";
  var GUEST_DEMO_TEST_PAYMENTS = "Payments use Paystack test mode with the published test card. Do not enter real personal data.";
  var GUEST_DEMO_COPY = Object.freeze({
    notice: GUEST_DEMO_NOTICE,
    testPayments: GUEST_DEMO_TEST_PAYMENTS,
    /** The banner every guest page carries in demo mode. */
    banner: `${GUEST_DEMO_NOTICE} ${GUEST_DEMO_TEST_PAYMENTS}`
  });
  var GUEST_COMPARE_LABELS = Object.freeze({
    pick: "Compare",
    unpick: "Remove from compare"
  });
  var UNIT_DETAIL_ABOUT_HEADING = "About this apartment";
  var GUEST_ACCOUNT_COPY = Object.freeze({
    signInTitle: "Sign in",
    signInIntro: "We'll email you a six-digit code. Enter it here to sign in on this device.",
    emailLabel: "Email address",
    sendCode: "Send code",
    codeTitle: "Enter your code",
    codeIntro: "We sent a six-digit code to the email address you gave. It expires soon.",
    codeLabel: "Six-digit code",
    checkCode: "Check code",
    requestNewCode: "Request a new code",
    signedIn: "Signed in",
    signedInIntro: "You are signed in on this device.",
    signOut: "Sign out",
    signOutEverywhere: "Sign out everywhere",
    signOutEverywhereIntro: "This signs out every device on your account. Open conversations on those devices stop working.",
    appBarSignIn: "Sign in",
    appBarAccount: "Account",
    offerNotFoundTitle: "We could not find that payment link",
    offerNotFoundMessage: "This link does not open here. Sign in with the account that made this booking, or return to your conversation.",
    rateLimitedTitle: "Please slow down",
    rateLimitedMessage: "Too many requests came from here in a short time. Wait a few minutes, then try again.",
    emailSubject: "Your Xenia sign-in code",
    emailBody: (code, minutes) => `Your Xenia sign-in code is ${code}. It expires in ${minutes} minutes. If you did not ask for this code, you can ignore this email.`,
    unavailable: "Sign-in is not available right now. You can keep searching and booking without signing in.",
    signInRequired: "Sign in to see your account.",
    // Issue 08 sign-in offer after a request is sent and after a booking is confirmed. Functional wording, not final: awaiting human approval (Needs human: copy approval).
    offerTitle: "Sign in to see this booking on your other devices",
    offerIntro: "We will email you a six-digit code. Signing in is optional, and your booking stays as it is.",
    offerButton: "Send me a code",
    // Issue 07 account page. Functional wording, not final: awaiting human approval with the rest of this block.
    accountTitle: "Your account",
    brandName: "Xenia",
    brandEyebrow: "Xenia",
    backToConversation: "Back to your conversation",
    tryAgain: "Try again",
    backToAccount: "Back to your account",
    codeExpiresIn: (minutes) => `It expires in ${minutes} minutes.`,
    accountIntro: "Check your details, change your email or phone, and manage where you are signed in.",
    detailsHeading: "Your details",
    phoneLabel: "Phone number",
    phoneHint: "We save this number for your bookings. We do not check it yet.",
    phoneNotAdded: "No phone added yet",
    savePhone: "Save phone number",
    identityLabel: "Identity status",
    identityEmailConfirmed: "Email confirmed",
    identityIdChecked: "ID checked",
    identityIdNotChecked: "ID not checked yet \u2013 we'll do this before check-in",
    changeEmailHeading: "Change email",
    changeEmailIntro: "We will send a code to the new address. Your email changes only after you enter that code.",
    changeEmailButton: "Send code to new email",
    changeEmailCodeTitle: "Confirm your new email",
    changeEmailCodeIntro: "We sent a six-digit code to the new address. Enter it to change your account email.",
    changeEmailCheckButton: "Confirm new email",
    emailChangeSubject: "Confirm your new Xenia email",
    emailChangeBody: (code, minutes) => `Your Xenia code to confirm this email address is ${code}. It expires in ${minutes} minutes. If you did not ask for this change, you can ignore this email.`,
    emailChangedNotice: "Your account email has been changed.",
    phoneSavedNotice: "Your phone number has been saved.",
    preferencesHeading: "Saved stay preferences",
    preferencesIntro: "Used only as a hint when you search. They never override what you ask for or pick dates for you.",
    preferencesEmpty: "No stay preferences saved yet.",
    preferredCityLabel: "Preferred city",
    preferredNeighbourhoodLabel: "Preferred area",
    mustHaveAmenitiesLabel: "Must-have amenities",
    typicalPartySizeLabel: "Typical party size",
    clearPreferences: "Clear saved preferences",
    preferencesClearedNotice: "Your saved stay preferences have been cleared.",
    sessionsHeading: "Where you are signed in",
    errors: Object.freeze({
      sameEmail: "That is already your account email.",
      emailInUse: "That email address belongs to another account. Use a different address.",
      emailOwnedByAccount: "Your contact email is your account email. Change it on your account page.",
      phoneSaveFailed: "Your phone number could not be saved. Try again.",
      invalidEmail: "Enter a valid email address.",
      codeInvalid: "That code is not right. Check the email and try again.",
      codeExpired: "That code has expired. Request a new code.",
      attemptsExhausted: "Too many wrong attempts. Request a new code.",
      codeConsumed: "That code has already been used. Request a new code.",
      sendFailed: "We could not send the code. Try again in a few minutes.",
      linkConflict: "This browser is already linked to a different account. Sign out there first."
    })
  });
  var COMMERCE_GUEST_COPY = Object.freeze({
    soldBy: "Sold by",
    verifiedStore: "Verified store",
    viewOffer: "View offer",
    available: "available",
    storeUnavailableTitle: "Store unavailable",
    storeUnavailableBody: "This store could not be found.",
    offerUnavailableTitle: "Offer unavailable",
    offerUnavailableBody: "This offer is not available.",
    noOffersTitle: "No offers available",
    noOffersBody: "This store has no offers to show right now.",
    trackOrderLink: "Track an order",
    trackOrderTitle: "Track your order",
    trackOrderIntro: "Enter the public code and the phone number used for the order. We use both to protect your order details.",
    publicCodeLabel: "Public order code",
    phoneLabel: "Phone number used for the order",
    phoneHint: "Only used to verify this order.",
    trackOrderSubmit: "Track order",
    orderNotFound: "We could not find an order with those details. Check the code and phone number and try again.",
    orderLookupFailed: "We could not check the order right now. Please try again.",
    orderStatusTitle: "Order status",
    publicCodeHeading: "Public code",
    statusHeading: "Status",
    lastUpdatedHeading: "Last updated",
    trackAnotherOrder: "Track another order",
    continueInChatLink: "Continue in chat for cart and checkout",
    continueInChatButton: "Continue in chat",
    cartTitle: "Your store cart",
    cartBody: "Continue in the Shop chat to manage your cart and proceed to checkout.",
    cartPageTitle: "Shopping cart",
    pageTitleSuffix: "Shop"
  });
  var GUEST_REQUEST_EDIT_COPY = {
    heading: "Edit your request",
    dates: "Edit dates",
    guests: "Edit guests",
    guestCount: "Number of guests",
    save: "Save and review",
    phone: "Edit phone number",
    invalid: "Check your dates and number of guests.",
    stale: "Use the current Request Draft."
  };
  var GUEST_PAYMENT_COPY = {
    accept: "Accept and choose payment",
    accepted: "Choose how to pay. Your booking confirms only after payment is verified.",
    cancellation: "Cancellation",
    conduct: "Guest conduct",
    otherTerms: "Other booking terms",
    card: "Card",
    cardHelp: "Hosted card checkout. Do not start another payment while this attempt is pending.",
    transfer: "Bank transfer",
    transferHelp: "If you choose bank transfer, you can't switch to card until the transfer account expires.",
    manual: "Manual bank transfer",
    manualHelp: "Pay our business account and upload your receipt. Your booking confirms only after we check the money has arrived. You can't switch until this attempt expires or is declined.",
    lateReview: "A late payment needs review and does not confirm your booking. Contact Xenia if you sent money after the deadline.",
    // The card-checkout failure message (ADR 0077). ACTION_NOT_AUTHORIZED keeps it because it is closed guest copy.
    checkoutStartFailed: "The secure card checkout could not be started."
  };
  var GUEST_PAYMENT_CALLBACK_COPY = Object.freeze({
    title: "We could not confirm this payment yet",
    message: "Your reservation is not confirmed. Check your booking status before trying again.",
    action: "Check your booking status",
    // Issue 07 AC3: shown on the thread when verification failed but the guest can still read the authoritative status.
    notConfirmedNotice: "We could not confirm your payment. Your reservation is not confirmed. Check the latest booking status."
  });
  var GUEST_CHANGED_ELSEWHERE = Object.freeze({
    message: "This request changed while you were viewing it. Check the latest status."
  });
  var GUEST_DEPOSIT_CLAIM_COPY = Object.freeze({
    title: "Security Deposit Claim",
    status: (status) => {
      switch (status) {
        case "allocation_pending":
          return "Your deposit claim is being prepared";
        case "validated_notification_pending":
          return "The notice is being sent";
        case "response_open":
          return "Waiting for your response";
        case "guest_accepted":
          return "You accepted this claim";
        case "human_review":
          return "Under human review";
        case "adjudicated":
          return "Decision issued";
        case "no_claim_refund_pending":
          return "Your deposit refund is pending";
        case "no_claim_refunded":
          return "Your deposit has been refunded";
        case "reconciliation_required":
          return "This needs support review";
        default:
          return "Status unavailable";
      }
    },
    refundStatus: (status) => {
      switch (status) {
        case "pending":
          return "Refund pending";
        case "settled":
          return "Refunded";
        case "reconciliation_required":
          return "Needs support review";
        case "not_created":
          return "Not started";
        case "not_applicable":
          return "Not applicable";
        default:
          return "Status unavailable";
      }
    },
    response: (response) => response === "accept" ? "you accepted this claim" : response === "dispute" ? "you disputed this claim" : "your response is recorded"
  });
  var KEPT_ACTION_NOT_AUTHORIZED_COPY = /* @__PURE__ */ new Set([GUEST_PAYMENT_COPY.checkoutStartFailed]);
  var MODE_TEXT_MAX_LENGTH = 400;
  var MODE_BODY_MAX_LENGTH = 600;
  var MODE_STARTERS_MAX = 4;
  var MODE_ID_PATTERN = /^[a-z][a-z0-9-]{0,31}$/;
  var MODE_KEYS = ["id", "label", "persona", "tagline", "emptyState", "composer", "workspace", "criteria"];
  var PERSONA_KEYS = ["name", "icon"];
  var EMPTY_STATE_KEYS = ["heading", "body", "starters"];
  var STARTER_KEYS = ["label", "prompt"];
  var COMPOSER_KEYS = ["label", "ariaLabel", "placeholder", "hint", "inputMode"];
  var WORKSPACE_KEYS = ["regionLabel", "reopenLabel", "returnedAnnouncement", "readyAnnouncement", "workingStatus"];
  var CRITERIA_KEYS = ["regionLabel", "editLabel"];
  function deepFreeze3(value) {
    if (typeof value !== "object" || value === null) return;
    for (const child of Object.values(value)) deepFreeze3(child);
    Object.freeze(value);
  }
  var STAYS_PRESENTATION = {
    id: "stays",
    label: "Stays",
    // Naming is settled in slice 2 of the agent-modes effort; "Stays" is the placeholder persona name.
    persona: { name: "Stays", icon: "stays-mark" },
    tagline: GUEST_VERTICALS.staysDescription,
    emptyState: {
      heading: "Find a place to stay",
      body: "Start with a city, your dates (or length of stay), and number of guests. We\u2019ll find available entire-place stays and guide you through requesting one.",
      starters: [
        { label: "Explore Abuja", prompt: "I\u2019m looking for a stay in Abuja" },
        { label: "Explore Lagos", prompt: "I\u2019m looking for a stay in Lagos" }
      ]
    },
    composer: {
      label: "Your message",
      ariaLabel: "Message the concierge",
      placeholder: "Area, dates, guests",
      hint: "Share a city or neighbourhood, dates or nights, and number of guests."
    },
    workspace: {
      regionLabel: "Current stay details",
      reopenLabel: "Return to your current stay details",
      returnedAnnouncement: "Returned to the conversation. Your stay details are still here.",
      readyAnnouncement: "Conversation ready. Your stay details are still here.",
      workingStatus: "Working on your request\u2026 Your stay details will stay here."
    },
    criteria: { regionLabel: "Your search", editLabel: "Edit search" }
  };
  deepFreeze3(STAYS_PRESENTATION);
  var GUEST_MODES = Object.freeze({ stays: STAYS_PRESENTATION });
  function isPlainRecord(value) {
    if (typeof value !== "object" || value === null) return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
  }
  function hasOnlyKeys(record2, allowed) {
    return Object.keys(record2).every((key3) => allowed.includes(key3));
  }
  function boundedText(value, maxLength = MODE_TEXT_MAX_LENGTH) {
    if (typeof value !== "string" || value.trim() === "" || value.length > maxLength) return void 0;
    return value;
  }
  function isIconName(value) {
    return typeof value === "string" && ICON_NAMES.some((name) => name === value);
  }
  function isInputMode(value) {
    return value === "text" || value === "search";
  }
  function validStarters(value) {
    if (!Array.isArray(value)) return void 0;
    const items = value;
    if (items.length < 1 || items.length > MODE_STARTERS_MAX) return void 0;
    const starters = [];
    for (const item of items) {
      if (!isPlainRecord(item) || !hasOnlyKeys(item, STARTER_KEYS)) return void 0;
      const label = boundedText(item.label);
      const prompt = boundedText(item.prompt);
      if (label === void 0 || prompt === void 0) return void 0;
      starters.push({ label, prompt });
    }
    return starters;
  }
  function validateModePresentation(value) {
    if (!isPlainRecord(value) || !hasOnlyKeys(value, MODE_KEYS)) return void 0;
    const id = value.id;
    const label = boundedText(value.label);
    const tagline = boundedText(value.tagline);
    if (typeof id !== "string" || !MODE_ID_PATTERN.test(id) || label === void 0 || tagline === void 0) return void 0;
    const persona = value.persona;
    if (!isPlainRecord(persona) || !hasOnlyKeys(persona, PERSONA_KEYS)) return void 0;
    const personaName = boundedText(persona.name);
    const personaIcon = persona.icon;
    if (personaName === void 0 || !isIconName(personaIcon)) return void 0;
    const emptyState2 = value.emptyState;
    if (!isPlainRecord(emptyState2) || !hasOnlyKeys(emptyState2, EMPTY_STATE_KEYS)) return void 0;
    const heading = boundedText(emptyState2.heading);
    const body = boundedText(emptyState2.body, MODE_BODY_MAX_LENGTH);
    const starters = validStarters(emptyState2.starters);
    if (heading === void 0 || body === void 0 || starters === void 0) return void 0;
    const composer = value.composer;
    if (!isPlainRecord(composer) || !hasOnlyKeys(composer, COMPOSER_KEYS)) return void 0;
    const composerLabel = boundedText(composer.label);
    const ariaLabel = boundedText(composer.ariaLabel);
    const placeholder = boundedText(composer.placeholder);
    const hint = boundedText(composer.hint);
    const rawInputMode = composer.inputMode;
    let inputMode;
    if (rawInputMode !== void 0) {
      if (!isInputMode(rawInputMode)) return void 0;
      inputMode = rawInputMode;
    }
    if (composerLabel === void 0 || ariaLabel === void 0 || placeholder === void 0 || hint === void 0) return void 0;
    const workspace = value.workspace;
    if (!isPlainRecord(workspace) || !hasOnlyKeys(workspace, WORKSPACE_KEYS)) return void 0;
    const regionLabel = boundedText(workspace.regionLabel);
    const reopenLabel = boundedText(workspace.reopenLabel);
    const returnedAnnouncement = boundedText(workspace.returnedAnnouncement);
    const readyAnnouncement = boundedText(workspace.readyAnnouncement);
    const workingStatus2 = boundedText(workspace.workingStatus);
    if (regionLabel === void 0 || reopenLabel === void 0 || returnedAnnouncement === void 0 || readyAnnouncement === void 0 || workingStatus2 === void 0)
      return void 0;
    let criteria;
    const rawCriteria = value.criteria;
    if (rawCriteria !== void 0) {
      if (!isPlainRecord(rawCriteria) || !hasOnlyKeys(rawCriteria, CRITERIA_KEYS)) return void 0;
      const criteriaRegion = boundedText(rawCriteria.regionLabel);
      const editLabel = boundedText(rawCriteria.editLabel);
      if (criteriaRegion === void 0 || editLabel === void 0) return void 0;
      criteria = { regionLabel: criteriaRegion, editLabel };
    }
    const presentation = {
      id,
      label,
      persona: { name: personaName, icon: personaIcon },
      tagline,
      emptyState: { heading, body, starters },
      composer: {
        label: composerLabel,
        ariaLabel,
        placeholder,
        hint,
        ...inputMode === void 0 ? {} : { inputMode }
      },
      workspace: { regionLabel, reopenLabel, returnedAnnouncement, readyAnnouncement, workingStatus: workingStatus2 },
      ...criteria === void 0 ? {} : { criteria }
    };
    deepFreeze3(presentation);
    return presentation;
  }
  var GUEST_NOTICE_COPY = Object.freeze({
    action: "Give notice to end your stay",
    heading: "End your stay early",
    confirm: "Give notice",
    back: "Keep my stay",
    recordedBack: "Back to my stay",
    /** Issue 18 (proposed for owner confirmation, 8 Nov 2026): refusals and the typed-confirmation reply. */
    notExtended: "Giving notice applies to an Extended Stay. This is a Short Stay, so it cannot be ended early from here.",
    notVerified: "You can give notice once you have checked in at the property.",
    unavailable: "Notice to End is not available for this stay right now.",
    cardOpened: "Here are the terms for giving notice. Press Give notice on the card to confirm.",
    given: "Notice given. Your stay now ends on the new last night.",
    stale: "The notice terms have changed. Ask again to see the current terms.",
    newLastNight: "New last night",
    newCheckOut: "New checkout",
    refund: "Refund for paid nights after it",
    owed: "Still to pay before then",
    recordedHeading: "Notice given",
    recordedLead: "Your stay now ends on the new last night below. Refunds are paid by hand, as the terms say."
  });
  var GUEST_EXTENSION_COPY = Object.freeze({
    action: "Extend your stay",
    heading: "Extend your stay",
    confirm: "Request extension",
    back: "Not now",
    /** Refusals (a guest refusal, never an error): the reason names the one thing that stops the extension. */
    notExtended: "Extending applies to an Extended Stay. A Short Stay cannot be extended to 30 nights or more from here.",
    noticeInForce: "A Notice to End is in force, so this stay cannot be extended.",
    pending: "An extension request is already waiting for the Operator.",
    unavailable: "The unit is not available for every added night, so the stay cannot be extended.",
    inspection: "The inspection or Management Authority does not cover the new checkout, so the stay cannot be extended.",
    tooLong: "An Extended Stay is at most 180 nights in total, so the stay cannot be extended further.",
    notAvailable: "This stay cannot be extended right now.",
    cardOpened: "Here is the extension and what it adds. Press Request extension on the card to send it to the Operator. Nothing is agreed until the Operator approves.",
    requested: "Extension requested. The Operator will reply by the time shown below. Nothing is added until they approve.",
    approved: "Extension agreed. Your stay now ends on the new checkout.",
    declined: "The Operator could not extend your stay. Nothing has changed.",
    expired: "The Operator did not reply in time, so the extension was not made. Nothing has changed.",
    stale: "The extension terms have changed. Ask again to see the current terms.",
    addedNights: "Added nights",
    newCheckOut: "New checkout",
    addedAmount: "Added amount (paid as each period falls due)",
    dueDate: "Due date for the added period",
    respondBy: "Operator replies by"
  });
  function extensionFactRows(facts, money, respondBy) {
    return [
      { key: "addedNights", label: GUEST_EXTENSION_COPY.addedNights, value: `${facts.addedNights} ${facts.addedNights === 1 ? "night" : "nights"}`, raw: String(facts.addedNights) },
      { key: "newCheckOut", label: GUEST_EXTENSION_COPY.newCheckOut, value: formatGuestDate(facts.newCheckOut) ?? facts.newCheckOut, raw: facts.newCheckOut },
      { key: "addedAmount", label: GUEST_EXTENSION_COPY.addedAmount, value: money(facts.addedAmountKobo), raw: String(facts.addedAmountKobo) },
      { key: "dueDate", label: GUEST_EXTENSION_COPY.dueDate, value: formatGuestDate(facts.periodDueDate) ?? facts.periodDueDate, raw: facts.periodDueDate },
      ...respondBy === void 0 ? [] : [{ key: "respondBy", label: GUEST_EXTENSION_COPY.respondBy, value: respondBy, raw: respondBy }]
    ];
  }
  var GUEST_SHELL_COPY = Object.freeze({
    navLabel: "Main",
    find: "Find",
    yourStays: "Your stays",
    yourPlans: "Your plans",
    account: "Account",
    help: "Help",
    badgeNeedsAction: (count) => count === 1 ? " needs your action" : " need your action",
    askConcierge: "Ask the concierge",
    askTheseStays: "Ask about these stays",
    askThisStay: "Ask about this stay",
    askThisRequest: "Ask about this request",
    askThisPayment: "Ask about this payment",
    askYourStays: "Ask about your stays",
    askYourPlans: "Ask about your plans",
    askChangingStay: "Ask about changing this stay",
    closeTask: (title) => `Close ${title}`
  });
  var GUEST_PLANS_COPY = Object.freeze({
    titleSingleDomain: "Your stays",
    titleMultiDomain: "Your plans",
    needsAction: "Needs your action",
    inProgress: "In progress",
    past: "Past",
    emptyTitle: "No stays yet",
    emptyBody: "Your Booking Requests, Conditional Booking Offers and confirmed Reservations will appear here.",
    emptyAction: "Find a stay",
    partialError: "Some items could not be loaded right now. Everything else is shown below.",
    signInButton: "Sign in"
  });
  function noticeFactRows(facts, money) {
    return [
      { key: "newLastNight", label: GUEST_NOTICE_COPY.newLastNight, value: formatGuestDate(facts.newLastNight) ?? facts.newLastNight, raw: facts.newLastNight },
      { key: "newCheckOut", label: GUEST_NOTICE_COPY.newCheckOut, value: formatGuestDate(facts.newCheckOut) ?? facts.newCheckOut, raw: facts.newCheckOut },
      { key: "refund", label: GUEST_NOTICE_COPY.refund, value: money(facts.refundKobo), raw: String(facts.refundKobo) },
      { key: "owed", label: GUEST_NOTICE_COPY.owed, value: money(facts.owedKobo), raw: String(facts.owedKobo) }
    ];
  }

  // apps/web-agent/src/booking-presentation.ts
  function formatBookingDateTime(iso) {
    return formatWatDateTime(iso);
  }
  function formatBookingDeadline(iso) {
    const dateTime = formatBookingDateTime(iso);
    return dateTime === "time unavailable" ? "Payment deadline unavailable" : `Pay by ${dateTime}`;
  }
  var GUEST_PAYMENT_STATUS_COPY = {
    ready: { label: "Payment required", detail: "Continue to the designated payment checkout. Payment has not succeeded and the booking is not confirmed.", progress: "payment" },
    checkout_initiated: {
      processing: { label: "Payment processing \xB7 Checking payment", detail: "We are checking the provider\u2019s payment confirmation. Do not submit another payment while this result is pending. The booking is not confirmed until payment is verified and a Reservation exists.", progress: "payment-processing" },
      handoff: { label: "Payment handoff ready \xB7 Payment not yet verified", detail: "Continue the current payment attempt. Payment has not succeeded and your booking is not confirmed. Your booking details will be retained when you return. Do not start another payment while this attempt is pending.", progress: "payment" }
    },
    deposit_required: { label: `Payment required \xB7 ${GUEST_GLOSSARY.refundableSecurityDeposit}`, detail: `The stay payment is verified. A separate ${GUEST_GLOSSARY.refundableSecurityDeposit} payment is still required before a Reservation can exist.`, progress: "payment" },
    compensation_pending: { label: "Payment requires review \xB7 Booking not confirmed", detail: "This payment needs review. Your booking is not confirmed. Do not submit another payment while this payment is under review." },
    reconciliation_required: { label: "Payment requires review \xB7 Booking not confirmed", detail: "This payment needs review. Your booking is not confirmed. Do not submit another payment while this payment is under review." },
    compensated: { label: "Payment review update available", detail: "The payment attempt is closed and no Reservation exists. Check the current booking details before taking another action." },
    expired: { label: "Payment window expired \xB7 Booking not confirmed", detail: "The Payment Window expired. This payment action is no longer available; no Reservation exists." },
    failed: { label: "Payment was not verified \xB7 Booking not confirmed", detail: "Payment was not verified. No Reservation was created. Check the current booking status before retrying." },
    confirmed: { label: "Booking confirmed", detail: "Payment verified and Reservation confirmed.", progress: "confirmed" }
  };

  // apps/web-agent/src/a2ui-surface.ts
  var A2UI_PRODUCER = createA2UIV091Producer();

  // apps/web-agent/src/discovery-a2ui.ts
  function formatNgnKobo(kobo) {
    return formatMoney(kobo);
  }
  var COMPARE_ATTRIBUTES = [
    {
      key: "price",
      label: GUEST_GLOSSARY.allInStayTotal,
      value: (unit) => unit.price.allInStayTotalKobo === null ? `Not yet quoted \xB7 Indicative nightly rate ${formatNgnKobo(unit.price.nightlyKobo)}` : formatNgnKobo(unit.price.allInStayTotalKobo)
    },
    {
      key: "deposit",
      label: GUEST_FACT_LABELS.refundableSecurityDeposit,
      value: (unit) => unit.price.refundableSecurityDepositKobo > 0 ? formatNgnKobo(unit.price.refundableSecurityDepositKobo) : "None"
    },
    { key: "where", label: GUEST_FACT_LABELS.where, value: (unit) => `${unit.location.neighbourhood}, ${unit.location.city}` },
    { key: "bedrooms", label: "Bedrooms", value: (unit) => unit.bedrooms === void 0 ? "Not provided" : String(unit.bedrooms) },
    { key: "bathrooms", label: "Bathrooms", value: (unit) => String(unit.bathrooms) },
    { key: "sleeps", label: "Sleeps", value: (unit) => String(unit.capacity) }
  ];

  // apps/local-guest/src/conversational-shell.ts
  function createConversationShellState() {
    return { historicalSummaries: [], focusedSurfaceOpen: false };
  }
  function replaceActiveSurface(state, next) {
    const current = state.activeSurface;
    const shouldRecordCurrent = current !== void 0 && current.surfaceId !== next.surfaceId;
    const historicalSummary = shouldRecordCurrent ? {
      surfaceId: current.surfaceId,
      status: "superseded",
      summary: current.summary
    } : void 0;
    return {
      activeSurface: next,
      historicalSummaries: historicalSummary === void 0 ? state.historicalSummaries : [...state.historicalSummaries, historicalSummary],
      focusedSurfaceOpen: next.mode === "focused-surface" && next.status === "active"
    };
  }
  function closeFocusedSurface(state) {
    if (state.activeSurface?.mode !== "focused-surface") return state;
    return { ...state, focusedSurfaceOpen: false };
  }
  function reopenFocusedSurface(state) {
    if (state.activeSurface?.mode !== "focused-surface" || state.activeSurface.status === "deleted" || state.activeSurface.status === "superseded") return state;
    return { ...state, focusedSurfaceOpen: true };
  }
  function markActiveSurfaceStatus(state, status) {
    if (!state.activeSurface) return state;
    return {
      ...state,
      activeSurface: { ...state.activeSurface, status },
      focusedSurfaceOpen: false
    };
  }
  function canUseSurfaceActions(status) {
    return status === "active";
  }
  function formatGuestHistorySummary(summary, status) {
    if (status === "expired") return /offer/i.test(summary) ? "Offer expired" : "Booking details expired";
    if (status === "deleted") return "Details no longer available";
    const search = /^Search updated\s*·\s*(.*)$/.exec(summary);
    const activity = search ? `Searched ${search[1]}` : /^(Discovery results|All discovery results)$/.test(summary) ? "Viewed stays for your search" : summary.endsWith(" details") ? `Viewed ${summary.slice(0, -" details".length)}` : summary === "Request Draft" ? status === "superseded" ? "" : "Your request" : summary === "Request review" ? "Booking details reviewed" : summary === "Request outcome" ? "Booking request update" : summary.includes("Conditional Booking Offer") ? "Booking offer received" : summary === "Payment handoff" ? "Opened hosted checkout" : summary === "Reservation confirmed" ? "Stay confirmed" : /workspace|booking/i.test(summary) ? "Booking details updated" : summary;
    if (status === "stale") return `${activity} \xB7 details may have changed`;
    if (status === "fallback") return `${activity} \xB7 details unavailable`;
    return activity;
  }
  function guestSurfaceHeading(summary) {
    if (/search|discovery/i.test(summary)) return "Stays for your search";
    if (/details$/i.test(summary) || /unit/i.test(summary)) return "Stay details";
    if (/draft|request review/i.test(summary)) return "Your booking details";
    if (/offer/i.test(summary)) return "Booking offer";
    if (/payment|checkout/i.test(summary)) return "Hosted checkout";
    if (/confirm|reservation/i.test(summary)) return "Booking confirmed";
    if (/phone|email|contact/i.test(summary)) return "Your contact details";
    return "Booking details";
  }
  function guestSurfaceStatusMessage(status) {
    if (status === "active") return "";
    if (status === "superseded") return "Earlier details \xB7 no longer current";
    if (status === "stale") return "These details may have changed. Check the latest version before continuing.";
    if (status === "expired") return "These booking details have expired. Check the latest status before continuing.";
    if (status === "deleted") return "These details are no longer available.";
    return "Some details could not be shown. Continue in the conversation for help.";
  }
  var GUEST_STATUS_HEADLINES = [
    { prefix: "Payment was not verified", tone: "danger" },
    { prefix: "Payment requires review", tone: "danger" },
    { prefix: "Request declined", tone: "danger" },
    { prefix: "Request expired", tone: "warning" },
    { prefix: "Offer expired", tone: "warning" },
    { prefix: "Offer accepted \xB7 Payment required", tone: "warning" },
    { prefix: "Payment required", tone: "warning" },
    { prefix: "Payment processing", tone: "warning" },
    { prefix: "Offer accepted", tone: "success" },
    { prefix: "Booking confirmed", tone: "success" },
    { prefix: "Reservation confirmed", tone: "success" },
    { prefix: "Reservation and Booking Contract are confirmed", tone: "success" },
    { prefix: "Request sent", tone: "info" },
    { prefix: "Offer available", tone: "info" }
  ];
  function guestStatusTone(text2) {
    const value = text2.trim();
    return GUEST_STATUS_HEADLINES.find((entry) => value.startsWith(entry.prefix))?.tone;
  }
  function fallbackSummary(surface) {
    if (surface.status === "fallback") return surface.textFallback ?? surface.summary;
    return guestSurfaceStatusMessage(surface.status) || surface.summary;
  }

  // apps/local-guest/src/guest-kit.ts
  function formatWAT(iso) {
    return formatBookingDeadline(iso).replace(/^Pay by /, "");
  }
  function minutesUntil(deadlineIso, now) {
    return Math.max(
      0,
      Math.ceil((Date.parse(deadlineIso) - now.getTime()) / 6e4)
    );
  }
  var CHECK_IN_LABEL = GUEST_FACT_LABELS.checkIn;
  var CHECK_OUT_LABEL = GUEST_FACT_LABELS.checkOut;
  function ticketDate(label, part, end) {
    const time2 = part.datetime === void 0 ? `<time>${escapeHtml(part.date)}</time>` : `<time datetime="${escapeHtml(part.datetime)}">${escapeHtml(part.date)}</time>`;
    return `<div class="ui-ticket__date${end ? " ui-ticket__date--end" : ""}"><span class="ui-ticket__label">${label}</span><span class="ui-ticket__day">${escapeHtml(part.day)}</span>${time2}${part.time === void 0 ? "" : `<span class="ui-ticket__time">${escapeHtml(part.time)}</span>`}</div>`;
  }
  function ticketHtml(parts) {
    return `<section class="ui-ticket" aria-label="Your stay"><div><p class="ui-ticket__eyebrow">${escapeHtml(parts.eyebrow ?? "Your stay")}</p><h2 class="ui-ticket__name">${escapeHtml(parts.title)}</h2></div><div class="ui-ticket__dates">${ticketDate(CHECK_IN_LABEL, parts.checkIn, false)}<span class="ui-ticket__arrow" aria-hidden="true">\u2192</span>${ticketDate(CHECK_OUT_LABEL, parts.checkOut, true)}</div><p class="ui-ticket__foot">${escapeHtml(parts.foot)}</p></section>`;
  }
  function breakdownHtml(parts) {
    const money = (value) => `<span class="ui-price-breakdown__value">${escapeHtml(value)}</span>`;
    const total = parts.total === void 0 ? "" : `<div><p class="ui-price-breakdown__label">${escapeHtml(parts.totalLabel ?? GUEST_FACT_LABELS.allInStayTotal)}</p><p class="ui-money-total">${escapeHtml(parts.total)}</p></div>`;
    const deposit = parts.deposit === void 0 ? "" : `<p class="ui-price-breakdown__row">${parts.depositCollected ? `${GUEST_GLOSSARY.refundableSecurityDeposit} collected` : GUEST_FACT_LABELS.refundableSecurityDeposit}: ${money(parts.deposit)}</p>`;
    const due = parts.due === void 0 ? "" : `<p class="ui-price-breakdown__due">${GUEST_FACT_LABELS.amountDueNow}: ${money(parts.due)}</p>`;
    const thisPayment = parts.thisPayment === void 0 ? "" : `<p class="ui-price-breakdown__due">${GUEST_FACT_LABELS.thisPayment}: ${money(parts.thisPayment)}</p>`;
    const paid = parts.paid === void 0 ? "" : `<p class="ui-price-breakdown__paid">${GUEST_FACT_LABELS.amountPaid}: ${money(parts.paid)}</p>`;
    const next = parts.next === void 0 ? "" : `<p class="ui-price-breakdown__row payment-current-component">${GUEST_FACT_LABELS.nextPayment}: ${money(parts.next)}</p>`;
    const classes = parts.band ? "ui-price-breakdown ui-price-breakdown--band" : "ui-panel ui-price-breakdown";
    return `<section class="${classes}" aria-label="Price breakdown">${parts.condition ? `<p class="ui-price-breakdown__condition">${escapeHtml(parts.condition)}</p>` : ""}${total}${deposit}${due}${thisPayment}${paid}${next}</section>`;
  }
  function unitTilesHtml(tiles2) {
    return `<ul class="ui-tiles" aria-label="Stay facts">${tiles2.map((tile) => `<li class="ui-tiles__tile">${icon(tile.icon)}${escapeHtml(tile.text)}</li>`).join("")}</ul>`;
  }
  function unitLocationHtml(where) {
    return `<p class="unit-detail-location">${icon("pin")}${escapeHtml(where)}</p>`;
  }
  function unitTitleHtml(title) {
    return `<h2 class="unit-detail-title">${escapeHtml(title)}</h2>`;
  }
  function unitAboutHtml(description) {
    return `<h2 class="unit-detail-about-heading">${escapeHtml(UNIT_DETAIL_ABOUT_HEADING)}</h2><p class="unit-detail-description">${escapeHtml(description)}</p>`;
  }
  function deadlineBannerHtml(input) {
    const minutes = minutesUntil(input.deadlineIso, input.now);
    const remaining = `${minutes} ${minutes === 1 ? "minute" : "minutes"} left`;
    const deadline = `${escapeHtml(input.label)} <time datetime="${escapeHtml(input.deadlineIso)}">${escapeHtml(formatWAT(input.deadlineIso))}</time>`;
    return `<p class="ui-banner ui-banner--warning payment-deadline${input.countdown ? " offer-deadline" : ""}">${icon("clock")}<span>${input.countdown ? `<span class="waiting-deadline-time">${deadline}</span> \xB7 <span class="waiting-countdown">${remaining}</span>` : `${deadline} \xB7 ${remaining}`}${input.consequence ? `<br>${escapeHtml(input.consequence)}` : ""}</span></p>`;
  }
  function offerScreenHtml(content, ticket, breakdown, options = {}) {
    const headingTag = options.headingTag ?? "h1";
    const form = (path, label, primary, surfaceId) => `<form method="post" action="${escapeHtml(path)}">${surfaceId === void 0 ? "" : `<input type="hidden" name="surfaceId" value="${escapeHtml(surfaceId)}">`}<button class="ui-button ui-button--${primary ? "primary" : "secondary"}" type="submit">${escapeHtml(label)}</button></form>`;
    const live = content.state === "live";
    const banner = live ? deadlineBannerHtml({
      label: "Pay by",
      deadlineIso: content.deadlineIso,
      now: new Date(content.serverNow),
      countdown: true,
      consequence: content.consequence
    }) : content.state === "expired" ? `<p class="ui-banner ui-banner--neutral offer-deadline">${icon("clock")}<span>The deadline was <time datetime="${escapeHtml(content.deadlineIso)}">${escapeHtml(formatWAT(content.deadlineIso))}</time><br>${escapeHtml(content.consequence)}</span></p>` : "";
    const policies = live ? `<section class="ui-panel offer-policies" aria-label="Before you pay"><h2>Before you pay</h2><p>${escapeHtml(content.provider)}</p>${content.policies.map((section) => `<section><h3>${escapeHtml(section.heading)}</h3><ul>${section.items.map((text2) => `<li>${escapeHtml(text2)}</li>`).join("")}</ul></section>`).join("")}${content.notes.map((text2) => `<p>${escapeHtml(text2)}</p>`).join("")}</section>` : "";
    const actions = content.accept ? `<div class="ui-action-bar ui-action-bar--sticky offer-actions"><div><strong>${escapeHtml(content.amount)}</strong><span class="ui-price-breakdown__label">${GUEST_FACT_LABELS.amountDueNow}</span></div>${form(content.accept.path, GUEST_PAYMENT_COPY.accept, true, content.accept.surfaceId)}</div>` : `<div class="offer-actions request-actions">${form(content.conversationPath, "Back to your conversation", true)}${content.searchPath ? form(content.searchPath, "Find other stays", false) : ""}</div>`;
    return `<section class="offer-screen" data-offer-state="${content.state}" data-server-now="${escapeHtml(content.serverNow)}"><header class="request-head offer-head" data-page="booking-record"><p class="ui-eyebrow">Conditional Booking Offer</p><${headingTag}>${escapeHtml(content.title)}</${headingTag}><span class="ui-status ui-status--${live ? "success" : content.state === "expired" || content.state === "closed" ? "danger" : "warning"}">${escapeHtml(content.status)}</span></header>${banner}${ticket}${live ? breakdown : ""}${policies}${content.steps.length ? `<section class="ui-panel"><h2>What happens next</h2>${stepsHtml(content.steps)}</section>` : ""}${actions}</section>`;
  }
  function paymentLayoutHtml(input) {
    const headingTag = input.headingTag ?? "h1";
    const actions = input.actions === void 0 || input.actions === "" ? "" : `<div class="payment-actions ui-action-bar ui-action-bar--sticky">${input.actions}</div>`;
    return `<section class="payment-screen" data-payment-state="${escapeHtml(input.state)}"${input.serverNow === void 0 ? "" : ` data-server-now="${escapeHtml(input.serverNow)}"`}><header class="request-head payment-head" data-page="booking-record"><p class="ui-eyebrow">${escapeHtml(input.eyebrow)}</p><${headingTag}>${escapeHtml(input.title)}</${headingTag}>${input.status === void 0 ? "" : statusHtml(input.tone, input.status)}</header>${input.banner ?? ""}${input.ticket ?? ""}${input.breakdown ?? ""}${(input.sections ?? []).join("")}${actions}</section>`;
  }
  function paymentScreenHtml(content, ticket, breakdown, slots) {
    const banner = content.deadlineIso === void 0 ? "" : deadlineBannerHtml({
      label: "Pay by",
      deadlineIso: content.deadlineIso,
      now: new Date(content.serverNow),
      ...slots.countdown ? { countdown: true } : {}
    });
    return paymentLayoutHtml({
      state: content.state,
      eyebrow: "Booking payment",
      title: content.title,
      tone: content.tone,
      status: content.status,
      banner,
      ticket,
      breakdown,
      sections: [
        ...content.schedule ? [`${content.schedule.currentPeriod === void 0 ? "" : `<p>${escapeHtml(content.schedule.currentPeriod)}</p>`}${paymentScheduleHtml(content.schedule)}`] : [],
        `<p class="payment-explanation">${escapeHtml(content.explanation)}</p>`,
        ...content.choice ? [paymentChoiceHtml(content.choice)] : slots.sections === void 0 ? [] : [slots.sections],
        ...content.steps.length ? [
          `<section class="ui-panel payment-steps"><h2>What happens next</h2>${stepsHtml(content.steps)}</section>`
        ] : []
      ],
      actions: content.choice ? "" : slots.actions ?? "",
      serverNow: content.serverNow,
      ...slots.headingTag === void 0 ? {} : { headingTag: slots.headingTag }
    });
  }
  function paymentChoiceHtml(input) {
    const method = (value, label, help, checked = false) => `<label><input type="radio" name="method" value="${value}"${checked ? " checked" : ""} aria-labelledby="method-${value}-label" aria-describedby="method-${value}-help"><span class="ui-field"><strong id="method-${value}-label">${escapeHtml(label)}</strong><span id="method-${value}-help" class="ui-field__hint">${escapeHtml(help)}</span></span></label>`;
    const methods = `<fieldset class="ui-segmented payment-choice-methods"><legend class="ui-sr-only">Payment method</legend>${method("card", GUEST_PAYMENT_COPY.card, GUEST_PAYMENT_COPY.cardHelp, true)}${input.providerTransfer ? method("bank_transfer", GUEST_PAYMENT_COPY.transfer, GUEST_PAYMENT_COPY.transferHelp) : ""}${input.manualAction ? method("manual_transfer", GUEST_PAYMENT_COPY.manual, GUEST_PAYMENT_COPY.manualHelp) : ""}</fieldset>`;
    return `<form method="post" action="${escapeHtml(input.action)}" class="payment-choice-form"><section class="ui-panel payment-choice" aria-label="Choose how to pay"><h2>How would you like to pay?</h2>${methods}</section><div class="payment-actions ui-action-bar ui-action-bar--sticky"><button class="ui-button ui-button--primary ui-button--block" type="submit">Continue to stay payment \xB7 ${escapeHtml(input.amount)}</button></div></form>`;
  }
  function stepsHtml(items, options) {
    const cls = options?.compact ? "ui-steps ui-steps--compact" : "ui-steps";
    return `<ol class="${cls}">${items.map((item, index) => `<li><span class="ui-steps__number">${index + 1}</span><span>${escapeHtml(item)}</span></li>`).join("")}</ol>`;
  }
  function confirmationExtensionHtml(extension) {
    const outcome = extension.outcome === void 0 ? "" : `<p data-extension-outcome="${escapeHtml(extension.outcome)}">${escapeHtml(GUEST_EXTENSION_COPY[extension.outcome])}</p>`;
    if (extension.requested) {
      const rows = extensionFactRows(extension.requested.facts, formatNgnKobo, formatWAT(extension.requested.respondBy));
      return `<section class="ui-panel" aria-labelledby="extension-requested-heading" data-extension-requested><h2 id="extension-requested-heading">${escapeHtml(GUEST_EXTENSION_COPY.heading)}</h2><p>${escapeHtml(GUEST_EXTENSION_COPY.requested)}</p>${extensionFactsDlHtml(rows)}</section>`;
    }
    const button = extension.offered ? `<div class="request-actions"><button class="ui-button ui-button--secondary ui-button--block" type="button" data-extension-open>${escapeHtml(GUEST_EXTENSION_COPY.action)}</button></div>` : "";
    return `<section class="ui-panel" aria-labelledby="extension-heading" data-extension-step><h2 id="extension-heading">${escapeHtml(GUEST_EXTENSION_COPY.heading)}</h2>${outcome}${button}</section>`;
  }
  function extensionFactsDlHtml(rows) {
    return `<dl class="ui-facts ui-facts--stacked">${rows.map((row) => `<dt>${escapeHtml(row.label)}</dt><dd data-extension-fact="${escapeHtml(row.key)}">${escapeHtml(row.value)}</dd>`).join("")}</dl>`;
  }
  function confirmationNoticeHtml(notice) {
    if (notice.kind === "action") return `<div class="request-actions"><button class="ui-button ui-button--secondary ui-button--block" type="button" data-notice-open>${escapeHtml(GUEST_NOTICE_COPY.action)}</button></div>`;
    return `<section class="ui-panel" aria-labelledby="notice-recorded-heading" data-notice-recorded><h2 id="notice-recorded-heading">${escapeHtml(GUEST_NOTICE_COPY.recordedHeading)}</h2><p>${escapeHtml(GUEST_NOTICE_COPY.recordedLead)}</p>${noticeFactsDlHtml(notice.facts)}</section>`;
  }
  function confirmationScreenHtml(content, ticket, breakdown) {
    return `<section class="confirmed-screen"><header class="ui-page__header request-head" data-page="booking-record"><p class="ui-eyebrow">Your booking</p><h2>Reservation confirmed</h2>${statusHtml("success", "Stay payment verified")}</header>${ticket}${breakdown}${content.notice ? confirmationNoticeHtml(content.notice) : ""}${content.extension ? confirmationExtensionHtml(content.extension) : ""}<div class="confirmation-reference"><dl class="ui-facts ui-facts--stacked"><dt>Booking reference</dt><dd>${escapeHtml(content.bookingReference)}</dd></dl></div><section class="ui-panel request-next" aria-label="Before you arrive"><h2>Before you arrive</h2>${stepsHtml(content.steps)}<a class="ui-button ui-button--primary ui-button--block" href="${escapeHtml(content.conversationHref)}">Ask about arrival</a></section><div class="request-actions">${content.scheduleHref ? `<a class="ui-button ui-button--secondary ui-button--block" href="${escapeHtml(content.scheduleHref)}">View payment schedule</a>` : ""}</div><details class="ui-panel booking-details" id="booking-details"><summary class="ui-button ui-button--secondary ui-button--block">Full contract terms</summary><p>${escapeHtml(content.details)}</p></details></section>`;
  }
  function signInOfferHtml(content) {
    return `<section class="ui-panel" data-sign-in-offer aria-labelledby="sign-in-offer-title"><h2 id="sign-in-offer-title">${escapeHtml(GUEST_ACCOUNT_COPY.offerTitle)}</h2><p>${escapeHtml(GUEST_ACCOUNT_COPY.offerIntro)}</p><form method="post" action="/account/sign-in"><div class="ui-field"><label class="ui-field__label" for="sign-in-offer-email">${escapeHtml(GUEST_ACCOUNT_COPY.emailLabel)}</label><input id="sign-in-offer-email" name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" maxlength="254" required value="${escapeHtml(content.email)}"></div><input type="hidden" name="return" value="${escapeHtml(content.returnPath)}"><button class="ui-button ui-button--secondary ui-button--block" type="submit">${escapeHtml(GUEST_ACCOUNT_COPY.offerButton)}</button></form></section>`;
  }
  function paymentScheduleHtml(schedule) {
    const periods = schedule.periods.map((text2) => `<li>${escapeHtml(text2)}</li>`).join("");
    return `<section class="ui-panel" aria-label="${escapeHtml(schedule.heading)}"><h2>${escapeHtml(schedule.heading)}</h2><p>${escapeHtml(schedule.firstPeriodOnly)}</p><ol>${periods}</ol></section>`;
  }
  function requestScreenHtml(content, ticket, breakdown, actionTotal) {
    const form = (action, primary) => `<form method="post" action="${escapeHtml(action.path)}">${action.surfaceId === void 0 ? "" : `<input type="hidden" name="surfaceId" value="${escapeHtml(action.surfaceId)}">`}<button class="ui-button ui-button--${primary ? "primary" : "secondary"} ui-button--block" type="submit"${action.surfaceId === "" ? " disabled" : ""}>${escapeHtml(action.label)}</button></form>`;
    const who = content.guests === void 0 ? "" : `<section class="ui-panel request-guests" aria-label="Who's staying"><h2>Who's staying</h2><dl class="ui-facts ui-facts--stacked"><dt>Guests</dt><dd>${escapeHtml(content.guests)}</dd>${content.selfBooking === void 0 ? "" : `<dt>You're booking for yourself</dt><dd>${content.selfBooking ? "Yes" : "No"}</dd>`}</dl>${content.changeHref === void 0 ? "" : `<a class="ui-link" href="${escapeHtml(content.changeHref)}">Change dates or guests${icon("arrow-right")}</a>`}</section>`;
    const edit = content.edit;
    const editor = edit === void 0 ? "" : `<section class="ui-panel request-edit"><h2>${GUEST_REQUEST_EDIT_COPY.heading}</h2>${edit.error ? `<p id="request-edit-error" class="ui-field__error" role="alert">${escapeHtml(edit.error)}</p>` : ""}<form class="ui-field" method="post" action="${escapeHtml(edit.route)}"><input type="hidden" name="surfaceId" value="${escapeHtml(content.primary.surfaceId ?? "")}"><details${edit.error ? " open" : ""}><summary class="ui-button ui-button--secondary">${GUEST_REQUEST_EDIT_COPY.dates}</summary><div class="ui-field"><label for="request-check-in">${GUEST_FACT_LABELS.checkIn}</label><input id="request-check-in" type="date" name="checkIn" value="${escapeHtml(edit.entered?.checkIn ?? edit.checkIn)}"${edit.error ? ' aria-invalid="true" aria-describedby="request-edit-error"' : ""} required></div><div class="ui-field"><label for="request-check-out">${GUEST_FACT_LABELS.checkOut}</label><input id="request-check-out" type="date" name="checkOut" value="${escapeHtml(edit.entered?.checkOut ?? edit.checkOut)}"${edit.error ? ' aria-invalid="true" aria-describedby="request-edit-error"' : ""} required></div></details><details${edit.error ? " open" : ""}><summary class="ui-button ui-button--secondary">${GUEST_REQUEST_EDIT_COPY.guests}</summary><div class="ui-field"><label for="request-party-size">${GUEST_REQUEST_EDIT_COPY.guestCount}</label><input id="request-party-size" type="number" name="partySize" value="${escapeHtml(edit.entered?.partySize ?? String(edit.partySize))}"${edit.error ? ' aria-invalid="true" aria-describedby="request-edit-error"' : ""} min="1" required></div></details><button class="ui-button ui-button--secondary ui-button--block" type="submit">${GUEST_REQUEST_EDIT_COPY.save}</button></form><a class="ui-button ui-button--secondary ui-button--block" href="${escapeHtml(edit.contactHref)}">${GUEST_REQUEST_EDIT_COPY.phone}</a></section>`;
    const banner = content.banner === void 0 ? "" : `<p class="ui-banner ui-banner--neutral">${icon("info")}<span>${escapeHtml(content.banner)}</span></p>`;
    const deadline = content.deadline === void 0 ? "" : `<p class="request-deadline"><time class="waiting-deadline-time" datetime="${escapeHtml(content.deadline.iso)}">${escapeHtml(content.deadline.text)}</time><span class="waiting-countdown"></span></p>`;
    const editable = content.state === "draft" || content.state === "review";
    const sum = editable && actionTotal !== void 0 ? `<p class="ui-action-bar__sum"><strong>${escapeHtml(actionTotal)}</strong><span class="ui-money-metadata">${GUEST_GLOSSARY.allInStayTotal}</span></p>` : "";
    return `<section class="request-screen" data-request-state="${content.state}"><header class="ui-page__header request-head" data-page="booking-record"><p class="ui-eyebrow">${GUEST_GLOSSARY.bookingRequest}</p><h2>${escapeHtml(content.title)}</h2>${statusHtml(content.tone, content.status)}</header>${banner}<div class="request-ticket">${ticket}</div>${who}${editor}<div class="request-breakdown">${breakdown}</div>${content.schedule === void 0 ? "" : paymentScheduleHtml(content.schedule)}${content.provider === void 0 ? "" : `<p class="request-provider">${escapeHtml(content.provider)}</p>`}${content.sentAt === void 0 ? "" : `<p class="ui-field__hint">${escapeHtml(content.sentAt)}</p>`}${deadline}<section class="ui-panel request-next"><h2>What happens next</h2>${stepsHtml(content.steps)}</section>${content.notes.length ? `<div class="request-notes">${content.notes.map((note) => `<p>${escapeHtml(note)}</p>`).join("")}</div>` : ""}<div class="request-actions${editable ? " ui-action-bar ui-action-bar--sticky" : ""}">${sum}${form(content.primary, true)}${content.secondary === void 0 ? "" : form(content.secondary, false)}</div></section>`;
  }
  function statusHtml(tone, text2) {
    return statusBadge(text2, tone);
  }
  function demoListingChipHtml() {
    return `<span class="ui-chip ui-chip--demo" data-demo-listing>${escapeHtml(GUEST_FACT_LABELS.demoListing)}</span>`;
  }
  function photoCountHtml(count) {
    if (count === void 0 || !Number.isInteger(count) || count < 2) return "";
    return `<span class="ui-stay-card__count">${icon("grid")}<span aria-hidden="true">1 / ${count}</span><span class="ui-sr-only">${count} photos</span></span>`;
  }
  function stayPhotoHtml(parts) {
    const demoLabel = parts.demoListing === true ? `<span class="ui-stay-card__label">${demoListingChipHtml()}</span>` : "";
    return parts.photoSrc === void 0 ? `<div class="ui-stay-card__photo ui-stay-card__photo--empty" role="img" aria-label="Photos are not available for ${escapeHtml(parts.title)}">${icon("photo")}Photos not available</div>` : `<div class="ui-stay-card__media"><img class="ui-stay-card__photo" src="${escapeHtml(parts.photoSrc)}" alt="Photo of ${escapeHtml(parts.title)}" width="800" height="600" loading="lazy" decoding="async" referrerpolicy="no-referrer">${demoLabel}${photoCountHtml(parts.photoCount)}</div>`;
  }
  function stayCardInnerHtml(parts) {
    const href = escapeHtml(parts.href);
    const facts = parts.facts.map(
      (fact) => `<span class="ui-fact">${icon(fact.icon)}${escapeHtml(fact.text)}</span>`
    ).join("");
    const deposit = parts.deposit === void 0 ? "" : `<p class="ui-money-metadata">+ ${escapeHtml(parts.deposit)} ${GUEST_FACT_LABELS.refundableSecurityDeposit}</p>`;
    const bodyDemo = parts.photoSrc === void 0 && parts.demoListing === true ? `<span class="ui-stay-card__label">${demoListingChipHtml()}</span>` : "";
    return `${stayPhotoHtml(parts)}<div class="ui-stay-card__body">${bodyDemo}<p class="ui-stay-card__where">${icon("pin")}${escapeHtml(parts.where)}</p><h2 class="ui-stay-card__title"><a href="${href}">${escapeHtml(parts.title)}</a></h2><div class="ui-stay-card__facts" aria-label="Stay facts">${facts}</div><div class="ui-stay-card__total"><p class="ui-money-total">${escapeHtml(parts.total)}</p><p class="ui-money-metadata">${escapeHtml(parts.totalLabel)}</p>${deposit}</div><a class="ui-button ui-button--primary ui-button--block ui-stay-card__view" href="${href}">${GUEST_GLOSSARY.viewUnit}<span class="ui-sr-only">: ${escapeHtml(parts.title)}</span></a></div>`;
  }
  function resultRowPartsHtml(parts) {
    const thumb = parts.photoSrc === void 0 ? icon("photo") : `<img src="${escapeHtml(parts.photoSrc)}" alt="" width="64" height="64" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;
    return `<a class="ui-result-row" href="${escapeHtml(parts.href)}"><span class="ui-result-row__thumb">${thumb}</span><span class="ui-result-row__body"><span class="ui-result-row__title">${escapeHtml(parts.title)}</span><span class="ui-result-row__price">${escapeHtml(parts.total)} <span>${escapeHtml(parts.totalLabel)}</span></span></span>${icon("chevron-right")}</a>`;
  }
  function switchDividerHtml(mode) {
    return `<p class="ui-switch-divider"><span class="ui-switch-divider__text"><span class="ui-agent-mark" aria-hidden="true">${icon(mode.persona.icon)}</span>${escapeHtml(guestModeSwitchAnnouncement(GUEST_MODE_CHOOSER.conciergeLabel(mode.label)))}</span></p>`;
  }
  function noticeFactsDlHtml(facts) {
    const rows = noticeFactRows(facts, formatNgnKobo);
    const cells = rows.map((row) => {
      const attribute = row.key === "newLastNight" ? ` data-new-last-night="${escapeHtml(row.raw)}"` : row.key === "refund" ? ` data-refund-kobo="${escapeHtml(row.raw)}"` : row.key === "owed" ? ` data-owed-kobo="${escapeHtml(row.raw)}"` : "";
      return `<dt>${escapeHtml(row.label)}</dt><dd${attribute}>${escapeHtml(row.value)}</dd>`;
    }).join("");
    return `<dl class="ui-facts ui-facts--stacked">${cells}</dl>`;
  }
  var PLAN_GROUP_LABELS = {
    needs_action: GUEST_PLANS_COPY.needsAction,
    in_progress: GUEST_PLANS_COPY.inProgress,
    past: GUEST_PLANS_COPY.past
  };

  // apps/local-guest/src/listing-gallery.ts
  var photosWord = (count) => `${count} ${count === 1 ? "photo" : "photos"}`;
  var LISTING_GALLERY_STYLE = [
    ".listing-gallery{container-type:inline-size;display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-2);min-width:0;position:relative}",
    ".listing-gallery__track{display:flex;gap:var(--space-2);min-width:0;margin:0;padding:0;list-style:none;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;scrollbar-width:thin;border-radius:var(--radius-card);touch-action:manipulation}",
    "@media (pointer:coarse){.listing-gallery__track{scrollbar-width:none}.listing-gallery__track::-webkit-scrollbar{display:none}}",
    ".listing-gallery__track:focus-visible{outline:3px solid var(--color-focus);outline-offset:2px}",
    ".listing-gallery__item{flex:0 0 100%;min-width:0;scroll-snap-align:start}",
    ".listing-gallery__open{position:relative;display:block;height:100%;border-radius:var(--radius-card);overflow:hidden;background:var(--color-surface-subtle)}",
    ".listing-gallery__open:focus-visible{outline:3px solid var(--color-focus);outline-offset:-3px}",
    ".listing-gallery__open img,.listing-gallery__open .photo-fallback{display:block;width:100%!important;height:100%!important;max-width:none!important;min-height:0!important;margin:0!important;aspect-ratio:4/3;object-fit:cover!important;border-radius:0!important}",
    ".listing-gallery__count{justify-self:end;margin:0;padding:var(--space-1) var(--space-3);border-radius:var(--radius-pill);background:var(--color-surface-subtle);color:var(--color-text-secondary);font-size:var(--font-size-small)}",
    ".listing-gallery__all{justify-self:start;min-height:var(--control-min-target)}",
    ".listing-gallery__all[hidden]{display:none}",
    "@container (min-width:30rem){",
    ".listing-gallery__track{display:grid;overflow:visible;scroll-snap-type:none;grid-template-columns:2fr 1fr 1fr;grid-auto-flow:dense}",
    ".listing-gallery__item:first-child{grid-row:span 2}",
    ".listing-gallery__item:first-child img,.listing-gallery__item:first-child .photo-fallback{aspect-ratio:auto}",
    '.listing-gallery[data-count="1"] .listing-gallery__track{grid-template-columns:1fr}',
    '.listing-gallery[data-count="1"] .listing-gallery__item:first-child{grid-row:auto}',
    '.listing-gallery[data-count="2"] .listing-gallery__track{grid-template-columns:1fr 1fr}',
    '.listing-gallery[data-count="2"] .listing-gallery__item:first-child{grid-row:auto}',
    '.listing-gallery[data-count="3"] .listing-gallery__track,.listing-gallery[data-count="4"] .listing-gallery__track{grid-template-columns:2fr 1fr}',
    '.listing-gallery[data-count="4"] .listing-gallery__item:first-child{grid-row:span 3}',
    ".listing-gallery__count{display:none}",
    ".listing-gallery.is-enhanced .listing-gallery__item:nth-child(n+6){display:none}",
    ".listing-gallery__item[data-more]{position:relative}",
    ".listing-gallery__item[data-more]::after{content:attr(data-more);position:absolute;inset:0;display:grid;place-items:center;background:rgb(0 0 0/.45);color:var(--color-text-on-viewer);font-weight:650;border-radius:var(--radius-card);pointer-events:none}",
    "}",
    // The viewer: full screen, one photo at a time, swipe or step through; opened only by the script.
    ".listing-viewer{inset:0;width:100%;max-width:none;height:100%;max-height:none;margin:0;padding:0;border:0;background:var(--color-surface-viewer);color:var(--color-text-on-viewer)}",
    ".listing-viewer::backdrop{background:rgb(0 0 0/.6)}",
    ".listing-viewer[open]{display:grid;grid-template-rows:auto minmax(0,1fr)}",
    ".listing-viewer__bar{display:flex;align-items:center;justify-content:space-between;gap:var(--space-3);padding:max(var(--space-2),env(safe-area-inset-top,0px)) max(var(--space-3),env(safe-area-inset-right,0px)) var(--space-2) max(var(--space-3),env(safe-area-inset-left,0px))}",
    ".listing-viewer__count{margin:0;font-size:var(--font-size-body);font-weight:600}",
    ".listing-viewer__track{display:flex;height:100%;min-height:0;margin:0;padding:0;list-style:none;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;scrollbar-width:none;touch-action:manipulation}",
    ".listing-viewer__item{flex:0 0 100%;display:flex;align-items:center;justify-content:center;height:100%;min-width:0;padding:var(--space-2) var(--space-12) max(var(--space-2),env(safe-area-inset-bottom,0px));box-sizing:border-box;scroll-snap-align:start}",
    "@media (max-width:40rem){.listing-viewer__item{padding-inline:max(var(--space-2),env(safe-area-inset-left,0px)) max(var(--space-2),env(safe-area-inset-right,0px))}}",
    ".listing-viewer__item img{display:block;max-width:100%;max-height:100%;width:auto;height:auto;min-height:0;object-fit:contain}",
    ".listing-viewer button{min-width:var(--control-min-target);min-height:var(--control-min-target);border:1px solid currentColor;border-radius:var(--radius-pill);background:var(--color-surface-viewer);color:var(--color-text-on-viewer);font-size:1.25rem;cursor:pointer;touch-action:manipulation}",
    ".listing-viewer button:focus-visible{outline:3px solid var(--color-focus);outline-offset:2px}",
    '.listing-viewer button:disabled,.listing-viewer button[aria-disabled="true"]{opacity:.35;cursor:default}',
    ".listing-viewer__prev,.listing-viewer__next{position:absolute;top:50%;transform:translateY(-50%)}",
    ".listing-viewer__prev{inset-inline-start:var(--space-2)}",
    ".listing-viewer__next{inset-inline-end:var(--space-2)}",
    "@media (prefers-reduced-motion:no-preference){.listing-gallery__track,.listing-viewer__track{scroll-behavior:smooth}}"
  ].join("");
  function watchPhotoFailure(image) {
    if (image.dataset.failureWatched === "true") return;
    image.dataset.failureWatched = "true";
    const failed = () => {
      const fallback2 = image.ownerDocument.createElement("div");
      fallback2.className = "photo-fallback";
      fallback2.setAttribute("role", "img");
      fallback2.setAttribute("aria-label", `${image.alt || "Property photo"} unavailable`);
      fallback2.textContent = "Photo unavailable";
      image.replaceWith(fallback2);
    };
    image.addEventListener("load", () => image.classList.add("is-loaded"), { once: true });
    image.addEventListener("error", failed, { once: true });
    if (image.complete && image.naturalWidth > 0) image.classList.add("is-loaded");
    else if (image.complete && image.getAttribute("src")) failed();
  }
  function buildListingGallery(doc, title, images) {
    const count = images.length;
    const section = doc.createElement("section");
    section.className = "listing-gallery";
    section.setAttribute("aria-label", `Photos of ${title}`);
    section.dataset.count = String(count);
    const track = doc.createElement("ul");
    track.className = "listing-gallery__track";
    track.setAttribute("role", "list");
    track.tabIndex = 0;
    track.setAttribute("aria-label", `${photosWord(count)} of ${title}. Swipe or scroll to see more.`);
    for (const [index, image] of images.entries()) {
      const item = doc.createElement("li");
      item.className = "listing-gallery__item";
      const link = doc.createElement("a");
      link.className = "listing-gallery__open";
      link.href = image.getAttribute("src") ?? "";
      link.dataset.index = String(index);
      if (!image.alt) image.alt = `Photo ${index + 1} of ${title}`;
      const hint = doc.createElement("span");
      hint.className = "ui-sr-only";
      hint.textContent = ", open full size";
      link.append(image, hint);
      item.append(link);
      track.append(item);
    }
    const counter = doc.createElement("p");
    counter.className = "listing-gallery__count";
    counter.setAttribute("aria-live", "polite");
    counter.textContent = photosWord(count);
    const all = doc.createElement("button");
    all.type = "button";
    all.className = "ui-button ui-button--secondary listing-gallery__all";
    all.hidden = true;
    all.textContent = `Show all ${photosWord(count)}`;
    section.append(track, counter, all);
    return section;
  }
  function enhanceListingGallery(gallery) {
    if (gallery.classList.contains("is-enhanced")) return;
    const doc = gallery.ownerDocument;
    const view = doc.defaultView;
    const track = gallery.querySelector(".listing-gallery__track");
    if (!track || !view) return;
    const links = [...track.querySelectorAll(".listing-gallery__open")];
    const count = links.length;
    if (count === 0) return;
    gallery.classList.add("is-enhanced");
    for (const image of track.querySelectorAll("img")) watchPhotoFailure(image);
    const title = (gallery.getAttribute("aria-label") ?? "Photos").replace(/^Photos of /, "");
    const counter = gallery.querySelector(".listing-gallery__count");
    const all = gallery.querySelector(".listing-gallery__all");
    const show = (index) => {
      if (counter) counter.textContent = `Photo ${index + 1} of ${count}`;
    };
    show(0);
    const observer = new view.IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) show(links.indexOf(entry.target.querySelector("a")));
    }, { root: track, threshold: 0.6 });
    for (const item of track.children) observer.observe(item);
    if (count > 5) {
      const fifth = track.children[4];
      if (fifth) fifth.dataset.more = `+${count - 5} more`;
    }
    if (all && count > 1) all.hidden = false;
    let viewer = null;
    const openViewer = (index, opener) => {
      viewer ??= createViewer(doc, title, links.map((link) => ({ src: link.getAttribute("href") ?? "", alt: link.querySelector("img")?.alt || `Photo of ${title}` })));
      viewer.open(index, opener);
    };
    for (const [index, link] of links.entries()) {
      link.addEventListener("click", (event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        openViewer(index, link);
      });
    }
    all?.addEventListener("click", () => openViewer(0, all));
  }
  function createViewer(doc, title, photos) {
    const view = doc.defaultView;
    const count = photos.length;
    const dialog = doc.createElement("dialog");
    dialog.className = "listing-viewer";
    dialog.setAttribute("aria-label", `Photos of ${title}`);
    dialog.setAttribute("closedby", "any");
    const bar = doc.createElement("div");
    bar.className = "listing-viewer__bar";
    const counter = doc.createElement("p");
    counter.className = "listing-viewer__count";
    const close = doc.createElement("button");
    close.type = "button";
    close.className = "listing-viewer__close";
    close.setAttribute("aria-label", "Close photos");
    close.textContent = "\u2715";
    bar.append(counter, close);
    const track = doc.createElement("ul");
    track.className = "listing-viewer__track";
    track.setAttribute("role", "list");
    for (const photo of photos) {
      const item = doc.createElement("li");
      item.className = "listing-viewer__item";
      const image = doc.createElement("img");
      image.src = photo.src;
      image.alt = photo.alt;
      image.referrerPolicy = "no-referrer";
      image.decoding = "async";
      image.loading = "lazy";
      watchPhotoFailure(image);
      item.append(image);
      track.append(item);
    }
    const prev = doc.createElement("button");
    prev.type = "button";
    prev.className = "listing-viewer__prev";
    prev.setAttribute("aria-label", "Previous photo");
    prev.textContent = "\u2039";
    const next = doc.createElement("button");
    next.type = "button";
    next.className = "listing-viewer__next";
    next.setAttribute("aria-label", "Next photo");
    next.textContent = "\u203A";
    const announcer2 = doc.createElement("p");
    announcer2.className = "ui-sr-only";
    announcer2.setAttribute("aria-live", "polite");
    dialog.append(bar, track, prev, next, announcer2);
    doc.body.append(dialog);
    let current = 0;
    let opener = null;
    let pendingIndex = null;
    const SCROLL_SETTLE_TOLERANCE_PX = 2;
    const clampIndex = (index) => Math.max(0, Math.min(count - 1, index));
    const show = (index) => {
      counter.textContent = `${index + 1} of ${count}`;
      prev.setAttribute("aria-disabled", String(index === 0));
      next.setAttribute("aria-disabled", String(index === count - 1));
    };
    const announce2 = () => {
      announcer2.textContent = counter.textContent;
    };
    const settle2 = () => {
      pendingIndex = null;
      announce2();
    };
    const stepBase = () => pendingIndex ?? current;
    track.addEventListener("scroll", () => {
      current = clampIndex(Math.round(track.scrollLeft / Math.max(1, track.clientWidth)));
      show(current);
      if (pendingIndex !== null && Math.abs(track.scrollLeft - pendingIndex * track.clientWidth) < SCROLL_SETTLE_TOLERANCE_PX) settle2();
    }, { passive: true });
    track.addEventListener("scrollend", () => {
      if (pendingIndex === null) announce2();
    });
    for (const gesture of ["pointerdown", "touchstart", "wheel"]) track.addEventListener(gesture, () => {
      pendingIndex = null;
    }, { passive: true });
    const go = (index) => {
      const target = clampIndex(index);
      if (Math.abs(track.scrollLeft - target * track.clientWidth) < SCROLL_SETTLE_TOLERANCE_PX) {
        pendingIndex = null;
        current = target;
        show(target);
        announce2();
        return;
      }
      pendingIndex = target;
      show(target);
      track.scrollTo({ left: target * track.clientWidth });
    };
    const stepTo = (index) => {
      if (index >= 0 && index < count) go(index);
    };
    prev.addEventListener("click", () => stepTo(stepBase() - 1));
    next.addEventListener("click", () => stepTo(stepBase() + 1));
    close.addEventListener("click", () => dialog.close());
    dialog.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        stepTo(stepBase() + 1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepTo(stepBase() - 1);
      } else if (event.key === "Home") {
        event.preventDefault();
        go(0);
      } else if (event.key === "End") {
        event.preventDefault();
        go(count - 1);
      }
    });
    dialog.addEventListener("click", (event) => {
      const target = event.target;
      if (target === dialog || target.classList.contains("listing-viewer__item") || target === track) dialog.close();
    });
    dialog.addEventListener("close", () => {
      const from = opener;
      opener = null;
      if (from) view.setTimeout(() => from.focus({ preventScroll: true }), 0);
    });
    return {
      dialog,
      open(index, from) {
        opener = from;
        from.focus({ preventScroll: true });
        dialog.showModal();
        const previous = track.style.scrollBehavior;
        track.style.scrollBehavior = "auto";
        track.scrollLeft = index * track.clientWidth;
        track.style.scrollBehavior = previous;
        pendingIndex = null;
        current = index;
        show(index);
        close.focus();
      }
    };
  }

  // apps/local-guest/src/shortlet-renderers.ts
  var UNIT_PHOTOS_UNAVAILABLE = "No property photos are available yet.";
  function record(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value) ? value : void 0;
  }
  function text(value) {
    return typeof value === "string" && value.trim() !== "" ? value : void 0;
  }
  function list(value) {
    return Array.isArray(value) ? value : [];
  }
  function texts(value) {
    return list(value).flatMap((item) => {
      const line = text(item);
      return line === void 0 ? [] : [line];
    });
  }
  function tiles(value) {
    return list(value).flatMap((item) => {
      const tile = record(item);
      const icon2 = tile?.["icon"];
      const line = text(tile?.["text"]);
      return (icon2 === "bed" || icon2 === "bath" || icon2 === "users") && line !== void 0 ? [{ icon: icon2, text: line }] : [];
    });
  }
  function fromKit(document2, html) {
    const template = document2.createElement("template");
    template.innerHTML = html;
    return template.content;
  }
  function single(relationships, property) {
    const relationship = relationships.find((candidate) => candidate.property === property);
    return relationship?.kind === "single" ? relationship.child : void 0;
  }
  function children(relationships, property) {
    const relationship = relationships.find((candidate) => candidate.property === property);
    return relationship !== void 0 && relationship.kind !== "single" ? relationship.children : [];
  }
  function element(document2, tag, className) {
    const node = document2.createElement(tag);
    node.className = className;
    return node;
  }
  function renderUnitDetail({ document: document2, relationships }) {
    const root = element(document2, "div", "unit-detail-root");
    const gallery = single(relationships, "gallery");
    if (gallery) root.append(gallery);
    const sheet = single(relationships, "sheet");
    if (sheet) root.append(sheet);
    for (const [property, className] of [["amenities", "unit-amenities"], ["supporting", "unit-supporting-info"]]) {
      const nodes = children(relationships, property);
      if (nodes.length === 0) continue;
      const group = element(document2, "div", className);
      group.append(...nodes);
      root.append(group);
    }
    const actionBar = single(relationships, "actionBar");
    if (actionBar) root.append(actionBar);
    return root;
  }
  function renderUnitGallery(resourcePolicy) {
    return ({ document: document2, properties }) => {
      const title = text(properties["title"]) ?? "this apartment";
      const images = list(properties["photos"]).flatMap((item) => {
        const photo = record(item);
        const approved = approvedImage(resourcePolicy, text(photo?.["url"]));
        if (approved === void 0) return [];
        const image = document2.createElement("img");
        image.setAttribute("src", approved);
        image.alt = text(photo?.["alt"]) ?? "";
        return [image];
      });
      if (images.length > 0) return buildListingGallery(document2, title, images);
      const fallback2 = element(document2, "div", "unit-gallery unit-gallery--fallback");
      fallback2.setAttribute("role", "group");
      fallback2.setAttribute("aria-label", "Property photos");
      const missing = element(document2, "p", "unit-photo-missing");
      missing.textContent = UNIT_PHOTOS_UNAVAILABLE;
      fallback2.append(missing);
      return fallback2;
    };
  }
  function renderUnitDetailSheet({ document: document2, properties }) {
    const sheet = element(document2, "section", "unit-detail-sheet");
    sheet.setAttribute("aria-label", "Stay details");
    const html = [];
    if (properties["demo"] === true) html.push(demoListingChipHtml());
    const where = text(properties["where"]);
    if (where) html.push(unitLocationHtml(where));
    const title = text(properties["title"]);
    if (title) html.push(unitTitleHtml(title));
    const facts = tiles(properties["tiles"]);
    if (facts.length > 0) html.push(unitTilesHtml(facts));
    const breakdown = record(properties["breakdown"]);
    const total = text(breakdown?.["total"]);
    if (breakdown && total) {
      const totalLabel = text(breakdown["totalLabel"]);
      const deposit = text(breakdown["deposit"]);
      html.push(breakdownHtml({ total, ...totalLabel ? { totalLabel } : {}, ...deposit ? { deposit } : {} }));
    }
    const extended = texts(properties["extended"]);
    const about = text(properties["about"]);
    sheet.append(fromKit(document2, html.join("")));
    if (extended.length > 0) {
      const block = element(document2, "div", "unit-detail-extended");
      for (const line of extended) {
        const paragraph = element(document2, "p", "ui-money-metadata");
        paragraph.textContent = line;
        block.append(paragraph);
      }
      sheet.append(block);
    }
    if (about) sheet.append(fromKit(document2, unitAboutHtml(about)));
    return sheet;
  }
  function renderUnitActionBar({ document: document2, properties, relationships }) {
    const bar = element(document2, "div", "ui-action-bar ui-action-bar--sticky unit-action-bar");
    const total = text(properties["total"]);
    const totalLabel = text(properties["totalLabel"]);
    if (total || totalLabel) {
      const sum = element(document2, "p", "ui-action-bar__sum");
      if (total) {
        const strong = document2.createElement("strong");
        strong.textContent = total;
        sum.append(strong);
      }
      if (totalLabel) {
        const meta = element(document2, "span", "ui-money-metadata");
        meta.textContent = totalLabel;
        sum.append(meta);
      }
      bar.append(sum);
    }
    const actions = single(relationships, "child");
    if (actions) {
      if (actions.nodeType === 1) actions.classList.add("unit-actions");
      bar.append(actions);
    }
    return bar;
  }
  function approvedImage(resourcePolicy, url) {
    if (url === void 0) return void 0;
    const approved = resourcePolicy?.({ kind: "image", url });
    return approved === void 0 || approved.trim() === "" ? void 0 : approved;
  }
  function asElement(node) {
    return node !== void 0 && node.nodeType === 1 ? node : void 0;
  }
  function openStayFrom(link, view) {
    if (!link || !view) return;
    link.addEventListener("click", (event) => {
      event.preventDefault();
      view.click();
    });
  }
  function renderStayCard(resourcePolicy) {
    return ({ document: document2, properties, relationships }) => {
      const unitId = text(properties["unitId"]) ?? "";
      const photoSrc = approvedImage(resourcePolicy, text(properties["photoUrl"]));
      const photoCount = properties["photoCount"];
      const deposit = text(properties["deposit"]);
      const parts = {
        ...properties["demo"] === true ? { demoListing: true } : {},
        href: `/stays/${encodeURIComponent(unitId)}`,
        title: text(properties["title"]) ?? "",
        where: text(properties["where"]) ?? "",
        facts: tiles(properties["facts"]),
        total: text(properties["total"]) ?? "",
        totalLabel: text(properties["totalLabel"]) ?? "",
        ...deposit === void 0 ? {} : { deposit },
        ...photoSrc === void 0 ? {} : { photoSrc },
        ...typeof photoCount === "number" ? { photoCount } : {}
      };
      const card = element(document2, "article", "stay-card ui-stay-card");
      card.setAttribute("role", "listitem");
      card.setAttribute("data-unit-id", unitId);
      card.append(fromKit(document2, stayCardInnerHtml(parts)));
      const view = asElement(single(relationships, "view"));
      const anchor = card.querySelector(".ui-stay-card__view");
      if (view && anchor) {
        view.classList.add("ui-button", "ui-button--primary", "ui-button--block", "ui-stay-card__view");
        anchor.replaceWith(view);
      } else anchor?.remove();
      openStayFrom(card.querySelector(".ui-stay-card__title a"), view);
      const fit = asElement(single(relationships, "fit"));
      fit?.classList.add("stay-card__fit");
      const after = [...fit ? [fit] : [], ...children(relationships, "notes")];
      if (after.length > 0) card.querySelector(".ui-stay-card__facts")?.after(...after);
      const compare = asElement(single(relationships, "compare"));
      if (compare) {
        compare.classList.add("stay-card__compare", "ui-link");
        (card.querySelector(".ui-stay-card__body") ?? card).append(compare);
      }
      return card;
    };
  }
  function renderStayResults(resourcePolicy, onCompareBoth) {
    return ({ document: document2, properties, relationships }) => {
      const results = element(document2, "div", "stay-results");
      const cards = children(relationships, "cards");
      const rows = list(properties["rows"]).flatMap((item) => {
        const row = record(item);
        const unitId = text(row?.["unitId"]);
        const title = text(row?.["title"]);
        const total = text(row?.["total"]);
        const totalLabel = text(row?.["totalLabel"]);
        if (!unitId || !title || !total || !totalLabel) return [];
        const photoSrc = approvedImage(resourcePolicy, text(row?.["photoUrl"]));
        return [{ unitId, parts: { href: `/stays/${encodeURIComponent(unitId)}`, title, where: "", facts: [], total, totalLabel, ...photoSrc === void 0 ? {} : { photoSrc } } }];
      });
      if (rows.length > 0) {
        const rowList = element(document2, "div", "ui-result-rows");
        rowList.setAttribute("role", "list");
        rowList.setAttribute("aria-label", "Stays for your search");
        for (const row of rows) {
          const link = fromKit(document2, resultRowPartsHtml(row.parts)).firstElementChild;
          if (!link) continue;
          const card = cards.map(asElement).find((candidate) => candidate?.getAttribute("data-unit-id") === row.unitId);
          openStayFrom(link, card?.querySelector(".ui-stay-card__view"));
          const item = document2.createElement("div");
          item.setAttribute("role", "listitem");
          item.append(link);
          rowList.append(item);
        }
        results.append(rowList);
        if (rows.length === 2 && onCompareBoth) {
          const both = element(document2, "button", "ui-link ui-result-rows__compare");
          both.setAttribute("type", "button");
          both.append(fromKit(document2, `See both side by side${icon("arrow-right")}`));
          both.addEventListener("click", () => onCompareBoth());
          results.append(both);
        }
      }
      const grid = element(document2, "div", "stay-grid");
      grid.setAttribute("role", "list");
      grid.setAttribute("aria-label", "Stay search results");
      grid.append(...cards);
      results.append(grid);
      return results;
    };
  }
  function renderStayComparison({ document: document2, properties, relationships }) {
    const heads = texts(properties["heads"]);
    const table = element(document2, "div", "ui-compare");
    table.setAttribute("role", "table");
    table.setAttribute("aria-label", "Compare stays");
    const line = (modifier) => {
      const row = element(document2, "div", `ui-compare__row compare-row${modifier === "" ? "" : ` ${modifier}`}`);
      row.setAttribute("role", "row");
      table.append(row);
      return row;
    };
    const head = line("ui-compare__row--head");
    const corner = document2.createElement("div");
    corner.setAttribute("role", "columnheader");
    head.append(corner);
    for (const title of heads) {
      const heading = element(document2, "div", "ui-compare__head");
      heading.setAttribute("role", "columnheader");
      heading.textContent = title;
      head.append(heading);
    }
    for (const item of list(properties["rows"])) {
      const row = record(item);
      const key3 = text(row?.["key"]);
      if (!key3) continue;
      const attribute = line("");
      const label = element(document2, "h3", "ui-compare__key");
      label.setAttribute("role", "rowheader");
      label.textContent = key3;
      attribute.append(label);
      const cells = list(row?.["cells"]);
      heads.forEach((title, index) => {
        const values = record(cells[index]);
        const cell = element(document2, "div", "compare-cell ui-compare__cell");
        cell.setAttribute("role", "cell");
        const unit = element(document2, "small", "compare-cell__unit");
        unit.textContent = text(values?.["unit"]) ?? title;
        const value = document2.createElement("p");
        value.textContent = typeof values?.["value"] === "string" ? values["value"] : "";
        cell.append(unit, value);
        attribute.append(cell);
      });
    }
    const actions = children(relationships, "actions");
    if (actions.length > 0) {
      const row = line("ui-compare__row--actions");
      row.append(document2.createElement("div"));
      for (const action of actions) {
        asElement(action)?.classList.add("ui-compare__cell");
        row.append(action);
      }
    }
    return table;
  }
  function ticketEnd(value) {
    const end = record(value);
    const day = text(end?.["day"]);
    const date2 = text(end?.["date"]);
    if (day === void 0 || date2 === void 0) return void 0;
    const datetime = text(end?.["datetime"]);
    return { day, date: date2, ...datetime === void 0 ? {} : { datetime } };
  }
  function renderStayTicket({ document: document2, properties }) {
    const title = text(properties["title"]);
    const checkIn = ticketEnd(properties["checkIn"]);
    const checkOut = ticketEnd(properties["checkOut"]);
    const foot = text(properties["foot"]);
    if (title === void 0 || checkIn === void 0 || checkOut === void 0 || foot === void 0) {
      return document2.createElement("div");
    }
    const parts = { title, checkIn, checkOut, foot };
    return fromKit(document2, ticketHtml(parts)).firstElementChild ?? document2.createElement("div");
  }
  function renderPriceBreakdown({ document: document2, properties }) {
    const parts = {
      ...properties["depositCollected"] === true ? { depositCollected: true } : {},
      ...optionalText("condition", text(properties["condition"])),
      ...optionalText("total", text(properties["total"])),
      ...optionalText("totalLabel", text(properties["totalLabel"])),
      ...optionalText("deposit", text(properties["deposit"])),
      ...optionalText("due", text(properties["due"])),
      ...optionalText("thisPayment", text(properties["thisPayment"])),
      ...optionalText("paid", text(properties["paid"])),
      ...optionalText("next", text(properties["next"]))
    };
    return fromKit(document2, breakdownHtml(parts)).firstElementChild ?? document2.createElement("div");
  }
  function optionalText(key3, value) {
    return value === void 0 ? {} : { [key3]: value };
  }
  function createShortletRenderers(options = {}) {
    const catalogId = SHORTLET_DISCOVERY_CATALOG_ID;
    return [
      { catalogId: SHORTLET_BOOKING_CATALOG_ID, component: STAY_TICKET_COMPONENT, render: renderStayTicket },
      { catalogId: SHORTLET_BOOKING_CATALOG_ID, component: PRICE_BREAKDOWN_COMPONENT, render: renderPriceBreakdown },
      { catalogId, component: UNIT_DETAIL_COMPONENT, render: renderUnitDetail },
      { catalogId, component: UNIT_GALLERY_COMPONENT, render: renderUnitGallery(options.resourcePolicy) },
      { catalogId, component: UNIT_DETAIL_SHEET_COMPONENT, render: renderUnitDetailSheet },
      { catalogId, component: UNIT_ACTION_BAR_COMPONENT, render: renderUnitActionBar },
      { catalogId, component: STAY_CARD_COMPONENT, render: renderStayCard(options.resourcePolicy) },
      { catalogId, component: STAY_RESULTS_COMPONENT, render: renderStayResults(options.resourcePolicy, options.onCompareBoth) },
      { catalogId, component: STAY_COMPARISON_COMPONENT, render: renderStayComparison }
    ];
  }

  // apps/local-guest/src/shortlet-runtime.ts
  function createGuestWebRuntime(options) {
    catalogueIds(options.catalogues);
    const resourcePolicy = options.resourcePolicy ?? (() => void 0);
    const hostRenderers = createShortletRenderers({
      resourcePolicy,
      ...options.onCompareBoth === void 0 ? {} : { onCompareBoth: options.onCompareBoth }
    });
    const created = createBasicWebRuntime({
      additionalCatalogs: options.catalogues.map(catalogRegistrationFor),
      additionalRenderers: options.catalogues.flatMap((composed) => rendererRegistrationsFor(composed, resourcePolicy, hostRenderers)),
      ...options.safety === void 0 ? {} : { runtime: { safety: options.safety } },
      basic: { resourcePolicy },
      ...options.onServerEvent === void 0 ? {} : { rendering: { onServerEvent: options.onServerEvent } }
    });
    if (!created.ok) throw new Error("Unable to create the guest Weaver web runtime", { cause: created.error });
    return created.value;
  }
  function createShortletWebRuntime(options = {}) {
    return createGuestWebRuntime({ ...options, catalogues: SHORTLET_COMPOSED_CATALOGUES });
  }

  // apps/local-guest/src/quick-replies.ts
  function isRecord3(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  function isPositiveInteger(value) {
    return typeof value === "number" && Number.isSafeInteger(value) && value >= 1;
  }
  function exactKeys(value, expected) {
    const actual = Object.keys(value).sort();
    const sorted = [...expected].sort();
    return actual.length === sorted.length && actual.every((key3, index) => key3 === sorted[index]);
  }
  function isQuickReplyEdit(value) {
    if (!isRecord3(value)) return false;
    if (value.field === "guests") return exactKeys(value, ["field", "partySize"]) && isPositiveInteger(value.partySize);
    if (value.field === "where") return exactKeys(value, ["field", "area"]) && typeof value.area === "string" && value.area.length > 0 && value.area.length <= 120;
    if (value.field === "when") {
      return exactKeys(value, ["field", "checkIn", "nights"]) && typeof value.checkIn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.checkIn) && !Number.isNaN(Date.parse(`${value.checkIn}T00:00:00Z`)) && isPositiveInteger(value.nights);
    }
    return false;
  }
  function isQuickReplyList(value) {
    if (!Array.isArray(value)) return void 0;
    const replies = [];
    for (const item of value) {
      if (!isRecord3(item) || typeof item.label !== "string" || item.label === "") continue;
      if (typeof item.domain === "string" && item.domain.length > 0 && item.domain.length <= 120 && item.edit === void 0 && (item.taskId === void 0 || typeof item.taskId === "string") && exactKeys(item, item.taskId === void 0 ? ["label", "domain"] : ["label", "domain", "taskId"])) {
        replies.push({ label: item.label, domain: item.domain, ...item.taskId === void 0 ? {} : { taskId: item.taskId } });
        continue;
      }
      if (exactKeys(item, ["label"])) {
        replies.push({ label: item.label });
        continue;
      }
      if (isQuickReplyEdit(item.edit) && exactKeys(item, ["label", "edit"])) replies.push({ label: item.label, edit: item.edit });
    }
    return replies;
  }

  // apps/local-guest/src/turn-budget.ts
  var SCOPE_CLASSIFIER_BUDGET_MS = 8e3;
  var PLANNER_REQUEST_TIMEOUT_MS = 2e4;
  var MAX_PLANNER_TOOL_ROUNDS = 4;
  var PLANNER_PROVIDER_ATTEMPTS = 2;
  var SERVER_TURN_MAX_MS = SCOPE_CLASSIFIER_BUDGET_MS + MAX_PLANNER_TOOL_ROUNDS * PLANNER_PROVIDER_ATTEMPTS * PLANNER_REQUEST_TIMEOUT_MS;
  var CLIENT_TURN_TRANSPORT_MARGIN_MS = PLANNER_REQUEST_TIMEOUT_MS;
  var CLIENT_TURN_TIMEOUT_MS = SERVER_TURN_MAX_MS + CLIENT_TURN_TRANSPORT_MARGIN_MS;
  var CLIENT_REQUEST_TIMEOUT_MS = 1e4;
  var TURN_STILL_WORKING_AFTER_MS = 1e4;

  // apps/local-guest/src/stale-surface-response.ts
  function changedElsewhereRecovery(code) {
    if (code === "EXPIRED_SURFACE") return { kind: "expired" };
    if (code === "STALE_SURFACE" || code === "STALE_ACTION") return { kind: "stale" };
    if (code === "ARTIFACT_MISMATCH") return { kind: "stale", message: GUEST_CHANGED_ELSEWHERE.message };
    return void 0;
  }

  // apps/local-guest/src/a2ui-accessibility.ts
  function isRecord4(value) {
    return typeof value === "object" && value !== null;
  }
  function accessibleNameFor(visibleText, label) {
    return label.toLocaleLowerCase().includes(visibleText.toLocaleLowerCase()) ? label : `${visibleText}: ${label}`;
  }
  function labelledControls(messages) {
    const components = /* @__PURE__ */ new Map();
    for (const message of messages) {
      if (!isRecord4(message) || !isRecord4(message.updateComponents)) continue;
      const list2 = message.updateComponents.components;
      if (!Array.isArray(list2)) continue;
      for (const component of list2) {
        if (!isRecord4(component) || typeof component.id !== "string" || typeof component.component !== "string") continue;
        components.set(component.id, component);
      }
    }
    const controls = [];
    for (const component of components.values()) {
      if (component.component !== "Button") continue;
      const label = component.accessibility?.label;
      if (typeof label !== "string" || label.trim() === "") continue;
      const visibleText = component.child === void 0 ? void 0 : components.get(component.child)?.text;
      if (typeof visibleText !== "string" || visibleText.trim() === "") continue;
      const visible = visibleText.trim();
      const accessible = label.trim();
      controls.push({ visibleText: visible, accessibleLabel: accessible, name: accessibleNameFor(visible, accessible) });
    }
    return controls;
  }
  function applyAccessibilityLabels(mount, messages) {
    const controls = labelledControls(messages);
    if (controls.length === 0) return;
    const buttons = Array.from(mount.querySelectorAll('button[data-a2ui-component="Button"]'));
    const used = /* @__PURE__ */ new Set();
    for (const control of controls) {
      const button = buttons.find((candidate) => !used.has(candidate) && candidate.textContent?.trim() === control.visibleText);
      if (!button) continue;
      used.add(button);
      button.setAttribute("aria-label", control.name);
    }
  }

  // apps/local-guest/src/contact-field.ts
  function contactFieldAttributes(purpose) {
    return purpose === "phone" ? { type: "tel", inputMode: "tel", autocomplete: "tel" } : { type: "email", inputMode: "email", autocomplete: "email" };
  }

  // apps/local-guest/src/turn-cancel.ts
  function combinedAbortSignal(user, timeoutMs, any = typeof AbortSignal.any === "function" ? (signals) => AbortSignal.any(signals) : void 0) {
    const timeout = AbortSignal.timeout(timeoutMs);
    if (any !== void 0) return any([user, timeout]);
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (user.aborted) abort();
    else user.addEventListener("abort", abort, { once: true });
    timeout.addEventListener("abort", abort, { once: true });
    return controller.signal;
  }
  function guestRequestInit(body, timeoutMs, userSignal, extraHeaders) {
    const signal = userSignal === void 0 ? AbortSignal.timeout(timeoutMs) : combinedAbortSignal(userSignal, timeoutMs);
    if (body === void 0) return extraHeaders ? { signal, headers: extraHeaders } : { signal };
    return {
      method: "POST",
      headers: { "Content-Type": "application/json", ...extraHeaders ?? {} },
      body: JSON.stringify(body),
      signal
    };
  }
  function syncComposerSubmitLoading(button, loading) {
    const label = loading ? "Working\u2026" : "Send";
    button.disabled = loading;
    button.setAttribute("aria-busy", String(loading));
    button.setAttribute("aria-label", label);
    if (!button.querySelector("svg")) {
      button.textContent = label;
    }
  }

  // apps/local-guest/src/turn-stream.ts
  function createSseFrameParser(onFrame) {
    let buffer = "";
    let currentEvent = "message";
    let dataLines = [];
    const dispatch = () => {
      if (dataLines.length === 0) {
        currentEvent = "message";
        return;
      }
      const event = currentEvent;
      const data = dataLines.join("\n");
      currentEvent = "message";
      dataLines = [];
      onFrame({ event, data });
    };
    const processLine = (rawLine) => {
      const line = rawLine.endsWith("\r") ? rawLine.slice(0, -1) : rawLine;
      if (line === "") {
        dispatch();
        return;
      }
      if (line.startsWith(":")) return;
      const colon = line.indexOf(":");
      const field2 = colon === -1 ? line : line.slice(0, colon);
      let value = colon === -1 ? "" : line.slice(colon + 1);
      if (value.startsWith(" ")) value = value.slice(1);
      if (field2 === "event") {
        currentEvent = value || "message";
      } else if (field2 === "data") {
        dataLines.push(value);
      }
    };
    return {
      push(chunk) {
        buffer += chunk;
        for (; ; ) {
          const nl = buffer.indexOf("\n");
          if (nl === -1) break;
          const line = buffer.slice(0, nl);
          buffer = buffer.slice(nl + 1);
          processLine(line);
        }
      },
      finish() {
        if (buffer.length > 0) {
          processLine(buffer);
          buffer = "";
        }
        dispatch();
      }
    };
  }

  // apps/local-guest/src/image-layout.ts
  var IMAGE_SHAPE_HINT = { width: 800, height: 600 };
  function positive(value) {
    const parsed = Number(value);
    return value !== null && Number.isFinite(parsed) && parsed > 0 ? parsed : void 0;
  }
  function reserveSpace(image) {
    const width = positive(image.getAttribute("width"));
    const height = positive(image.getAttribute("height"));
    if (width !== void 0 && height !== void 0) return;
    if (width === void 0 && height === void 0 && image.complete && image.naturalWidth > 0 && image.naturalHeight > 0) {
      image.setAttribute("width", String(image.naturalWidth));
      image.setAttribute("height", String(image.naturalHeight));
      return;
    }
    const ratio = IMAGE_SHAPE_HINT.height / IMAGE_SHAPE_HINT.width;
    if (width !== void 0) image.setAttribute("height", String(Math.round(width * ratio)));
    else if (height !== void 0) image.setAttribute("width", String(Math.round(height / ratio)));
    else {
      image.setAttribute("width", String(IMAGE_SHAPE_HINT.width));
      image.setAttribute("height", String(IMAGE_SHAPE_HINT.height));
    }
  }
  function applyImageLayout(mount) {
    const images = Array.from(mount.querySelectorAll("img"));
    images.forEach((image, index) => {
      reserveSpace(image);
      if (index === 0) {
        image.loading = "eager";
        image.setAttribute("fetchpriority", "high");
      } else {
        image.loading = "lazy";
        image.removeAttribute("fetchpriority");
      }
    });
  }

  // apps/local-guest/src/guest-turn-recovery.ts
  function turnEntriesSince(timeline, text2) {
    for (let index = timeline.length - 1; index >= 0; index -= 1) {
      const entry = timeline[index];
      if (entry?.role === "user") return entry.text === text2 ? timeline.slice(index + 1) : void 0;
    }
    return void 0;
  }

  // apps/local-guest/src/response-mode.ts
  function assertValidResponseMode(value) {
    if (value === void 0) return;
    if (validateModePresentation(value) === void 0) throw new Error("Invalid response mode");
  }
  function readResponseMode(value) {
    return validateModePresentation(value);
  }
  function applyResponseModeTo(root, value) {
    const mode = readResponseMode(value);
    if (mode === void 0 || root.dataset.mode === mode.id) return false;
    root.dataset.mode = mode.id;
    return true;
  }
  var COLOUR_PATTERN = /^(?:#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|(?:rgb|rgba|hsl|hsla)\([0-9.,%\s/+-]+\))$/;
  function validateThemeColour(value) {
    if (typeof value !== "string") return null;
    const colour = value.trim();
    return COLOUR_PATTERN.test(colour) ? colour : null;
  }
  function writeThemeColour(metas, readTint) {
    const colour = validateThemeColour(readTint());
    if (colour === null) return;
    for (const meta of metas) meta.content = colour;
  }
  function applyResponseModeAndThemeColour(root, metas, readTint, value) {
    if (!applyResponseModeTo(root, value)) return;
    writeThemeColour(metas, readTint);
  }
  function refreshThemeColourOnSchemeChange(root, metas, readTint) {
    if (root.dataset.theme !== "system") return;
    writeThemeColour(metas, readTint);
  }

  // apps/local-guest/src/mode-switch-transition.ts
  var MODE_SWITCH_TYPE = "mode-switch";
  function modeSwitchChanges(currentModeId, value) {
    const mode = readResponseMode(value);
    return mode !== void 0 && mode.id !== currentModeId;
  }
  function runModeSwitch(update, environment) {
    if (environment.start === void 0 || environment.reducedMotion || environment.transitionRunning) {
      update();
      return "instant";
    }
    const start = environment.start;
    try {
      settle(start({ update, types: [MODE_SWITCH_TYPE] }));
      return "typed";
    } catch {
    }
    try {
      settle(start(update));
      return "untyped";
    } catch {
    }
    update();
    return "instant";
  }
  function settle(transition) {
    if (typeof transition !== "object" || transition === null) return;
    for (const key3 of ["finished", "ready", "updateCallbackDone"]) {
      const promise = transition[key3];
      if (typeof promise === "object" && promise !== null && typeof promise.then === "function") {
        promise.then(void 0, () => void 0);
      }
    }
  }

  // apps/local-guest/src/mode-choice.ts
  function chooseModes(verticals) {
    if (verticals === void 0) return [];
    const counts = /* @__PURE__ */ new Map();
    const validated = [];
    for (const vertical of verticals) {
      const presentation = validateModePresentation(vertical.presentation);
      if (presentation === void 0) continue;
      counts.set(presentation.id, (counts.get(presentation.id) ?? 0) + 1);
      validated.push({ domain: vertical.domain, presentation });
    }
    return validated.filter((choice) => counts.get(choice.presentation.id) === 1);
  }
  function showsModeChooser(choices) {
    return choices.length >= 2;
  }
  function markIsControl(choices, humanState) {
    return showsModeChooser(choices) && !humanState;
  }
  function startBeforeTurn(choices, previewDomain2, committedModeId) {
    if (previewDomain2 === void 0) return void 0;
    const preview = choices.find((choice) => choice.domain === previewDomain2);
    if (preview === void 0 || preview.presentation.id === committedModeId) return void 0;
    return preview;
  }

  // apps/local-guest/src/mode-announcement.ts
  function createModeAnnouncements() {
    let lastModeId;
    let held;
    return {
      applyResponse(value) {
        const mode = readResponseMode(value);
        if (mode === void 0) return void 0;
        if (lastModeId !== void 0 && lastModeId !== mode.id) {
          held = guestModeSwitchAnnouncement(GUEST_MODE_CHOOSER.conciergeLabel(mode.label));
          lastModeId = mode.id;
          return held;
        }
        lastModeId = mode.id;
        return void 0;
      },
      politeText(text2) {
        if (held === void 0) return text2;
        const switchText = held;
        held = void 0;
        return text2.trim() === "" ? switchText : `${switchText} ${text2}`;
      },
      flush() {
        const switchText = held;
        held = void 0;
        return switchText;
      }
    };
  }

  // apps/local-guest/src/lane-cache.ts
  var LANE_CACHE_LIMIT = 4;
  var LaneCache = class {
    #limit;
    #threadId;
    #lanes = /* @__PURE__ */ new Map();
    constructor(threadId2, limit = LANE_CACHE_LIMIT) {
      this.#threadId = threadId2;
      this.#limit = limit;
    }
    get size() {
      return this.#lanes.size;
    }
    get threadId() {
      return this.#threadId;
    }
    has(taskId) {
      return this.#lanes.has(taskId);
    }
    /** Reads a lane and makes it the most recently used. */
    get(taskId) {
      const lane = this.#lanes.get(taskId);
      if (lane === void 0) return void 0;
      this.#lanes.delete(taskId);
      this.#lanes.set(taskId, lane);
      return lane;
    }
    /** Reads a lane without changing its order. */
    peek(taskId) {
      return this.#lanes.get(taskId);
    }
    /** Adds a lane as the most recently used. Returns the handles dropped to stay within the cap (least recently used first). */
    put(taskId, handle, rows = [], scrollTop = 0) {
      this.#lanes.delete(taskId);
      this.#lanes.set(taskId, { handle, rows, scrollTop });
      const evicted = [];
      while (this.#lanes.size > this.#limit) {
        const oldest = this.#lanes.keys().next().value;
        if (oldest === void 0) break;
        const lane = this.#lanes.get(oldest);
        this.#lanes.delete(oldest);
        if (lane !== void 0) evicted.push(lane.handle);
      }
      return evicted;
    }
    /** Records the server's rows and/or the scroll position for a cached lane. Does not change the order. */
    remember(taskId, patch) {
      const lane = this.#lanes.get(taskId);
      if (lane === void 0) return;
      if (patch.rows !== void 0) lane.rows = patch.rows;
      if (patch.scrollTop !== void 0) lane.scrollTop = patch.scrollTop;
    }
    /** Drops every lane whose task the server no longer lists (fail closed). Returns the dropped handles. */
    retain(serverTaskIds) {
      const dropped = [];
      for (const [taskId, lane] of [...this.#lanes]) {
        if (serverTaskIds.includes(taskId)) continue;
        this.#lanes.delete(taskId);
        dropped.push(lane.handle);
      }
      return dropped;
    }
    /** Clears the cache when the thread id changes. Returns every handle dropped (empty when the thread is the same). */
    bindThread(threadId2) {
      if (threadId2 === this.#threadId) return [];
      this.#threadId = threadId2;
      const dropped = [...this.#lanes.values()].map((lane) => lane.handle);
      this.#lanes.clear();
      return dropped;
    }
    /** The task ids, least recently used first. */
    order() {
      return [...this.#lanes.keys()];
    }
  };
  function planSwitch(cache, request) {
    const listed = request.serverTaskIds.includes(request.target);
    const cached = listed ? cache.peek(request.target) : void 0;
    const base = {
      sendEvent: true,
      history: "replace",
      focus: request.origin === "switcher" ? "lane-heading" : "keep",
      scrollBehavior: request.reducedMotion ? "instant" : "auto"
    };
    if (!listed) return { ...base, show: "none", scroll: "none" };
    if (cached === void 0) return { ...base, show: "fresh", scroll: "none" };
    return { ...base, show: "cached", scroll: "restore", scrollTop: cached.scrollTop };
  }
  function timelinesEqual(a, b) {
    if (a.length !== b.length) return false;
    return a.every((row, index) => row.role === b[index]?.role && row.text === b[index]?.text);
  }
  function serverRowsMatch(cachedServerRows, serverRows) {
    return timelinesEqual(serverSourced(cachedServerRows), serverSourced(serverRows));
  }
  function serverSourced(rows) {
    return rows.filter((row) => row.role !== "user");
  }
  function stripsControlsOnLeave(outcome) {
    return outcome !== "pending";
  }

  // apps/local-guest/src/agent-mark-state.ts
  var BUSY_STATES = ["thinking", "working", "responding"];
  function nextAgentMarkState(current, event) {
    if (current === "human") return "human";
    switch (event.type) {
      case "turn-started":
        return "thinking";
      case "tool-started":
        return current === "thinking" || current === "working" ? "working" : current;
      case "reply-landed":
        return "responding";
      case "mode-suggested":
        return "suggesting";
      case "response-settled":
        return current === "responding" ? "idle" : current;
      case "turn-ended":
        return current === "thinking" || current === "working" ? "idle" : current;
      case "turn-refused":
        return "resting";
      case "composer-changed":
        if (event.focusedWithText) return BUSY_STATES.includes(current) ? current : "listening";
        return current === "listening" ? "idle" : current;
    }
  }

  // apps/local-guest/src/guest-surface-fallback.ts
  function mountGuestSurfaceOrFallback(options) {
    const result = options.attemptMount();
    if (result.ok) return result;
    options.mount.replaceChildren();
    options.mount.dataset.renderer = "fallback";
    const document2 = options.mount.ownerDocument;
    const box = document2.createElement("div");
    box.className = "surface-fallback";
    const text2 = document2.createElement("p");
    text2.textContent = options.surface.textFallback ?? fallbackSummary(options.surface);
    box.appendChild(text2);
    if (options.surface.conventionalRoute) {
      const link = document2.createElement("a");
      link.href = options.surface.conventionalRoute;
      link.className = "fallback-link";
      link.textContent = options.surface.conventionalRouteLabel ?? "Open full details";
      box.appendChild(link);
      options.onConventionalRouteFallback?.();
    }
    options.mount.appendChild(box);
    return result;
  }

  // apps/local-guest/src/client.ts
  function renderAskSubject(subject) {
    const host = requiredElement("ask-subject");
    if (subject === void 0) {
      host.hidden = true;
      host.replaceChildren();
      return;
    }
    const section = document.createElement("section");
    section.className = "ui-ask-subject";
    section.dataset.askSubject = subject.kind;
    section.setAttribute("aria-label", subject.label);
    const label = document.createElement("p");
    label.className = "ui-ask-subject__label";
    label.textContent = subject.label;
    section.append(label);
    if (subject.title !== void 0) {
      const title = document.createElement("p");
      title.className = "ui-ask-subject__title";
      title.textContent = subject.title;
      section.append(title);
    }
    host.replaceChildren(section);
    host.hidden = false;
  }
  function requiredElement(id) {
    const element2 = document.getElementById(id);
    if (!element2) throw new Error(`Missing guest shell element: ${id}`);
    return element2;
  }
  var chatStream = document.getElementById("chat-stream");
  var transcript = requiredElement("transcript");
  var workspaceRegion = requiredElement("workspace-region");
  var activeWorkspace = requiredElement("active-workspace");
  var workspaceReopen = requiredElement("workspace-reopen");
  var composerForm = requiredElement("composer");
  var composerInput = requiredElement("composer-input");
  var composerSubmit = requiredElement("composer-submit");
  var announcer = requiredElement("announcer");
  var errorAnnouncer = requiredElement("error-announcer");
  var emptyState = requiredElement("empty-state");
  var routeHeading = requiredElement("route-heading");
  var workingStatus = requiredElement("working-status");
  var turnCancel = requiredElement("turn-cancel");
  var journeyRail = requiredElement("journey-rail");
  var taskRail = requiredElement("task-rail");
  var verticalStarters = requiredElement("vertical-starters");
  var taskStepHeader = requiredElement("task-step-header");
  var criteriaStrip = requiredElement("criteria-strip");
  var criteriaPanel = document.getElementById("criteria-panel");
  var criteriaEditor = requiredElement("criteria-editor");
  var criteriaStatus = requiredElement("criteria-status");
  var criteriaToggle = requiredElement("criteria-toggle");
  var criteriaResults = document.getElementById("criteria-results");
  var criteriaSummary = requiredElement("criteria-summary");
  var newConversationButton = requiredElement("new-conversation");
  var newConversationConfirm = requiredElement(
    "new-conversation-confirm"
  );
  var newConversationStart = requiredElement(
    "new-conversation-start"
  );
  var newConversationCancel = requiredElement(
    "new-conversation-cancel"
  );
  var mobileSheetDialog = document.getElementById("mobile-sheet-dialog");
  var mobileSheetTitle = document.getElementById("mobile-sheet-title");
  var mobileSheetBody = document.getElementById("mobile-sheet-body");
  var mobileSheetClose = document.getElementById("mobile-sheet-close");
  var mobileSheetQuery = window.matchMedia("(max-width: 47.999rem)");
  var desktopSplitQuery = window.matchMedia("(min-width: 64rem)");
  function scrollConversationToBottom() {
    if (!desktopSplitQuery.matches && chatStream) {
      chatStream.scrollTop = chatStream.scrollHeight;
      return;
    }
    transcript.scrollTop = transcript.scrollHeight;
  }
  function getThreadId() {
    try {
      const urlParam = new URLSearchParams(window.location.search).get(
        "threadId"
      );
      if (urlParam && /^g-[a-f0-9-]{6,64}$/.test(urlParam)) {
        window.sessionStorage.setItem("shortlet-concierge-thread", urlParam);
        return urlParam;
      }
      const stored = window.sessionStorage.getItem("shortlet-concierge-thread");
      if (stored && /^g-[a-f0-9-]{6,64}$/.test(stored)) return stored;
    } catch {
    }
    const created = `g-${crypto.randomUUID()}`;
    try {
      window.sessionStorage.setItem("shortlet-concierge-thread", created);
    } catch {
    }
    return created;
  }
  function isRecord5(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  function isSafeImageUrl(value) {
    try {
      const parsed = new URL(value);
      const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
      if (parsed.protocol !== "https:" || parsed.username !== "" || parsed.password !== "")
        return false;
      if (hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local") || hostname.endsWith(".internal") || hostname.endsWith(".lan"))
        return false;
      if (hostname.includes(":") || hostname.startsWith("[")) return false;
      if (/^(0\.|10\.|127\.|169\.254\.|192\.0\.0\.|192\.168\.|198\.(18|19)\.|224\.)/.test(
        hostname
      ))
        return false;
      if (/^100\.(6[4-9]|[78]\d|9\d)\./.test(hostname)) return false;
      if (/^172\.(1[6-9]|2\d|3[01])\./.test(hostname)) return false;
      if (hostname === "::1" || hostname.startsWith("fc") || hostname.startsWith("fd") || hostname.startsWith("fe8"))
        return false;
      return true;
    } catch {
      return false;
    }
  }
  function safeImageResourceUrl(value) {
    if (!isSafeImageUrl(value)) return void 0;
    const parsed = new URL(value);
    const localBrowser = window.location.protocol === "http:" && (window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost");
    return localBrowser && parsed.hostname === "pilot-local.invalid" ? `${window.location.origin}${parsed.pathname}` : value;
  }
  function enhanceListingImages(mount) {
    for (const [index, image] of [...mount.querySelectorAll("img")].entries()) {
      image.classList.add("guest-photo");
      image.referrerPolicy = "no-referrer";
      image.decoding = "async";
      image.loading = index === 0 ? "eager" : "lazy";
      if (index === 0) image.fetchPriority = "high";
      watchPhotoFailure(image);
    }
    for (const gallery of mount.querySelectorAll(".listing-gallery"))
      enhanceListingGallery(gallery);
  }
  function organizeSignInOffer(mount, content) {
    const root = mount.querySelector('[data-a2ui-component="Column"]');
    root?.insertAdjacentHTML("beforeend", signInOfferHtml(content));
  }
  function organizeConfirmation(mount, content) {
    const root = mount.querySelector(
      '[data-a2ui-component="Column"]'
    );
    const ticket = root?.querySelector(":scope > .ui-ticket");
    const breakdown = root?.querySelector(
      ":scope > .ui-price-breakdown"
    );
    if (!root || !ticket || !breakdown) return;
    const template = document.createElement("template");
    template.innerHTML = confirmationScreenHtml(
      content,
      ticket.outerHTML,
      breakdown.outerHTML
    );
    root.replaceChildren(template.content);
    const bookingSurfaceId = activePayload?.surfaceId;
    root.querySelector("[data-notice-open]")?.addEventListener("click", () => {
      if (bookingSurfaceId === void 0) return;
      void sendEvent({ name: NOTICE_OPEN_EVENT, surfaceId: bookingSurfaceId, sourceComponentId: "booking-contract-notice-action", timestamp: (/* @__PURE__ */ new Date()).toISOString(), context: { surfaceId: bookingSurfaceId } });
    });
    root.querySelector("[data-extension-open]")?.addEventListener("click", () => {
      if (bookingSurfaceId === void 0) return;
      void sendEvent({ name: EXTENSION_OPEN_EVENT, surfaceId: bookingSurfaceId, sourceComponentId: "booking-contract-extension-action", timestamp: (/* @__PURE__ */ new Date()).toISOString(), context: { surfaceId: bookingSurfaceId } });
    });
    root.querySelector(".request-next a")?.addEventListener("click", (event) => {
      event.preventDefault();
      askShortlet();
    });
  }
  function organizePaymentScreen(mount, content) {
    const root = mount.querySelector(
      '[data-a2ui-component="Column"]'
    );
    const ticket = root?.querySelector(":scope > .ui-ticket");
    const breakdown = root?.querySelector(
      ":scope > .ui-price-breakdown"
    );
    const actions = root?.querySelector(
      ':scope > [data-a2ui-component="Row"]'
    );
    if (!root || !ticket || !breakdown) return;
    const template = document.createElement("template");
    template.innerHTML = paymentScreenHtml(
      content,
      ticket.outerHTML,
      breakdown.outerHTML,
      {
        countdown: true,
        headingTag: "h2",
        ...actions ? { actions: "<div data-payment-action-slot></div>" } : {}
      }
    );
    const slot = template.content.querySelector("[data-payment-action-slot]");
    if (slot && actions) slot.replaceWith(actions);
    if (content.choice && actions) {
      const original = actions.querySelector("button");
      const secondary = actions.querySelectorAll("button")[1];
      const form = template.content.querySelector(".payment-choice-form");
      form?.addEventListener("submit", (event) => {
        if (new FormData(form).get("method") !== "card") return;
        event.preventDefault();
        if (original && !original.disabled) original.click();
      });
      if (secondary && form) {
        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "ui-button ui-button--secondary ui-button--block";
        editButton.textContent = secondary.textContent || "Update payment email";
        editButton.addEventListener("click", () => {
          if (!secondary.disabled) secondary.click();
        });
        form.append(editButton);
      }
      const binding = document.createElement("div");
      binding.hidden = true;
      binding.append(actions);
      root.replaceChildren(template.content, binding);
    } else root.replaceChildren(template.content);
    const countdown = root.querySelector(".waiting-countdown");
    if (countdown && activePayload?.waiting?.kind === "payment-window")
      startCountdown(activePayload.waiting, countdown, true);
  }
  function organizeOfferScreen(mount, content) {
    const root = mount.querySelector(
      '[data-a2ui-component="Column"]'
    );
    const ticket = root?.querySelector(":scope > .ui-ticket");
    const breakdown = root?.querySelector(
      ":scope > .ui-price-breakdown"
    );
    if (!root || !ticket || !breakdown) return;
    const original = root.querySelector("button");
    if (content.accept && !original) return;
    const template = document.createElement("template");
    template.innerHTML = offerScreenHtml(
      content,
      ticket.outerHTML,
      breakdown.outerHTML,
      { headingTag: "h2" }
    );
    const screen = template.content.firstElementChild;
    if (content.accept && original) {
      const binding = document.createElement("div");
      binding.hidden = true;
      binding.append(original);
      screen.querySelector(".offer-actions form")?.addEventListener("submit", (event) => {
        event.preventDefault();
        if (!original.disabled) original.click();
      });
      root.replaceChildren(screen, binding);
    } else root.replaceChildren(screen);
    for (const form of screen.querySelectorAll(
      ".offer-actions form"
    )) {
      if (form.getAttribute("action")?.endsWith("/conversation"))
        form.addEventListener("submit", (event) => {
          event.preventDefault();
          closeWorkspace(workspaceReopen);
        });
    }
    const countdown = screen.querySelector(".waiting-countdown");
    if (countdown && activePayload?.waiting?.kind === "offer-payment-window")
      startCountdown(activePayload.waiting, countdown, true);
  }
  function organizeRequestScreen(mount, content) {
    const root = mount.querySelector(
      '[data-a2ui-component="Column"]'
    );
    const ticket = root?.querySelector(":scope > .ui-ticket");
    const breakdown = root?.querySelector(
      ":scope > .ui-price-breakdown"
    );
    if (!root || !ticket || !breakdown) return;
    const originalAction = root.querySelector("button");
    if ((content.state === "draft" || content.state === "review") && !originalAction)
      return;
    const template = document.createElement("template");
    template.innerHTML = requestScreenHtml(
      content,
      ticket.outerHTML,
      breakdown.outerHTML,
      breakdown.querySelector(".ui-money-total")?.textContent ?? void 0
    );
    const screen = template.content.firstElementChild;
    const primaryForm = screen.querySelector(
      ".request-actions form"
    );
    if (originalAction && (content.state === "draft" || content.state === "review")) {
      const binding = document.createElement("div");
      binding.hidden = true;
      binding.append(originalAction);
      primaryForm?.addEventListener("submit", (event) => {
        event.preventDefault();
        if (!originalAction.disabled) originalAction.click();
      });
      root.replaceChildren(screen, binding);
    } else root.replaceChildren(screen);
    for (const form of screen.querySelectorAll(
      ".request-actions form"
    )) {
      if (new URL(form.action).pathname.endsWith("/conversation"))
        form.addEventListener("submit", (event) => {
          event.preventDefault();
          closeWorkspace(workspaceReopen);
        });
    }
    const change = screen.querySelector(".request-guests a");
    change?.addEventListener("click", (event) => {
      event.preventDefault();
      closeWorkspace(composerInput);
    });
    if (activePayload?.waiting?.kind === "operator-response") {
      screen.dataset.waiting = "operator-response";
      const countdown = screen.querySelector(".waiting-countdown");
      if (countdown) startCountdown(activePayload.waiting, countdown);
    }
  }
  var comparingBoth = false;
  async function compareBoth() {
    if (comparingBoth) return;
    comparingBoth = true;
    const compareButtons = () => [...activeWorkspace.querySelectorAll(".ui-stay-card")].map(
      (card) => card.querySelector(".stay-card__compare")
    );
    const picked = (button) => button?.textContent?.trim() === GUEST_COMPARE_LABELS.unpick;
    try {
      const [first, second] = compareButtons();
      if (first && second) {
        if (picked(first) || picked(second)) {
          (picked(first) ? second : first).click();
          return;
        }
        first.click();
        for (let waited = 0; waited < 1e4; waited += 50) {
          await new Promise((resolve) => setTimeout(resolve, 50));
          const [fresh, next] = compareButtons();
          if (picked(fresh) && next) {
            next.click();
            return;
          }
        }
      }
      const message = "The comparison could not be opened. Open See all results and choose Compare on each stay.";
      addTurn("assistant", message);
      announce(message, true);
    } finally {
      comparingBoth = false;
    }
  }
  function enhanceDiscoveryCarousel(mount) {
    const grid = mount.querySelector(".stay-grid");
    if (!grid) return;
    const cards = [...grid.querySelectorAll(":scope > .stay-card")];
    if (cards.length < 2) return;
    grid.setAttribute("aria-roledescription", "carousel");
    grid.setAttribute("aria-label", "Stay search results");
    for (const [index, card] of cards.entries()) {
      card.setAttribute("role", "group");
      card.setAttribute("aria-roledescription", "slide");
      card.setAttribute("aria-label", `${index + 1} of ${cards.length}`);
    }
    const nav = document.createElement("nav");
    nav.className = "stay-carousel__nav";
    nav.setAttribute("aria-label", "Choose a stay");
    const status = document.createElement("p");
    status.className = "sr-only";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    const dots = [];
    let activeIndex = 0;
    const setActive = (nextIndex, announceSlide) => {
      if (nextIndex < 0 || nextIndex >= dots.length) return;
      activeIndex = nextIndex;
      for (const [index, dot] of dots.entries()) {
        if (index === nextIndex) dot.setAttribute("aria-current", "true");
        else dot.removeAttribute("aria-current");
      }
      if (announceSlide) status.textContent = `Stay ${nextIndex + 1} of ${cards.length}`;
    };
    for (const [index, card] of cards.entries()) {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "stay-carousel__dot";
      dot.setAttribute("aria-label", `Go to stay ${index + 1} of ${cards.length}`);
      if (index === 0) dot.setAttribute("aria-current", "true");
      dot.addEventListener("click", () => {
        setActive(index, true);
        grid.scrollTo({ left: card.offsetLeft - grid.offsetLeft, behavior: "auto" });
      });
      dots.push(dot);
      nav.append(dot);
    }
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const idx = cards.indexOf(entry.target);
            if (idx !== -1 && idx !== activeIndex) setActive(idx, true);
          }
        },
        { root: grid, threshold: 0.6 }
      );
      for (const card of cards) observer.observe(card);
    }
    grid.after(nav, status);
  }
  function compactUnitDetailActionBar(mount) {
    const bar = mount.querySelector(".unit-action-bar");
    const actions = bar?.querySelector(".unit-actions");
    if (!bar || !actions) return;
    const primary = actions.querySelector('[data-a2ui-variant="primary"]');
    const secondary = [...actions.querySelectorAll("button")].filter((btn) => btn !== primary);
    if (!primary || secondary.length === 0) return;
    const secondaryRow = document.createElement("div");
    secondaryRow.className = "unit-secondary-actions";
    for (const btn of secondary) secondaryRow.append(btn);
    bar.before(secondaryRow);
  }
  function enhanceSurfacePresentation(mount, kind) {
    mount.dataset.surfaceKind = kind;
    for (const button of mount.querySelectorAll('button[data-a2ui-component="Button"]'))
      button.classList.add("guest-action");
    for (const field2 of mount.querySelectorAll("input, textarea, select"))
      field2.classList.add("guest-field");
    for (const text2 of mount.querySelectorAll(
      '[data-a2ui-component="Text"]'
    )) {
      const value = text2.textContent?.trim() ?? "";
      const isHeading = /^H[1-6]$/.test(text2.tagName);
      const tone = isHeading ? void 0 : guestStatusTone(value);
      if (tone) text2.classList.add("guest-status", `guest-status--${tone}`);
      if (/^No stays match|^No current matches/i.test(value))
        text2.classList.add("empty-state-title");
    }
    if (kind === "discovery" && activeWorkspace.dataset.mode === "inline-surface")
      enhanceDiscoveryCarousel(mount);
    if (kind === "unit-detail")
      compactUnitDetailActionBar(mount);
    if (activePayload?.requestScreen)
      organizeRequestScreen(mount, activePayload.requestScreen);
    if (activePayload?.confirmation)
      organizeConfirmation(mount, activePayload.confirmation);
    if (activePayload?.offerScreen)
      organizeOfferScreen(mount, activePayload.offerScreen);
    if (activePayload?.paymentScreen)
      organizePaymentScreen(mount, activePayload.paymentScreen);
    if (activePayload?.signInOffer)
      organizeSignInOffer(mount, activePayload.signInOffer);
  }
  function isSafeInternalRoute(value) {
    if (typeof value !== "string" || value === "" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\"))
      return false;
    try {
      return new URL(value, window.location.origin).origin === window.location.origin;
    } catch {
      return false;
    }
  }
  function isStringList(value) {
    return Array.isArray(value) && value.every((item) => typeof item === "string");
  }
  function isWaitingState(value) {
    return isRecord5(value) && ["operator-response", "offer-payment-window", "payment-window"].includes(
      String(value.kind)
    ) && typeof value.heading === "string" && typeof value.deadlineText === "string" && typeof value.deadlineAt === "string" && Number.isFinite(Date.parse(value.deadlineAt)) && typeof value.serverNow === "string" && Number.isFinite(Date.parse(value.serverNow)) && isStringList(value.outcomes) && isStringList(value.meanwhile);
  }
  function isConfirmation(value) {
    return isRecord5(value) && typeof value.bookingReference === "string" && value.bookingReference !== "" && typeof value.depositCollected === "boolean" && isStringList(value.steps) && isSafeInternalRoute(value.conversationHref) && isSafeInternalRoute(value.detailsHref) && typeof value.details === "string";
  }
  function isSignInOffer(value) {
    return isRecord5(value) && typeof value.email === "string" && typeof value.returnPath === "string";
  }
  function isRequestScreen(value) {
    if (!isRecord5(value) || typeof value.state !== "string" || !["draft", "review", "sent", "not-accepted"].includes(value.state) || typeof value.tone !== "string" || !["neutral", "warning", "danger"].includes(value.tone) || typeof value.title !== "string" || typeof value.status !== "string" || !isStringList(value.steps) || !isStringList(value.notes))
      return false;
    const action = (candidate) => isRecord5(candidate) && isSafeInternalRoute(candidate.path) && typeof candidate.label === "string" && (candidate.surfaceId === void 0 || typeof candidate.surfaceId === "string");
    if (!action(value.primary) || value.secondary !== void 0 && !action(value.secondary))
      return false;
    if (["banner", "provider", "guests", "sentAt"].some(
      (key3) => value[key3] !== void 0 && typeof value[key3] !== "string"
    ))
      return false;
    if (value.selfBooking !== void 0 && typeof value.selfBooking !== "boolean")
      return false;
    if (value.changeHref !== void 0 && !isSafeInternalRoute(value.changeHref))
      return false;
    return value.deadline === void 0 || isRecord5(value.deadline) && typeof value.deadline.iso === "string" && Number.isFinite(Date.parse(value.deadline.iso)) && typeof value.deadline.text === "string";
  }
  function isOfferScreen(value) {
    if (!isRecord5(value) || !["live", "expired", "accepted", "closed"].includes(String(value.state)) || ["title", "status", "provider", "consequence", "amount"].some(
      (key3) => typeof value[key3] !== "string"
    ) || typeof value.deadlineIso !== "string" || !Number.isFinite(Date.parse(value.deadlineIso)) || typeof value.serverNow !== "string" || !Number.isFinite(Date.parse(value.serverNow)) || !isStringList(value.steps) || !isStringList(value.notes) || !Array.isArray(value.policies) || !value.policies.every((section) => isRecord5(section) && typeof section.heading === "string" && isStringList(section.items)) || !isSafeInternalRoute(value.conversationPath) || value.searchPath !== void 0 && !isSafeInternalRoute(value.searchPath))
      return false;
    return value.accept === void 0 || value.state === "live" && isRecord5(value.accept) && isSafeInternalRoute(value.accept.path) && typeof value.accept.surfaceId === "string" && value.accept.surfaceId !== "";
  }
  function isPaymentScreen(value) {
    return isRecord5(value) && ["ready", "handoff"].includes(String(value.state)) && ["success", "warning", "danger", "neutral"].includes(String(value.tone)) && ["title", "status", "explanation"].every(
      (key3) => typeof value[key3] === "string"
    ) && typeof value.serverNow === "string" && Number.isFinite(Date.parse(value.serverNow)) && (value.deadlineIso === void 0 || typeof value.deadlineIso === "string" && Number.isFinite(Date.parse(value.deadlineIso))) && isStringList(value.steps) && (value.choice === void 0 || value.state === "ready" && isRecord5(value.choice) && isSafeInternalRoute(value.choice.action) && typeof value.choice.providerTransfer === "boolean" && typeof value.choice.amount === "string" && (value.choice.manualAction === void 0 || isSafeInternalRoute(value.choice.manualAction)));
  }
  function isSurfacePayload(value) {
    if (!isRecord5(value) || typeof value.surfaceId !== "string" || value.surfaceId.trim() === "" || !Array.isArray(value.a2uiMessages))
      return false;
    if (value.mode !== void 0 && value.mode !== "text" && value.mode !== "inline-surface" && value.mode !== "focused-surface")
      return false;
    if (value.status !== void 0 && (typeof value.status !== "string" || ![
      "active",
      "superseded",
      "stale",
      "expired",
      "deleted",
      "fallback"
    ].includes(value.status)))
      return false;
    if (value.summary !== void 0 && typeof value.summary !== "string")
      return false;
    if (value.textFallback !== void 0 && typeof value.textFallback !== "string")
      return false;
    if (value.conventionalRouteLabel !== void 0 && typeof value.conventionalRouteLabel !== "string")
      return false;
    if (value.waiting !== void 0 && !isWaitingState(value.waiting))
      return false;
    if (value.requestScreen !== void 0 && !isRequestScreen(value.requestScreen))
      return false;
    if (value.confirmation !== void 0 && !isConfirmation(value.confirmation))
      return false;
    if (value.signInOffer !== void 0 && !isSignInOffer(value.signInOffer))
      return false;
    if (value.offerScreen !== void 0 && !isOfferScreen(value.offerScreen))
      return false;
    if (value.paymentScreen !== void 0 && !isPaymentScreen(value.paymentScreen))
      return false;
    return value.conventionalRoute === void 0 || isSafeInternalRoute(value.conventionalRoute);
  }
  var JOURNEY_STATE_TEXT = {
    done: "completed",
    current: "current step",
    failed: "not completed",
    upcoming: "not started"
  };
  function isJourney(value) {
    if (!isRecord5(value) || typeof value.current !== "string" || !Array.isArray(value.steps) || value.steps.length === 0)
      return false;
    return value.steps.every(
      (step) => isRecord5(step) && typeof step.id === "string" && typeof step.label === "string" && typeof step.state === "string" && step.state in JOURNEY_STATE_TEXT
    );
  }
  function isCriteria(value) {
    if (!isRecord5(value) || typeof value.key !== "string" || typeof value.editable !== "boolean" || typeof value.canUndo !== "boolean")
      return false;
    if (!Array.isArray(value.areas) || !value.areas.every(
      (area) => isRecord5(area) && typeof area.id === "string" && typeof area.label === "string"
    ))
      return false;
    const labelled = (field2) => field2 === void 0 || isRecord5(field2) && typeof field2.label === "string";
    return labelled(value.where) && labelled(value.when) && labelled(value.guests) && labelled(value.budget);
  }
  function isGuestTask(value) {
    if (!isRecord5(value) || typeof value.taskId !== "string" || typeof value.domain !== "string" || typeof value.domainLabel !== "string" || typeof value.status !== "string" || typeof value.active !== "boolean")
      return false;
    if (value.tone !== void 0 && !["info", "success", "warning", "danger"].includes(String(value.tone)))
      return false;
    return value.badge === void 0 || typeof value.badge === "number" && Number.isInteger(value.badge) && value.badge >= 0;
  }
  function isGuestVertical(value) {
    if (!isRecord5(value) || typeof value.domain !== "string" || typeof value.label !== "string")
      return false;
    return value.description === void 0 || typeof value.description === "string";
  }
  function readGuestResponse(value) {
    if (!isRecord5(value) || typeof value.ok !== "boolean")
      throw new Error("Invalid server response");
    if (value.messages !== void 0 && (!Array.isArray(value.messages) || value.messages.some((message) => typeof message !== "string")))
      throw new Error("Invalid response messages");
    if (value.receipts !== void 0 && (!Array.isArray(value.receipts) || value.receipts.some((receipt) => typeof receipt !== "string")))
      throw new Error("Invalid response receipts");
    if (value.surfaces !== void 0 && (!Array.isArray(value.surfaces) || value.surfaces.some((surface) => !isSurfacePayload(surface))))
      throw new Error("Invalid response surface");
    if (value.journey !== void 0 && !isJourney(value.journey))
      throw new Error("Invalid response journey");
    if (value.criteria !== void 0 && !isCriteria(value.criteria))
      throw new Error("Invalid response criteria");
    if (value.quickReplies !== void 0 && !Array.isArray(value.quickReplies))
      throw new Error("Invalid response quick replies");
    if (value.modeChange !== void 0 && (!isRecord5(value.modeChange) || value.modeChange.reason !== "suggested" || typeof value.modeChange.from !== "string" || typeof value.modeChange.to !== "string" || value.modeChange.undoable !== false || Object.keys(value.modeChange).length !== 4)) throw new Error("Invalid response mode change");
    if (value.tasks !== void 0 && (!Array.isArray(value.tasks) || value.tasks.some((task) => !isGuestTask(task))))
      throw new Error("Invalid response tasks");
    if (value.verticals !== void 0 && (!Array.isArray(value.verticals) || value.verticals.some((vertical) => !isGuestVertical(vertical))))
      throw new Error("Invalid response verticals");
    assertValidResponseMode(value.mode);
    return value;
  }
  var appliedMode = GUEST_MODES.stays;
  var modeAnnouncements = createModeAnnouncements();
  function themeColourMetas() {
    return Array.from(document.querySelectorAll('meta[name="theme-color"]'));
  }
  function readModeTint() {
    return getComputedStyle(document.documentElement).getPropertyValue("--mode-tint");
  }
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    refreshThemeColourOnSchemeChange(document.documentElement, themeColourMetas(), readModeTint);
  });
  function modeSwitchEnvironment() {
    const running = document.activeViewTransition;
    return {
      start: typeof document.startViewTransition === "function" ? (options) => Reflect.apply(document.startViewTransition, document, [options]) : void 0,
      reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      transitionRunning: running !== void 0 && running !== null
    };
  }
  var holdModeSwitchForFirstMessage = false;
  function applyResponseMode(response) {
    const committed = readResponseMode(response.mode);
    appliedMode = committed ?? appliedMode;
    const heldSwitch = modeAnnouncements.applyResponse(response.mode);
    if (heldSwitch !== void 0 && committed !== void 0) addSwitchDivider(committed);
    const update = () => {
      if (committed !== void 0 && appliedMode.id === committed.id) applyResponseModeAndThemeColour(document.documentElement, themeColourMetas(), readModeTint, committed);
      if (previewDomain === void 0) renderEmptyCopy(appliedMode);
      syncModeMark();
      renderModeStrip();
    };
    if (committed !== void 0 && !holdModeSwitchForFirstMessage && modeSwitchChanges(document.documentElement.dataset.mode, committed)) runModeSwitch(update, modeSwitchEnvironment());
    else update();
  }
  var AGENT_MARK_POP_MS = 400;
  var agentMarkState = "idle";
  var agentMarkSettleTimer;
  var agentDock = requiredElement("agent-dock");
  var agentDockChip = agentDock.querySelector(".agent-dock__chip");
  function setAgentMark(event) {
    agentMarkState = nextAgentMarkState(agentMarkState, event);
    for (const mark of document.querySelectorAll("[data-agent-mark]")) mark.setAttribute("data-agent-state", agentMarkState);
  }
  function landAgentReply() {
    setAgentMark({ type: "reply-landed" });
    window.clearTimeout(agentMarkSettleTimer);
    agentMarkSettleTimer = window.setTimeout(() => setAgentMark({ type: "response-settled" }), AGENT_MARK_POP_MS);
  }
  function syncPageHidden() {
    document.documentElement.toggleAttribute("data-page-hidden", document.visibilityState === "hidden");
  }
  syncPageHidden();
  document.addEventListener("visibilitychange", syncPageHidden);
  function syncComposerEmptyState() {
    const empty = composerInput.value.trim() === "";
    composerSubmit.dataset.empty = String(empty);
    composerSubmit.setAttribute("aria-disabled", String(empty));
  }
  function syncComposerMark() {
    syncComposerEmptyState();
    setAgentMark({ type: "composer-changed", focusedWithText: document.activeElement === composerInput && composerInput.value.trim() !== "" });
  }
  syncComposerEmptyState();
  composerInput.addEventListener("input", syncComposerMark);
  composerInput.addEventListener("focus", syncComposerMark);
  composerInput.addEventListener("blur", syncComposerMark);
  function withAgentMarkTransition(update) {
    if (emptyState.hidden || !document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      update();
      return;
    }
    document.startViewTransition(update);
  }
  function dropPaymentNoticeFlag() {
    try {
      const url = new URL(window.location.href);
      if (!url.searchParams.has("payment")) return;
      url.searchParams.delete("payment");
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
    }
  }
  dropPaymentNoticeFlag();
  var threadId = getThreadId();
  var DISMISSED_SHEET_STORAGE_KEY = `shortlet-sheet-dismissed:${threadId}`;
  function markSurfaceDismissed(surfaceId) {
    if (!surfaceId) return;
    try {
      window.sessionStorage.setItem(DISMISSED_SHEET_STORAGE_KEY, surfaceId);
    } catch {
    }
  }
  function clearSurfaceDismissed() {
    try {
      window.sessionStorage.removeItem(DISMISSED_SHEET_STORAGE_KEY);
    } catch {
    }
  }
  function isSurfaceDismissed(surfaceId) {
    if (!surfaceId) return false;
    try {
      return window.sessionStorage.getItem(DISMISSED_SHEET_STORAGE_KEY) === surfaceId;
    } catch {
      return false;
    }
  }
  var arrivalContext = (() => {
    try {
      const value = new URLSearchParams(window.location.search).get("context");
      if (value === null) return null;
      const url = new URL(window.location.href);
      url.searchParams.delete("context");
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
      return value;
    } catch {
      return null;
    }
  })();
  var pendingArrivalContext = arrivalContext;
  function statePath() {
    const base = `/api/state?threadId=${encodeURIComponent(threadId)}`;
    const context = pendingArrivalContext;
    pendingArrivalContext = null;
    return context === null ? base : `${base}&context=${encodeURIComponent(context)}`;
  }
  var laneCache = new LaneCache(threadId);
  var activeLane = createLaneElement();
  var activeLaneId;
  var laneFocusRequested = false;
  transcript.appendChild(activeLane);
  routeHeading.tabIndex = -1;
  var shellState = createConversationShellState();
  var activePayload;
  var transcriptAnnouncesTurn = false;
  var isLoading = false;
  var eventInFlight = false;
  var lastActivatedControl;
  var workspaceOpener;
  var focusedScrollTop = 0;
  var createdSurfaceIds = /* @__PURE__ */ new Set();
  function trackTelemetry(event) {
    void fetch("/api/telemetry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event }),
      keepalive: true
    }).catch(() => {
    });
  }
  function announce(text2, assertive = false) {
    if (assertive) {
      errorAnnouncer.textContent = text2;
      return;
    }
    announcer.textContent = modeAnnouncements.politeText(text2);
  }
  function flushModeSwitchAnnouncement() {
    const alone = modeAnnouncements.flush();
    if (alone !== void 0) announcer.textContent = alone;
  }
  var RENDERED_TURN_WINDOW = 6;
  function deferOlderTurns() {
    const turns = activeLane.querySelectorAll(".turn");
    const cutoff = Math.max(0, turns.length - RENDERED_TURN_WINDOW);
    turns.forEach((turn, index) => turn.classList.toggle("turn--deferred", index < cutoff));
  }
  function addTurn(role, text2) {
    emptyState.hidden = true;
    verticalStarters.hidden = true;
    const turn = document.createElement("article");
    turn.className = `turn ui-message ${role}`;
    turn.setAttribute(
      "aria-label",
      role === "user" ? "You" : GUEST_MODE_CHOOSER.conciergeLabel(appliedMode.label)
    );
    const bubble = document.createElement("div");
    bubble.className = role === "user" ? "bubble ui-message--guest" : "bubble";
    bubble.textContent = text2;
    turn.appendChild(bubble);
    appendToLane(turn);
    deferOlderTurns();
    scrollConversationToBottom();
    requestAnimationFrame(() => {
      if (turn.isConnected) scrollConversationToBottom();
    });
  }
  function addRetryTurn(text2, retry) {
    addTurn("assistant", text2);
    const turn = activeLane.lastElementChild;
    if (!(turn instanceof HTMLElement)) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ui-button retry-action";
    button.textContent = "Retry";
    button.addEventListener(
      "click",
      () => {
        button.remove();
        retry();
      },
      { once: true }
    );
    turn.appendChild(button);
  }
  function addMarker(text2, className) {
    if (text2 === "") return;
    const previous = activeLane.lastElementChild;
    if (className === "historical-summary" && previous instanceof HTMLElement && previous.classList.contains("historical-summary") && !previous.classList.contains("receipt-marker") && previous.textContent === text2) {
      return;
    }
    emptyState.hidden = true;
    const item = document.createElement("p");
    item.className = className;
    item.textContent = text2;
    appendToLane(item);
  }
  function addSwitchDivider(mode) {
    emptyState.hidden = true;
    const holder = document.createElement("div");
    holder.innerHTML = switchDividerHtml(mode);
    const row = holder.firstElementChild;
    if (row instanceof HTMLElement) appendToLane(row);
  }
  function addHistoricalSummary(summary) {
    addMarker(
      formatGuestHistorySummary(summary.summary, summary.status),
      "historical-summary"
    );
  }
  function addReceipt(text2) {
    addMarker(text2, "historical-summary receipt-marker");
  }
  function addTimelineEntry(entry) {
    if (entry.role === "receipt") addReceipt(entry.text);
    else addTurn(entry.role, entry.text);
  }
  function modeFor(surface) {
    if (surface.mode) return surface.mode;
    return surface.kind === "unit-detail" || surface.kind === "request-draft" || surface.kind === "booking" || surface.kind === "payment" || surface.kind === "contact" ? "focused-surface" : "inline-surface";
  }
  function presentationFor(surface) {
    const mode = modeFor(surface);
    return {
      surfaceId: surface.surfaceId,
      mode,
      // Missing authority metadata is unsafe: the browser must not infer that
      // a rich surface is actionable (ADR-0074).
      status: surface.status ?? "fallback",
      summary: surface.summary ?? (mode === "focused-surface" ? "Stay details" : "Stays for your search"),
      ...surface.textFallback === void 0 ? {} : { textFallback: surface.textFallback },
      ...surface.conventionalRoute === void 0 ? {} : { conventionalRoute: surface.conventionalRoute },
      ...surface.conventionalRouteLabel === void 0 ? {} : { conventionalRouteLabel: surface.conventionalRouteLabel }
    };
  }
  function fallback(mount, surface) {
    mountGuestSurfaceOrFallback({ attemptMount: () => ({ ok: false }), mount, surface, onConventionalRouteFallback: () => trackTelemetry("conventional-route-fallback") });
  }
  function showReopen() {
    if (workspaceReopen.disabled) {
      workspaceReopen.hidden = false;
      workspaceReopen.textContent = "Checking current details\u2026";
      return;
    }
    const current = shellState.activeSurface;
    const canReopen = current?.mode === "focused-surface" && current.status !== "deleted" && current.status !== "superseded" && activePayload !== void 0;
    workspaceReopen.hidden = !canReopen || shellState.focusedSurfaceOpen;
    if (canReopen)
      workspaceReopen.textContent = `Return to ${guestSurfaceHeading(current.summary).toLocaleLowerCase()}`;
  }
  function enhanceGuestContactField(mount, purpose) {
    if (purpose === void 0) return;
    const synchronize = () => {
      const wrapper = mount.querySelector(
        '[data-a2ui-component="TextField"]'
      );
      const label = wrapper?.querySelector("label");
      const input = wrapper?.querySelector("input");
      if (!wrapper || !label || !input) return;
      const kind = purpose;
      const hint = wrapper.previousElementSibling instanceof HTMLElement && wrapper.previousElementSibling.dataset.a2uiComponent === "Text" ? wrapper.previousElementSibling : void 0;
      const error2 = wrapper.nextElementSibling instanceof HTMLElement && wrapper.nextElementSibling.dataset.a2uiComponent === "Text" ? wrapper.nextElementSibling : void 0;
      if (hint) hint.id = `guest-contact-${kind}-help`;
      wrapper.classList.add("ui-field");
      label.classList.add("ui-field__label");
      input.required = true;
      const attributes = contactFieldAttributes(kind);
      input.type = attributes.type;
      input.inputMode = attributes.inputMode;
      input.autocomplete = attributes.autocomplete;
      if (!input.placeholder) {
        input.placeholder = kind === "phone" ? "+234 801 234 5678" : "you@example.com";
      }
      if (error2) {
        error2.id = `guest-contact-${kind}-error`;
        error2.setAttribute("role", "alert");
        error2.classList.add("guest-field-error");
      }
      input.setAttribute(
        "aria-describedby",
        [hint?.id, error2?.id].filter(Boolean).join(" ")
      );
      if (error2) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
    };
    synchronize();
    new MutationObserver(synchronize).observe(mount, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }
  var countdownTimer;
  var lastWaitingRefetch = Number.NEGATIVE_INFINITY;
  var WAITING_REFETCH_GAP_MS = 5e3;
  function stopCountdown() {
    if (countdownTimer !== void 0) clearInterval(countdownTimer);
    countdownTimer = void 0;
  }
  function formatRemaining(ms) {
    if (ms <= 0) return "Checking the latest status\u2026";
    const minutes = Math.ceil(ms / 6e4);
    if (minutes <= 1) return "Less than 1 min left";
    return minutes < 60 ? `${minutes} min left` : `${Math.floor(minutes / 60)} h ${minutes % 60} min left`;
  }
  function refetchWaitingState(retryWhile) {
    const wait = Math.max(
      0,
      WAITING_REFETCH_GAP_MS - (performance.now() - lastWaitingRefetch)
    );
    setTimeout(() => {
      lastWaitingRefetch = performance.now();
      void refreshServerState().then((refreshed) => {
        if (!refreshed && retryWhile?.isConnected)
          refetchWaitingState(retryWhile);
      });
    }, wait);
  }
  function startCountdown(waiting, output, fullMinutes = false) {
    stopCountdown();
    const remainingAtReceipt = Date.parse(waiting.deadlineAt) - Date.parse(waiting.serverNow);
    const receivedAt = performance.now();
    const tick = () => {
      const remaining = remainingAtReceipt - (performance.now() - receivedAt);
      const minutes = Math.max(0, Math.ceil(remaining / 6e4));
      output.textContent = fullMinutes ? `${minutes} ${minutes === 1 ? "minute" : "minutes"} left` : formatRemaining(remaining);
      if (remaining <= 0) {
        stopCountdown();
        if (fullMinutes) {
          for (const button of output.closest('[data-a2ui-component="Column"]')?.querySelectorAll("button") ?? [])
            button.disabled = true;
          output.textContent = "Checking the latest status\u2026";
        }
        refetchWaitingState(fullMinutes ? output : void 0);
      }
    };
    tick();
    if (remainingAtReceipt > 0) countdownTimer = setInterval(tick, 1e3);
  }
  function renderWaiting(waiting) {
    const panel = document.createElement("section");
    panel.className = "ui-panel";
    panel.dataset.waiting = waiting.kind;
    panel.setAttribute("aria-label", waiting.heading);
    const heading = document.createElement("h3");
    heading.textContent = waiting.heading;
    const deadline = document.createElement("p");
    deadline.className = "ui-banner ui-banner--neutral waiting-deadline";
    deadline.insertAdjacentHTML("afterbegin", icon("clock"));
    const text2 = document.createElement("span");
    const absolute = document.createElement("span");
    absolute.className = "waiting-deadline-time";
    absolute.textContent = waiting.deadlineText;
    const countdown = document.createElement("span");
    countdown.className = "waiting-countdown";
    text2.append(absolute, " \xB7 ", countdown);
    deadline.append(text2);
    const nextLabel = document.createElement("h4");
    nextLabel.textContent = "What happens next";
    const steps = (items) => {
      const element2 = document.createElement("ol");
      element2.className = "ui-steps";
      for (const item of items) {
        const entry = document.createElement("li");
        entry.textContent = item;
        element2.appendChild(entry);
      }
      return element2;
    };
    panel.append(heading, deadline, nextLabel, steps(waiting.outcomes));
    for (const line of waiting.meanwhile) {
      const note = document.createElement("p");
      note.textContent = line;
      panel.appendChild(note);
    }
    startCountdown(waiting, countdown);
    return panel;
  }
  var sheetQuery = window.matchMedia("(max-width: 63.999rem)");
  var sheetInHistory = isSheetState(history.state);
  function isSheetState(state) {
    return isRecord5(state) && state.shortletSheet === true;
  }
  function sheetOpen() {
    return sheetQuery.matches && shellState.activeSurface?.mode === "focused-surface" && shellState.focusedSurfaceOpen && !activeWorkspace.hidden;
  }
  function syncSheetHistory() {
    const open = sheetOpen();
    if (open && !sheetInHistory) {
      history.pushState({ ...isRecord5(history.state) ? history.state : {}, shortletSheet: true }, "");
      sheetInHistory = true;
    } else if (!open && sheetInHistory) {
      sheetInHistory = false;
      if (isSheetState(history.state)) history.back();
    }
  }
  function closeWorkspace(focusTarget) {
    focusedScrollTop = workspaceRegion.scrollTop;
    markSurfaceDismissed(shellState.activeSurface?.surfaceId);
    shellState = closeFocusedSurface(shellState);
    composerForm.dataset.focused = "false";
    routeHeading.textContent = appliedMode.emptyState.heading;
    activeWorkspace.hidden = true;
    showReopen();
    syncCriteriaResultsButton();
    const target = focusTarget.isConnected && !focusTarget.hidden ? focusTarget : workspaceReopen;
    target.focus({ preventScroll: true });
    workspaceOpener = target;
    syncSheetHistory();
    trackTelemetry("focused-surface-closed");
    announce(appliedMode.workspace.returnedAnnouncement);
  }
  function askShortlet() {
    closeWorkspace(composerInput);
    composerInput.focus({ preventScroll: true });
    announce(appliedMode.workspace.readyAnnouncement);
  }
  function renderSurface(surface, moveFocus = false) {
    const presentation = presentationFor(surface);
    stopCountdown();
    lastActivatedControl = void 0;
    const previousScroll = activePayload?.surfaceId === surface.surfaceId ? shellState.focusedSurfaceOpen ? workspaceRegion.scrollTop : focusedScrollTop : 0;
    focusedScrollTop = previousScroll;
    composerForm.dataset.focused = presentation.mode === "focused-surface" ? "true" : "false";
    activePayload = surface;
    routeHeading.textContent = guestSurfaceHeading(presentation.summary);
    activeWorkspace.replaceChildren();
    activeWorkspace.hidden = presentation.mode === "focused-surface" && !shellState.focusedSurfaceOpen;
    activeWorkspace.tabIndex = -1;
    workspaceRegion.hidden = false;
    activeWorkspace.dataset.mode = presentation.mode;
    activeWorkspace.dataset.status = presentation.status;
    activeWorkspace.dataset.surfaceKind = surface.kind ?? "general";
    activeWorkspace.classList.remove("workspace-arrival");
    void activeWorkspace.offsetWidth;
    activeWorkspace.classList.add("workspace-arrival");
    const heading = document.createElement("div");
    heading.className = `workspace-heading workspace-heading--${presentation.mode}`;
    const title = document.createElement("h2");
    title.className = "sr-only";
    title.textContent = guestSurfaceHeading(presentation.summary);
    heading.appendChild(title);
    if (presentation.mode === "focused-surface") {
      const close = document.createElement("button");
      close.type = "button";
      close.className = "workspace-close ui-button ui-button--quiet";
      const arrow = document.createElement("span");
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "\u2190";
      close.appendChild(arrow);
      close.append("Back");
      const detail = document.createElement("span");
      detail.className = "workspace-close__detail";
      detail.textContent = " to conversation";
      close.appendChild(detail);
      close.setAttribute("aria-label", "Back to conversation");
      close.addEventListener("click", () => closeWorkspace(workspaceReopen));
      heading.appendChild(close);
      const stage = document.createElement("span");
      stage.className = "workspace-stage-label";
      stage.textContent = guestSurfaceHeading(presentation.summary);
      heading.appendChild(stage);
      const ask = document.createElement("button");
      ask.type = "button";
      ask.className = "workspace-ask ui-button ui-button--quiet";
      const askShort = document.createElement("span");
      askShort.textContent = "Ask";
      const askLong = document.createElement("span");
      askLong.className = "workspace-ask__long";
      askLong.textContent = " the concierge";
      askShort.appendChild(askLong);
      ask.appendChild(askShort);
      ask.addEventListener("click", askShortlet);
      heading.appendChild(ask);
    }
    activeWorkspace.appendChild(heading);
    const statusMessage = guestSurfaceStatusMessage(presentation.status);
    if (statusMessage) {
      const state = document.createElement("p");
      state.className = `workspace-status status-${presentation.status}`;
      state.dataset.status = presentation.status;
      state.textContent = statusMessage;
      activeWorkspace.appendChild(state);
    }
    if (surface.waiting && presentation.status === "active" && !(surface.requestScreen && surface.waiting.kind === "operator-response") && !(surface.offerScreen && surface.waiting.kind === "offer-payment-window") && !(surface.paymentScreen && surface.waiting.kind === "payment-window"))
      activeWorkspace.appendChild(renderWaiting(surface.waiting));
    const mount = document.createElement("div");
    mount.className = "weaver-mount";
    activeWorkspace.appendChild(mount);
    if (presentation.status === "stale") trackTelemetry("stale-surface-encountered");
    if (presentation.status === "expired")
      trackTelemetry("expired-surface-encountered");
    const offerRecovery = surface.offerScreen && surface.offerScreen.state !== "live" && !surface.offerScreen.accept && presentation.status === "expired";
    if (!canUseSurfaceActions(presentation.status) && !offerRecovery) {
      mount.setAttribute("inert", "");
      mount.setAttribute("aria-disabled", "true");
    }
    if (presentation.status === "fallback") {
      trackTelemetry("fallback-rendered");
      fallback(mount, presentation);
      showReopen();
      syncSheetHistory();
      return;
    }
    if (createdSurfaceIds.has(surface.surfaceId)) {
      weaver.runtime.process(A2UI_PRODUCER.deleteSurface({ surfaceId: surface.surfaceId }));
      createdSurfaceIds.delete(surface.surfaceId);
    }
    for (const message of surface.a2uiMessages) {
      const processed = weaver.runtime.process(message);
      if (processed.ok && isRecord5(message) && "createSurface" in message) createdSurfaceIds.add(surface.surfaceId);
      if (!processed.ok) {
        trackTelemetry("weaver-rendering-failure");
        trackTelemetry("fallback-rendered");
        fallback(mount, { ...presentation, status: "fallback" });
        announce("The workspace could not be displayed safely. A standard route remains available.", true);
        showReopen();
        syncSheetHistory();
        return;
      }
    }
    const mounted = mountGuestSurfaceOrFallback({
      attemptMount: () => weaver.mount({ surfaceId: surface.surfaceId, target: mount }),
      mount,
      surface: presentation,
      onConventionalRouteFallback: () => trackTelemetry("conventional-route-fallback")
    });
    if (!mounted.ok) {
      trackTelemetry("weaver-rendering-failure");
      trackTelemetry("fallback-rendered");
      announce("The workspace could not be displayed safely. A standard route remains available.", true);
      showReopen();
      syncSheetHistory();
      return;
    }
    mount.dataset.renderer = "weaver";
    mount.dataset.surfaceId = surface.surfaceId;
    enhanceSurfacePresentation(mount, activeWorkspace.dataset.surfaceKind ?? "general");
    applyAccessibilityLabels(mount, surface.a2uiMessages);
    if (surface.requestScreen && surface.waiting?.kind === "operator-response" && presentation.status === "active" && !mount.querySelector(".request-screen")) {
      mount.before(renderWaiting(surface.waiting));
    }
    enhanceGuestContactField(mount, surface.contactPurpose);
    applyImageLayout(mount);
    enhanceListingImages(mount);
    if (presentation.conventionalRoute && surface.kind !== "contact" && surface.contactPurpose === void 0) {
      const link = document.createElement("a");
      link.href = presentation.conventionalRoute;
      link.className = "fallback-link";
      link.textContent = surface.conventionalRouteLabel ?? "Open full details";
      mount.appendChild(link);
    }
    showReopen();
    syncCriteriaResultsButton();
    workspaceRegion.scrollTop = previousScroll;
    if (presentation.mode === "inline-surface") {
      requestAnimationFrame(() => scrollConversationToBottom());
    }
    if (moveFocus) {
      activeWorkspace.scrollIntoView({ block: "start" });
      const focusTarget = [".workspace-close", ".workspace-heading h2", ".weaver-mount h1", ".weaver-mount h2", ".weaver-mount h3", ".weaver-mount button"].map((selector) => activeWorkspace.querySelector(selector)).find((element2) => element2 !== null);
      if (focusTarget) {
        if (!focusTarget.matches("button, a, input, textarea, select, [tabindex]")) focusTarget.tabIndex = -1;
        focusTarget.classList.add("workspace-focus-target");
        requestAnimationFrame(() => {
          if (focusTarget.isConnected && !activeWorkspace.hidden) focusTarget.focus({ preventScroll: true });
        });
      }
    }
    trackTelemetry(presentation.mode === "focused-surface" ? "focused-surface-opened" : "inline-surface-rendered");
    if (moveFocus && !transcriptAnnouncesTurn) announce(`${guestSurfaceHeading(presentation.summary)} is ready.`);
    syncSheetHistory();
  }
  function acceptSurface(surface, preserveConversation = false) {
    const before = shellState.historicalSummaries.length;
    const firstSurface = shellState.activeSurface === void 0;
    const replaced = shellState.activeSurface !== void 0 && shellState.activeSurface.surfaceId !== surface.surfaceId;
    const keepConversationOpen = preserveConversation || !replaced && shellState.activeSurface?.mode === "focused-surface" && !shellState.focusedSurfaceOpen;
    shellState = replaceActiveSurface(shellState, presentationFor(surface));
    if (keepConversationOpen) shellState = closeFocusedSurface(shellState);
    else if (modeFor(surface) === "focused-surface") clearSurfaceDismissed();
    if (replaced) trackTelemetry("surface-replaced");
    for (const summary of shellState.historicalSummaries.slice(before)) addHistoricalSummary(summary);
    renderSurface(surface, (replaced || firstSurface) && !preserveConversation);
  }
  function renderSurfaces(surfaces, preserveConversation = false) {
    for (const historical of surfaces.slice(0, -1)) {
      const presentation = presentationFor(historical);
      addHistoricalSummary({
        surfaceId: historical.surfaceId,
        status: presentation.status === "active" ? "superseded" : presentation.status,
        summary: presentation.summary
      });
    }
    const current = surfaces.at(-1);
    if (current) acceptSurface(current, preserveConversation);
  }
  function renderJourney(journey) {
    if (!journey) return;
    if (journey.current === "confirmed") document.querySelector("[data-payment-notice]")?.remove();
    const foundIndex = journey.steps.findIndex((step) => step.state === "current" || step.state === "failed");
    const currentIndex = foundIndex >= 0 ? foundIndex : 0;
    const activeStep = journey.steps[currentIndex] ?? journey.steps[0];
    const compact = document.createElement("div");
    compact.className = "ui-rail-nav__compact";
    const countEl = document.createElement("b");
    countEl.textContent = `Step ${currentIndex + 1} of ${journey.steps.length}`;
    const labelEl = document.createElement("span");
    labelEl.textContent = activeStep?.label ?? "";
    const barEl = document.createElement("span");
    barEl.className = "ui-rail-nav__bar";
    barEl.setAttribute("aria-hidden", "true");
    for (const step of journey.steps) {
      const seg = document.createElement("span");
      if (step.state === "done") seg.className = "is-done";
      else if (step.state === "failed") seg.className = "is-failed";
      else if (step.state === "current") seg.className = "is-now";
      barEl.appendChild(seg);
    }
    compact.append(countEl, " \xB7 ", labelEl, barEl);
    const list2 = document.createElement("ol");
    list2.className = "ui-rail";
    for (const step of journey.steps) {
      const item = document.createElement("li");
      item.dataset.step = step.id;
      item.dataset.state = step.state;
      const tone = step.state === "failed" ? guestStatusTone(step.label) : void 0;
      if (tone) item.dataset.tone = tone;
      item.append(step.label);
      const state = document.createElement("span");
      state.className = "ui-sr-only";
      state.textContent = ` (${JOURNEY_STATE_TEXT[step.state]})`;
      item.appendChild(state);
      if (step.state === "current") item.setAttribute("aria-current", "step");
      list2.appendChild(item);
    }
    journeyRail.replaceChildren(compact, list2);
    journeyRail.hidden = false;
  }
  var TASK_START_EVENT = "platform.task.start";
  var TASK_SWITCH_EVENT = "platform.task.switch";
  var taskEventInFlight = false;
  function taskRailSurfaceId() {
    return `thread-${threadId}:tasks`;
  }
  function createLaneElement() {
    const lane = document.createElement("div");
    lane.className = "transcript-lane";
    return lane;
  }
  function appendToLane(node) {
    activeLane.appendChild(node);
  }
  function replaceHistoryEntry() {
    try {
      window.history.replaceState(window.history.state, "", window.location.href);
    } catch {
    }
  }
  function restoreLaneScroll(top, behavior) {
    transcript.scrollTo({ top, behavior });
    requestAnimationFrame(() => transcript.scrollTo({ top, behavior }));
  }
  function withoutLiveAnnouncement(write) {
    transcript.setAttribute("aria-live", "off");
    try {
      write();
    } finally {
      transcript.setAttribute("aria-live", "polite");
    }
  }
  function syncLanes(tasks) {
    if (tasks === void 0) return;
    const active = tasks.find((task) => task.active);
    if (active !== void 0) {
      if (activeLaneId === void 0) bindVisibleLane(active.taskId);
      else if (active.taskId !== activeLaneId) {
        const origin = laneFocusRequested ? "switcher" : "server";
        laneFocusRequested = false;
        const left = activeLane;
        const plan = enterLane(active.taskId, origin, tasks);
        if (plan !== void 0) {
          if (stripsControlsOnLeave("accepted")) stripLaneControls(left);
          void loadVisibleLane(active.taskId, plan.scrollTop);
        }
      }
    }
    for (const lane of laneCache.retain(tasks.map((task) => task.taskId))) {
      if (lane !== activeLane) lane.remove();
    }
  }
  function bindVisibleLane(taskId) {
    activeLaneId = taskId;
    laneCache.put(taskId, activeLane);
  }
  function stripLaneControls(lane) {
    for (const control of lane.querySelectorAll(".retry-action, .quick-replies")) control.remove();
  }
  function enterLane(taskId, origin, tasks = lastTasks) {
    if (taskId === activeLaneId) return void 0;
    const plan = planSwitch(laneCache, {
      target: taskId,
      serverTaskIds: tasks.map((task) => task.taskId),
      origin,
      reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches
    });
    if (plan.show === "none") return void 0;
    const outgoing = activeLaneId;
    if (outgoing !== void 0) laneCache.remember(outgoing, { scrollTop: transcript.scrollTop });
    let lane;
    if (plan.show === "cached") {
      lane = laneCache.get(taskId)?.handle ?? createLaneElement();
    } else {
      lane = createLaneElement();
      lane.hidden = true;
      transcript.appendChild(lane);
    }
    activeLane.hidden = true;
    lane.hidden = false;
    activeLane = lane;
    activeLaneId = taskId;
    if (plan.show === "fresh") {
      for (const dropped of laneCache.put(taskId, lane)) {
        if (dropped !== lane) dropped.remove();
      }
    }
    if (plan.scroll === "restore" && plan.scrollTop !== void 0) {
      restoreLaneScroll(plan.scrollTop, plan.scrollBehavior);
    } else {
      transcript.scrollTop = 0;
    }
    replaceHistoryEntry();
    if (plan.focus === "lane-heading") routeHeading.focus();
    return plan;
  }
  async function loadVisibleLane(taskId, restoreTop) {
    try {
      const response = await postJson(`/api/state?threadId=${encodeURIComponent(threadId)}`);
      if (!response.ok || response.timeline === void 0 || activeLaneId !== taskId) return;
      const rows = response.timeline;
      const cached = laneCache.peek(taskId);
      const kept = cached !== void 0 && serverRowsMatch(cached.rows, rows);
      laneCache.remember(taskId, { rows });
      if (!kept) {
        withoutLiveAnnouncement(() => {
          activeLane.replaceChildren();
          for (const entry of rows) addTimelineEntry(entry);
        });
      }
      if (restoreTop !== void 0) restoreLaneScroll(restoreTop, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "auto");
    } catch {
    }
  }
  async function refreshLaneRows() {
    const taskId = activeLaneId;
    if (taskId === void 0) return;
    try {
      const response = await postJson(`/api/state?threadId=${encodeURIComponent(threadId)}`);
      if (response.ok && response.timeline !== void 0 && activeLaneId === taskId) laneCache.remember(taskId, { rows: response.timeline });
    } catch {
    }
  }
  async function switchFromRail(taskId) {
    if (taskEventInFlight || isLoading || taskId === activeLaneId) return;
    const previous = activeLaneId;
    const left = activeLane;
    const plan = enterLane(taskId, "switcher");
    if (plan === void 0) return;
    const attempted = activeLane;
    const ok = await sendTaskEvent(TASK_SWITCH_EVENT, { taskId }, "switcher");
    if (!ok) {
      if (previous !== void 0 && activeLaneId === taskId) enterLane(previous, "server");
      if (stripsControlsOnLeave("refused")) stripLaneControls(attempted);
      void refreshServerState();
      return;
    }
    if (stripsControlsOnLeave("accepted")) stripLaneControls(left);
    if (plan.scroll === "restore" && plan.scrollTop !== void 0) restoreLaneScroll(plan.scrollTop, plan.scrollBehavior);
    void loadVisibleLane(taskId, plan.scrollTop);
  }
  function renderTaskRail(tasks) {
    lastTasks = tasks ?? [];
    syncLanes(tasks);
    if (!tasks || tasks.length <= 1) {
      taskRail.replaceChildren();
      taskRail.hidden = true;
      renderTaskStepHeader(void 0);
      return;
    }
    const list2 = document.createElement("ol");
    list2.className = "ui-task-rail";
    for (const task of tasks) {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "ui-task-rail__item";
      if (task.active) button.classList.add("ui-task-rail__item--current");
      button.dataset.taskId = task.taskId;
      button.dataset.domain = task.domain;
      if (task.active) button.setAttribute("aria-current", "true");
      button.disabled = task.active;
      const chip = document.createElement("span");
      chip.className = "ui-domain-chip";
      chip.textContent = task.domainLabel;
      const status = document.createElement("span");
      status.className = "ui-task-rail__status";
      status.textContent = task.status;
      button.append(chip, status);
      if (task.badge !== void 0 && task.badge > 0) {
        const badge = document.createElement("span");
        badge.className = "ui-task-badge";
        badge.textContent = String(task.badge);
        const updates = document.createElement("span");
        updates.className = "ui-sr-only";
        updates.textContent = ` ${GUEST_TASK_RAIL.updates}`;
        badge.appendChild(updates);
        button.appendChild(badge);
      }
      const state = document.createElement("span");
      state.className = "ui-sr-only";
      state.textContent = ` ${task.active ? GUEST_TASK_RAIL.currentTask : GUEST_TASK_RAIL.openTask}`;
      button.appendChild(state);
      button.addEventListener("click", () => {
        void switchFromRail(task.taskId);
      });
      item.appendChild(button);
      list2.appendChild(item);
    }
    taskRail.replaceChildren(list2);
    taskRail.hidden = false;
    renderTaskStepHeader(tasks);
  }
  function renderTaskStepHeader(tasks) {
    const active = tasks?.find((task) => task.active);
    if (!active) {
      taskStepHeader.replaceChildren();
      taskStepHeader.hidden = true;
      return;
    }
    taskStepHeader.replaceChildren();
    const chip = document.createElement("span");
    chip.className = "ui-domain-chip";
    chip.textContent = active.domainLabel;
    const status = document.createElement("span");
    status.className = "ui-step-header__status";
    status.textContent = active.status;
    taskStepHeader.append(chip, status);
    taskStepHeader.hidden = false;
  }
  var modeChoices = [];
  var previewDomain;
  var lastTasks = [];
  var modeSheet;
  var modeMark;
  function committedChoice() {
    return modeChoices.find((choice) => choice.presentation.id === appliedMode.id);
  }
  function activeProposalOpen() {
    return lastTasks.some((task) => task.active && task.proposalOpen === true);
  }
  function modeChoiceLabel(choice, group, checked, onChoose) {
    const label = document.createElement("label");
    label.className = "ui-chooser__option mode-choice";
    label.dataset.domain = choice.domain;
    const input = document.createElement("input");
    input.type = "radio";
    input.name = group;
    input.value = choice.domain;
    input.className = "ui-sr-only";
    input.checked = checked;
    input.addEventListener("change", onChoose);
    const mark = document.createElement("span");
    mark.className = "agent-mark";
    mark.setAttribute("aria-hidden", "true");
    mark.innerHTML = icon(choice.presentation.persona.icon);
    const text2 = document.createElement("span");
    text2.className = "ui-chooser__text";
    const title = document.createElement("span");
    title.textContent = choice.presentation.persona.name;
    const description = document.createElement("span");
    description.className = "ui-chooser__line";
    description.textContent = choice.presentation.tagline;
    text2.append(title, description);
    label.append(input, mark, text2);
    return label;
  }
  function renderEmptyCopy(mode) {
    routeHeading.textContent = mode.emptyState.heading;
    const heading = emptyState.querySelector("#empty-state-heading");
    if (heading) heading.textContent = mode.emptyState.heading;
    const body = emptyState.querySelector("p");
    if (body) body.textContent = mode.emptyState.body;
    const starters = emptyState.querySelector(".prompt-suggestions");
    if (starters) {
      starters.replaceChildren(...mode.emptyState.starters.map((starter) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "prompt-suggestion ui-chip";
        button.dataset.prompt = starter.prompt;
        button.textContent = starter.label;
        return button;
      }));
    }
    composerInput.placeholder = mode.composer.placeholder;
  }
  function previewChoose(choice) {
    const committed = committedChoice();
    previewDomain = committed?.domain === choice.domain ? void 0 : choice.domain;
    renderEmptyCopy(choice.presentation);
    renderModeStrip();
  }
  function renderModeStrip() {
    verticalStarters.replaceChildren();
    if (!showsModeChooser(modeChoices) || emptyState.hidden) {
      verticalStarters.hidden = true;
      delete verticalStarters.dataset.previewMode;
      return;
    }
    const committed = committedChoice();
    const shown = modeChoices.find((choice) => choice.domain === previewDomain) ?? committed;
    const fieldset = document.createElement("fieldset");
    fieldset.className = "mode-choices ui-chooser";
    const legend = document.createElement("legend");
    legend.textContent = GUEST_MODE_CHOOSER.heading;
    fieldset.appendChild(legend);
    const options = document.createElement("div");
    options.className = "ui-chooser__options";
    for (const choice of modeChoices) {
      options.appendChild(modeChoiceLabel(choice, "mode-preview", choice.domain === shown?.domain, () => previewChoose(choice)));
    }
    fieldset.appendChild(options);
    verticalStarters.appendChild(fieldset);
    if (shown && committed && shown.domain !== committed.domain) verticalStarters.dataset.previewMode = shown.presentation.id;
    else delete verticalStarters.dataset.previewMode;
    verticalStarters.hidden = false;
  }
  function syncModeMark() {
    if (!markIsControl(modeChoices, false)) return;
    if (modeMark === void 0) {
      const mark = document.querySelector('.ui-appbar > .agent-mark[data-agent-mark="appbar"]');
      if (!mark) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "ui-button ui-button--quiet mode-mark";
      button.setAttribute("aria-haspopup", "dialog");
      button.addEventListener("click", openModeSheet);
      mark.before(button);
      button.appendChild(mark);
      modeMark = button;
    }
    modeMark.setAttribute("aria-label", `${GUEST_MODE_CHOOSER.conciergeLabel(appliedMode.label)}. ${GUEST_MODE_CHOOSER.changeConcierge}`);
  }
  function ensureModeSheet() {
    if (modeSheet) return modeSheet;
    const sheet = document.createElement("dialog");
    sheet.className = "mode-sheet ui-dialog ui-chooser--dialog";
    sheet.setAttribute("aria-labelledby", "mode-sheet-heading");
    const heading = document.createElement("h2");
    heading.id = "mode-sheet-heading";
    const warning = document.createElement("p");
    warning.className = "mode-sheet__warning";
    warning.setAttribute("role", "note");
    warning.textContent = GUEST_MODE_CHOOSER.openProposalWarning;
    const list2 = document.createElement("div");
    list2.className = "mode-sheet__choices ui-chooser__options";
    const close = document.createElement("button");
    close.type = "button";
    close.className = "ui-button ui-button--quiet mode-sheet__close";
    close.textContent = GUEST_MODE_CHOOSER.close;
    close.addEventListener("click", () => sheet.close());
    sheet.addEventListener("close", () => modeMark?.focus({ preventScroll: true }));
    sheet.append(heading, warning, list2, close);
    document.body.appendChild(sheet);
    modeSheet = sheet;
    return sheet;
  }
  function openModeSheet() {
    const sheet = ensureModeSheet();
    const heading = sheet.querySelector("#mode-sheet-heading");
    if (heading) heading.textContent = GUEST_MODE_CHOOSER.conciergeLabel(appliedMode.label);
    const warning = sheet.querySelector(".mode-sheet__warning");
    if (warning) warning.hidden = !activeProposalOpen();
    const list2 = sheet.querySelector(".mode-sheet__choices");
    const committed = committedChoice();
    list2?.replaceChildren(...modeChoices.map((choice) => modeChoiceLabel(choice, "mode-sheet", choice.domain === committed?.domain, () => void chooseInSheet(choice))));
    if (!sheet.open) sheet.showModal();
  }
  async function chooseInSheet(choice) {
    if (choice.domain === committedChoice()?.domain) return;
    const task = lastTasks.find((entry) => entry.domain === choice.domain);
    const ok = task === void 0 ? await sendTaskEvent(TASK_START_EVENT, { domain: choice.domain }, "switcher") : await sendTaskEvent(TASK_SWITCH_EVENT, { taskId: task.taskId }, "switcher");
    previewDomain = void 0;
    if (ok) modeSheet?.close();
    renderModeStrip();
  }
  function renderVerticalStarters(verticals) {
    modeChoices = chooseModes(verticals);
    syncModeMark();
    renderModeStrip();
  }
  function startTurn(text2) {
    const start = startBeforeTurn(modeChoices, previewDomain, appliedMode.id);
    if (start === void 0) {
      previewDomain = void 0;
      withAgentMarkTransition(() => {
        addTurn("user", text2);
        void sendTurn(text2);
      });
      return;
    }
    void commitPreviewThenSend(start, text2);
  }
  async function commitPreviewThenSend(start, text2) {
    holdModeSwitchForFirstMessage = true;
    let ok;
    try {
      ok = await sendTaskEvent(TASK_START_EVENT, { domain: start.domain }, "switcher");
    } finally {
      holdModeSwitchForFirstMessage = false;
    }
    previewDomain = void 0;
    if (!ok || appliedMode.id !== start.presentation.id) {
      renderEmptyCopy(appliedMode);
      renderModeStrip();
      return;
    }
    withAgentMarkTransition(() => {
      addTurn("user", text2);
      void sendTurn(text2);
    });
  }
  async function sendTaskEvent(name, context, origin = "server") {
    if (taskEventInFlight || isLoading) return false;
    taskEventInFlight = true;
    taskRail.setAttribute("aria-busy", "true");
    laneFocusRequested = origin === "switcher";
    try {
      const response = await postJson("/api/event", {
        threadId,
        name,
        surfaceId: taskRailSurfaceId(),
        sourceComponentId: "task-rail",
        timestamp: (/* @__PURE__ */ new Date()).toISOString(),
        context
      });
      if (!response.ok) {
        addTurn("assistant", response.message ?? "That task could not be opened.");
        announce(response.message ?? "That task could not be opened.", true);
        return false;
      }
      return renderResponse(response);
    } catch {
      addTurn("assistant", "That task could not be opened. Please try again.");
      announce("That task could not be opened. Please try again.", true);
      return false;
    } finally {
      taskEventInFlight = false;
      laneFocusRequested = false;
      taskRail.removeAttribute("aria-busy");
    }
  }
  var CRITERIA_FIELDS = ["where", "when", "guests", "budget"];
  var CRITERIA_NAMES = { where: "Where", when: "When", guests: "Guests", budget: "Budget" };
  var CRITERIA_EMPTY = { where: "Add area", when: "Add dates", guests: "Add guests", budget: "Add budget" };
  var CRITERIA_EDIT_EVENT = "shortlet.criteria.edit";
  var CRITERIA_UNDO_EVENT = "shortlet.criteria.undo";
  var CRITERIA_RESULTS_EVENT = "shortlet.criteria.results";
  var currentCriteria;
  var openCriteriaField;
  var criteriaInFlight = false;
  function syncCriteriaResultsButton() {
    if (!criteriaResults) return;
    const canShowResults = Boolean(
      currentCriteria?.editable && activePayload?.kind !== "discovery"
    );
    criteriaResults.hidden = !canShowResults;
  }
  criteriaResults?.addEventListener("click", () => {
    if (!currentCriteria?.editable) return;
    void sendCriteriaEvent(CRITERIA_RESULTS_EVENT, { basedOn: currentCriteria.key });
  });
  function renderCriteria(criteria) {
    if (!criteria) return;
    currentCriteria = criteria;
    const chips = (criteriaPanel ?? criteriaStrip).querySelector(".criteria-chips");
    if (!chips) return;
    chips.replaceChildren();
    for (const field2 of CRITERIA_FIELDS) {
      const chip = document.createElement("button");
      chip.type = "button";
      const empty = criteria[field2] === void 0;
      chip.className = `ui-chip criteria-chip${empty ? " ui-chip--add" : ""}`;
      chip.dataset.field = field2;
      chip.dataset.empty = String(empty);
      chip.setAttribute("aria-expanded", String(openCriteriaField === field2));
      chip.setAttribute("aria-controls", "criteria-editor");
      const name = document.createElement("span");
      name.className = "criteria-chip-name";
      name.textContent = `${CRITERIA_NAMES[field2]}: `;
      if (empty) chip.insertAdjacentHTML("afterbegin", icon("plus"));
      chip.append(name, criteria[field2]?.label ?? CRITERIA_EMPTY[field2]);
      chip.disabled = !criteria.editable;
      chip.addEventListener("click", () => {
        if (openCriteriaField === field2) closeCriteriaEditor(true);
        else openCriteriaEditor(field2);
      });
      chips.appendChild(chip);
    }
    if (criteria.canUndo) {
      const undo = document.createElement("button");
      undo.type = "button";
      undo.className = "criteria-undo";
      undo.textContent = "Undo last change";
      undo.addEventListener("click", () => {
        void sendCriteriaEvent(CRITERIA_UNDO_EVENT, { basedOn: criteria.key });
      });
      chips.appendChild(undo);
    }
    criteriaSummary.textContent = CRITERIA_FIELDS.map((name) => criteria[name]?.label).filter((label) => label !== void 0).join(" \xB7 ");
    criteriaStrip.hidden = false;
    syncCriteriaResultsButton();
    if (!criteria.editable) closeCriteriaEditor(false);
  }
  var activeMobileSheet = null;
  function restoreMobileSheet(returnFocus) {
    const sheet = activeMobileSheet;
    if (!sheet) return;
    activeMobileSheet = null;
    if (sheet.placeholder.parentNode) {
      sheet.placeholder.parentNode.replaceChild(sheet.element, sheet.placeholder);
    }
    sheet.onClose();
    if (returnFocus && sheet.opener.isConnected) {
      sheet.opener.focus({ preventScroll: true });
    }
  }
  function closeMobileSheet(returnFocus = true) {
    if (!activeMobileSheet) return;
    if (mobileSheetDialog?.open) {
      mobileSheetDialog.close();
    }
    restoreMobileSheet(returnFocus);
  }
  function openMobileSheet(title, element2, opener, onClose) {
    if (!mobileSheetQuery.matches || !mobileSheetDialog || !mobileSheetBody || typeof mobileSheetDialog.showModal !== "function") {
      return false;
    }
    if (activeMobileSheet && activeMobileSheet.element !== element2) {
      closeMobileSheet(false);
    }
    if (activeMobileSheet?.element === element2) return true;
    const parent = element2.parentNode;
    if (!parent) return false;
    const placeholder = document.createComment("mobile-sheet-anchor");
    parent.replaceChild(placeholder, element2);
    mobileSheetBody.replaceChildren(element2);
    if (mobileSheetTitle) mobileSheetTitle.textContent = title;
    activeMobileSheet = { element: element2, placeholder, opener, onClose };
    mobileSheetDialog.showModal();
    return true;
  }
  mobileSheetDialog?.addEventListener("cancel", (event) => {
    if (openCriteriaField !== void 0 && activeMobileSheet?.element === criteriaPanel) {
      event.preventDefault();
      closeCriteriaEditor(true);
    }
  });
  mobileSheetClose?.addEventListener("click", () => closeMobileSheet(true));
  mobileSheetDialog?.addEventListener("close", () => {
    if (!mobileSheetDialog.open) restoreMobileSheet(true);
  });
  mobileSheetDialog?.addEventListener("click", (event) => {
    if (event.target === mobileSheetDialog) closeMobileSheet(true);
  });
  function setCriteriaExpanded(expanded) {
    criteriaStrip.dataset.expanded = String(expanded);
    criteriaToggle.setAttribute("aria-expanded", String(expanded));
    criteriaToggle.textContent = expanded ? "Done" : "Edit search";
    if (!expanded) {
      closeCriteriaEditor(false);
      if (activeMobileSheet?.element === criteriaPanel) closeMobileSheet(false);
    } else if (criteriaPanel) {
      openMobileSheet("Edit search", criteriaPanel, criteriaToggle, () => {
        criteriaStrip.dataset.expanded = "false";
        criteriaToggle.setAttribute("aria-expanded", "false");
        criteriaToggle.textContent = "Edit search";
        closeCriteriaEditor(false);
      });
    }
  }
  criteriaToggle.addEventListener("click", () => {
    const expand = criteriaStrip.dataset.expanded !== "true";
    setCriteriaExpanded(expand);
    if (expand) (criteriaPanel ?? criteriaStrip).querySelector(".criteria-chip:not(:disabled)")?.focus();
  });
  function formatCriteriaDateNg(iso) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
    if (!match) return "Choose an arrival date";
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const parsed = new Date(Date.UTC(year, month, day));
    if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month || parsed.getUTCDate() !== day) {
      return "Choose an arrival date";
    }
    return new Intl.DateTimeFormat("en-NG", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC"
    }).format(parsed);
  }
  function field(labelText, control) {
    const wrapper = document.createElement("div");
    wrapper.className = "ui-field";
    const label = document.createElement("label");
    label.className = "ui-field__label";
    label.htmlFor = control.id;
    label.textContent = labelText;
    wrapper.append(label, control);
    return wrapper;
  }
  function numberInput(id, name, value) {
    const input = document.createElement("input");
    input.id = id;
    input.name = name;
    input.type = "number";
    input.min = "1";
    input.step = "1";
    input.inputMode = "numeric";
    input.required = true;
    if (value !== void 0) input.value = String(value);
    return input;
  }
  function stepperField(labelText, input, noun) {
    const wrapper = document.createElement("div");
    wrapper.className = "ui-field";
    const label = document.createElement("label");
    label.className = "ui-field__label";
    label.htmlFor = input.id;
    label.textContent = labelText;
    const group = document.createElement("div");
    group.className = "ui-stepper";
    const stepBy = (delta) => {
      const min = Number(input.min || "1");
      const current = Number.parseInt(input.value || String(min), 10);
      const next = Math.max(min, (Number.isFinite(current) ? current : min) + delta);
      input.value = String(next);
    };
    const dec = document.createElement("button");
    dec.type = "button";
    dec.className = "ui-button ui-button--secondary ui-stepper__btn";
    dec.setAttribute("aria-label", `Decrease ${noun}`);
    dec.textContent = "\u2212";
    dec.addEventListener("click", () => stepBy(-1));
    const inc = document.createElement("button");
    inc.type = "button";
    inc.className = "ui-button ui-button--secondary ui-stepper__btn";
    inc.setAttribute("aria-label", `Increase ${noun}`);
    inc.textContent = "+";
    inc.addEventListener("click", () => stepBy(1));
    group.append(dec, input, inc);
    wrapper.append(label, group);
    return wrapper;
  }
  function openCriteriaEditor(target) {
    const criteria = currentCriteria;
    if (!criteria?.editable) return;
    openCriteriaField = target;
    criteriaStatus.textContent = "";
    criteriaEditor.replaceChildren();
    criteriaEditor.setAttribute("aria-label", `Change ${CRITERIA_NAMES[target].toLocaleLowerCase()}`);
    if (target === "where") {
      const select = document.createElement("select");
      select.id = "criteria-area";
      select.name = "area";
      for (const area of criteria.areas) {
        const option = document.createElement("option");
        option.value = area.id;
        option.textContent = area.label;
        option.selected = area.id === criteria.where?.area;
        select.appendChild(option);
      }
      criteriaEditor.appendChild(field("Where", select));
    } else if (target === "when") {
      const date2 = document.createElement("input");
      date2.id = "criteria-check-in";
      date2.name = "checkIn";
      date2.type = "date";
      date2.required = true;
      if (criteria.when?.checkIn) date2.value = criteria.when.checkIn;
      const dateField = field("Arrival date", date2);
      const preview = document.createElement("p");
      preview.className = "ui-field__hint criteria-date-preview";
      preview.setAttribute("aria-live", "polite");
      const syncDatePreview = () => {
        preview.textContent = formatCriteriaDateNg(date2.value);
      };
      syncDatePreview();
      date2.addEventListener("input", syncDatePreview);
      date2.addEventListener("change", syncDatePreview);
      dateField.appendChild(preview);
      criteriaEditor.append(dateField, stepperField("Nights", numberInput("criteria-nights", "nights", criteria.when?.nights), "nights"));
    } else if (target === "guests") {
      criteriaEditor.appendChild(stepperField("Guests", numberInput("criteria-guests", "partySize", criteria.guests?.count), "guests"));
    } else {
      const per = document.createElement("select");
      per.id = "criteria-budget-per";
      per.name = "per";
      for (const [value, label] of [["stay", "Total for the stay"], ["night", "Per night"]]) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        option.selected = (criteria.budget?.per ?? "stay") === value;
        per.appendChild(option);
      }
      const hint = document.createElement("p");
      hint.className = "ui-field__hint";
      hint.textContent = `Compared with the ${GUEST_GLOSSARY.allInStayTotal}, all fees included. The ${GUEST_GLOSSARY.refundableSecurityDeposit} is separate.`;
      criteriaEditor.append(field("Budget (\u20A6)", numberInput("criteria-budget", "naira", criteria.budget?.naira)), field("Budget is", per), hint);
    }
    const actions = document.createElement("div");
    actions.className = "criteria-editor-actions";
    const submit = document.createElement("button");
    submit.type = "submit";
    submit.className = "ui-button ui-button--primary";
    submit.textContent = "Update search";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "ui-button ui-button--quiet criteria-editor-cancel";
    cancel.textContent = "Cancel";
    cancel.addEventListener("click", () => closeCriteriaEditor(true));
    actions.append(submit, cancel);
    if (target === "budget" && criteria.budget) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "ui-button ui-button--quiet";
      remove.textContent = "Remove budget";
      remove.addEventListener("click", () => {
        void sendCriteriaEvent(CRITERIA_EDIT_EVENT, { field: "budget", clear: true, basedOn: criteria.key });
      });
      actions.appendChild(remove);
    }
    criteriaEditor.appendChild(actions);
    criteriaEditor.hidden = false;
    const chipRoot = criteriaPanel ?? criteriaStrip;
    for (const chip of chipRoot.querySelectorAll(".criteria-chip")) chip.setAttribute("aria-expanded", String(chip.dataset.field === target));
    criteriaEditor.querySelector("input, select")?.focus();
  }
  function closeCriteriaEditor(returnFocus) {
    const closed = openCriteriaField;
    openCriteriaField = void 0;
    criteriaEditor.hidden = true;
    criteriaEditor.replaceChildren();
    const chipRoot = criteriaPanel ?? criteriaStrip;
    for (const chip of chipRoot.querySelectorAll(".criteria-chip")) chip.setAttribute("aria-expanded", "false");
    if (returnFocus && closed) chipRoot.querySelector(`.criteria-chip[data-field="${closed}"]`)?.focus();
  }
  async function sendCriteriaEvent(name, context) {
    if (criteriaInFlight || isLoading) return;
    criteriaInFlight = true;
    criteriaStrip.setAttribute("aria-busy", "true");
    const submit = criteriaEditor.querySelector('button[type="submit"]');
    if (submit) submit.disabled = true;
    try {
      const response = await postJson("/api/event", { threadId, name, surfaceId: `thread-${threadId}:criteria`, sourceComponentId: "criteria-strip", timestamp: (/* @__PURE__ */ new Date()).toISOString(), context });
      if (!response.ok) {
        const recovery = changedElsewhereRecovery(response.code);
        criteriaStatus.textContent = recovery?.message ?? response.message ?? "That change could not be applied.";
        const refusal = applyRefusal(response);
        if (recovery || refusal === "stale" || response.code === "CRITERIA_LOCKED") void refreshServerState();
        return;
      }
      criteriaStatus.textContent = "";
      closeCriteriaEditor(false);
      setCriteriaExpanded(false);
      renderResponse(response);
    } catch {
      criteriaStatus.textContent = "The change could not be sent. Please try again.";
    } finally {
      criteriaInFlight = false;
      criteriaStrip.removeAttribute("aria-busy");
      if (submit?.isConnected) submit.disabled = false;
    }
  }
  criteriaEditor.addEventListener("submit", (event) => {
    event.preventDefault();
    const target = openCriteriaField;
    const criteria = currentCriteria;
    if (!target || !criteria) return;
    const data = new FormData(criteriaEditor);
    const whole = (name) => {
      const value = Number(data.get(name));
      return Number.isInteger(value) && value >= 1 ? value : void 0;
    };
    if (target === "where") {
      void sendCriteriaEvent(CRITERIA_EDIT_EVENT, { field: "where", area: String(data.get("area") ?? ""), basedOn: criteria.key });
    } else if (target === "when") {
      const checkIn = String(data.get("checkIn") ?? "");
      const nights = whole("nights");
      if (checkIn === "" || nights === void 0) {
        criteriaStatus.textContent = "Enter an arrival date and a whole number of nights.";
        return;
      }
      void sendCriteriaEvent(CRITERIA_EDIT_EVENT, { field: "when", checkIn, nights, basedOn: criteria.key });
    } else if (target === "guests") {
      const partySize = whole("partySize");
      if (partySize === void 0) {
        criteriaStatus.textContent = "Enter a whole number of guests.";
        return;
      }
      void sendCriteriaEvent(CRITERIA_EDIT_EVENT, { field: "guests", partySize, basedOn: criteria.key });
    } else {
      const naira = whole("naira");
      if (naira === void 0) {
        criteriaStatus.textContent = "Enter a budget in whole naira.";
        return;
      }
      void sendCriteriaEvent(CRITERIA_EDIT_EVENT, { field: "budget", naira, per: data.get("per") === "night" ? "night" : "stay", basedOn: criteria.key });
    }
  });
  criteriaEditor.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    closeCriteriaEditor(true);
  });
  function clearQuickReplies() {
    for (const group of transcript.querySelectorAll(".quick-replies")) group.remove();
  }
  function renderQuickReplies(replies) {
    clearQuickReplies();
    const chips = isQuickReplyList(replies) ?? [];
    if (chips.length === 0) return;
    const group = document.createElement("div");
    group.className = "quick-replies ui-chips";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", "Suggested replies");
    for (const reply of chips) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "ui-chip quick-reply";
      button.textContent = reply.label;
      button.addEventListener("click", () => {
        if (isLoading || reply.domain !== void 0 && taskEventInFlight) return;
        clearQuickReplies();
        addTurn("user", reply.label);
        if (reply.domain !== void 0) {
          void sendTaskEvent(
            reply.taskId === void 0 ? TASK_START_EVENT : TASK_SWITCH_EVENT,
            reply.taskId === void 0 ? { domain: reply.domain } : { taskId: reply.taskId },
            "chip"
          );
          return;
        }
        if (reply.edit !== void 0) {
          const basedOn = currentCriteria?.key;
          if (basedOn === void 0) {
            void sendTurn(reply.label);
            return;
          }
          void sendCriteriaEvent(CRITERIA_EDIT_EVENT, { ...reply.edit, basedOn });
          return;
        }
        void sendTurn(reply.label);
      });
      group.appendChild(button);
    }
    appendToLane(group);
    scrollConversationToBottom();
  }
  var lastRefusalSignature;
  var REFUSAL_CLASSES = ["stale", "forbidden", "invalid", "unavailable", "busy"];
  function isRefusalClass(value) {
    return typeof value === "string" && REFUSAL_CLASSES.includes(value);
  }
  function applyRefusal(response) {
    const byCode = response.code === "STALE_SURFACE" || response.code === "STALE_ACTION" || response.code === "EXPIRED_SURFACE" ? "stale" : void 0;
    const cls = isRefusalClass(response.refusal) ? response.refusal : byCode;
    if (cls === "stale") {
      shellState = markActiveSurfaceStatus(shellState, response.code === "EXPIRED_SURFACE" ? "expired" : "stale");
      if (activePayload) renderSurface({ ...activePayload, status: shellState.activeSurface?.status });
      void refreshServerState();
    }
    return cls;
  }
  function renderResponse(response) {
    if (!response.ok) {
      const recovery = changedElsewhereRecovery(response.code);
      const message = recovery?.message ?? response.message ?? "That action could not be completed.";
      if (response.code === "quota_refusal" || response.code === "CONCIERGE_UNAVAILABLE") setAgentMark({ type: "turn-refused", code: response.code });
      const cls = applyRefusal(response);
      if (recovery) {
        shellState = markActiveSurfaceStatus(shellState, recovery.kind);
        if (activePayload) renderSurface({ ...activePayload, status: shellState.activeSurface?.status });
        void refreshServerState();
      }
      if (!recovery && (cls === "forbidden" || cls === "invalid") && lastActivatedControl?.isConnected && activeWorkspace.contains(lastActivatedControl)) {
        lastActivatedControl.setAttribute("aria-disabled", "true");
      }
      const signature = `${response.code ?? ""}|${cls ?? ""}|${message}`;
      const duplicate = signature === lastRefusalSignature;
      lastRefusalSignature = signature;
      if (!duplicate) addTurn("assistant", message);
      announce(message, true);
      return false;
    }
    lastRefusalSignature = void 0;
    if (response.askSubject !== void 0) renderAskSubject(response.askSubject);
    renderJourney(response.journey);
    renderCriteria(response.criteria);
    renderTaskRail(response.tasks);
    renderVerticalStarters(response.verticals);
    applyResponseMode(response);
    for (const message of response.messages ?? []) addTurn("assistant", message);
    renderQuickReplies(response.quickReplies);
    if ((response.messages ?? []).length > 0) trackTelemetry("text-response-rendered");
    const surfaces = response.surfaces ?? [];
    transcriptAnnouncesTurn = (response.messages ?? []).length > 0;
    renderSurfaces(surfaces);
    transcriptAnnouncesTurn = false;
    for (const receipt of response.receipts ?? []) addReceipt(receipt);
    if (response.modeChange?.reason === "suggested") setAgentMark({ type: "mode-suggested" });
    else landAgentReply();
    flushModeSwitchAnnouncement();
    return true;
  }
  async function refreshServerState(preserveConversation = shellState.activeSurface?.mode === "focused-surface" && !shellState.focusedSurfaceOpen) {
    try {
      const response = await postJson(
        `/api/state?threadId=${encodeURIComponent(threadId)}`
      );
      if (response.ok) {
        renderJourney(response.journey);
        renderCriteria(response.criteria);
        renderTaskRail(response.tasks);
        renderVerticalStarters(response.verticals);
        applyResponseMode(response);
        flushModeSwitchAnnouncement();
        if (response.modeChange?.reason === "suggested") renderQuickReplies(response.quickReplies);
      }
      if (response.ok && response.surfaces && response.surfaces.length > 0) {
        renderSurfaces(response.surfaces, preserveConversation);
        return true;
      }
    } catch {
    }
    return false;
  }
  async function postJson(path, body, timeoutMs = CLIENT_REQUEST_TIMEOUT_MS, userSignal) {
    const response = await fetch(path, guestRequestInit(body, timeoutMs, userSignal));
    if (!response.ok) throw new Error(`Guest request failed with HTTP ${response.status}`);
    return readGuestResponse(await response.json());
  }
  function newTurnId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `turn-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
  async function postTurnStream(body, timeoutMs, userSignal, onToolStarted) {
    const response = await fetch(
      "/api/turn",
      guestRequestInit(body, timeoutMs, userSignal, { Accept: "text/event-stream" })
    );
    if (!response.ok) throw new Error(`Guest request failed with HTTP ${response.status}`);
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("text/event-stream") || !response.body) {
      return { kind: "finished", response: readGuestResponse(await response.json()) };
    }
    let finishedResponse;
    let cancelled = false;
    const parser = createSseFrameParser((frame) => {
      let payload;
      try {
        const parsed = JSON.parse(frame.data);
        if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return;
        payload = parsed;
      } catch {
        return;
      }
      if (frame.event === "tool.started") {
        if (typeof payload.label === "string" && payload.label.trim() !== "") {
          onToolStarted(payload.label);
        }
        return;
      }
      if (frame.event === "turn.finished") {
        finishedResponse = readGuestResponse(payload.result);
        return;
      }
      if (frame.event === "turn.cancelled") {
        cancelled = true;
        return;
      }
      if (frame.event === "turn.error") {
        finishedResponse = readGuestResponse({
          ok: false,
          code: typeof payload.code === "string" ? payload.code : "INTERNAL_ERROR",
          message: typeof payload.message === "string" ? payload.message : "Something went wrong. Please try again."
        });
      }
    });
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    try {
      for (; ; ) {
        const chunk = await reader.read();
        if (chunk.done) break;
        parser.push(decoder.decode(chunk.value, { stream: true }));
      }
      const tail = decoder.decode();
      if (tail) parser.push(tail);
      parser.finish();
    } finally {
      reader.releaseLock();
    }
    if (cancelled) return { kind: "cancelled" };
    if (finishedResponse !== void 0) return { kind: "finished", response: finishedResponse };
    throw new Error("SSE stream closed without terminal event");
  }
  function setLoading(next) {
    isLoading = next;
    syncComposerSubmitLoading(composerSubmit, next);
    composerForm.setAttribute("aria-busy", String(next));
    workingStatus.hidden = !next;
    workingStatus.textContent = next ? appliedMode.workspace.workingStatus : "";
    if (next) announce("Message sent. The concierge is working on your request.");
    agentDock.hidden = !next;
    if (agentDockChip) agentDockChip.textContent = next ? appliedMode.workspace.workingStatus : "";
    setAgentMark({ type: next ? "turn-started" : "turn-ended" });
  }
  async function showLandedTurn(text2) {
    try {
      const response = await postJson(`/api/state?threadId=${encodeURIComponent(threadId)}`);
      if (!response.ok || !response.timeline) return false;
      const entries = turnEntriesSince(response.timeline, text2);
      if (entries === void 0) return false;
      for (const entry of entries) addTimelineEntry(entry);
      await refreshServerState();
      return true;
    } catch {
      return false;
    }
  }
  async function sendTurn(text2) {
    if (isLoading) return;
    setLoading(true);
    const turnId = newTurnId();
    const cancel = new AbortController();
    let stoppedByGuest = false;
    let receivedProgress = false;
    turnCancel.hidden = false;
    const stillWorking = setTimeout(() => {
      if (!receivedProgress) workingStatus.textContent = GUEST_ASSISTANT_COPY.stillWorking;
    }, TURN_STILL_WORKING_AFTER_MS);
    const stop = () => {
      stoppedByGuest = true;
      cancel.abort();
      void fetch("/api/turn/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ threadId, turnId }),
        keepalive: true
      }).catch(() => void 0);
    };
    turnCancel.addEventListener("click", stop);
    try {
      const outcome = await postTurnStream(
        { threadId, text: text2, turnId },
        CLIENT_TURN_TIMEOUT_MS,
        cancel.signal,
        (label) => {
          receivedProgress = true;
          workingStatus.textContent = label;
          if (agentDockChip) agentDockChip.textContent = label;
          setAgentMark({ type: "tool-started" });
        }
      );
      if (outcome.kind === "cancelled") {
        if (composerInput.value.trim() === "") composerInput.value = text2;
        syncComposerEmptyState();
        return;
      }
      if (renderResponse(outcome.response)) {
        await refreshLaneRows();
        if (composerInput.value.trim() === text2) composerInput.value = "";
        syncComposerEmptyState();
      }
    } catch {
      if (stoppedByGuest) {
        if (await showLandedTurn(text2)) {
          if (composerInput.value.trim() === text2) composerInput.value = "";
        } else {
          if (composerInput.value.trim() === "") composerInput.value = text2;
          addTurn("assistant", GUEST_ASSISTANT_COPY.stoppedWaiting);
          announce(GUEST_ASSISTANT_COPY.stoppedWaiting);
        }
        syncComposerEmptyState();
      } else if (await showLandedTurn(text2)) {
        if (composerInput.value.trim() === text2) composerInput.value = "";
        syncComposerEmptyState();
      } else {
        addRetryTurn("The concierge is temporarily unavailable. Your message is still in the composer; please try again.", () => {
          void sendTurn(text2);
        });
        announce("The concierge is temporarily unavailable. Your message remains in the composer.", true);
      }
    } finally {
      clearTimeout(stillWorking);
      turnCancel.hidden = true;
      turnCancel.removeEventListener("click", stop);
      setLoading(false);
    }
  }
  async function sendEvent(action) {
    if (lastActivatedControl?.isConnected && activeWorkspace.contains(lastActivatedControl) && lastActivatedControl.getAttribute("aria-disabled") === "true") return;
    const current = shellState.activeSurface;
    if (!current || current.surfaceId !== action.surfaceId || !canUseSurfaceActions(current.status)) {
      addTurn("assistant", fallbackSummary(current ?? { surfaceId: action.surfaceId, mode: "inline-surface", status: "stale", summary: "This workspace" }));
      announce("That action is no longer available. The workspace has been kept safe.", true);
      return;
    }
    if (eventInFlight) return;
    eventInFlight = true;
    setAgentMark({ type: "turn-started" });
    const control = lastActivatedControl?.isConnected && activeWorkspace.contains(lastActivatedControl) ? lastActivatedControl : void 0;
    control?.setAttribute("data-loading", "true");
    control?.setAttribute("aria-busy", "true");
    activeWorkspace.setAttribute("aria-busy", "true");
    try {
      renderResponse(await postJson("/api/event", { threadId, ...action }));
    } catch {
      addRetryTurn("The action could not be sent. Please try again.", () => {
        void sendEvent(action);
      });
      announce("The action could not be sent. Please try again.", true);
    } finally {
      eventInFlight = false;
      setAgentMark({ type: "turn-ended" });
      control?.removeAttribute("data-loading");
      control?.removeAttribute("aria-busy");
      activeWorkspace.removeAttribute("aria-busy");
    }
  }
  activeWorkspace.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target.closest("button") : null;
    if (target && !target.closest("[hidden]")) lastActivatedControl = target;
  }, { capture: true });
  var weaver;
  try {
    weaver = createShortletWebRuntime({
      resourcePolicy: ({ kind, url }) => kind === "image" ? safeImageResourceUrl(url) : void 0,
      onServerEvent: (event) => {
        void sendEvent(event.message.action);
      },
      // Weaver catalogues issue 06: the StayResults renderer offers "See both side by side" through this handler.
      onCompareBoth: () => void compareBoth()
    });
  } catch {
    addTurn("assistant", "The interface runtime could not start. Please reload the page.");
    announce("The interface runtime could not start. Please reload the page.", true);
    throw new Error("Unable to create the Weaver web runtime");
  }
  workspaceReopen.addEventListener("click", async () => {
    if (workspaceReopen.disabled) return;
    const previous = shellState.activeSurface;
    workspaceOpener = workspaceReopen;
    workspaceReopen.disabled = true;
    workspaceReopen.setAttribute("aria-busy", "true");
    showReopen();
    composerInput.focus({ preventScroll: true });
    const refreshed = await refreshServerState(true);
    let recoveryFocus;
    if (!refreshed && activePayload) {
      shellState = markActiveSurfaceStatus(shellState, "stale");
      renderSurface({ ...activePayload, status: "stale" });
      shellState = reopenFocusedSurface(shellState);
      activeWorkspace.hidden = false;
      composerForm.dataset.focused = "true";
      const recovery = document.createElement("div");
      recovery.className = "workspace-recovery ui-panel";
      recovery.setAttribute("role", "status");
      const message = document.createElement("p");
      message.textContent = "Current details could not be checked. This saved view has no actions.";
      const retry = document.createElement("button");
      retry.type = "button";
      retry.id = "workspace-retry-status";
      retry.className = "ui-button";
      retry.textContent = "Retry current status";
      retry.addEventListener("click", async () => {
        retry.disabled = true;
        retry.textContent = "Checking current status\u2026";
        if (await refreshServerState()) {
          const taskBack = shellState.activeSurface?.mode === "focused-surface" && !activeWorkspace.hidden ? activeWorkspace.querySelector(".workspace-close") : null;
          (taskBack ?? composerInput).focus({ preventScroll: true });
          return;
        }
        retry.disabled = false;
        retry.textContent = "Retry current status";
        announce("Current details could not be checked. Try again or open the standard details.", true);
      });
      recovery.append(message, retry);
      if (activePayload.conventionalRoute) {
        const link = document.createElement("a");
        link.className = "ui-button";
        link.href = activePayload.conventionalRoute;
        link.textContent = "Open standard details";
        recovery.appendChild(link);
      }
      activeWorkspace.querySelector(".workspace-status")?.after(recovery);
      recoveryFocus = retry;
      syncSheetHistory();
      announce("Current details could not be checked. Review the saved details without using their actions.", true);
    }
    workspaceReopen.disabled = false;
    workspaceReopen.removeAttribute("aria-busy");
    showReopen();
    if (recoveryFocus) {
      recoveryFocus.focus({ preventScroll: true });
      requestAnimationFrame(() => {
        workspaceRegion.scrollTop = focusedScrollTop;
      });
      return;
    }
    const current = shellState.activeSurface;
    if (!current || current.mode !== "focused-surface" || previous?.status === "active" && current.status !== "active") {
      composerInput.focus({ preventScroll: true });
      return;
    }
    clearSurfaceDismissed();
    shellState = reopenFocusedSurface(shellState);
    if (!shellState.focusedSurfaceOpen || !activePayload) return;
    activeWorkspace.hidden = false;
    activeWorkspace.classList.remove("workspace-arrival");
    void activeWorkspace.offsetWidth;
    activeWorkspace.classList.add("workspace-arrival");
    composerForm.dataset.focused = "true";
    showReopen();
    syncSheetHistory();
    activeWorkspace.querySelector(".workspace-close")?.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      if (sheetOpen()) workspaceRegion.scrollTop = focusedScrollTop;
    });
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || activeWorkspace.hidden || !activeWorkspace.contains(document.activeElement)) return;
    if (shellState.activeSurface?.mode !== "focused-surface" || !shellState.focusedSurfaceOpen) return;
    event.preventDefault();
    closeWorkspace(workspaceOpener?.isConnected && !workspaceOpener.hidden ? workspaceOpener : workspaceReopen);
  });
  window.addEventListener("popstate", () => {
    if (!sheetInHistory || isSheetState(history.state)) return;
    sheetInHistory = false;
    closeWorkspace(workspaceReopen);
  });
  sheetQuery.addEventListener("change", syncSheetHistory);
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const suggestion = event.target.closest(".prompt-suggestion[data-prompt]");
    if (!suggestion || !emptyState.contains(suggestion)) return;
    const text2 = suggestion.dataset.prompt?.trim();
    if (!text2 || isLoading) return;
    startTurn(text2);
  });
  composerForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const text2 = composerInput.value.trim();
    if (text2 === "" || isLoading || taskEventInFlight) return;
    clearQuickReplies();
    startTurn(text2);
  });
  async function restoreServerState() {
    try {
      const response = await postJson(statePath());
      if (!response.ok) return false;
      renderAskSubject(response.askSubject);
      renderVerticalStarters(response.verticals);
      if (response.mode !== void 0) applyResponseMode(response);
      if ((!response.timeline || response.timeline.length === 0) && !(response.tasks && response.tasks.length > 1)) return false;
      for (const entry of response.timeline ?? []) addTimelineEntry(entry);
      renderTaskRail(response.tasks);
      if (activeLaneId !== void 0) laneCache.remember(activeLaneId, { rows: response.timeline ?? [] });
      renderJourney(response.journey);
      renderCriteria(response.criteria);
      const surfaces = response.surfaces ?? [];
      const latestSurface = surfaces.at(-1);
      const preserveConversation = arrivalContext !== null || latestSurface?.mode === "focused-surface" && isSurfaceDismissed(latestSurface.surfaceId);
      renderSurfaces(surfaces, preserveConversation);
      renderQuickReplies(response.quickReplies);
      if (response.modeChange?.reason === "suggested") setAgentMark({ type: "mode-suggested" });
      announce("Your conversation has been restored.");
      flushModeSwitchAnnouncement();
      return true;
    } catch {
      return false;
    }
  }
  function isCommittedWork(value) {
    return isRecord5(value) && (value.kind === "request" || value.kind === "offer" || value.kind === "reservation") && typeof value.threadId === "string" && typeof value.route === "string" && value.route.startsWith("/") && (value.unitTitle === void 0 || typeof value.unitTitle === "string");
  }
  async function fetchCommittedWork() {
    try {
      const response = await fetch("/api/committed-work", { signal: AbortSignal.timeout(CLIENT_REQUEST_TIMEOUT_MS) });
      if (!response.ok) return null;
      const body = await response.json();
      if (!isRecord5(body) || body.ok !== true || !Array.isArray(body.committedWork) || !body.committedWork.every(isCommittedWork)) return null;
      return body.committedWork;
    } catch {
      return null;
    }
  }
  function committedWorkNote(work, text2) {
    const note = document.createElement("div");
    note.className = "committed-work";
    note.dataset.kind = work.kind;
    const line = document.createElement("p");
    line.textContent = text2;
    const link = document.createElement("a");
    link.className = "contact-link";
    link.href = work.route;
    link.textContent = guestNewConversationCopy(work.kind, work.unitTitle).link;
    note.append(line, link);
    return note;
  }
  function startNewConversation() {
    const next = `g-${crypto.randomUUID()}`;
    try {
      window.sessionStorage.setItem("shortlet-concierge-thread", next);
      window.location.replace("/");
    } catch {
      window.location.replace(`/?threadId=${encodeURIComponent(next)}`);
    }
  }
  function closeNewConversationConfirm() {
    if (activeMobileSheet?.element === newConversationConfirm) {
      closeMobileSheet(true);
      return;
    }
    newConversationConfirm.hidden = true;
    newConversationButton.setAttribute("aria-expanded", "false");
    newConversationButton.focus();
  }
  newConversationButton.setAttribute("aria-controls", "new-conversation-confirm");
  newConversationButton.setAttribute("aria-expanded", "false");
  newConversationButton.addEventListener("click", async () => {
    if (!newConversationConfirm.hidden) {
      closeNewConversationConfirm();
      return;
    }
    const hasActiveDraft = activePayload !== void 0 && (activePayload.kind === "request-draft" || activePayload.kind === "contact") && shellState.activeSurface?.status === "active";
    newConversationButton.disabled = true;
    const work = await fetchCommittedWork();
    newConversationButton.disabled = false;
    if (work !== null && work.length === 0 && !hasActiveDraft) {
      startNewConversation();
      return;
    }
    const items = newConversationConfirm.querySelector(".new-conversation-items");
    if (items) {
      items.replaceChildren(...work === null ? [Object.assign(document.createElement("p"), { textContent: GUEST_NEW_CONVERSATION.unknown })] : work.length === 0 && hasActiveDraft ? [Object.assign(document.createElement("p"), { textContent: "Starting a new conversation will leave your unsent Booking Request draft behind." })] : work.map((entry) => committedWorkNote(entry, guestNewConversationCopy(entry.kind, entry.unitTitle).confirm)));
    }
    newConversationConfirm.hidden = false;
    newConversationButton.setAttribute("aria-expanded", "true");
    openMobileSheet(GUEST_NEW_CONVERSATION.confirmHeading, newConversationConfirm, newConversationButton, () => {
      newConversationConfirm.hidden = true;
      newConversationButton.setAttribute("aria-expanded", "false");
    });
    requestAnimationFrame(() => {
      if (!newConversationConfirm.hidden) newConversationStart.focus({ preventScroll: true });
    });
  });
  newConversationStart.addEventListener("click", startNewConversation);
  newConversationCancel.addEventListener("click", closeNewConversationConfirm);
  newConversationConfirm.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    closeNewConversationConfirm();
  });
  async function showCommittedWorkElsewhere() {
    const work = (await fetchCommittedWork())?.filter((entry) => entry.threadId !== threadId) ?? [];
    if (work.length === 0 || transcript.querySelector(".committed-work")) return;
    const heading = transcript.querySelector("#conversation-heading");
    const notes = work.map((entry) => committedWorkNote(entry, guestNewConversationCopy(entry.kind, entry.unitTitle).stillActive));
    const plansLink = document.createElement("a");
    plansLink.className = "contact-link";
    plansLink.href = "/plans";
    plansLink.textContent = "Your stays";
    if (heading) heading.after(...notes, plansLink);
    else transcript.prepend(...notes, plansLink);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && activePayload?.waiting) void refreshServerState();
  });
  void restoreServerState().then((restored) => {
    if (arrivalContext !== null) composerInput.focus({ preventScroll: true });
    if (!restored) void showCommittedWorkElsewhere();
  });
})();
