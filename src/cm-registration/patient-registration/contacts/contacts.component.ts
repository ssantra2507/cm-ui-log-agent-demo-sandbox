import {
  Component,
  OnInit,
  Input,
  OnDestroy,
  ChangeDetectorRef,
  ChangeDetectionStrategy,
  SimpleChanges,
  OnChanges,
  AfterViewInit,
  Output,
  EventEmitter,
} from '@angular/core';
import { UntypedFormGroup, UntypedFormArray, UntypedFormControl } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { hasValue, Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { PatReg } from 'src/cm-model/public-api';

/** Component declarator for the Registration Contacts component */
@Component({
  standalone: false,
  selector: 'cm-rg-contacts',
  templateUrl: './contacts.component.html',
  styleUrls: ['./contacts.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
})
/** Export class for the Registration Contacts component */
export class RGContactsComponent
  extends MidasTabComponent<PatReg>
  implements OnInit, AfterViewInit, OnChanges, OnDestroy
{
  /** relationship data object to be used in the dictionary controls */
  @Input() relationship: DictLookupAndLookupResults;
  /** state data object to be used in the dictionary controls */
  @Input() state: DictLookupAndLookupResults;
  /** contactType data object to be used in the dictionary controls */
  @Input() contactType: DictLookupAndLookupResults;
  /** isProvidersTabBtnClicked button clicked or not */
  @Input() isContactsTabBtnClicked: boolean;
  /** get the view more or less button status */
  @Output() viewMoreLessContactsBtnClicked = new EventEmitter<Boolean>();
  /** toggle Expand/Collapse dependent fields */
  @Input() isContactDependentGridExpanded: boolean;
  /** emit the status of expand/collapse dependent fields */
  @Output() contactsDependentGridClicked = new EventEmitter<boolean>();
  public contactGridLength: number;
  /** custom validators object for use in class */
  customValidators = new CMValidators();
  /** Error message for invalid contacts data */
  contactsErrorMessage = '';
  /** Default number of rows for grid */
  public intialNumofRows = 2;
  /** Default number of rows for grid */
  public defaultInitialNumofRows = 2;

  /** Contacts template of rgcontacts component */
  contactsTemplate = {
    ContactAddress1: ['', this.customValidators.noInvalidCacheCharacters()],
    ContactAddress2: ['', this.customValidators.noInvalidCacheCharacters()],
    ContactCity: ['', this.customValidators.noInvalidCacheCharacters()],
    ContactHomePhoneNumber: ['', this.customValidators.noInvalidCacheCharacters()],
    ContactName: [
      '',
      [this.customValidators.conditionallyRequired(), this.customValidators.noInvalidCacheCharacters()],
    ],
    ContactState: { OID: 0, Name: '', Code: '' },
    ContactType: { OID: 0, Name: '', Code: '' },
    ContactWorkPhoneNumber: ['', this.customValidators.noInvalidCacheCharacters()],
    ContactZIP: ['', [this.customValidators.zipCodeValidator(), this.customValidators.noInvalidCacheCharacters()]],
    Relationship: { OID: 0, Name: '', Code: '' },
  };

  /** form group variable which points to the currently selected form group (Contacts form object) */
  currentFormGroup: UntypedFormGroup = null;
  /** hasValue component function: allow imported function to run from HTML Template. */
  hasValue = hasValue;
  /** utils set of shared, commonly used functions */
  utils = new Utilities();
  /** Invalid Email check */
  invalidEmail = false;
  /** Invalid Zipcode check */
  invalidZip = false;

  /** Construct Current Instance
   * @param modalService is the service that manages modal pop-ups
   * @param cdRef - ChangeDetectorRef, provides change detection functionality
   */
  constructor(protected modalService: BsModalService, private cdRef: ChangeDetectorRef) {
    super(modalService);
  }

  /** Initialization routine for the Contacts tab class */
  ngOnInit() {
    this.setCurrentRow(0);
    this.onContactsChanges();
  }

  /** Using the ChangeDetectorRef with ChangeDetectionStrategy in order to keep track of form width to solve an IE11 issue from US:273835 - JV 3/13/20
   * this also fixes the grid first row not selectable after second row selected errors
   */
  /** subscribing to the add or delete items subject to set the length of the grid */
  ngAfterViewInit() {
    this.cdRef.detectChanges();
    this.subSink.sink = this.getAddOrDeleteItems().subscribe(() => this.setContactsTabGridLength());
  }

  /** cleanup on destroying the component - currently unsubscribes to form changes */
  ngOnDestroy() {
    super.ngOnDestroy();
  }

  /**
   * on changes
   * @param changes changes detection
   */
  ngOnChanges(changes: SimpleChanges) {
    if (changes?.isInquiry) {
      this.manageDisabledDGridControls();
    }
  }

  /** on Contacts changed runs a subscription event which subscribes to changes in the Contacts form Array */
  onContactsChanges(): void {
    this.subSink.sink = this.theForm.get('Contacts').valueChanges.subscribe(() => {
      // set disabled items.
      this.manageDisabledDGridControls();
    });
  }

  /** manages the dependent grid disabled state.  When a field value changes in the current form group, we check if the
   * entire group as a whole has a value and if not then we disable the dependent grid.
   */
  manageDisabledDGridControls() {
    if (this.currentFormGroup) {
      const dgridActive: boolean = this.hasValue(this.currentFormGroup) && !this.isInquiry;

      this.disableControl(this.currentFormGroup.get('ContactAddress1') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('ContactAddress2') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('ContactCity') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('ContactState') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('ContactZIP') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('ContactType') as UntypedFormControl, dgridActive);
    }
  }

  /** gets the row detail label which is dependant on the values of the relevant form fields in the selected row. */
  getRowDetailLabel() {
    let rowlabel = '';

    const fa = this.getControls(this.theForm, 'Contacts');
    const currentFormGroup = fa[this.currentRow] as UntypedFormGroup;

    if (currentFormGroup) {
      const thedept = currentFormGroup.get('ContactName');
      if (thedept) {
        if (thedept.value) {
          if (rowlabel !== '') {
            rowlabel = rowlabel + ' ';
          }
          rowlabel = rowlabel + thedept.value;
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

  /** sets the current row for the Contacts grid */
  setCurrentRow(index) {
    this.currentRow = index;
    const fa = this.getControls(this.theForm, 'Contacts');
    this.currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
    this.manageDisabledDGridControls();
  }

  /** error Check for PatientID Data */
  errorCheck(item: UntypedFormGroup, itemTemplate) {
    item.updateValueAndValidity();
    item.get('ContactName').updateValueAndValidity();
    item.get('ContactHomePhoneNumber').updateValueAndValidity();
    item.get('ContactWorkPhoneNumber').updateValueAndValidity();

    this.manageDisabledDGridControls();
    // This needs to change to investigate the entire array.
    const ref: UntypedFormArray = this.theForm.get('Contacts') as UntypedFormArray;
    this.contactGridLength = ref.length;
    let refmsg = '';
    const invalidCacheCharacters = 'invalidCacheCharacters';
    for (let i = 0; i < ref.length; i++) {
      // process one row at a time; exit after a single invalid item if dates, if other then build invalid characters.
      if (ref.controls[i].get('ContactName').hasError('conditionallyRequired')) {
        refmsg = 'Name is required when the row has data.';
        break;
      }

      if (ref.controls[i].get('ContactName').hasError(invalidCacheCharacters)) {
        const errorMsg = ref.controls[i].get('ContactName').errors[invalidCacheCharacters];
        refmsg = `Cannot contain  ${errorMsg}`;
        break;
      }
      if (ref.controls[i].get('ContactHomePhoneNumber').hasError(invalidCacheCharacters)) {
        refmsg = `Cannot contain  ${ref.controls[i].get('ContactHomePhoneNumber').errors[invalidCacheCharacters]}`;
        break;
      }
      if (ref.controls[i].get('ContactWorkPhoneNumber').hasError('invalidCacheCharacters')) {
        refmsg = `Cannot contain  ${ref.controls[i].get('ContactWorkPhoneNumber').errors[invalidCacheCharacters]}`;
        break;
      }
    }
    this.contactsErrorMessage = refmsg;
    this.fillLastItem(item, itemTemplate);
  }

  /** checks if zip code is valid */
  checkForValidZip() {
    const ref: UntypedFormArray = this.theForm.get('Contacts') as UntypedFormArray;
    this.invalidZip = ref.controls[this.currentRow].get('ContactZIP').invalid;
  }

  /** setting contacts grid length for view more less button */
  public setContactsTabGridLength(): void {
    const ref: UntypedFormArray = this.theForm.get('Contacts') as UntypedFormArray;
    this.contactGridLength = ref.length;
    if (this.isContactsTabBtnClicked && this.contactGridLength === this.intialNumofRows) {
      this.isContactsTabBtnClicked = false;
      this.viewMoreLessContactsBtnClicked.emit(this.isContactsTabBtnClicked);
    }
    this.intialNumofRows = this.getResizeInitialRows(
      this.isContactDependentGridExpanded,
      this.defaultInitialNumofRows,
      this.contactGridLength
    );
  }

  /** view more or less button toggle */
  public toggleContactsBtnClicked(): void {
    this.isContactsTabBtnClicked = !this.isContactsTabBtnClicked;
    this.viewMoreLessContactsBtnClicked.emit(this.isContactsTabBtnClicked);
  }

  /** Toggle Expand/Collapse Button */
  public toggleExpandCollapseBtn(): void {
    this.isContactDependentGridExpanded = !this.isContactDependentGridExpanded;
    this.contactsDependentGridClicked.emit(this.isContactDependentGridExpanded);
    this.intialNumofRows = this.getResizeInitialRows(
      this.isContactDependentGridExpanded,
      this.defaultInitialNumofRows,
      this.contactGridLength
    );
  }

  /** get the address one Field Data */
  public getAddressOneFieldData(): string {
    const fa = this.getControls(this.theForm, 'Contacts');
    const currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
    return currentFormGroup.get('ContactAddress1').value as string;
  }
}
