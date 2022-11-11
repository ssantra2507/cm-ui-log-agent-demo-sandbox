import { Component, ChangeDetectionStrategy, ChangeDetectorRef, Input, OnInit } from '@angular/core';
import { UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MemberRelations } from 'projects/cm-midas-api';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { hasValue } from 'src/cm-core/classes/utilities';

@Component({
  selector: 'cm-agency-referrals',
  templateUrl: './agency-referrals.component.html',
  styleUrls: ['./agency-referrals.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MemberRelationsAgencyReferralsComponent extends MidasTabPushComponent<MemberRelations> implements OnInit {
  /** organism dictionary array. */
  @Input() refAgencyDataDict: DictLookupAndLookupResults;
  /** organism grid Template */

  @Input() referralDispostionDataDict: DictLookupAndLookupResults;
  //@Input() agencyReferralTemplate;
  /** form group variable which points to the currently selected form group (Referral form object) */
  currentFormGroup: UntypedFormGroup = null;
  /** subscription for changes to any referral, used to manage enabled and disabled state for form fields in the dependent grid */

  /** dispositions data object to be used in the dictionary controls */
  @Input() dispositions: DictLookupAndLookupResults;
  /** departments data object to be used in the dictionary controls */

  /** Form Title is the title of the parent form */
  @Input() formTitle: string;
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
  /** Error message for invalid referral data */
  referralErrorMessage = '';
  /** Error message for invalid date */

  /** hasValue component function: allow imported function to run from HTML Template. */
  hasValue = hasValue;
  /** disableControl being imported from utilities and made a local function */
  disableControl = this.disableControl;
  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }
  public agencyReferralTemplate = {
    RefAgency: ['', this.customValidators.noDuplicateValidator('RefAgency')],
    RefAgencyComments: ['', this.customValidators.noInvalidCacheCharacters()],
    RefAgencyDateReferred: ['', [this.customValidators.dateSyntaxValidator()]],
    RefAgencyDateResponseExpected: ['', [this.customValidators.dateSyntaxValidator()]],
    RefAgencyDateResponseReceived: ['', [this.customValidators.dateSyntaxValidator()]],
    RefAgencyDisposition: this.emptyDictEntry,
    RefAgencyPerson: ['', this.customValidators.noInvalidCacheCharacters()],
    RefAgencyReason: ['', this.customValidators.noInvalidCacheCharacters()],
    RefAgencyAction: ['', this.customValidators.noInvalidCacheCharacters()],
  };
  /** Initialization routine for the Referrals tab class */
  ngOnInit() {
    this.setCurrentRow(0);
    this.onReferralsChanges();
  }

  /** on Referrals changed runs a subscription event which subscribes to changes in the Referrals form Array */
  private onReferralsChanges(): void {
    this.subSink.sink = this.theForm.get('AgencyReferrals').valueChanges.subscribe(() => {
      // set disabled items.
      this.manageDisabledDGridControls();
    });
  }
  /** manages the dependent grid disabled state.  When a field value changes in the current form group, we check if the
   * entire group as a whole has a value and if not then we disable the dependent grid.
   */
  private manageDisabledDGridControls(): void {
    const dgridActive: boolean = this.hasValue(this.currentFormGroup) && !this.isInquiry;
    this.disableControl(this.currentFormGroup.get('RefAgencyPerson') as UntypedFormControl, dgridActive);
    this.disableControl(this.currentFormGroup.get('RefAgencyDateReferred') as UntypedFormControl, dgridActive);
    this.disableControl(this.currentFormGroup.get('RefAgencyReason') as UntypedFormControl, dgridActive);
    this.disableControl(this.currentFormGroup.get('RefAgencyComments') as UntypedFormControl, dgridActive);
    this.disableControl(this.currentFormGroup.get('RefAgencyDateResponseExpected') as UntypedFormControl, dgridActive);
    this.disableControl(this.currentFormGroup.get('RefAgencyDateResponseReceived') as UntypedFormControl, dgridActive);
    this.disableControl(this.currentFormGroup.get('RefAgencyDisposition') as UntypedFormControl, dgridActive);
    this.disableControl(this.currentFormGroup.get('RefAgencyAction') as UntypedFormControl, dgridActive);
  }

  /** gets the row detail label which is dependant on the values of the relevant form fields in the selected row. */
  public getRowDetailLabel(): string {
    let rowlabel = '';

    const fa = this.getControls(this.theForm, 'AgencyReferrals');
    if (fa) {
      const currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
      if (currentFormGroup) {
        const thedept = currentFormGroup.get('RefAgency');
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
    const fa = this.getControls(this.theForm, 'AgencyReferrals');
    if (fa) {
      this.currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
      this.manageDisabledDGridControls();
    }
  }
}
