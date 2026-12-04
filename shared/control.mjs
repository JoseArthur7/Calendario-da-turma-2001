// Pure state rules shared by the server and the regression tests.
export const INITIAL_STATE = Object.freeze({
  year2027: false, locked: false, revision: 0,
  graduationRevision: 0, lockRevision: 0, unlockRevision: 0,
});
export function nextControlState(current, effect) {
  const state = { ...current };
  if (effect === "graduate" && !state.year2027) {
    state.year2027 = true;
    state.graduationRevision = ++state.revision;
  } else if (effect === "lock" && !state.locked) {
    state.locked = true;
    state.lockRevision = ++state.revision;
  } else if (effect === "unlock" && state.locked) {
    state.locked = false;
    state.unlockRevision = ++state.revision;
  }
  return state;
}
export function ownerSessionValid(session, state, now) {
  return !!session && session.expiresAt > now && session.lockRevision === state.lockRevision;
}

// Production opens the calendar directly after unlocking. Historical unlock revisions
// must never display an entrance overlay for new or returning visitors.
export function pendingControlAnimation(state, { locked, testing = false, seen, graduationSeen = false }) {
  if (locked && state.lockRevision > seen("lock")) return "lock";
  if (!locked && testing && state.unlockRevision > seen("unlock")) return "unlock";
  if (!locked && !graduationSeen && state.year2027 && state.graduationRevision > seen("graduate")) return "graduate";
  return null;
}

// Update the completion callback without moving the deadline on every poll/render.
export function createSteelAnimationDeadline(schedule = setTimeout, cancel = clearTimeout) {
  let current = null, timer = null, finish = () => {};
  return {
    update(animation, onDone, reducedMotion = false) {
      finish = onDone;
      const next = animation === "lock" || animation === "unlock" ? animation : null;
      if (next === current) return;
      if (timer !== null) cancel(timer);
      timer = null; current = next;
      if (next) timer = schedule(() => { timer = null; finish(); }, reducedMotion ? 300 : next === "lock" ? 2000 : 2200);
    },
    dispose() {
      if (timer !== null) cancel(timer);
      timer = null; current = null;
    },
  };
}
export const MONTH_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];
export function calendarMonths(year) {
  return MONTH_NAMES.map((name, index) => ({ name, month: index + 1, year }))
    .filter(({ month }) => year !== 2026 || month >= 8);
}
export function firstMonthIndex(months, today = new Date()) {
  const index = months.findIndex(({ year, month }) =>
    year > today.getFullYear() || (year === today.getFullYear() && month >= today.getMonth() + 1));
  return index === -1 ? months.length - 1 : index;
}
export function openingMonthIndex(months, today = new Date()) {
  return months[0]?.year === 2027 ? 0 : firstMonthIndex(months, today);
}

