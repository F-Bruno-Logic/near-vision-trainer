// The answers given at set-up, checked and put to use. No DOM access.

export function ageFrom(birthYear, now = new Date()) {
  if (!Number.isInteger(birthYear)) return null;
  return now.getFullYear() - birthYear;
}

// The years of birth on offer, youngest first.
export function birthYearChoices(cfg, now = new Date()) {
  const last = now.getFullYear() - cfg.setup.youngestAge;
  const first = now.getFullYear() - cfg.setup.oldestAge;
  return Array.from({ length: last - first + 1 }, (_, i) => last - i);
}

// Keep only answers that are on offer. Anything else becomes "not answered".
export function cleanSetup(cfg, setup, now = new Date()) {
  const s = setup || {};
  const ids = cfg.setup.goals.map((g) => g.id);
  const chosen = new Set(Array.isArray(s.goals) ? s.goals : []);
  return {
    glasses: typeof s.glasses === 'string' && s.glasses ? s.glasses : null,
    birthYear: birthYearChoices(cfg, now).includes(s.birthYear) ? s.birthYear : null,
    goals: ids.filter((id) => chosen.has(id)),
    condition: ['yes', 'no', 'unsure'].includes(s.condition) ? s.condition : null,
  };
}

// Where the size test of the very first evaluation starts, by age.
export function firstSizeStart(cfg, age) {
  if (Number.isFinite(age)) {
    for (const step of cfg.setup.firstSizeByAge) {
      if (age < step.underAge) return step.startLogMar;
    }
  }
  return cfg.evaluation.acuity.startLogMar;
}

// The labels of the aims chosen, in the order they are offered.
export function goalLabels(cfg, setup) {
  const chosen = new Set((setup && setup.goals) || []);
  return cfg.setup.goals.filter((g) => chosen.has(g.id)).map((g) => g.label);
}

// Versions before 0.6.0 saved two things under British spellings. They are read under
// the present names, so nothing saved earlier is lost.
export function currentPrefs(saved) {
  const prefs = { ...(saved || {}) };
  if (prefs.practised && !prefs.practiced) prefs.practiced = prefs.practised;
  delete prefs.practised;
  if (prefs.answerLayout) prefs.answerLayout = answerLayoutValue(prefs.answerLayout);
  return prefs;
}

// The same for the place of the answer buttons kept in a saved result.
export function answerLayoutValue(value) {
  return value === 'centre' ? 'center' : value;
}
