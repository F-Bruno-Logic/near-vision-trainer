// Small charts drawn as SVG. No library.

import { chartRange, chartPoints, chartTicks } from '../logic/progress.js';

const NS = 'http://www.w3.org/2000/svg';

function svg(tag, attrs, ...children) {
  const el = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value !== null && value !== undefined) el.setAttribute(key, String(value));
  }
  for (const child of children) {
    if (child === null || child === undefined) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

// values: one number (or null for a gap) per point, left to right.
//   format       turns a value into its label on the axis
//   flip         small values at the top (for measures where lower is better)
//   reference    optional value drawn as a dashed line (the baseline)
//   xLabels      optional [first, last] labels under the chart
//   label        what the chart shows, for screen readers
//   small        a chart for a narrow box: drawn on a smaller sheet, so that its
//                lettering stays readable when it is shown at half the width
export function lineChart(values, { format = (v) => String(v), flip = false, reference = null, xLabels = null, label = 'Chart', floor = null, ceiling = null, small = false } = {}) {
  const W = small ? 330 : 560;
  const H = small ? 170 : 180;
  const left = small ? 56 : 70;
  const right = 14;
  const top = 12;
  const bottom = xLabels ? 28 : 12;
  const inner = { width: W - left - right, height: H - top - bottom };
  const { min, max } = chartRange(values, { include: reference === null ? [] : [reference], floor, ceiling });
  const pts = chartPoints(values, { ...inner, min, max, flip });
  const at = (p) => `${(p.x + left).toFixed(1)},${(p.y + top).toFixed(1)}`;

  // The line breaks where a value is missing.
  const runs = [];
  let run = [];
  for (const p of pts) {
    if (p) run.push(p);
    else if (run.length) { runs.push(run); run = []; }
  }
  if (run.length) runs.push(run);

  const ticks = chartTicks(min, max, 3);
  const tickY = (v) => chartPoints([v], { width: 0, height: inner.height, min, max, flip })[0].y + top;
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': label, preserveAspectRatio: 'xMidYMid meet' });
  for (const v of ticks) {
    const y = tickY(v).toFixed(1);
    root.append(
      svg('line', { x1: left, x2: W - right, y1: y, y2: y, class: 'chart-grid' }),
      svg('text', { x: left - 8, y, class: 'chart-tick', 'text-anchor': 'end', 'dominant-baseline': 'middle' }, format(v)),
    );
  }
  if (reference !== null && Number.isFinite(reference)) {
    const y = tickY(reference).toFixed(1);
    root.append(svg('line', { x1: left, x2: W - right, y1: y, y2: y, class: 'chart-ref' }));
  }
  for (const r of runs) {
    if (r.length > 1) root.append(svg('polyline', { points: r.map(at).join(' '), class: 'chart-line' }));
  }
  for (const p of pts) {
    if (p) root.append(svg('circle', { cx: (p.x + left).toFixed(1), cy: (p.y + top).toFixed(1), r: small ? 3 : 4, class: 'chart-dot' }));
  }
  if (xLabels) {
    root.append(
      svg('text', { x: left, y: H - 6, class: 'chart-tick', 'text-anchor': 'start' }, xLabels[0]),
      svg('text', { x: W - right, y: H - 6, class: 'chart-tick', 'text-anchor': 'end' }, xLabels[1]),
    );
  }
  return root;
}

// Bars from zero, one per value, left to right.
//   reference    optional value drawn as a dashed line (for example the advised number)
//   xLabels      optional [first, last] labels under the chart
export function barChart(values, { format = (v) => String(v), reference = null, xLabels = null, label = 'Chart', top: topValue = null } = {}) {
  const W = 560;
  const H = 150;
  const left = 70;
  const right = 14;
  const top = 12;
  const bottom = xLabels ? 28 : 12;
  const width = W - left - right;
  const height = H - top - bottom;
  const max = Math.max(1, topValue || 0, reference || 0, ...values.filter((v) => Number.isFinite(v)));
  const y = (v) => top + height * (1 - v / max);
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': label, preserveAspectRatio: 'xMidYMid meet' });
  for (const v of [0, max]) {
    root.append(
      svg('line', { x1: left, x2: W - right, y1: y(v).toFixed(1), y2: y(v).toFixed(1), class: 'chart-grid' }),
      svg('text', { x: left - 8, y: y(v).toFixed(1), class: 'chart-tick', 'text-anchor': 'end', 'dominant-baseline': 'middle' }, format(v)),
    );
  }
  const slot = width / Math.max(values.length, 1);
  const bar = Math.min(34, slot * 0.7);
  values.forEach((v, i) => {
    if (!Number.isFinite(v)) return;
    const x = left + slot * i + (slot - bar) / 2;
    // An empty week still leaves a mark, so the bars can be counted.
    const h = Math.max(2, height * (v / max));
    root.append(svg('rect', {
      x: x.toFixed(1), y: (top + height - h).toFixed(1), width: bar.toFixed(1), height: h.toFixed(1), rx: 2,
      class: reference !== null && v >= reference ? 'chart-bar chart-bar-met' : 'chart-bar',
    }));
  });
  if (reference !== null && Number.isFinite(reference) && reference !== max) {
    root.append(
      svg('line', { x1: left, x2: W - right, y1: y(reference).toFixed(1), y2: y(reference).toFixed(1), class: 'chart-ref' }),
      svg('text', { x: left - 8, y: y(reference).toFixed(1), class: 'chart-tick', 'text-anchor': 'end', 'dominant-baseline': 'middle' }, format(reference)),
    );
  } else if (reference !== null && Number.isFinite(reference)) {
    root.append(svg('line', { x1: left, x2: W - right, y1: y(reference).toFixed(1), y2: y(reference).toFixed(1), class: 'chart-ref' }));
  }
  if (xLabels) {
    root.append(
      svg('text', { x: left, y: H - 6, class: 'chart-tick', 'text-anchor': 'start' }, xLabels[0]),
      svg('text', { x: W - right, y: H - 6, class: 'chart-tick', 'text-anchor': 'end' }, xLabels[1]),
    );
  }
  return root;
}
