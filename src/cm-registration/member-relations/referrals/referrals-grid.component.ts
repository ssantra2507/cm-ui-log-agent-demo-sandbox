import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  DoCheck,
  EventEmitter,
  inject,
  Input,
  OnInit,
  Output,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { customTable, expandRowDetail, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { MemberRelReferralTab } from '../member-relations.component';
import { ReferralsGridTestIds } from './referrals-grid.testids';

/** A referral tab of Member Relations rendered on cm-app-grid.
 *
 * Member Relations stores the same nine referral members three times over, once per prefix (RefDept* / RefAgency* /
 * RefProv*), so this component is entirely descriptor-driven: every control name, heading and message comes from the
 * [referralTab] descriptor and nothing here is specific to one tab.  It is instantiated once per entry in the
 * parent's gridReferralTabs - all three tabs (Department, Agency, Provider) as of the Provider Referrals pass -
 * exactly as the older fixed-row cm-tab-referrals used to be instantiated from the same descriptors.
 *
 * Unlike cm-tab-referrals, this is the Discharge Planning / avoidable-denied grid family: a collapsed summary row
 * per referral, one row expanded at a time, and the full detail form inside the expansion.  The four collapsed
 * columns and the field grouping inside the expansion both come from the Figma frames
 * (engg-tasks/figma-reference-images/2.4-Registration-MemberRelations-{DeptReferrals,AgencyReferrals,ProviderReferrals}-*.png)
 * - the three frame pairs are field-for-field identical apart from the entity noun.
 *
 * Three behaviours the tab owns, all driven from the parent:
 *  - the expanded row's {ID, Status} is round-tripped through the parent's session storage, so a pill restore
 *    re-opens the row the user was editing;
 *  - the Add button is gated on the whole FormArray's validity (cm-app-grid already binds
 *    [disabled]="theForm?.invalid || …"), so a row left in error blocks a new entry;
 *  - validation messages stay hidden until the control has actually been touched or a save has been attempted -
 *    hasError() below, not the bare Utilities.hasError().
 */
@Component({
  selector: 'cm-member-relations-referrals-grid',
  standalone: true,
  imports: [CmCoreModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './referrals-grid.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './referrals-grid.component.scss',
})
export class MemberRelationsReferralsGridComponent implements OnInit, DoCheck {
  readonly testIds: Readonly<Record<string, string>> = ReferralsGridTestIds;


  /** The referral FormArray itself (not the whole form) - cm-app-grid consumes the array directly. */
  @Input() theForm: UntypedFormArray;
  /** The tab descriptor from the parent, so the control names are declared exactly once.
   *
   * Named `referralTab`, **not** `tab`: `CmRegistrationModule` imports ngx-bootstrap's `TabsModule`, whose
   * `TabDirective` has the selector `tab, [tab]`.  A `[tab]="…"` binding therefore also matches that directive,
   * which requires a parent `<tabset>` in its NodeInjector and throws NG0201 during creation - taking the whole
   * Member Relations page down before it renders, not just this tab.
   */
  @Input() referralTab: MemberRelReferralTab;
  @Input() isInquiry = false;
  @Input() disableReferralsForm = false;
  /** True once a save has been attempted - the one condition that surfaces errors on untouched controls. */
  @Input() submittedInvalid = false;
  @Input() secureOverride = false;
  @Input() secureReason = false;
  @Input() secureComments = false;
  /** The expanded row as restored from session storage. */
  @Input() expandedRowIndex: expandRowDetail = { ID: -1, Status: false };
  /** Emitted whenever cm-app-grid expands or collapses a row, so the parent can persist it. */
  @Output() expandedRowIndexChanged = new EventEmitter<expandRowDetail>();

  public tableData: Array<customTable> = [];
  public tableParam: pTableParameters;

  private readonly modalService = inject(BsModalService);
  private readonly destroyRef = inject(DestroyRef);
  /** The unselected cm-dictionary shape (mirrors ModuleComponent.emptyDictEntry, which this standalone grid has no
   * access to - it does not extend that base class).
   */
  private static readonly EMPTY_DICT_ENTRY = { OID: 0, Code: '', Name: '' };

  /** Rows already wired with the key-field-clear guard, so ngDoCheck's scan re-wires each row at most once. */
  private readonly guardedRows = new WeakSet<UntypedFormGroup>();
  /** The last value the key field held while it was actually populated - restored on Cancel. */
  private readonly lastKnownKeyValue = new WeakMap<UntypedFormGroup, unknown>();
  /** Set while restoreKeyField() is writing the key control back, so that write does not loop into the same
   * valueChanges handler that triggered the restore.
   */
  private readonly restoringKey = new WeakSet<UntypedFormGroup>();

  ngOnInit(): void {
    this.initialConfig();
  }

  /** Wires the "clearing the key while detail fields still hold data" warning onto every row in the FormArray.
   * Runs every change-detection cycle rather than off a template event: rows are pushed into theForm by reference
   * (the parent's addNewReferralRow()), which does not fire ngOnChanges, and the row's FormGroup is only ever
   * exposed to this component through the #referralRow template context, not through a TS-side hook.
   */
  ngDoCheck(): void {
    this.theForm?.controls?.forEach((control) => {
      const row = control as UntypedFormGroup;
      if (!this.guardedRows.has(row)) {
        this.guardedRows.add(row);
        this.watchKeyField(row);
      }
    });
  }

  /** Subscribes one row's key field (Department / Agency / Provider) for the clear-with-data warning. */
  private watchKeyField(row: UntypedFormGroup): void {
    const keyControl = row.get(this.referralTab?.keyFieldName);
    if (!keyControl) return;
    this.lastKnownKeyValue.set(row, keyControl.value);
    keyControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value: { OID?: number }) => {
      if (this.restoringKey.has(row)) return;
      if (value?.OID) {
        this.lastKnownKeyValue.set(row, value);
        return;
      }
      if (this.rowHasDetailData(row)) {
        this.confirmClearRow(row);
      } else {
        this.lastKnownKeyValue.set(row, value);
      }
    });
  }

  /** True when any of the row's eight detail controls still holds a value. */
  private rowHasDetailData(row: UntypedFormGroup): boolean {
    const f = this.referralTab.fieldNames;
    const detailFieldNames = [
      f.person,
      f.dateReferred,
      f.reason,
      f.dateResponseExpected,
      f.dateResponseReceived,
      f.action,
      f.comments,
      f.disposition,
    ];
    return detailFieldNames.some((name) => {
      const value = row.get(name)?.value;
      if (value === null || value === undefined || value === '') return false;
      if (typeof value === 'object') return !!(value as { OID?: number })?.OID;
      return true;
    });
  }

  /** Legacy's "Update Will Remove Existing Data" prompt (mirrors the Manual Entry tab's confirmClearDataEntry()):
   * OK clears the row's detail fields, Cancel/dismiss restores the key field to its last populated value.
   */
  private confirmClearRow(row: UntypedFormGroup): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Update Will Remove Existing Data',
        message: `Removing the ${this.referralTab?.keyColumnHeader} will clear all details entered for this record. Do you want to continue?`,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    const messageRef = this.modalService.show(MessageComponent, modalOptions);
    const subscription = messageRef.onHidden?.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (messageRef.content?.value === 'OK') {
        this.clearRowDetails(row);
        this.lastKnownKeyValue.set(row, row.get(this.referralTab.keyFieldName)?.value);
      } else {
        this.restoreKeyField(row);
      }
      subscription?.unsubscribe();
    });
  }

  /** Restores the key field to the last value it held while populated, without re-triggering the guard. */
  private restoreKeyField(row: UntypedFormGroup): void {
    this.restoringKey.add(row);
    row.get(this.referralTab.keyFieldName)?.setValue(this.lastKnownKeyValue.get(row), { emitEvent: false });
    this.restoringKey.delete(row);
  }

  /** Blanks every detail control on the row - the same eight controls rowHasDetailData() inspects. */
  private clearRowDetails(row: UntypedFormGroup): void {
    const f = this.referralTab.fieldNames;
    row.get(f.person)?.setValue('', { emitEvent: false });
    row.get(f.dateReferred)?.setValue('', { emitEvent: false });
    row.get(f.reason)?.setValue('', { emitEvent: false });
    row.get(f.dateResponseExpected)?.setValue('', { emitEvent: false });
    row.get(f.dateResponseReceived)?.setValue('', { emitEvent: false });
    row.get(f.action)?.setValue('', { emitEvent: false });
    row.get(f.comments)?.setValue('', { emitEvent: false });
    row
      .get(f.disposition)
      ?.setValue({ ...MemberRelationsReferralsGridComponent.EMPTY_DICT_ENTRY }, { emitEvent: false });
  }

  /** Read-only for either reason: inquiry mode, or a privacy profile that grants view-only on the tab. */
  public get readOnly(): boolean {
    return this.isInquiry || this.disableReferralsForm;
  }

  /** True once the row's key field (Department / Agency / Provider) has an actual selection - an unselected
   * cm-dictionary control holds the empty dictionary entry ({OID: 0, ...}), not null.  Every other detail field
   * on the row stays disabled until this is true, mirroring legacy MemberRel.vb's grdXxxRefs.DependentControls,
   * which withholds the detail controls until the row's key is picked.
   */
  public hasKeySelected(grid: UntypedFormGroup): boolean {
    const key = grid?.get(this.referralTab?.keyFieldName)?.value as { OID?: number };
    return !!key?.OID;
  }

  /** hasError - true only once the user has been near the control, or a save has been attempted.
   * This is the "no validation errors until the form is touched" contract: Utilities.hasError() on its own
   * reports a syntactically-invalid date the moment the control is built.
   */
  public hasError(field: AbstractControl): boolean {
    if (!field) return false;
    if (!field.touched && !field.dirty && !this.submittedInvalid) return false;
    return Utilities.hasError(field, this.submittedInvalid) === true;
  }

  public validationError(field: AbstractControl, fieldLabel = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel, this.submittedInvalid);
  }

  /** The expansion's sub-heading, per the Figma frames: "Details for <Agency>" once one is picked. */
  public detailsHeading(grid: UntypedFormGroup): string {
    const name = (grid?.get(this.referralTab?.keyFieldName)?.value as { Name?: string })?.Name;
    return name ? `Details for ${name}` : 'Details';
  }

  /** cm-app-grid state management - the parent owns the stored copy. */
  public updateSelectedIndex(expandedRow: expandRowDetail): void {
    this.expandedRowIndexChanged.emit(expandedRow);
  }

  /** The four collapsed columns and the grid parameters, both from the Figma frames. */
  private initialConfig(): void {
    const f = this.referralTab.fieldNames;
    this.tableData = [
      {
        tableHeader: { headerName: this.referralTab.keyColumnHeader, headerCssClass: 'key-col', isSortEnabled: false },
        formControl: this.referralTab.keyFieldName,
        isSearchable: true,
      },
      {
        tableHeader: { headerName: 'Person for', headerCssClass: 'person-col', isSortEnabled: false },
        formControl: f.person,
        isSearchable: true,
      },
      {
        tableHeader: { headerName: 'Date', headerCssClass: 'date-col', isSortEnabled: false },
        formControl: f.dateReferred,
        isSearchable: true,
      },
      {
        tableHeader: { headerName: 'Response Expected', headerCssClass: 'date-col', isSortEnabled: false },
        formControl: f.dateResponseExpected,
        isSearchable: true,
      },
    ];

    this.tableParam = {
      cssClass: 'color-table',
      id: this.referralTab.arrayName,
      dataKey: 'value.FieldID',
      scrollHeight: 240,
      lazy: true,
      responsiveLayout: 'scroll',
      // Figma empty state, worded for this tab's entity.
      emptyGridMessage: this.referralTab.emptyGridMessage,
      actionsRowFrozen: false,
      // Button copy is lowercased per the design ("+ Add department" not "+ Add Department") - the grid column
      // header above stays Title Case, so this can't just reuse keyColumnHeader as-is.
      addText: `Add ${this.referralTab.keyColumnHeader.toLowerCase()}`,
      editText: `Edit ${this.referralTab.keyColumnHeader.toLowerCase()}`,
      deleteText: this.referralTab.deleteText,
      deleteTitle: this.referralTab.deleteTitle,
      tableHeight: '224px',
      heightPro: '224px',
      // false, matching Discharge Planning's Assessment tab grids (Current Agency / Dependent Care / Patient
      // Caretakers) - true here made cm-app-grid's removeRow() collapse whichever *other* row was expanded
      // whenever a different, collapsed row was deleted (AB#1742959): both the pre-modal toggleRow() and the
      // post-confirm getExpandedRowIndexFromStore emit that hard-codes Status: false are gated on this flag,
      // and neither compares the deleted row's index to the expanded row's before acting.
      SelectionRequired: false,
      headerConfigSort: [],
      // A row left in error must stay reachable, so the grid may re-expand an invalid row.
      isExpandInError: true,
      // Kept inside the table, the cell tooltip is clipped by the grid's own scroll wrapper and by this tab's
      // overflow box, so the tooltip ngx-bootstrap places above the first row is cut off behind the sympl-tabs
      // header.  No z-index fixes that - clipping happens before stacking - so the tooltip has to be rendered on
      // <body> instead.  Deliberately not tooltipEnable: that flag also gates the tooltip on the text being
      // ellipsized, and these columns size to their content (offsetWidth always == scrollWidth), which would
      // suppress the tooltip entirely.
      tooltipOnBody: true,
    };
  }
}
