import { DOCUMENT } from '@angular/common';
import { inject, Injectable, NgZone } from '@angular/core';
import { triggerHandler } from 'devextreme/events';

/**
 * Releases DevExtreme's "last click" cache once the clicked element has been removed from the page.
 *
 * DevExtreme's `dxclick` emitter (`devextreme/esm/__internal/events/m_click.js`, 24.2.x) keeps the most recent
 * native click event in a module-level `lastFiredEvent`, and through `event.target` the whole subtree the click
 * landed in. It only lets go on the next click, or when a `dxremove` fires on one of that event's nodes - which
 * happens when DevExtreme itself removes the node, never when Angular does. So the Cancel / Close click that
 * tears a screen down kept that destroyed screen (a 1000-field Form Definition plus its preview) in memory
 * until the user clicked somewhere else.
 *
 * This service records the target of the latest click as a `WeakRef` (it never retains it), and
 * `releaseIfDetached()` - called from a component's `ngOnDestroy` - fires `dxremove` on that target once it is
 * no longer in the document. That runs DevExtreme's own `onNodeRemove`, which nulls the cache: the same thing
 * that happens when DevExtreme removes a node. A node still in the document is never touched.
 */
@Injectable({ providedIn: 'root' })
export class DxClickCacheService {
  private readonly document = inject(DOCUMENT);
  private readonly zone = inject(NgZone);
  private lastClickTarget: WeakRef<Node> | null = null;

  /** Delays, in ms, at which a pending release re-checks the target (a closing modal may detach late). */
  private static readonly RETRY_DELAYS = [0, 1000];

  constructor() {
    // Capture phase so the target is recorded before any handler stops propagation. Outside the zone: it does
    // not need change detection. A root listener holding only a WeakRef retains nothing.
    this.zone.runOutsideAngular(() => {
      this.document?.addEventListener('click', this.onClick, true);
    });
  }

  private readonly onClick = (event: Event): void => {
    const target = event?.target;
    this.lastClickTarget = target instanceof Node ? new WeakRef(target) : null;
  };

  /**
   * Clears DevExtreme's click cache if the last click landed in a subtree that has since left the document.
   * Safe to call from any `ngOnDestroy`, any number of times.
   */
  public releaseIfDetached(): void {
    this.zone.runOutsideAngular(() => this.check(0));
  }

  private check(attempt: number): void {
    setTimeout(() => {
      const target = this.lastClickTarget?.deref();
      if (!target) {
        return;
      }
      if (!target.isConnected) {
        this.lastClickTarget = null;
        try {
          triggerHandler(target as Element, 'dxremove');
        } catch {
          // Best-effort memory release only; never let it surface as an error.
        }
        return;
      }
      if (attempt + 1 < DxClickCacheService.RETRY_DELAYS.length) {
        this.check(attempt + 1);
      }
    }, DxClickCacheService.RETRY_DELAYS[attempt]);
  }
}
