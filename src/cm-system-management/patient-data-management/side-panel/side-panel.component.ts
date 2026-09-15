import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output, ViewEncapsulation } from '@angular/core';

/**
 * Right-side slide-out panel (drawer) — header / scrolling body / action footer.
 *
 * **Generalised from the one-off CSS in `outbound-interface-export.component.{html,scss}`**
 * (`.side-panel-overlay` / `.side-panel` / `@keyframes slideIn` / `.side-panel-header` / `-body` /
 * `-footer`), which had the same structure hand-inlined into one screen's template. Divergence D-3
 * makes this a component so the Move Encounter tab does not become the second copy, and deliberately
 * **keeps it local to `cm-system-management/patient-data-management/`** rather than promoting it to
 * `cm-core`: a `cm-core` control is app-wide API, and promoting one on the strength of two callers
 * would fix its contract before a third caller has had a say. The outbound-export screen is left
 * untouched — retrofitting it is a separate change with its own regression surface.
 *
 * The panel is content-agnostic: it owns the chrome, the backdrop and the close affordances, and
 * projects everything else. Actions go in the `footer` slot, so a caller that has no actions gets no
 * footer band at all.
 *
 * Closing is **always** an output, never self-service: the caller decides whether closing is allowed
 * (the Move Encounter tab releases the encounter lock on the way out), so the backdrop click, the ✕
 * and Escape all emit `closed` rather than hiding the panel locally.
 */
@Component({
  selector: 'cm-side-panel',
  standalone: true,
  // Emulated: this panel styles only its own chrome and must not leak `.side-panel*` rules to the
  // outbound-export screen, which still carries its own copies of those exact class names.
  encapsulation: ViewEncapsulation.Emulated,
  templateUrl: './side-panel.component.html',
  styleUrls: ['./side-panel.component.scss'],
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class SidePanelComponent {
  /** Panel heading. */
  @Input() title = '';
  /** Optional sub-heading under the title (e.g. a code or a record identifier). */
  @Input() subtitle = '';
  /** Whether the panel is rendered at all. */
  @Input() open = false;
  /** Accessible label / test hook prefix. */
  @Input() panelTestId = 'side-panel';
  /**
   * Whether a backdrop click closes the panel.
   *
   * `false` for panels whose action is destructive: a mis-click on the dimmed area behind an
   * irreversible confirmation should not be a silent dismissal. The ✕ and Escape still close.
   */
  @Input() closeOnBackdrop = true;

  /** Emitted on ✕, Escape, or a backdrop click when `closeOnBackdrop`. */
  @Output() closed = new EventEmitter<void>();

  requestClose(): void {
    this.closed.emit();
  }

  onBackdropClick(): void {
    if (this.closeOnBackdrop) {
      this.closed.emit();
    }
  }
}
