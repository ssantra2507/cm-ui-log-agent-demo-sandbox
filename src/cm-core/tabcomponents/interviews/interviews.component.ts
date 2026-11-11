import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  ViewChild,
  ChangeDetectionStrategy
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
import { PatientRelationsEvent } from 'src/cm-model/public-api';
import { AuthenticationService } from 'src/cm-services/public-api';
import { Subscription } from 'rxjs';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { PatientRelationsInterviews } from 'projects/cm-midas-api/model/patientRelationsInterviews';
import { DictLookupAndLookupResults } from '../../classes/dictionaries';
import { disableControl, hasValue, updateFormValidity, Utilities, trackByFnByItem } from '../../classes/utilities';

/** component declarator for the Interviews tab */
@Component({
  standalone: false,
  selector: 'cm-tab-interviews',
  templateUrl: './interviews.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./interviews.component.scss'],
})

/** Interviews class component - this extends from the Table Functions class so that it can re-use code for the table management
 * functions (eq. the drop down menu functions for each row)
 */
export class InterviewsComponent
  extends MidasTabComponent<PatientRelationsEvent>
  implements OnInit, OnDestroy, OnChanges
{
  /** locations data object to be used in the dictionary controls */
  @Input() locations: DictLookupAndLookupResults;
  /** formTitle is the title of the parent form */
  @Input() formTitle: string;
  /** Flag that indicates whether Secure Comments may be modified */
  @Input() secureOverride: boolean;
  /** Flag that indicates whether Interview Notes are secure */
  @Input() secureNotes: boolean;
  /** Used to disable form by user permissions. */
  @Input() disableInterviewsForm: boolean;
  /** Toggle the boolean value of interviews tab view more or less button */
  @Input() isInterviewsTabBtnClicked: boolean;
  /** Toggle Expand/Collapse dependent fields */
  @Input() isInterviewsDependentFieldExpanded: boolean;
  /** Used to store inteviews tab button flag status */
  @Output() viewMoreLessInterviewsBtnClicked = new EventEmitter<Boolean>();
  /** Maintain the status of expand/collapse dependent fields */
  @Output() interviewsDependentFieldClicked = new EventEmitter<boolean>();

  /** Default number of rows for grid */
  public defaultInitialNumofRows = 4;

  /** This ViewChild is used to check spellchecker.  */
  @ViewChild('interviewNotes')
  set userContent(element) {
    if (element) {
      // here you get access only when element is rendered (or destroyed)
      Utilities.refreshKeyotiControls();
    }
  }

  /** hasValue component function: allow imported function to run from HTML Template. */
  hasValue = hasValue;

  public trackByFn = trackByFnByItem;
  /** disableControl being imported from utilities and made a local function */
  disableControl = disableControl;

  /** custom validators object for use in class */
  customValidators = new CMValidators();
  /** object containing modal panel */
  bsModalRef: BsModalRef;
  /** Error message for invalid interview data */
  interviewErrorMessage = '';
  /** Error message for invalid date */
  DateError = '';
  /** form group variable which points to the currently selected form group (Interview form object) */
  currentFormGroup: UntypedFormGroup = null;

  /** subscription for changes to any Interview, used to manage enabled and disabled state for form fields in the dependent grid */
  changesSub: Subscription;

  /** interviewTemplate is the template to be used for a new Interview */
  interviewTemplate = {
    DateOfInterview: ['', [this.customValidators.dateSyntaxValidator()]],
    TimeOfInterview: ['', this.customValidators.validateTime()],
    PersonInterviewed: [
      '',
      [this.customValidators.noInvalidCacheCharacters(), this.customValidators.conditionallyRequired()],
    ],
    LocationOfInterview: { OID: 0, Name: '', Code: '' },
    InterviewNotes: ['', [this.customValidators.noInvalidCacheCharacters()]],
    Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
  };
  /** Length of the Interview Grid */
  public interviewsGridLength: number;
  /** Default number of rows for grid */
  public intialNumofRows = 4;

  /** Construct Current Instance
   * @param modalService is the service that manages modal pop-ups
   */
  constructor(
    modalService: BsModalService,
    private authenticationService: AuthenticationService,
    private fb: UntypedFormBuilder
  ) {
    super(modalService);
  }

  /** Initialization routine for the Interview tab class */
  ngOnInit() {
    this.setGridCurrentRow(0);
    this.onInterviewsChanges();
  }

  /** cleanup on destroying the component - currently unsubscribes to form changes */
  ngOnDestroy() {
    if (this.changesSub) {
      this.changesSub.unsubscribe();
    }
    if (this.bsModalRef) {
      this.bsModalRef.hide();
    }
  }

  /** on Interview changed runs a subscription event which subscribes to changes in the Interview form Array */
  onInterviewsChanges(): void {
    this.changesSub = this.theForm.get('Interviews').valueChanges.subscribe(() => {
      // set disabled items.
      this.manageDisabledDGridControls();
    });
  }

  /**
   * on changes
   * @param changes changes detection
   */
  ngOnChanges(changes: SimpleChanges) {
    if (changes?.submittedInvalid && this.currentFormGroup) {
      this.errorCheck(this.currentFormGroup, this.interviewTemplate);
    }
  }

  /** manages the dependent grid disabled state.  When a field value changes in the current form group, we check if the
   * entire group as a whole has a value and if not then we disable the dependent grid.
   */
  manageDisabledDGridControls() {
    const dgridActive: boolean = hasValue(this.currentFormGroup) && !this.isInquiry;

    this.disableControl(this.currentFormGroup.get('InterviewNotes') as UntypedFormControl, dgridActive);
  }

  /** gets the row detail label which is dependant on the values of the relevant form fields in the selected row. */
  getRowDetailLabel() {
    let rowlabel = '';

    const fa = this.getControls(this.theForm, 'Interviews');
    const currentFormGroup = fa[this.currentRow] as UntypedFormGroup;

    if (currentFormGroup) {
      const thedate = currentFormGroup.get('DateOfInterview');
      if (thedate) {
        rowlabel = thedate.value ? thedate.value : '';
      }
      const thePerson = currentFormGroup.get('PersonInterviewed');
      if (thePerson) {
        rowlabel = thePerson.value ? rowlabel + ' ' + thePerson.value : rowlabel;
      }
      if (rowlabel === '') {
        rowlabel = 'Details for ...';
      } else {
        rowlabel = 'Details for ' + rowlabel;
      }
    }

    return rowlabel;
  }

  /** sets the current row for the Interviews grid */
  setGridCurrentRow(index) {
    this.currentRow = index;
    const fa = this.getControls(this.theForm, 'Interviews');
    this.currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
    this.manageDisabledDGridControls();
    this.interviewTemplate = {
      DateOfInterview: ['', [this.customValidators.dateSyntaxValidator()]],
      TimeOfInterview: ['', this.customValidators.validateTime()],
      PersonInterviewed: [
        '',
        [this.customValidators.noInvalidCacheCharacters(), this.customValidators.conditionallyRequired()],
      ],
      LocationOfInterview: { OID: 0, Name: '', Code: '' },
      InterviewNotes: ['', [this.customValidators.noInvalidCacheCharacters()]],
      Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
    };
  }

  /** error Check for Interview Data */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  errorCheck(item?: UntypedFormGroup, itemTemplate?: any) {
    if (item) {
      item.updateValueAndValidity();
      item.get('PersonInterviewed').updateValueAndValidity();
      // This needs to change to investigate the entire array.
      updateFormValidity(item);
    }

    const ref: UntypedFormArray = this.theForm.get('Interviews') as UntypedFormArray;
    this.interviewsGridLength = ref.length;
    if (this.isInterviewsTabBtnClicked && this.interviewsGridLength === this.intialNumofRows) {
      this.isInterviewsTabBtnClicked = false;
      this.viewMoreLessInterviewsBtnClicked.emit(this.isInterviewsTabBtnClicked);
    }
    this.intialNumofRows = this.getResizeInitialRows(
      this.isInterviewsDependentFieldExpanded,
      this.defaultInitialNumofRows,
      this.interviewsGridLength
    );
    let refmsg = '';
    for (let i = 0; i < ref.length; i++) {
      // process one row at a time; exit after a single invalid item if dates, if other then build invalid characters.
      if (this.hasError(ref.controls[i].get('DateOfInterview'))) {
        refmsg = this.validationError(ref.controls[i].get('DateOfInterview'), 'Date') as string;
        break;
      }

      if (ref.controls[i].get('TimeOfInterview').hasError('invalidTime')) {
        refmsg = 'Invalid Time.';
        break;
      }

      const key = 'invalidCacheCharacters';
      if (ref.controls[i].get('PersonInterviewed').hasError('invalidCacheCharacters')) {
        refmsg = 'Person Interviewed cannot contain ' + ref.controls[i].get('PersonInterviewed').errors[key];
        break;
      }

      if (this.submittedInvalid && ref.controls[i].get('PersonInterviewed').hasError('conditionallyRequired')) {
        refmsg = 'Person Interviewed is required when the row has data';
        break;
      }
    }
    this.interviewErrorMessage = refmsg;
    if (item) {
      this.fillLastItem(item, itemTemplate);
    }
  }

  /** Sets the validation error text for the Date field if there is an error
   * @return boolean Return Value indicates whether or not there is an error.
   */
  DateValidationError(item): boolean {
    if (item.get('DateOfInterview').hasError('dateSyntax')) {
      this.DateError = 'Invalid Date';
      return true;
    } else {
      this.DateError = '';
      return false;
    }
  }

  /** Determine whether the Person Interviewed Field is required
   * @param index for current row
   * @returns flag indicating that Person Interviewed is required
   */
  PersonRequired(item): boolean {
    let isRequired = false;
    const ref: UntypedFormArray = this.theForm.get('Interviews') as UntypedFormArray;
    if (this.isNonEmpty(ref.controls[item].get('PersonInterviewed'), false)) {
      isRequired = true;
    }
    if (this.isNonEmpty(ref.controls[item].get('DateOfInterview'), false)) {
      isRequired = true;
    }
    if (this.isNonEmpty(ref.controls[item].get('TimeOfInterview'), false)) {
      isRequired = true;
    }
    if (this.isNonEmpty(ref.controls[item].get('LocationOfInterview'), true)) {
      isRequired = true;
    }
    return isRequired;
  }

  /** Determine whether a control has a non-empty value */
  isNonEmpty(control, checkOID: boolean): boolean {
    let ok = false;
    if (control) {
      if (checkOID) {
        if (control.value.OID > 0) {
          ok = true;
        }
      } else {
        if (control.value !== '') {
          ok = true;
        }
      }
    }
    return ok;
  }

  /**
   * showFileNumber - returns the number of files attached and also does an error check to update validation message
   * @param item Control used for file count
   */
  showFileNumberAndErrorCheck(item: AbstractControl) {
    this.errorCheck();
    const fileNumber = this.CountFiles(item);
    return fileNumber >= 10 ? '9+' : fileNumber;
  }
  /** interviews tab view more less toggle button */
  public toggleViewMoreLessButton(): void {
    this.isInterviewsTabBtnClicked = !this.isInterviewsTabBtnClicked;
    this.viewMoreLessInterviewsBtnClicked.emit(this.isInterviewsTabBtnClicked);
  }
  /** Toggle Expand/Collapse Button */
  public toggleExpandCollapseBtn(): void {
    this.isInterviewsDependentFieldExpanded = !this.isInterviewsDependentFieldExpanded;
    this.interviewsDependentFieldClicked.emit(this.isInterviewsDependentFieldExpanded);
    this.intialNumofRows = this.getResizeInitialRows(
      this.isInterviewsDependentFieldExpanded,
      this.defaultInitialNumofRows,
      this.interviewsGridLength
    );
  }
  /** get the Interview Notes Field Data */
  public getInterviewNotesFieldData(): string {
    const fa = this.getControls(this.theForm, 'Interviews');
    const currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
    return currentFormGroup.get('InterviewNotes').value as string;
  }

  public addRow(gridIndex: number, item: UntypedFormGroup): void {
    this.currentRow = gridIndex;
    const interviewTemplate = {
      DateOfInterview: ['', [this.customValidators.dateSyntaxValidator()]],
      TimeOfInterview: ['', this.customValidators.validateTime()],
      PersonInterviewed: [
        '',
        [this.customValidators.noInvalidCacheCharacters(), this.customValidators.conditionallyRequired()],
      ],
      LocationOfInterview: { OID: 0, Name: '', Code: '' },
      InterviewNotes: [{ value: '', disabled: true }, [this.customValidators.noInvalidCacheCharacters()]],
      Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
    };

    this.insertItem(gridIndex, item, interviewTemplate);
  }

  public gridPasteItem(
    index: number,
    item: AbstractControl,
    itemName: string,
    itemTemplate: PatientRelationsInterviews,
    gridName: string
  ): void {
    this.gridPasteItemRow(index, item, itemName, itemTemplate, gridName);
  }
}
