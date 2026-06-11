import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
} from '@angular/core';
import {
  AbstractControl,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
} from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CMValidators } from 'src/cm-core/classes/validators';
import { PatientRelationsEvent, RiskEvent } from 'src/cm-model/public-api';
import { AuthenticationService } from 'src/cm-services/public-api';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { Subscription } from 'rxjs';
import { PatientRelationsReferrals } from 'projects/cm-midas-api';
import { DictLookupAndLookupResults } from '../../classes/dictionaries';
import { MidasTabComponent } from '../../classes/tab-component';
import { disableControl, hasValue, Utilities } from '../../classes/utilities';

/** component declarator for the referrals tab
 * the Change Detection Default strategy is required in order to make sure that the AttachFiles icon is getting updated.
 * Ideally we'd change it to OnPush and expect this to have IE issues.
 */
@Component({
  standalone: false,
  selector: 'cm-tab-referrals',
  templateUrl: './referrals.component.html',
  styleUrls: ['./referrals.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
})

/** Referrals class component - this extends from the Table Functions class so that it can re-use code for the table management
 * functions (eq. the drop down menu functions for each row) implement OnInit
 */
export class ReferralsComponent
  extends MidasTabComponent<PatientRelationsEvent | RiskEvent>
  implements OnInit, OnDestroy, AfterViewInit
{
  /** dispositions data object to be used in the dictionary controls */
  @Input() dispositions: DictLookupAndLookupResults;
  /** departments data object to be used in the dictionary controls */
  @Input() departments: DictLookupAndLookupResults;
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
  /** string to determine which action dictionary to use */
  @Input() actionDictionary = 'Actions';
  /** Used to disable form by user permissions. */
  @Input() disableReferralsForm: boolean;
  /** View more or less button status */
  @Input() isReferralsTabBtnClicked: boolean;
  /** Used to store isReferralsTabBtnClicked status */
  @Output() viewMoreLessReferralsBtnClicked = new EventEmitter<Boolean>();
  /** toggle Expand/Collapse dependent fields */
  @Input() isReferralsDependentFieldExpanded: boolean;
  /** emit the status of expand/collapse dependent fields */
  @Output() referralsDependentFieldClicked = new EventEmitter<boolean>();

  /** custom validators object for use in class */
  customValidators = new CMValidators();
  /** object containing modal panel */
  bsModalRef: BsModalRef;
  /** Error message for invalid referral data */
  referralErrorMessage = '';
  /** Error message for invalid date */
  DateExpectedError = '';
  /** Error message for invalid date */
  DateReceivedError = '';
  /** This ViewChild is used to check form width and fix IE11 bug. US:273835 - JV 3/13/20 */
  @ViewChild('fcontainer') container: ElementRef;

  /** This ViewChild is used to check spellchecker.  */
  @ViewChild('referralDetailsgrid')
  set userContent(element) {
    if (element) {
      // here you get access only when element is rendered (or destroyed)
      Utilities.refreshKeyotiControls();
    }
  }

  /** hasValue component function: allow imported function to run from HTML Template. */
  hasValue = hasValue;
  /** disableControl being imported from utilities and made a local function */
  disableControl = disableControl;

  /** Action Template is the template used for an empty action.  Required for the multiselect */
  actionTemplate = { Action: [''], ActionName: '' };
  /** Referrals Template is the template to be used for a new Referral */
  referralTemplate = {
    Comments: ['', this.customValidators.noInvalidCacheCharacters()],
    DateReferred: ['', [this.customValidators.dateSyntaxValidator()]],
    DateResponseExpected: ['', [this.customValidators.dateSyntaxValidator()]],
    DateResponseReceived: ['', [this.customValidators.dateSyntaxValidator()]],
    Disposition: { OID: 0, Name: '', Code: '' },
    Person: ['', this.customValidators.noInvalidCacheCharacters()],
    Reason: ['', this.customValidators.noInvalidCacheCharacters()],
    RefToDepartment: { OID: 0, Name: '', Code: '' },
    RefFromDepartment: { OID: 0, Name: '', Code: '' },
    RefFromEmployee: { OID: 0, Name: '', Code: '' },
    RefToEmployee: { OID: 0, Name: '', Code: '' },
    Actions: [[{ Action: { OID: 0, Name: '', Code: '' } }], this.customValidators.noDuplicateValidator('Action')],
    Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
  };
  /** form group variable which points to the currently selected form group (Referral form object) */
  currentFormGroup: UntypedFormGroup = null;
  /** subscription for changes to any referral, used to manage enabled and disabled state for form fields in the dependent grid */
  changesSub: Subscription;
  /** Length of the Referrals grid  */
  public referralsGridLength: number;
  /** Default number of rows for grid */
  public defaultInitialNumofRows = 4;
  /** Update default number of rows as per Expand/Collapse status */
  public intialNumofRows = 4;

  /** Construct Current Instance
   * @param modalService is the service that manages modal pop-ups
   * @param cdRef - ChangeDetectorRef, provides change detection functionality
   */
  constructor(
    protected modalService: BsModalService,
    private cdRef: ChangeDetectorRef,
    private authenticationService: AuthenticationService,
    protected uiControlComponentService: UIControlComponentService,
    private fb: UntypedFormBuilder
  ) {
    super(modalService, uiControlComponentService);
  }

  /** Initialization routine for the Referrals tab class */
  ngOnInit() {
    this.setGridCurrentRow(0);
    this.onReferralsChanges();
  }

  /** Using the ChangeDetectorRef with ChangeDetectionStrategy in order to keep track of form width to solve an IE11 issue from US:273835 - JV 3/13/20 */
  ngAfterViewInit() {
    this.cdRef.detectChanges();
  }

  /** cleanup on destroying the component - currently unsubscribes to form changes */
  ngOnDestroy() {
    this.changesSub.unsubscribe();
    if (this.bsModalRef) {
      this.bsModalRef.hide();
    }
  }

  /** on Referrals changed runs a subscription event which subscribes to changes in the Referrals form Array */
  onReferralsChanges(): void {
    this.changesSub = this.theForm.get('Referrals').valueChanges.subscribe(() => {
      // set disabled items.
      this.manageDisabledDGridControls();
    });
  }

  /** manages the dependent grid disabled state.  When a field value changes in the current form group, we check if the
   * entire group as a whole has a value and if not then we disable the dependent grid.
   */
  manageDisabledDGridControls() {
    const dgridActive: boolean = this.hasValue(this.currentFormGroup) && !this.isInquiry;

    this.disableControl(this.currentFormGroup.get('Reason') as UntypedFormControl, dgridActive);
    this.disableControl(this.currentFormGroup.get('Comments') as UntypedFormControl, dgridActive);
    this.disableControl(this.currentFormGroup.get('DateResponseExpected') as UntypedFormControl, dgridActive);
    this.disableControl(this.currentFormGroup.get('DateResponseReceived') as UntypedFormControl, dgridActive);
    this.disableControl(this.currentFormGroup.get('Disposition') as UntypedFormControl, dgridActive);
    this.disableControl(this.currentFormGroup.get('Actions') as UntypedFormControl, dgridActive);
  }

  /** gets the row detail label which is dependant on the values of the relevant form fields in the selected row. */
  getRowDetailLabel() {
    let rowlabel = '';

    const fa = this.getControls(this.theForm, 'Referrals');
    const currentFormGroup = fa[this.currentRow] as UntypedFormGroup;

    if (currentFormGroup) {
      const thedate = currentFormGroup.get('DateReferred');
      if (thedate) {
        rowlabel = thedate.value ? thedate.value : '';
      }

      const thedept = currentFormGroup.get('RefFromDepartment');
      if (thedept) {
        if (thedept.value) {
          if (thedept.value.Name) {
            if (rowlabel !== '') {
              rowlabel = rowlabel + ' ';
            }
            rowlabel = rowlabel + thedept.value.Name;
          }
        }
      }
      if (rowlabel === '') {
        rowlabel = 'Details for ...';
      } else {
        rowlabel = 'Details for ' + rowlabel;
      }
    }

    return rowlabel;
  }

  /** sets the current row for the Referrals grid */

  /** set actions array */
  setActionsArray() {
    const fa = this.theForm.get('Referrals') as UntypedFormArray;
    const referrals = fa.value;
    this.theModel.Referrals = referrals;
  }

  /** error Check for Referral Data */
  errorCheck(item: UntypedFormGroup, itemTemplate) {
    // This needs to change to investigate the entire array.
    const ref: UntypedFormArray = this.theForm.get('Referrals') as UntypedFormArray;
    this.referralsGridLength = ref.length;
    if (this.isReferralsTabBtnClicked && this.referralsGridLength === this.intialNumofRows) {
      this.isReferralsTabBtnClicked = false;
      this.viewMoreLessReferralsBtnClicked.emit(this.isReferralsTabBtnClicked);
    }
    this.intialNumofRows = this.getResizeInitialRows(
      this.isReferralsDependentFieldExpanded,
      this.defaultInitialNumofRows,
      this.referralsGridLength
    );
    let refmsg = '';
    for (let i = 0; i < ref.length; i++) {
      // process one row at a time; exit after a single invalid item if dates, if other then build invalid characters.
      const dateReffered = ref.controls[i].get('DateReferred');
      if (this.hasError(dateReffered)) {
        refmsg = this.validationError(dateReffered) as string;
        break;
      }

      const key = 'invalidCacheCharacters';
      if (ref.controls[i].get('Person').hasError(key)) {
        refmsg = 'Person cannot contain ' + ref.controls[i].get('Person').errors[key];
        break;
      }
    }
    this.referralErrorMessage = refmsg;
    this.fillLastItem(item, itemTemplate);
  }

  /** DuplicateActionValidatorError checks the actions array in the dependent grid to see if there are duplicates
   * @param index - The index of the parent grid for the parent row for the dependent grid
   * @return boolean - Determines whether or not there is a duplicate. Returns true if so.
   */
  DuplicateActionValidationError(index: number): boolean {
    const referralsArray = this.theForm.get('Referrals') as UntypedFormArray;
    const arrayKey = 'Actions';
    if (referralsArray?.controls[index]) {
      const referralEntry = referralsArray.controls[index] as UntypedFormGroup;
      if (referralEntry.controls[arrayKey]) {
        if (referralEntry.controls[arrayKey].hasError('duplicates')) {
          return true;
        }
      }
    }
    return false;
  }

  /** Referrals tab view more less toggle button */
  public toggleViewMoreLessButton(): void {
    this.isReferralsTabBtnClicked = !this.isReferralsTabBtnClicked;
    this.viewMoreLessReferralsBtnClicked.emit(this.isReferralsTabBtnClicked);
  }
  /** Toggle Expand/Collapse Button */
  public toggleExpandCollapseBtn(): void {
    this.isReferralsDependentFieldExpanded = !this.isReferralsDependentFieldExpanded;
    this.referralsDependentFieldClicked.emit(this.isReferralsDependentFieldExpanded);
    this.intialNumofRows = this.getResizeInitialRows(
      this.isReferralsDependentFieldExpanded,
      this.defaultInitialNumofRows,
      this.referralsGridLength
    );
  }
  /** get the Reason Field Data */
  private getReasonFieldData(): string {
    const fa = this.getControls(this.theForm, 'Referrals');
    const currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
    return currentFormGroup.get('Reason').value as string;
  }
  public addReferralRow(gridIndex: number, item: UntypedFormGroup): void {
    this.currentRow = gridIndex;
    const referralTemplate = {
      Comments: ['', this.customValidators.noInvalidCacheCharacters()],
      DateReferred: ['', [this.customValidators.dateSyntaxValidator()]],
      DateResponseExpected: ['', [this.customValidators.dateSyntaxValidator()]],
      DateResponseReceived: ['', [this.customValidators.dateSyntaxValidator()]],
      Disposition: { OID: 0, Name: '', Code: '' },
      Person: ['', this.customValidators.noInvalidCacheCharacters()],
      Reason: ['', this.customValidators.noInvalidCacheCharacters()],
      RefToDepartment: { OID: 0, Name: '', Code: '' },
      RefFromDepartment: { OID: 0, Name: '', Code: '' },
      RefFromEmployee: { OID: 0, Name: '', Code: '' },
      RefToEmployee: { OID: 0, Name: '', Code: '' },
      Actions: [[{ Action: { OID: 0, Name: '', Code: '' } }], this.customValidators.noDuplicateValidator('Action')],
      Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
    };
    this.insertItem(gridIndex, item, referralTemplate);
    const fa = this.getControls(this.theForm, 'Referrals');
    this.currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
    this.manageDisabledDGridControls();
    if (!this.isInquiry && !this.disableReferralsForm) {
      this.setActionsArray();
    }
  }

  setGridCurrentRow(index) {
    this.currentRow = index;
    const fa = this.getControls(this.theForm, 'Referrals');
    this.currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
    this.manageDisabledDGridControls();
    this.referralTemplate = {
      Comments: ['', this.customValidators.noInvalidCacheCharacters()],
      DateReferred: ['', [this.customValidators.dateSyntaxValidator()]],
      DateResponseExpected: ['', [this.customValidators.dateSyntaxValidator()]],
      DateResponseReceived: ['', [this.customValidators.dateSyntaxValidator()]],
      Disposition: { OID: 0, Name: '', Code: '' },
      Person: ['', this.customValidators.noInvalidCacheCharacters()],
      Reason: ['', this.customValidators.noInvalidCacheCharacters()],
      RefToDepartment: { OID: 0, Name: '', Code: '' },
      RefFromDepartment: { OID: 0, Name: '', Code: '' },
      RefFromEmployee: { OID: 0, Name: '', Code: '' },
      RefToEmployee: { OID: 0, Name: '', Code: '' },
      Actions: [[{ Action: { OID: 0, Name: '', Code: '' } }], this.customValidators.noDuplicateValidator('Action')],
      Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
    };
    if (!this.isInquiry && !this.disableReferralsForm) {
      this.setActionsArray();
    }
  }
  public gridPasteItem(
    index: number,
    item: AbstractControl,
    itemName: string,
    itemTemplate: PatientRelationsReferrals,
    gridName: string
  ): void {
    this.gridPasteItemRow(index, item, itemName, itemTemplate, gridName);
  }
}
