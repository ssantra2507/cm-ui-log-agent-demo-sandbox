import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';

/**
 * One clickable summary/filter card (D-20).
 *
 * Both tabs show a row of these — Total / Active / Idle / Inactive on Users, Total / Running / Waiting /
 * Idle on Background jobs — and in both cases a card is a *filter toggle*: clicking it filters the grid
 * to that bucket, clicking the ✕ (or the card again) clears the filter. Extracted into its own
 * component rather than repeated in two templates so the affordance, the aria wiring and the selected
 * styling cannot drift between the tabs.
 *
 * `Total` is passed `[filterable]="false"`: it is a count, not a bucket, so it renders as a plain card
 * with no pointer affordance rather than a button that appears to do nothing.
 *
 * Local to `display-jobs/` on purpose. It becomes a `cm-core` control the first time a *second* screen
 * needs it; promoting it now would be inventing a shared component off one caller.
 */
@Component({
  selector: 'cm-display-jobs-summary-card',
  templateUrl: './summary-card.component.html',
  styleUrls: ['./summary-card.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule],
})
export class SummaryCardComponent {
  /** The bucket label, e.g. `Active`. Also the accessible name of the toggle. */
  @Input() label = '';

  @Input() count = 0;

  /** Optional second line, e.g. the Background jobs tab's `18 MB running`. Hidden when empty. */
  @Input() detail = '';

  /** `false` for the Total card — a count, not a filter. */
  @Input() filterable = true;

  /** Whether this card's bucket is the one currently filtering the grid. */
  @Input() selected = false;

  /** Colour accent key: `total` | `active` | `idle` | `inactive` | `running` | `waiting`. */
  @Input() accent = 'total';

  /** Alloy icon suffix (e.g. `si-users`) shown next to the count on the Users tab. Empty renders no icon. */
  @Input() icon = '';

  /** Status-dot colour for the Background jobs tab (e.g. `#3D9C8E` or an Alloy token). Empty renders no dot. */
  @Input() indicatorColor = '';

  @Input() testId = '';

  /** Emitted on card click. The parent decides whether that means select or toggle-off. */
  @Output() cardClick = new EventEmitter<void>();

  /** Emitted by the ✕ only. Stops propagation so it never also fires {@link cardClick}. */
  @Output() clearClick = new EventEmitter<void>();

  protected onCardClick(): void {
    if (!this.filterable) {
      return;
    }

    this.cardClick.emit();
  }

  protected onClearClick(event: Event): void {
    event.stopPropagation();
    this.clearClick.emit();
  }
}
