import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { LOGICAL_AND, LOGICAL_OR } from 'src/cm-services/core/rules-tab.service';
import { LogicOperatorTestIds } from './logic-operator.testids';

/**
 * The `And` / `Or` connective that sits above each non-first sibling condition. Prototype parity: it
 * renders as an AND / OR segmented control (`SegmentedControl` in `RuleDetailPanel.tsx`) when interactive,
 * and as static text otherwise.
 *
 * One connective per **junction** (D-16): every `UserFormDefn_RuleCondition` carries its own
 * `LogicalOperator`, and the parent group binds each connective to the condition it precedes, so
 * `A And B Or C` is representable. Static text is used only in read-only mode.
 */
@Component({
  standalone: true,
  selector: 'cm-fd-logic-operator',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './logic-operator.component.html',
  styleUrls: ['./logic-operator.component.scss'],
})
export class LogicOperatorComponent {
  /** Current connective for this junction — `'And'` or `'Or'`. */
  @Input() operator: string = LOGICAL_AND;
  /** Renders the AND / OR segmented control; false renders static text (read-only). */
  @Input() interactive: boolean = false;
  @Input() disabled: boolean = false;

  /** Emits the *new* connective for this junction. */
  @Output() operatorChange = new EventEmitter<string>();

  public readonly logicalOr = LOGICAL_OR;
  readonly testIds: Readonly<Record<string, string>> = LogicOperatorTestIds;

  public get isOr(): boolean {
    return this.operator === LOGICAL_OR;
  }

  /** Sets the connective for this junction; no-op when disabled or already at that value. */
  public set(or: boolean): void {
    if (this.disabled || !this.interactive) {
      return;
    }
    const next = or ? LOGICAL_OR : LOGICAL_AND;
    if (next !== this.operator) {
      this.operatorChange.emit(next);
    }
  }
}
