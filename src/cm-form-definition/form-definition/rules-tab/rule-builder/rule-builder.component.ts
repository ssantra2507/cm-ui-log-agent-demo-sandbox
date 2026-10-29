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
  /** Whether the rule has any root-level condition or grouping. */
  public get hasConditions(): boolean {
    return !!this.rootConditions?.length;
  }

  /** A new rule (and one whose Apply Always was just unchecked) starts with no conditions: in Edit the
   * builder shows only its `Add grouping` / `Add condition` buttons, and the When/Then logic block renders
   * once the user picks one — so the first entry can be a grouping. Apply Always rules have no condition
   * pane and View always renders the block, so both show it as before. */
  public get showLogicBlock(): boolean {
    return this.hasConditions || this.applyAlways || this.mode !== 'edit';
  }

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
   * the error classes and change detection has run. `.ng-invalid` ancestors are not matched — see
   * `scrollFirstProblemIntoView` (D-22): they hit the first valid input under an invalid group/rule. */
  private focusFirstErrorInBuilder(): void {
    setTimeout(() => {
      const builderEl = document.querySelector('.cm-fd-builder-body');
      if (!builderEl) {
        return;
      }
      const invalidEl = builderEl.querySelector<HTMLElement>(
        'input.form-icon-field-invalid, select.form-icon-field-invalid, ' +
        '.form-icon-field-invalid input:not([type="hidden"]), .form-icon-field-invalid select, ' +
        'input.ng-invalid:not([type="hidden"]), select.ng-invalid'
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
    this.clearAtLeastOneConditionBanner();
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
    this.clearAtLeastOneConditionBanner();
    this.rootCondition?.markAsDirty();
    this.treeChanged.emit();
  }

  /** A blocked Done on an empty rule leaves "At least one Condition is required" in the banner; adding the
   * first condition or grouping resolves it, so drop it then rather than leaving it up until the next Done.
   * The empty-grouping message isn't fixed by an add and stays.
   *
   * Not an equality check against `atLeastOneCondition(<current name>)`: that message embeds the rule name
   * as it was when Done ran, so renaming the rule afterwards would make it never match. `bannerMessageFor`
   * only ever puts those two messages in the banner, and the empty-grouping one is a fixed string, so
   * "anything other than it" is the no-conditions message whatever the name is now. */
  private clearAtLeastOneConditionBanner(): void {
    if (this.blockMessage && this.blockMessage !== RuleMessages.condFieldMandatoryDelete) {
      this.blockMessage = '';
    }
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
      // A problem inside a collapsed group has no rendered field to scroll to — reopen those groups, then
      // make the OnPush nodes repaint so the now-touched fields show their inline errors.
      this.rulesTabService.expandGroupsWithProblems(this.rule?.get('RootCondition'));
      this.rulesTabService.revealErrors();
      // The banner carries only builder-level problems that have no inline home of their own. The Rule
      // Name and Apply Rule live in the *grid*, so they surface as inline errors on their row (the parent
      // reveals them via `blocked`); the Set Value value surfaces inline beside the Value control. Those
      // are stripped from the banner so a problem is never shown twice, in two places.
      this.blockMessage = this.bannerMessageFor(gateMessage, (this.rule?.get('Name')?.value as string) || '');
      this.blocked.emit();
      this.scrollFirstProblemIntoView(gateMessage);
      this.cdRef.markForCheck();
      return;
    }
    this.blockMessage = '';
    this.snapshot = null;
    this.mode = 'view';
    this.modeChange.emit('view');
    this.done.emit();
  }

  /** Shows the banner a blocked Done would, for a Save / Add / Copy the parent blocked on this rule — the
   * structural messages ("At least one Condition…") have no inline home, so without this they never surface. */
  public showGateBanner(): void {
    const responseTypes = this.rulesTabService.buildResponseTypeMap(this.criteria);
    const gateMessage = this.rulesTabService.getRowChangeBlockMessage(this.rule, responseTypes);
    this.blockMessage = this.bannerMessageFor(gateMessage, (this.rule?.get('Name')?.value as string) || '');
    this.cdRef.markForCheck();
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

  /** D-22 — bring the **first** offending field in the tree into view and focus it.
   *
   * "First" is document order: the If section (conditions, then nested groups, at any depth) before the
   * Then section, which is exactly the order the tree renders. Every inline problem in the builder is
   * marked one of two ways — the field carries `form-icon-field-invalid` (inputs, `cm-dictionary`, and the
   * `sympl-dropdown` hosts, which are not `<input>`/`<select>`), and/or a `hasTexError` message follows it —
   * so the first match of either is the first problem. `.ng-invalid` ancestors are deliberately NOT used:
   * `input` under an invalid group card matched the first (valid) input in that group instead of the field
   * at fault. Runs after a tick so the repaint triggered by `revealErrors()` (and any group just re-expanded)
   * has landed.
   *
   * Falls back to a section header only when nothing is marked — picked from the **gate** message, since
   * `blockMessage` is stripped to the banner-only structural problems and would always answer "If". */
  private scrollFirstProblemIntoView(gateMessage = ''): void {
    const thenFirst = gateMessage.toLowerCase().includes('action');
    setTimeout(() => {
      const sections = ['cm-fd-if-section', 'cm-fd-then-section']
        .map((id) => document.getElementById(id))
        .filter((el): el is HTMLElement => !!el);
      if (!sections.length) {
        return;
      }
      const target = sections.map((s) => this.firstProblemIn(s)).find((el) => !!el);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        this.focusField(target);
      } else {
        const fallback = (thenFirst && sections.find((s) => s.id === 'cm-fd-then-section')) || sections[0];
        fallback.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 150);
  }

  /** The first marked problem inside `section`, resolved to the field it belongs to. A `hasTexError`
   * message matched on its own (a field whose control carries no invalid class) points at the first field
   * in its container. */
  private firstProblemIn(section: HTMLElement): HTMLElement | null {
    const marker = section.querySelector<HTMLElement>('.form-icon-field-invalid, .hasTexError');
    if (!marker?.classList?.contains('hasTexError')) {
      return marker ?? null;
    }
    return marker.parentElement?.querySelector<HTMLElement>('input, select, textarea, sympl-dropdown') ?? marker;
  }

  /** Focus the field itself; for a wrapper (a control host, a `sympl-dropdown`) focus the input inside it. */
  private focusField(el: HTMLElement): void {
    const focusable = el.matches?.('input, select, textarea')
      ? el
      : el.querySelector?.<HTMLElement>('input, select, textarea') ?? el;
    focusable.focus?.({ preventScroll: true });
  }
}
