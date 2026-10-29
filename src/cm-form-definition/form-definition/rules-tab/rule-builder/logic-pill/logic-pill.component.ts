import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

/**
 * One value chip inside a condition/action summary line.
 *
 * Two treatments, per the Figma spec's two pill styles:
 *  - `field` (teal, `#E6F7FB` on `#007B97`) — a Focus field reference
 *  - `value` (grey, `#EAEAEB` on `#5F6268`) — a literal, dictionary term or application variable
 *
 * Deliberately dumb: it renders text and carries no form state, so the same chip can be reused by the
 * read-only View pane and by the Edit pane's collapsed group summaries without either owning the other's
 * data shape.
 */
@Component({
  standalone: true,
  selector: 'cm-fd-logic-pill',
  imports: [CommonModule, TooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './logic-pill.component.html',
  styleUrls: ['./logic-pill.component.scss'],
})
export class LogicPillComponent {
  /** Chip label. */
  @Input() text: string = '';
  /** Visual treatment. */
  @Input() treatment: 'field' | 'value' = 'value';
  /** Optional leading icon class (e.g. `si-lock`). */
  @Input() icon: string = '';
  /** CF-022 — the chip truncates at the pane width, so the untruncated value must stay reachable. */
  @Input() showTooltip: boolean = true;
}
