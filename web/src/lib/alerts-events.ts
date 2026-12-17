export const ALERTS_CHANGED = "alerts-changed";

/** Tells the bell in the navbar to refresh its count (after a check or after reading alerts). */
export function notifyAlertsChanged() {
  window.dispatchEvent(new Event(ALERTS_CHANGED));
}
