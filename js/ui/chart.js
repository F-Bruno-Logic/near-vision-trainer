// A small line chart drawn as SVG. No library.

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
export function lineChart(values, { format = (v) => String(v), flip = false, reference = null, xLabels = null, label = 'Chart', floor = null, ceiling = null } = {}) {
  const W = 560;
  const H = 180;
  const left = 70;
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
    if (p) root.append(svg('circle', { cx: (p.x + left).toFixed(1), cy: (p.y + top).toFixed(1), r: 4, class: 'chart-dot' }));
  }
  if (xLabels) {
    root.append(
      svg('text', { x: left, y: H - 6, class: 'chart-tick', 'text-anchor': 'start' }, xLabels[0]),
      svg('text', { x: W - right, y: H - 6, class: 'chart-tick', 'text-anchor': 'end' }, xLabels[1]),
    );
  }
  return root;
}
