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

