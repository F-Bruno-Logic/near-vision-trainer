// Small helpers for building the interface without a framework.

export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === 'class') el.className = value;
      else if (key === 'style' && typeof value === 'object') Object.assign(el.style, value);
      else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2), value);
      else el.setAttribute(key, value === true ? '' : String(value));
    }
  }
  add(el, children);
  return el;
}

function add(el, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) add(el, child);
    else el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}

// A labelled drop-down. options: [{ value, label }]. onChange receives the chosen value
// in its original type.
export function selectField(label, options, current, onChange) {
  const select = h('select', {
    onchange: () => onChange(options[select.selectedIndex].value),
  }, options.map((o) => h('option', null, o.label)));
  select.selectedIndex = Math.max(0, options.findIndex((o) => o.value === current));
  return h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), select);
}

export function checkField(label, current, onChange) {
  const box = h('input', { type: 'checkbox', onchange: () => onChange(box.checked) });
  box.checked = current;
  return h('label', { class: 'field field-check' }, box, h('span', null, label));
}

export function button(label, onClick, cls = '') {
  return h('button', { type: 'button', class: `btn ${cls}`.trim(), onclick: onClick }, label);
}

export function fmt(value, digits = 2) {
  return Number(value).toFixed(digits);
}

export function pct(fraction) {
  const v = fraction * 100;
  return `${Number(v.toFixed(2))}%`;
}

// Replace an element's contents. Accepts nodes, text, arrays, and ignores null/false.
export function fill(el, ...children) {
  clear(el);
  add(el, children);
  return el;
}
