import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { LOGICAL_AND, LOGICAL_OR } from '../logic-tree-host';
import { LogicOperatorTestIds } from './logic-operator.testids';

/**
 * The `And` / `Or` connective that sits above each non-first sibling in a `cm-logic-tree`.
 *
 * Lifted as-is from the Form Designer rule builder (`cm-fd-logic-operator`). One connective per **sibling
 * set**, not per gap: the operator lives on the parent node, so toggling any connective rewrites the whole
 * set and only the first one is interactive. Mixed logic is expressed by grouping instead.
 */
@Component({
  standalone: true,
  selector: 'cm-logic-operator',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './logic-operator.component.html',
  styleUrls: ['./logic-operator.component.scss'],
})
export class LogicOperatorComponent {
  /** Current connective for the sibling set: `'And'` or `'Or'`. */
  @Input() operator: string = LOGICAL_AND;
  /** Only the first connective in a set is interactive; see the class comment. */
  @Input() interactive: boolean = false;
  @Input() disabled: boolean = false;

  /** Emits the *new* connective for the whole sibling set. */
  @Output() operatorChange = new EventEmitter<string>();

  public readonly logicalOr = LOGICAL_OR;
  readonly testIds: Readonly<Record<string, string>> = LogicOperatorTestIds;

  public get isOr(): boolean {
    return this.operator === LOGICAL_OR;
  }

  /** Sets the connective for the whole sibling set; no-op when disabled or already at that value. */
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
