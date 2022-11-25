import { Component, ChangeDetectionStrategy, ChangeDetectorRef, Input, OnInit } from '@angular/core';
import { UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MemberRelations } from 'projects/cm-midas-api';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { hasValue } from 'src/cm-core/classes/utilities';

@Component({
  selector: 'cm-department-referrals',
  templateUrl: './department-referrals.component.html',
  styleUrls: ['./department-referrals.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MemberRelationsDepartmentReferralsComponent
  extends MidasTabPushComponent<MemberRelations>
  implements OnInit
{
  /** organism dictionary array. */
  @Input() refDeptDataDict: DictLookupAndLookupResults;
  /** organism grid Template */

  @Input() referralDispostionDataDict: DictLookupAndLookupResults;
  // @Input() deptReferralTemplate;

  /** form group variable which points to the currently selected form group (Referral form object) */
  currentFormGroup: UntypedFormGroup = null;
  /** dispositions data object to be used in the dictionary controls */
  @Input() dispositions: DictLookupAndLookupResults;
  /** departments data object to be used in the dictionary controls */
  /** Flag that indicates whether secure comments may be modified */
  @Input() secureOverride: boolean;
  /** Flag that indicates whether Referral Reasons are secure */
  @Input() secureReason: boolean;
  /** Flag that indicates whether Referral Comments are secure */
  @Input() secureComments: boolean;
  /** Flag that indicates whether Referral Notes are secure */
  @Input() secureNotes: boolean;
  /** Used to disable form by user permissions. */
  @Input() disableReferralsForm: boolean;
  referralErrorMessage = '';

  /** hasValue component function: allow imported function to run from HTML Template. */
  hasValue = hasValue;
  /** disableControl being imported from utilities and made a local function */
  disableControl = this.disableControl;

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }

  /** Initialization routine for the Referrals tab class */
  ngOnInit() {
    this.setCurrentRow(0);
    this.onReferralsChanges();
  }

  /** on Referrals changed runs a subscription event which subscribes to changes in the Referrals form Array */
  private onReferralsChanges(): void {
    this.subSink.sink = this.theForm.get('DepartmentReferrals')?.valueChanges.subscribe(() => {
      // set disabled items.
      this.manageDisabledDGridControls();
    });
  }
  public deptReferralTemplate = {
    RefDepartment: ['', this.customValidators.noDuplicateValidator('RefDepartment')],
    RefDeptComments: ['', this.customValidators.noInvalidCacheCharacters()],
    RefDeptDateReferred: ['', [this.customValidators.dateSyntaxValidator()]],
    RefDeptDateResponseExpected: ['', [this.customValidators.dateSyntaxValidator()]],
    RefDeptDateResponseReceived: ['', [this.customValidators.dateSyntaxValidator()]],
    RefDeptDisposition: this.emptyDictEntry,
    RefDeptPerson: ['', this.customValidators.noInvalidCacheCharacters()],
    RefDeptReason: ['', this.customValidators.noInvalidCacheCharacters()],
    RefDeptAction: ['', this.customValidators.noInvalidCacheCharacters()],
  };
  /** manages the dependent grid disabled state.  When a field value changes in the current form group, we check if the
   * entire group as a whole has a value and if not then we disable the dependent grid.
   */
  private manageDisabledDGridControls(): void {
    const dgridActive: boolean = this.hasValue(this.currentFormGroup) && !this.isInquiry;
    if (this.currentFormGroup) {
      this.disableControl(this.currentFormGroup.get('RefDeptPerson') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('RefDeptDateReferred') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('RefDeptReason') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('RefDeptComments') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('RefDeptDateResponseExpected') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('RefDeptDateResponseReceived') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('RefDeptDisposition') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('RefDeptAction') as UntypedFormControl, dgridActive);
    }
  }

  /** gets the row detail label which is dependant on the values of the relevant form fields in the selected row. */
  public getRowDetailLabel(): string {
    let rowlabel = '';

    const fa = this.getControls(this.theForm, 'DepartmentReferrals');
    if (fa) {
      const currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
      if (currentFormGroup) {
        const thedept = currentFormGroup.get('RefDepartment');
        if (thedept?.value?.Name) {
          if (rowlabel !== '') {
            rowlabel = rowlabel + ' ';
          }
          rowlabel = rowlabel + thedept.value.Name;
        }
        rowlabel = rowlabel === '' ? 'Details for ...' : 'Details for ' + rowlabel;
      }
    }

    return rowlabel;
  }

  /** sets the current row for the Referrals grid */
  public setCurrentRow(index): void {
    this.currentRow = index;
    const fa = this.getControls(this.theForm, 'DepartmentReferrals');
    this.currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
    this.manageDisabledDGridControls();
  }
}
