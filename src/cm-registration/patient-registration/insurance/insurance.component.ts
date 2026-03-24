/* eslint-disable no-undef */
import {
  Component,
  OnInit,
  Input,
  OnDestroy,
  ChangeDetectorRef,
  ChangeDetectionStrategy,
  SimpleChanges,
  OnChanges,
  EventEmitter,
  Output,
} from '@angular/core';
import { UntypedFormGroup, UntypedFormControl, UntypedFormArray, AbstractControl } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { hasValue, Utilities, trackByFn } from 'src/cm-core/classes/utilities';
import { Subscription } from 'rxjs';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { DetailMessageComponent } from 'src/cm-core/modal/detailmessage/detailmessage.component';
import { PatientService } from 'src/cm-services/public-api';
import { DictTerm } from 'projects/cm-midas-api';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { PatReg } from 'src/cm-model/public-api';

/** Component declarator for the Registration Insurance component */
@Component({
  standalone: false,
  selector: 'cm-rg-insurance',
  templateUrl: './insurance.component.html',
  styleUrls: ['./insurance.component.scss'],
  changeDetection: ChangeDetectionStrategy.Default,
})
/** Export class for the Registration Insurance component */
export class RGInsuranceComponent extends MidasTabComponent<PatReg> implements OnInit, OnChanges, OnDestroy {
  /** relationship data object to be used in the dictionary controls */
  @Input() relationship: DictLookupAndLookupResults;
  /** insPayer data object to be used in the dictionary controls */
  @Input() insPayer: DictLookupAndLookupResults;
  /** insStatus data object to be used in the dictionary controls */
  @Input() insStatus: DictLookupAndLookupResults;
  /** insGroupId data object to be used in the dictionary controls */
  @Input() insGroupId: DictLookupAndLookupResults;
  /** insReimbType data object to be used in the dictionary controls */
  @Input() insReimbType: DictLookupAndLookupResults;
  /** insCoverageOpt data object to be used in the dictionary controls */
  @Input() insCoverageOpt: DictLookupAndLookupResults;
  /** Used to View more/less button toggle */
  @Input() isInsuranceTabBtnClicked: boolean;
  /** Used to store isOutcomesTabBtnClicked status */
  @Output() toggleViewMoreLessBtn = new EventEmitter<Boolean>();
  /** Toggle Expand/Collapse dependent fields */
  @Input() isInsuranceDependentGridExpanded: boolean;
  /** Maintain the status of expand/collapse dependent fields */
  @Output() insuranceDependentGridClicked = new EventEmitter<boolean>();
  /** custom validators object for use in class */
  customValidators = new CMValidators();
  /** object containing modal panel */
  bsModalRef: BsModalRef;
  /** Error message for invalid Payer data */
  payerErrorMessage = '';
  /** Used to update the length of the patient event types */
  public insuranceGridLength: number;
  /** Default number of rows for grid */
  public intialNumofRows = 2;
  /** Default number of rows for grid */
  public defaultInitialNumofRows = 2;

  /** Payer template of rgPayer component */
  payerTemplate = {
    CoverageOption: { OID: 0, Name: '', Code: '' },
    DateEffective: [
      '',
      [
        this.customValidators.notAfterOtherDateValidator('DateOfTermination'),
        this.customValidators.dateSyntaxValidator(),
      ],
    ],
    DateOfTermination: [
      '',
      [this.customValidators.notBeforeOtherDateValidator('DateEffective'), this.customValidators.dateSyntaxValidator()],
    ],
    GroupID: { OID: 0, Name: '', Code: '' },
    Payer: [{ OID: 0, Name: '', Code: '' }, this.customValidators.conditionallyRequired()],
    PolicyNumber: ['', this.customValidators.noInvalidCacheCharacters()],
    ReimbursementType: { OID: 0, Name: '', Code: '' },
    RelationshipOfSubscriber: { OID: 0, Name: '', Code: '' },
    Status: [{ OID: 0, Name: '', Code: '' }, this.customValidators.conditionallyRequired()],
    Subscriber: ['', this.customValidators.noInvalidCacheCharacters()],
    SubscribersSSN: ['', this.customValidators.ssnValidator()],
    HiddenSSN: ['', this.customValidators.noInvalidCacheCharacters()],
  };

  /** form group variable which points to the currently selected form group (Payer form object) */
  currentFormGroup: UntypedFormGroup = null;
  /** hasValue component function: allow imported function to run from HTML Template. */
  hasValue = hasValue;

  trackByFn = trackByFn;
  /** subscription for changes to any Payer, used to manage enabled and disabled state for form fields in the dependent grid */
  changesSub: Subscription;
  /** Invalid SSN check */
  invalidSSN = false;
  /** filtered items include all dictionary items that are in the ColumnsToAdd list. */
  filteredItems: DictTerm[] = [];

  /** Construct Current Instance
   * @param utils - common / shared utility functions
   * @param modalService is the service that manages modal pop-ups
   * @param cdRef - ChangeDetectorRef, provides change detection functionality
   */

  constructor(
    public utils: Utilities,
    protected modalService: BsModalService,
    protected patientService: PatientService,
    private cdRef: ChangeDetectorRef
  ) {
    super(modalService);
  }

  /** Initialization routine for the Payer tab class */
  ngOnInit() {
    this.setCurrentRow(0);
    this.updateFilteredList();
    // this.onPayerChanges();
  }

  /**
   * on changes
   * @param changes changes detection
   */
  ngOnChanges(changes: SimpleChanges) {
    if (changes?.isInquiry) {
      this.manageDisabledDGridControls();
    }
    if (changes?.submittedInvalid && this.currentFormGroup) {
      this.errorCheck(this.currentFormGroup, this.payerTemplate);
    }
    if (changes?.isLoading?.previousValue === true && changes.isLoading.currentValue === false) {
      this.manageDisabledDGridControls();
    }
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

  /** on Payer changed runs a subscription event which subscribes to changes in the Payer form Array */
  onPayerChanges(): void {
    this.changesSub = this.theForm.get('Payer').valueChanges.subscribe(() => {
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

      this.disableControl(this.currentFormGroup.get('ReimbursementType') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('CoverageOption') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('PolicyNumber') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('Subscriber') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('SubscribersSSN') as UntypedFormControl, dgridActive);
      this.disableControl(this.currentFormGroup.get('RelationshipOfSubscriber') as UntypedFormControl, dgridActive);
    }
  }

  /** gets the row detail label which is dependant on the values of the relevant form fields in the selected row. */
  getRowDetailLabel() {
    let rowlabel = '';

    const fa = this.getControls(this.theForm, 'Payer');
    const currentFormGroup = fa[this.currentRow] as UntypedFormGroup;

    if (currentFormGroup) {
      const thedept = currentFormGroup.get('Payer');
      if (thedept?.value?.Name) {
        if (rowlabel !== '') {
          rowlabel = rowlabel + ' ';
        }
        rowlabel = rowlabel + thedept.value.Name;
      }
      if (rowlabel === '') {
        rowlabel = 'Details for ...';
      } else {
        rowlabel = 'Details for ' + rowlabel;
      }
    }
    return rowlabel;
  }

  /** sets the current row for the Payer grid
   * @param index current row index
   */
  setCurrentRow(index) {
    this.currentRow = index;
    const fa = this.getControls(this.theForm, 'Payer');
    this.currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
    this.manageDisabledDGridControls();
  }

  /**
   * error Check for PatientID Data
   * @param item form group item
   * @param itemTemplate form template
   */
  /** It checks for form detection */
  public errorCheck(item: UntypedFormGroup, itemTemplate): void {
    item.updateValueAndValidity();
    item.get('Payer').updateValueAndValidity();
    item.get('Status').updateValueAndValidity();
    this.manageDisabledDGridControls();
    // This needs to change to investigate the entire array.
    const ref: UntypedFormArray = this.theForm.get('Payer') as UntypedFormArray;
    let refmsg = '';

    for (let i = 0; i < ref.length; i++) {
      // process one row at a time; exit after a single invalid item if dates, if other then build invalid characters.
      if (this.submittedInvalid) {
        if (ref.controls[i].get('Payer').hasError('conditionallyRequired')) {
          refmsg = 'Payer is required when the row has data.';
          break;
        }
        if (ref.controls[i].get('Status').hasError('conditionallyRequired')) {
          refmsg = 'Status is required when the row has data.';
          break;
        }
        if (ref.hasError('conditionalGridFieldValueRequired')) {
          refmsg = 'Select a Principal Payer.';
          break;
        }
      }
      if (ref.hasError('noGridFieldValueDuplicate') && ref.getError('value') === 'PRINCIPAL') {
        refmsg = 'Only one principal payer permitted.';
        break;
      }
      if (ref.hasError('noGridFieldValueDuplicate') && ref.getError('value') === 'SECONDARY') {
        refmsg = 'Only one secondary payer permitted.';
        break;
      }
      if (ref.controls[i].get('DateOfTermination').hasError('dateBeforeEvent')) {
        refmsg = 'Termination Date must be after Effective Date.';
        break;
      }

      const dateEffective = ref.controls[i].get('DateEffective');
      const dateOfTermination = ref.controls[i].get('DateOfTermination');

      if (this.hasError(dateEffective)) {
        refmsg = this.validationError(dateEffective, 'Effective Date') as string;
        break;
      }

      if (this.hasError(dateOfTermination)) {
        refmsg = this.validationError(dateOfTermination, 'Effective Date') as string;
        break;
      }
    }
    this.payerErrorMessage = refmsg;
    this.fillLastItem(item, itemTemplate);
  }

  /** setting inurance gridlength for viewmore and viewless */
  public setInsuranceTabGridLength(): void {
    const ref: UntypedFormArray = this.theForm.get('Payer') as UntypedFormArray;
    this.insuranceGridLength = ref.length;
    if (this.isInsuranceTabBtnClicked && this.insuranceGridLength === this.intialNumofRows) {
      this.isInsuranceTabBtnClicked = false;
      this.toggleViewMoreLessBtn.emit(this.isInsuranceTabBtnClicked);
    }
    this.intialNumofRows = this.getResizeInitialRows(
      this.isInsuranceDependentGridExpanded,
      this.defaultInitialNumofRows,
      this.insuranceGridLength
    );
  }

  /**
   * Checks for valid date
   * @param item form group for current row
   */
  checkForValidDate(item: UntypedFormGroup) {
    item.get('DateOfTermination').updateValueAndValidity();
    item.get('DateEffective').updateValueAndValidity();
    this.errorCheck(item, this.payerTemplate);
  }

  /** checks if ssn is valid */
  checkForValidSSN() {
    const ref: UntypedFormArray = this.theForm.get('Payer') as UntypedFormArray;
    this.invalidSSN = ref.controls[this.currentRow].get('SubscribersSSN').invalid;
  }

  /** Open payerinfo modal
   * @param control is the control which holds the payer
   */
  ShowPayerInfo(control: AbstractControl) {
    const modalOptions = Utilities.getModalOptions<DetailMessageComponent>(
      {
        dictionaryEntry: control.value,
        purpose: 'Payer',
        patientOID: this.patientService.getPatient().Info.PatientOID,
      },
      'payer-info'
    );
    this.bsModalRef = this.modalService.show(DetailMessageComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.bsModalRef.content.formclosed) {
        finishedSubscriber.unsubscribe();
      }
    });
  }

  /** Updates filtered list */
  public updateFilteredList(): void {
    this.filteredItems = [];
    const ref: UntypedFormArray = this.theForm.get('Payer') as UntypedFormArray;
    if (ref?.length > 0) {
      for (let i = 0; i < ref.length; i++) {
        const currentFormGroup = ref.controls[i] as UntypedFormGroup;
        const status = currentFormGroup.get('Status');
        if (
          this.hasValue(currentFormGroup) &&
          status?.value?.Name &&
          (status?.value?.Name?.toLowerCase() === 'principal' || status?.value?.Name?.toLowerCase() === 'secondary')
        ) {
          this.filteredItems.push(status.value);
        }
      }
    }
  }
  /** View more or less button toggle */
  public toggleViewMoreLessButton(): void {
    this.isInsuranceTabBtnClicked = !this.isInsuranceTabBtnClicked;
    this.toggleViewMoreLessBtn.emit(this.isInsuranceTabBtnClicked);
  }
  /** Toggle Expand/Collapse Button */
  public toggleExpandCollapseBtn(): void {
    this.isInsuranceDependentGridExpanded = !this.isInsuranceDependentGridExpanded;
    this.insuranceDependentGridClicked.emit(this.isInsuranceDependentGridExpanded);
    this.intialNumofRows = this.getResizeInitialRows(
      this.isInsuranceDependentGridExpanded,
      this.defaultInitialNumofRows,
      this.insuranceGridLength
    );
  }
  /** Get the Reimbursement Type field Data */
  public getReimbursementFieldData(): string {
    return this.currentFormGroup.get('ReimbursementType')?.value?.Name as string;
  }
}
