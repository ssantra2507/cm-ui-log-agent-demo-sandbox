import { isSignal } from '@angular/core';

/**
 * Reads an ngx-bootstrap tab's heading as a string.
 *
 * Since ngx-bootstrap 22, `TabDirective.heading` is an `InputSignal<string>`, so `tab.heading` evaluates to a
 * function. Untyped code paths such as `onTabSelect(event)` would still compile and silently store that
 * function. This helper reads the signal, and still accepts plain `{ heading: string }` objects
 * (as used in specs and Alloy-tab adapters).
 * @param tab - an ngx-bootstrap `TabDirective`, or any object with a string `heading`
 * @returns the heading text, or `undefined` when there is no tab
 */
export const getTabHeading = (tab: { heading?: unknown } | null | undefined): string | undefined => {
  const heading = tab?.heading;
  return (isSignal(heading) ? heading() : heading) as string | undefined;
};
