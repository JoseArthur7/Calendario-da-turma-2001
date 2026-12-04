export type SiteState = {
  year2027: boolean; locked: boolean; revision: number;
  graduationRevision: number; lockRevision: number; unlockRevision: number;
};
export type Effect = "graduate" | "lock" | "unlock" | "owner";
export const INITIAL_STATE: Readonly<SiteState>;
export function nextControlState(current: SiteState, effect: Effect): SiteState;
export function ownerSessionValid(session: {expiresAt: number; lockRevision: number} | null, state: SiteState, now: number): boolean;
export function pendingControlAnimation(state: SiteState, options: {
  locked: boolean; testing?: boolean; seen: (key: string) => number; graduationSeen?: boolean;
}): "lock" | "unlock" | "graduate" | null;
export function createSteelAnimationDeadline(): {
  update: (animation: "lock" | "unlock" | "graduate" | null, onDone: () => void, reducedMotion?: boolean) => void;
  dispose: () => void;
};
export const MONTH_NAMES: string[];
export function calendarMonths(year: number): {name: string; month: number; year: number}[];
export function firstMonthIndex(months: ReturnType<typeof calendarMonths>, today?: Date): number;
export function openingMonthIndex(months: ReturnType<typeof calendarMonths>, today?: Date): number;

