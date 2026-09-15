import { ChangeDetectorRef, Component, Input, OnChanges, OnInit, SimpleChanges, ViewChild } from '@angular/core';
import { FormArray, FormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Table } from 'primeng/table';
import { FocusCriteriaDefnCriteria, RuleAction, UserFormDefnRule } from 'projects/cm-midas-api';
import { confirmDeleteRow, showUnresolvedErrorsModal } from 'src/cm-core/classes/grid-messages';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { MessageIcon } from 'src/cm-core/modal/message/message.component';
import { RuleMessages, RULE_EVENT_OPTIONS, RulesTabService } from 'src/cm-services/core/rules-tab.service';
import { RuleBuilderMode } from './rule-builder/rule-builder.component';

/**
 * Form Definition → **Rules** tab: a master/detail pair over `theForm.get('rulesTab')`.
 *
 * Left, a reorderable grid of rules — the order *is* the evaluation order, which is why the drag handle
 * and the Add-to-top/bottom choice are functional rather than cosmetic. Right, the rule builder for the
 * selected row.
 *
 * The tab owns three things the two panes must agree on, so neither pane owns them:
 *  - **selection** (`selectedIndex`) — the grid's highlight and the builder's subject are one value;
 *  - **mode** (`builderMode`) — `empty | view | edit`, and the grid is *containment-locked* while editing;
 *  - **the read-only cascade** (D-3(b)) — recomputed per row from the definition's system fields.
 *
 * Containment (CF-021) is the reason mode lives here: while a rule is being edited, selecting another
 * row, reordering, adding and duplicating are all disabled. The sibling Fields tab leaves those enabled
 * and loses in-progress edits when the user clicks away; this tab deliberately does not.
 */
@Component({
  standalone: false,
  selector: 'cm-app-rules-tab',
  templateUrl: './rules-tab.component.html',
  styleUrls: ['./rules-tab.component.scss'],
})
export class RulesTabComponent extends MidasTabPushComponent<UserFormDefnRule[]> implements OnInit, OnChanges {
  /** The definition's `Rules`, straight off the GET payload. */
  @Input() override theModel: UserFormDefnRule[];
  /** True when the whole definition is system-owned — locks every rule (D-3(a)). */
  @Input() systemFocus: boolean = false;
  @Input() displayDeactivatedItems: boolean;
  /** The parent's screen-mode value, mirroring how the Fields tab is bound. */
  @Input() screenModeValue: string;
  /** The definition's criteria straight off the GET payload (`response.Criteria`), used as the field
   * domain **fallback** when the live `fieldsTab` FormArray hasn't been hydrated. The Alloy `sympl-tab`
   * renders only the active tab's content, so opening straight into Rules leaves the Fields-tab component
   * (and its `getFieldsData` hydration of `fieldsTab`) uninstantiated — `refreshCriteria` then read an empty
   * FormArray and the rule builder had no domain, so a condition field's response type couldn't resolve
   * (SELECT SINGLE etc. rendered a plain text value box with no Value/Field comparison, "fixing itself" only
   * after a save round-trip backfilled `FieldType`). The live FormArray is still preferred when populated so
   * in-session field additions/`SystemField` flags remain visible; this is the source of last resort. */
  @Input() fieldsCriteria: FocusCriteriaDefnCriteria[] = [];

  @ViewChild('rules') rulesTableWrapper: Table;

  /** Grid column headers, left to right. `SystemRule` is intentionally not a column — it is carried on
   * the row group and surfaced as the lock affordance instead (D-5). */
  public readonly columns = ['Rule Name', 'Apply Rule', 'Active', 'Always Apply'];
  public readonly eventOptions = RULE_EVENT_OPTIONS;

  public selectedIndex: number = -1;
  public builderMode: RuleBuilderMode = 'empty';

  /** Visibility of the `Add rule` dropdown. The button is its own trigger (no ellipsis), so opening
   * the menu is a toggle on this flag rather than a control owned by a `sympl-quick-menu`. */
  public addRuleMenuVisible: boolean = false;

  /** Which row's action menu is open (`-1` = none). The row kebab is a `sympl-contextual-menu` anchored to
   * a per-row trigger button rather than a `sympl-quick-menu`, because only the contextual menu exposes
   * `directional-hint-fixed` — `sympl-quick-menu` hard-codes auto-flip, which opened the menu *upward* into
   * the sticky table header where its items were clipped. Only one row menu is open at a time. */
  public openRowMenuIndex: number = -1;

  /** The field domain the rule builder picks from — a snapshot of the *Fields* tab's FormArray. */
  public criteria: FocusCriteriaDefnCriteria[] = [];

  /** `FieldID`s flagged `SystemField`, recomputed whenever the criteria change (D-3(b)). */
  private systemFieldIds = new Set<number>();

  constructor(
    protected modalService: BsModalService,
    public override cdRef: ChangeDetectorRef,
    public rulesTabService: RulesTabService
  ) {
    super(modalService, cdRef);
  }

  public override ngOnInit(): void {
    this.refreshCriteria();
    // The field domain is the *Fields* tab's live FormArray, not the GET payload's `Criteria`: a field
    // added or flagged `SystemField` earlier in the same session must be visible to the rule builder
    // (and must lock the rules that reference it) before anything is saved.
    const fieldsTab = this.theForm?.get('fieldsTab');
    if (fieldsTab) {
      this.subSink.sink = fieldsTab.valueChanges.subscribe(() => {
        this.refreshCriteria();
        this.detectChanges();
      });
    }
  }

  public ngOnChanges(changes: SimpleChanges): void {
    if (changes?.theModel && this.theModel) {
      // Rules arrive as a plain array on the model; the FormArray is the single editable copy.
      this.rulesTabService.populateRules(this.rulesArray, this.theModel);
      this.selectFirstAvailableRow();
    }
    // The GET criteria can arrive after `ngOnInit` (or change on reload), so re-snapshot the field domain
    // when it does — otherwise the fallback below would stay empty on a Rules-first open.
    if (changes?.fieldsCriteria) {
      this.refreshCriteria();
    }
  }

  /** Re-snapshots the field domain into a *stable* array reference. Deliberately not a getter: the
   * snapshot is bound straight into OnPush children, and a getter minting a new array on every change
   * detection pass would trip NG0100 in dev mode and defeat their input checks in prod. */
  private refreshCriteria(): void {
    const live = (((this.theForm?.get('fieldsTab') as FormArray)?.getRawValue() ??
      []) as FocusCriteriaDefnCriteria[]).filter((c) => !!c);
    // Prefer the live Fields-tab FormArray (it reflects in-session field additions and `SystemField`
    // flags), but fall back to the GET criteria when it hasn't been hydrated — the Fields tab may never
    // have been instantiated (see `fieldsCriteria`), leaving the rule builder with no field domain.
    this.criteria = live.length ? live : (this.fieldsCriteria ?? []).filter((c) => !!c);
    this.systemFieldIds = this.rulesTabService.buildSystemFieldIdSet(this.criteria);
  }

  // -------------------------------------------------------------------------------------------
  // Accessors
  // -------------------------------------------------------------------------------------------

  public get rulesArray(): FormArray {
    return this.theForm?.get('rulesTab') as FormArray;
  }

  public get selectedRule(): FormGroup | null {
    return (this.rulesArray?.at(this.selectedIndex) as FormGroup) ?? null;
  }

  /** True while a rule is open in the builder's Edit state — the CF-021 containment flag. */
  public get isEditing(): boolean {
    return this.builderMode === 'edit';
  }

  /** A whole-definition lock (system focus or inquiry) rather than a per-rule one. */
  public get parentDisabled(): boolean {
    return !!this.isInquiry || !!this.systemFocus;
  }

  /** D-3(b) — per row. Recomputed on read rather than cached on the row, because the cascade depends on
   * the *Fields* tab's `SystemField` flags, which the user can change in the same session. */
  public isRowReadOnly(index: number): boolean {
    const rule = (this.rulesArray?.at(index) as FormGroup)?.getRawValue();
    return this.rulesTabService.isRuleReadOnly(rule, this.systemFieldIds, this.parentDisabled);
  }

  public rowReadOnlyReason(index: number): string {
    const rule = (this.rulesArray?.at(index) as FormGroup)?.getRawValue();
    return this.rulesTabService.getReadOnlyReason(rule, this.systemFieldIds, this.parentDisabled);
  }

  public get selectedReadOnly(): boolean {
    return this.selectedIndex >= 0 ? this.isRowReadOnly(this.selectedIndex) : true;
  }

  public get selectedReadOnlyReason(): string {
    return this.selectedIndex >= 0 ? this.rowReadOnlyReason(this.selectedIndex) : '';
  }

  /** `Add rule` stays clickable while a rule is open in the builder: adding another rule is now gated by
   * the confirmed validation popup (fired from `onAddRuleMenu`) rather than a silent disable, so only the
   * whole-definition lock removes the menu entirely. */
  public get addRuleMenuItems(): Array<{}> {
    return this.rulesTabService.getAddRuleMenuItems(this.parentDisabled, this.selectedIndex >= 0);
  }

  /** The first rule row that cannot be left as-is — legacy's row-change gate fails, or an Angular
   * validator (Rule Name / Apply Rule required, duplicate name, Action required) is unsatisfied — or
   * `-1` when every row is complete. Scans the whole grid, not just the selected row, so a still-blank
   * row the user scrolled away from still blocks (and gets scrolled back to) rather than being missed. */
  private firstInvalidRuleIndex(): number {
    const count = this.rulesArray?.length ?? 0;
    for (let i = 0; i < count; i++) {
      if (this.isRuleBlocked(i)) {
        return i;
      }
    }
    return -1;
  }

  /** Whether the rule at `index` can't be left/copied as-is — legacy's row-change gate fails, or an
   * Angular validator (name required/duplicate) is unsatisfied. Shared by the add-rule and copy-row
   * popup guards so both use one definition of "blocked". */
  private isRuleBlocked(index: number): boolean {
    if (index < 0) {
      return false;
    }
    const row = this.rulesArray?.at(index) as FormGroup;
    const responseTypes = this.rulesTabService.buildResponseTypeMap(this.criteria);
    return !!this.rulesTabService.getRowChangeBlockMessage(row, responseTypes) || !!row?.invalid;
  }

  /** CF-021: `Delete` is the escape hatch — never disabled for an invalid row, only for a genuinely
   * locked (system) row — so an unfixable row can always be removed. `Copy & paste` is an add path, so
   * it too is gated only by the per-row lock; when the grid is invalid the *click* is blocked by the
   * shared "Unresolved errors" popup (see `duplicateRow`), matching `Add rule`, rather than a dead menu
   * item. Both were previously gated by `addDisabled` (which also greys out on `isEditing` /
   * `isGridInvalid`), which wrongly trapped a user on a fresh, still-empty rule. */
  public rowMenuItems(index: number): Array<{}> {
    const rowLocked = this.isRowReadOnly(index);
    return this.rulesTabService.getRowMenuItems(rowLocked, rowLocked);
  }

  /** Row kebab click — toggles this row's action menu (and closes any other). Selecting the row is left to
   * the cell's own `(click)`; the kebab only owns the menu. */
  public onRowMenuToggle(index: number): void {
    if (this.parentDisabled) {
      return;
    }
    this.openRowMenuIndex = this.openRowMenuIndex === index ? -1 : index;
  }

  // -------------------------------------------------------------------------------------------
  // Selection
  // -------------------------------------------------------------------------------------------

  /** Row click. Selection switches freely — the "Unresolved errors" popup is reserved for the
   * add-condition / add-group / add-rule paths only (confirmed UX), so a plain row click never raises it.
   *
   * The builder edits the row's live `FormGroup` in place, so a switch mid-edit keeps whatever the user
   * typed on that row's controls; the newly selected row simply opens in View. */
  public onRowSelect(index: number): void {
    if (index === this.selectedIndex && this.isEditing) {
      // Clicking the row already open for edit must not kick it out of Edit.
      return;
    }
    this.selectedIndex = index;
    this.builderMode = index >= 0 ? 'view' : 'empty';
  }

  /** D-12 — pill restore reinstates the selected row, so the user returns to the rule they were reading.
   * Falls back to the first row (never to `empty`) when the stored index no longer exists. */
  public restoreSelection(index: number): void {
    if (index >= 0 && index < (this.rulesArray?.length ?? 0)) {
      this.selectedIndex = index;
      this.builderMode = 'view';
    } else {
      this.selectFirstAvailableRow();
    }
    this.detectChanges();
  }

  private selectFirstAvailableRow(): void {
    this.selectedIndex = (this.rulesArray?.length ?? 0) > 0 ? 0 : -1;
    this.builderMode = this.selectedIndex >= 0 ? 'view' : 'empty';
  }

  // -------------------------------------------------------------------------------------------
  // Add / duplicate / delete / reorder
  // -------------------------------------------------------------------------------------------

  /** `Add rule` button click — opens (or closes) the position dropdown anchored to the button. The
   * whole-definition lock removes the menu entirely, matching the disabled button state. */
  public onAddRuleClick(): void {
    if (this.parentDisabled) {
      return;
    }
    this.addRuleMenuVisible = !this.addRuleMenuVisible;
  }

  /** `Add rule` menu → `Add to top` / `Add to bottom` / `Add below selected`. The position matters:
   * `Rules` is evaluated in array order, so where a rule lands changes when it fires relative to its
   * siblings (D-23). */
  public onAddRuleMenu(key: string): void {
    if (this.parentDisabled) {
      return;
    }
    // Confirmed UX: the "Unresolved errors" popup appears when starting a NEW rule while any existing
    // row is still invalid — the one place adding is blocked. Beyond the popup, surface the offending
    // row's inline errors (`blockedRowErrors` flips the required/duplicate messages on) and scroll it
    // into view, so the user is taken straight to the row they have to fix rather than left hunting.
    const blockedIndex = this.firstInvalidRuleIndex();
    if (blockedIndex >= 0) {
      this.blockedRowErrors = true;
      this.rulesArray?.at(blockedIndex)?.markAllAsTouched();
      this.detectChanges();
      this.scrollRuleRowIntoView(blockedIndex);
      showUnresolvedErrorsModal(this.modalService);
      return;
    }
    const group = this.rulesTabService.buildNewRuleGroup();
    if (key === 'AddTop') {
      this.rulesArray.insert(0, group);
      this.selectedIndex = 0;
    } else if (key === 'AddBelow' && this.selectedIndex >= 0) {
      const at = this.selectedIndex + 1;
      this.rulesArray.insert(at, group);
      this.selectedIndex = at;
    } else {
      this.rulesArray.push(group);
      this.selectedIndex = this.rulesArray.length - 1;
    }
    this.rulesArray.markAsDirty();
    // Straight into Edit: a newly added rule has nothing to view, and a View state on an empty rule
    // would make the user hunt for the Edit button before they can type anything.
    this.builderMode = 'edit';
    this.updateTabValidity();
    this.scrollSelectedRowIntoView();
  }

  public onRowMenu(key: string, index: number): void {
    switch (key) {
      case 'CloneRow':
        this.duplicateRow(index);
        break;
      case 'Delete':
        this.deleteRow(index);
        break;
      default:
        break;
    }
  }

  /** `Copy & paste row` — inserts a copy directly below, with a distinguishable name. Legacy leaves the
   * name identical, which then fails its own duplicate-name check on save; renaming here means the copy
   * is valid the moment it exists. */
  private duplicateRow(index: number): void {
    // CF-021: the menu item is enabled, but copying a row that is itself invalid would stack bad data —
    // so the click reports through the shared "Unresolved errors" popup (as Add rule does) instead.
    if (this.isRuleBlocked(index)) {
      this.blockedRowErrors = true;
      this.rulesArray?.at(index)?.markAllAsTouched();
      this.detectChanges();
      this.scrollRuleRowIntoView(index);
      showUnresolvedErrorsModal(this.modalService);
      return;
    }
    const source = (this.rulesArray?.at(index) as FormGroup)?.getRawValue() as UserFormDefnRule;
    if (!source) {
      return;
    }
    const copy: UserFormDefnRule = {
      ...source,
      Name: this.nextCopyName(source.Name),
      // A duplicate is a user-authored rule even when its source was a system rule, so the flag is
      // deliberately dropped — otherwise the copy would be born locked and undeletable.
      SystemRule: false,
    };
    this.rulesArray.insert(index + 1, this.rulesTabService.buildRuleGroup(copy));
    this.rulesArray.markAsDirty();
    this.selectedIndex = index + 1;
    this.builderMode = 'edit';
    this.updateTabValidity();
    this.scrollSelectedRowIntoView();
  }

  private deleteRow(index: number): void {
    this.subSink.sink = confirmDeleteRow(this.modalService, 'rule').subscribe((confirmed) => {
      if (!confirmed) {
        return;
      }
      this.rulesArray.removeAt(index);
      this.rulesArray.markAsDirty();
      if (this.selectedIndex >= this.rulesArray.length) {
        this.selectedIndex = this.rulesArray.length - 1;
      }
      this.builderMode = this.selectedIndex >= 0 ? 'view' : 'empty';
      this.updateTabValidity();
      this.detectChanges();
    });
  }

  /** Reorder is a *semantic* change here, not a cosmetic one — evaluation order moves with it — so it
   * dirties the form and keeps the selection on the row the user dragged. */
  public onRowReorder(event: { dragIndex: number; dropIndex: number }): void {
    this.rulesArray.markAsDirty();
    if (this.selectedIndex === event?.dragIndex) {
      this.selectedIndex = event?.dropIndex;
    }
    this.updateTabValidity();
  }

  // -------------------------------------------------------------------------------------------
  // Builder callbacks
  // -------------------------------------------------------------------------------------------

  public onBuilderModeChange(mode: RuleBuilderMode): void {
    this.builderMode = mode;
    this.detectChanges();
  }

  /** Done passed the gate. */
  public onBuilderDone(): void {
    this.updateTabValidity();
    this.detectChanges();
  }

  /** Cancel discarded the edit. A rule that was never named is a rule the user abandoned before it
   * existed, so it is removed rather than left as a nameless row failing validation forever. */
  public onBuilderCancelled(): void {
    const rule = this.selectedRule;
    if (rule && !rule.get('Name')?.value?.trim()) {
      this.rulesArray.removeAt(this.selectedIndex);
      this.selectedIndex = Math.min(this.selectedIndex, this.rulesArray.length - 1);
      this.builderMode = this.selectedIndex >= 0 ? 'view' : 'empty';
    }
    this.updateTabValidity();
    this.detectChanges();
  }

  public onTreeChanged(): void {
    this.updateTabValidity();
    this.detectChanges();
  }

  // -------------------------------------------------------------------------------------------
  // Row-level field handlers
  // -------------------------------------------------------------------------------------------

  /** `Apply Rule` — changing the event type can invalidate the rule's action (`Prevent Save` exists only
   * on `On Save`), so the action is reset to a legal one rather than left pointing at an action the new
   * event type never offers. */
  public onEventTypeChange(index: number, value: string): void {
    const row = this.rulesArray?.at(index) as FormGroup;
    // Ignore `sympl-dropdown`'s re-bind echo (see logic-block `onOperatorChange`): an empty echo would
    // blank EventType and then cascade into a forced action reset below. `showClear` is off, so a genuine
    // pick is never empty; a no-op re-selection is also skipped.
    if (!value || value === row?.get('EventType')?.value) {
      return;
    }
    row?.get('EventType')?.setValue(value);
    const actions = row?.get('Actions') as FormArray;
    const actionGroup = actions?.at(0) as FormGroup;
    const legal = this.rulesTabService.getActionsForEventType(value, !!row?.get('ApplyAlways')?.value);
    // Only correct an action the user actually chose that the new event type no longer offers. A blank
    // action (no pick yet) is left blank so the dropdown keeps showing no default value.
    const currentAction = actionGroup?.get('Action')?.value;
    if (currentAction && !legal.some((o) => o.key === currentAction)) {
      actionGroup?.get('Action')?.setValue(legal[0]?.key ?? RuleAction.Warning);
    }
    row?.markAsDirty();
    this.updateTabValidity();
  }

  /** `Always Apply` — legacy refuses the `Apply Always` + `Prevent Save` pairing, with this exact
   * message. Enforced at the point of change, not at save: at save time the user has lost the context
   * for which of the two settings they meant to keep. */
  public onApplyAlwaysChange(index: number, checked: boolean): void {
    const row = this.rulesArray?.at(index) as FormGroup;
    const action = (row?.get('Actions') as FormArray)?.at(0)?.get('Action')?.value;
    if (this.rulesTabService.applyAlwaysConflictsWithAction(checked, action)) {
      row?.get('ApplyAlways')?.setValue(false);
      this.openMessage('Always Apply', RuleMessages.applyAlwaysVsPreventSave, MessageIcon.warning);
      this.detectChanges();
      return;
    }
    row?.get('ApplyAlways')?.setValue(checked);
    row?.markAsDirty();
    this.updateTabValidity();
  }

  /** Duplicate rule names would make legacy's per-name messages ambiguous, and legacy checks for them,
   * so the same check runs on blur here. */
  public onNameBlur(index: number): void {
    const row = this.rulesArray?.at(index) as FormGroup;
    const name = (row?.get('Name')?.value ?? '').trim().toUpperCase();
    if (!name) {
      return;
    }
    const duplicate = (this.rulesArray?.controls ?? []).some(
      (other, i) => i !== index && ((other as FormGroup).get('Name')?.value ?? '').trim().toUpperCase() === name
    );
    if (duplicate) {
      row?.get('Name')?.setErrors({ duplicate: true });
      this.blockedRowErrors = true;
      this.openMessage('Rule Name', `A rule named ${row?.get('Name')?.value} already exists.`, MessageIcon.warning);
      this.detectChanges();
    }
  }

  // -------------------------------------------------------------------------------------------
  // Validity
  // -------------------------------------------------------------------------------------------

  /** Re-runs the array's validity and clears the blocked-row error surface once everything resolves.
   * `blockedRowErrors` is what makes a lone `required` error render before the user has tried to save
   * (CF-001) — leaving it on after the row validates would keep unrelated messages visible. */
  private updateTabValidity(): void {
    this.updateFormValidity(this.rulesArray);
    this.blockedRowErrors = this.rulesArray?.invalid ?? false;
  }

  private nextCopyName(name: string): string {
    const base = `${name ?? ''} - Copy`.trim();
    const existing = new Set(
      (this.rulesArray?.controls ?? []).map((c) => (((c as FormGroup).get('Name')?.value as string) ?? '').trim())
    );
    if (!existing.has(base)) {
      return base.substring(0, 100);
    }
    let suffix = 2;
    while (existing.has(`${base} ${suffix}`)) {
      suffix++;
    }
    return `${base} ${suffix}`.substring(0, 100);
  }

  private scrollSelectedRowIntoView(): void {
    this.scrollRuleRowIntoView(this.selectedIndex);
  }

  /** Brings a specific rule row into view. Deferred a frame so a just-inserted row (or a just-rendered
   * inline error span that shifts layout) is in the DOM before it is measured. */
  private scrollRuleRowIntoView(index: number): void {
    setTimeout(() => {
      document
        .getElementById(`cm_ruleRowId${index}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      this.detectChanges();
    }, 0);
  }

  /** Grid body height, matching the sibling Fields tab's approach. */
  public getTableHeight(): string {
    return (this.rulesTableWrapper?.el?.nativeElement?.parentElement?.clientHeight ?? 270) - 20 + 'px';
  }
}
