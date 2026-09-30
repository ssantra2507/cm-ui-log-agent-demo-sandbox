import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
} from '@angular/core';
import { FormArray, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { SymplBindingModule, SymplFormBindingModule } from '@symplr-ux/alloy-ng';
import { FocusCriteriaDefnCriteria, RuleOperator, UserFormDefnRule } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { countInlineErrors, showProblemsFoundToast } from 'src/cm-core/classes/grid-messages';
import { RuleBuilderMode, RuleMessages, RulesTabService } from 'src/cm-services/core/rules-tab.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { LogicContainerComponent } from './logic-container/logic-container.component';
import { RuleBuilderTestIds } from './rule-builder.testids';

export { RuleBuilderMode };

/**
 * The Rules tab's **right pane** — the rule builder.
 *
 * Three states, because the pane has three genuinely different jobs and conflating them is what makes a
 * builder feel unpredictable:
 *  - `empty`  — no rule selected: a prompt, nothing else.
 *  - `view`   — a rule selected, read-only: the `If/Then` logic as prose + pills.
 *  - `edit`   — a rule being authored: the same logic as controls, plus Cancel / Done.
 *
 * `edit` is entered by `Add rule` (straight into edit, on a seeded rule) or by `Edit` from `view`. It is
 * left only through **Done** (which runs legacy's row-change gate) or **Cancel** (which restores the
 * snapshot taken on entry). That snapshot is the whole reason Cancel can be honest: the builder edits the
 * live `FormGroup` in place, so without it "Cancel" would leave half the edits behind.
 */
@Component({
  standalone: true,
  selector: 'cm-fd-rule-builder',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    TooltipModule,
    CmCoreModule,
    SymplBindingModule,
    SymplFormBindingModule,
    LogicContainerComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rule-builder.component.html',
  styleUrls: ['./rule-builder.component.scss'],
})
export class RuleBuilderComponent implements OnChanges {
  /** The selected rule row, or `null` for the empty state. */
  @Input() rule: FormGroup | null = null;
  /** The definition's criteria — the field domain for conditions and actions. */
  @Input() criteria: FocusCriteriaDefnCriteria[] = [];
  /** Inquiry mode, or the D-3(b) system cascade — either forces the pane read-only. */
  @Input() readOnly: boolean = false;
  /** Tooltip text explaining *why* the rule is locked; empty when it isn't. */
  @Input() readOnlyReason: string = '';
  /** Owned by the parent so the grid's selection and the pane's state can never disagree. */
  @Input() mode: RuleBuilderMode = 'empty';

  @Output() modeChange = new EventEmitter<RuleBuilderMode>();
  /** Emitted when Done passes the gate; the parent commits and re-runs tab validity. */
  @Output() done = new EventEmitter<void>();
  /** Emitted when Cancel discards; the parent decides whether that also removes a brand-new row. */
  @Output() cancelled = new EventEmitter<void>();
  @Output() treeChanged = new EventEmitter<void>();
  /** Emitted when Done is blocked. The grid-column validators (Rule Name, Apply Rule) are surfaced
   * inline on the grid row rather than in this pane's banner, so the parent reveals the row's inline
   * errors (`blockedRowErrors`) in response. */
  @Output() blocked = new EventEmitter<void>();

  readonly testIds: Readonly<Record<string, string>> = RuleBuilderTestIds;

  /** The first blocking message from legacy's row-change gate, shown inline above the actions. */
  public blockMessage: string = '';

  /** Snapshot of the rule as it was when Edit was entered, for Cancel. */
  private snapshot: unknown = null;

  constructor(
    public rulesTabService: RulesTabService,
    private cdRef: ChangeDetectorRef,
    private toastService: ToastNotificationService
  ) {}

  public ngOnChanges(changes: SimpleChanges): void {
    if (changes?.mode?.currentValue === 'edit' && changes?.mode?.previousValue !== 'edit') {
      this.takeSnapshot();
    }
    if (changes?.rule) {
      this.blockMessage = '';
    }
  }

  public get ruleName(): string {
    return (this.rule?.get('Name')?.value as string) || 'Untitled rule';
  }

  /** The root condition group whose children the builder-level Add condition / Add grouping act on. */
  private get rootCondition(): FormGroup | null {
    return (this.rule?.get('RootCondition') as FormGroup) ?? null;
  }

  private get rootConditions(): FormArray | null {
    return (this.rootCondition?.get('Conditions') as FormArray) ?? null;
  }

  /** `Add grouping` / `Add condition` are hidden when the rule applies unconditionally (legacy evaluates
   * no conditions then) — matching the `If` pane, which shows the always-applies note instead. */
  public get applyAlways(): boolean {
    return !!this.rule?.get('ApplyAlways')?.value;
  }

  public get showConditionAdders(): boolean {
    return this.mode === 'edit' && !this.readOnly && !!this.rule && !this.applyAlways;
  }

  /** Confirmed UX: the "Cannot Save Form" error toast fires when adding a new condition or group while an
   * existing condition is still invalid, and only then. Returns true (and toasts) when blocked. The toast
   * reads "A problem was found" or "Multiple problems found" by the number of inline errors shown; the
   * first problem is then scrolled into view and its field focused. */
  private conditionsBlocked(): boolean {
    if (!this.rule) {
      return false;
    }
    const message = this.rulesTabService.getConditionsBlockMessage(this.rule);
    if (message) {
      this.rule.markAllAsTouched();
      this.cdRef.markForCheck();
      // Deferred a tick so the inline errors surfaced by `markAllAsTouched` have rendered before they
      // are counted.
      setTimeout(() => {
        showProblemsFoundToast(this.toastService, countInlineErrors(document.querySelector('.cm-fd-builder-body')));
        this.scrollFirstProblemIntoView();
        this.focusFirstErrorInBuilder();
      });
      return true;
    }
    return false;
  }

  /** Focuses the first invalid input/select inside the builder body. Deferred so Angular has applied
   * the error classes and change detection has run. */
  private focusFirstErrorInBuilder(): void {
    setTimeout(() => {
      const builderEl = document.querySelector('.cm-fd-builder-body');
      if (!builderEl) {
        return;
      }
      const invalidEl = builderEl.querySelector<HTMLElement>(
        'input.form-icon-field-invalid, select.form-icon-field-invalid, ' +
        '.form-icon-field-invalid input, .form-icon-field-invalid select, ' +
        '.ng-invalid input, .ng-invalid select, ' +
        'input.ng-invalid, select.ng-invalid'
      );
      invalidEl?.focus();
    }, 150);
  }

  /** Builder-level `Add condition` — appends an empty leaf to the root group. */
  public onAddCondition(): void {
    if (this.readOnly || this.conditionsBlocked()) {
      return;
    }
    this.rootConditions?.push(this.rulesTabService.buildConditionGroup());
    this.rootCondition?.markAsDirty();
    this.treeChanged.emit();
  }

  /** Builder-level `Add grouping` — appends a new group (seeded with one empty condition) to the root. */
  public onAddGrouping(): void {
    if (this.readOnly || this.conditionsBlocked()) {
      return;
    }
    const conditions = this.rootConditions;
    if (!conditions) {
      return;
    }
    const existingGroups = conditions.controls.filter(
      (c) => (c as FormGroup)?.get('Operator')?.value === RuleOperator.Group
    ).length;
    const logicalOperator = (this.rootCondition?.get('LogicalOperator')?.value as string) || undefined;
    const group = this.rulesTabService.buildGroupCondition(existingGroups, logicalOperator);
    (group.get('Conditions') as FormArray).push(this.rulesTabService.buildConditionGroup());
    conditions.push(group);
    this.rootCondition?.markAsDirty();
    this.treeChanged.emit();
  }

  /** Clicking anywhere in the view-mode logic area opens Edit, the same as the header Edit button.
   * A no-op outside view mode (and when read-only) so clicking a control mid-edit doesn't re-enter. */
  public onLogicClick(): void {
    if (this.mode === 'view' && !this.readOnly) {
      this.enterEdit();
    }
  }

  public enterEdit(): void {
    if (this.readOnly) {
      return;
    }
    this.takeSnapshot();
    this.blockMessage = '';
    this.mode = 'edit';
    this.modeChange.emit('edit');
  }

  /** Done — runs legacy's gate in legacy's order, and **stays in edit** if anything blocks.
   *
   * D-22: a blocked exit never opens a modal. The offending node is scrolled into view and the message
   * is shown inline, because the user's next action is to fix that node — a modal they have to dismiss
   * first only puts a step between them and the fix. */
  public onDone(): void {
    const responseTypes = this.rulesTabService.buildResponseTypeMap(this.criteria);
    const gateMessage = this.rulesTabService.getRowChangeBlockMessage(this.rule, responseTypes);
    // Legacy's row-change gate validates the conditions and the action, but NOT the mandatory grid
    // fields (`Rule Name`, `Apply Rule`). Without this check a rule with an empty name passed Done and
    // sat in View while its `required` control kept the whole definition form Angular-invalid — the
    // "Cannot Save Form / a problem was found" with no cue but the blank grid cell. Blocking Done here
    // keeps the rule in Edit until those are supplied, so it can never become an unsaveable View row.
    const nameInvalid = !!this.rule?.get('Name')?.invalid;
    const eventInvalid = !!this.rule?.get('EventType')?.invalid;
    // Nor does legacy's gate check a grouping's name: a blank / invalid-character `GroupName` shows its
    // inline error on the group header but would otherwise let Done through into an unsaveable View row.
    const groupNameInvalid = this.rulesTabService.hasInvalidGroupName(this.rule?.get('RootCondition'));

    if (gateMessage || nameInvalid || eventInvalid || groupNameInvalid) {
      this.rule?.markAllAsTouched();
      // The banner carries only builder-level problems that have no inline home of their own. The Rule
      // Name and Apply Rule live in the *grid*, so they surface as inline errors on their row (the parent
      // reveals them via `blocked`); the Set Value value surfaces inline beside the Value control. Those
      // are stripped from the banner so a problem is never shown twice, in two places.
      this.blockMessage = this.bannerMessageFor(gateMessage, (this.rule?.get('Name')?.value as string) || '');
      this.blocked.emit();
      this.scrollFirstProblemIntoView(gateMessage, !gateMessage && groupNameInvalid);
      this.cdRef.markForCheck();
      return;
    }
    this.blockMessage = '';
    this.snapshot = null;
    this.mode = 'view';
    this.modeChange.emit('view');
    this.done.emit();
  }

  /** The banner text for a blocked Done, given the row-change gate's first failing message. Every
   * per-field mandatory message now renders inline on its own control — the Field name, Condition and
   * Value errors on the condition block, the Action / Set Value / Message / Fields errors on the Then
   * block, the Rule Name / Apply Rule errors on the grid row. Showing any of them in the banner too would
   * duplicate the inline error above the fields, so the banner is limited to the two *structural*
   * problems that have no field to attach to: "no conditions at all" and "an empty grouping". */
  private bannerMessageFor(gateMessage: string, ruleName: string): string {
    if (!gateMessage) {
      return '';
    }
    const bannerOnly: string[] = [
      RuleMessages.atLeastOneCondition(ruleName),
      RuleMessages.condFieldMandatoryDelete,
    ];
    return bannerOnly.includes(gateMessage) ? gateMessage : '';
  }

  /** Cancel — restore the entry snapshot and drop back to View. */
  public onCancel(): void {
    if (this.snapshot && this.rule) {
      // `patchValue` rather than `setValue`: the tree's shape may have changed during the edit (added
      // conditions/groups), and `setValue` would throw on the structural mismatch.
      this.restoreSnapshot();
    }
    this.blockMessage = '';
    this.mode = 'view';
    this.modeChange.emit('view');
    this.cancelled.emit();
  }

  private takeSnapshot(): void {
    this.snapshot = this.rule ? JSON.parse(JSON.stringify(this.rule.getRawValue())) : null;
  }

  /** Rebuilds the rule's controls from the snapshot. Structural changes during the edit mean the
   * shapes can differ, so the sub-trees are rebuilt rather than patched. */
  private restoreSnapshot(): void {
    const snap = this.snapshot as UserFormDefnRule;
    const rebuilt = this.rulesTabService.buildRuleGroup(snap);
    this.rule.setControl('RootCondition', rebuilt.get('RootCondition'));
    this.rule.setControl('Actions', rebuilt.get('Actions'));
    this.rule.patchValue({
      Name: snap.Name,
      EventType: snap.EventType,
      Active: snap.Active,
      ApplyAlways: snap.ApplyAlways,
      SystemRule: snap.SystemRule,
    });
    this.snapshot = null;
  }

  /** D-22 — bring the first offending node into view and focus it. Targets the actual invalid field
   * inside the builder (which may be nested inside a grouping condition), falling back to the section
   * header when no invalid element is found. */
  private scrollFirstProblemIntoView(gateMessage = '', groupNameFirst = false): void {
    // Which section to fall back to is decided from the **gate** message, not `blockMessage`: the latter is
    // deliberately stripped to the two banner-only structural problems (`bannerMessageFor`), so it is empty
    // for every per-field error — including every Then-section one. Reading it here always answered "If",
    // and a blank Set Value scrolled the user to the conditions instead of to the field at fault.
    const thenFirst = gateMessage.toLowerCase().includes('action');
    setTimeout(() => {
      // Search BOTH sections, in the order the offending one is most likely to be in, rather than only the
      // one the message names: the invalid element itself is the target, and the highlight is applied
      // per-control regardless of which section the gate happened to report first.
      const sectionIds = thenFirst
        ? ['cm-fd-then-section', 'cm-fd-if-section']
        : ['cm-fd-if-section', 'cm-fd-then-section'];
      const sections = sectionIds.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
      if (!sections.length) {
        return;
      }
      const invalidSelector =
        'input.form-icon-field-invalid, select.form-icon-field-invalid, ' +
        '.form-icon-field-invalid input, .form-icon-field-invalid select, ' +
        '.ng-invalid input, .ng-invalid select, ' +
        'input.ng-invalid, select.ng-invalid';
      // When only a group name blocked Done, aim straight at it: the generic selector matches in document
      // order, and an `.ng-invalid` ancestor would otherwise land on an earlier (valid) condition input.
      const groupNameEl = groupNameFirst
        ? sections.map((s) => s.querySelector<HTMLElement>('.cm-fd-group-name-input input.form-icon-field-invalid')).find((el) => !!el)
        : null;
      const invalidEl =
        groupNameEl ?? sections.map((s) => s.querySelector<HTMLElement>(invalidSelector)).find((el) => !!el);
      if (invalidEl) {
        invalidEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        invalidEl.focus();
      } else {
        sections[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 150);
  }
}
