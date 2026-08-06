import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Input,
  OnInit,
  Output,
  ViewEncapsulation,
} from '@angular/core';
import { AbstractControl, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { customTable, expandRowDetail, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { constantRDE } from 'src/cm-core/classes/constant';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MemberRelReferralTab } from '../member-relations.component';

/** Department Referrals tab of Member Relations.
 *
 * Unlike the Agency / Provider referral tabs - which stay on the fixed-row cm-tab-referrals grid - this tab is
 * built on cm-app-grid (the Discharge Planning grid family): a collapsed summary row per referral, one row
 * expanded at a time, and the full detail form inside the expansion.  The four collapsed columns and the field
 * grouping inside the expansion both come from the Figma frame
 * (engg-tasks/figma-reference-images/2.4-Registration-MemberRelations-DeptReferrals-*.png).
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
  selector: 'cm-member-relations-dept-referrals',
  standalone: true,
  imports: [CmCoreModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './dept-referrals.component.html',
  styleUrl: './dept-referrals.component.scss',
})
export class MemberRelationsDeptReferralsComponent implements OnInit {
  /** The DepartmentReferrals FormArray itself (not the whole form) - cm-app-grid consumes the array directly. */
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
  public asterisksMessage = constantRDE.asterisksMessage;

  ngOnInit(): void {
    this.initialConfig();
  }

  /** Read-only for either reason: inquiry mode, or a privacy profile that grants view-only on the tab. */
  public get readOnly(): boolean {
    return this.isInquiry || this.disableReferralsForm;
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

  /** The expansion's sub-heading, per the Figma frame: "Details for <Department>" once a department is picked. */
  public detailsHeading(grid: UntypedFormGroup): string {
    const name = (grid?.get(this.referralTab?.keyFieldName)?.value as { Name?: string })?.Name;
    return name ? `Details for ${name}` : 'Details';
  }

  /** cm-app-grid state management - the parent owns the stored copy. */
  public updateSelectedIndex(expandedRow: expandRowDetail): void {
    this.expandedRowIndexChanged.emit(expandedRow);
  }

  /** The four collapsed columns and the grid parameters, both from the Figma frame. */
  private initialConfig(): void {
    const f = this.referralTab.fieldNames;
    this.tableData = [
      {
        tableHeader: { headerName: this.referralTab.keyColumnHeader, headerCssClass: 'dept-col', isSortEnabled: true },
        formControl: this.referralTab.keyFieldName,
        isSearchable: true,
      },
      {
        tableHeader: { headerName: 'Person for', headerCssClass: 'person-col', isSortEnabled: true },
        formControl: f.person,
        isSearchable: true,
      },
      {
        tableHeader: { headerName: 'Date', headerCssClass: 'date-col', isSortEnabled: true },
        formControl: f.dateReferred,
        isSearchable: true,
      },
      {
        tableHeader: { headerName: 'Response Expected', headerCssClass: 'date-col', isSortEnabled: true },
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
      // Figma empty state.
      emptyGridMessage: 'No departments have been added.',
      actionsRowFrozen: false,
      // cm-app-grid derives both the Add button's label and the expansion header for a new row from this one
      // string.  The Figma frame uses two ("+ Add row" on the button, "Add new entry" on the header); the header
      // is the contextual one, so it wins here rather than changing the shared grid's contract.
      addText: 'Add Department',
      editText: 'Edit Department',
      deleteText: 'department referral </br> and all its associated information',
      deleteTitle: 'department referral?',
      tableHeight: '224px',
      heightPro: '224px',
      SelectionRequired: true,
      headerConfigSort: [
        { field: this.referralTab.keyFieldName, dataType: 'string', isDictionary: true },
        { field: f.person, dataType: 'string' },
        { field: f.dateReferred, dataType: 'date' },
        { field: f.dateResponseExpected, dataType: 'date' },
      ],
      // A row left in error must stay reachable, so the grid may re-expand an invalid row.
      isExpandInError: true,
    };
  }
}
