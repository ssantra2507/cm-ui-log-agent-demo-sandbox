import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

/**
 * One value chip inside a condition summary line (lifted as-is from the Form Designer rule builder).
 *
 * Two treatments: `field` (teal, a field reference) and `value` (grey, a literal or term). Deliberately
 * dumb: it renders text and carries no form state.
 */
@Component({
  standalone: true,
  selector: 'cm-logic-pill',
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
  /** CF-022: the chip truncates, so the untruncated value must stay reachable. */
  @Input() showTooltip: boolean = true;
}
