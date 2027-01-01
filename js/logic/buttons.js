// Where the answer buttons go when they sit around the stimulus. Pure arithmetic, no DOM.
//
// The stimulus stays in the middle of the screen. Each distance is from the middle to
// the near edge of a button, in CSS pixels. If the screen cannot give a fair share of
// the wanted distance, the answer is "does not fit" and the caller puts the buttons at
// the bottom of the screen instead.

export const ARROW_BUTTON_PX = 78;
export const WORD_BUTTON_PX = 150;
// Room kept free at the screen edge, and for the Stop row above the top arrow.
const EDGE_GAP_PX = 8;
const TOP_ROW_PX = 60;

// cfg: { arrowsEdgeDeg, choiceEdgeDeg, minShare }
// Returns { fits, arrowEdgePx, choiceEdgePx }.
export function placeAround(cfg, { widthPx, heightPx, cssPixelsPerDegree }) {
  const arrowsWant = cfg.arrowsEdgeDeg * cssPixelsPerDegree;
  const choiceWant = cfg.choiceEdgeDeg * cssPixelsPerDegree;
  const arrows = Math.min(
    arrowsWant,
    widthPx / 2 - ARROW_BUTTON_PX - EDGE_GAP_PX,
    heightPx / 2 - ARROW_BUTTON_PX - TOP_ROW_PX,
  );
  const choices = Math.min(choiceWant, widthPx / 2 - WORD_BUTTON_PX - EDGE_GAP_PX);
  return {
    fits: arrows >= arrowsWant * cfg.minShare && choices >= choiceWant * cfg.minShare,
    arrowEdgePx: Math.max(0, Math.round(arrows)),
    choiceEdgePx: Math.max(0, Math.round(choices)),
  };
}
