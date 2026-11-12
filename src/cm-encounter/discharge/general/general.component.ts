import {
  AfterViewInit,
  Component,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  ChangeDetectionStrategy
} from '@angular/core';
import { UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import moment from 'moment';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictLookupResults } from 'projects/cm-midas-api';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { hasValue } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { TypeaheadService } from 'src/cm-services/core/typeahead.service';
import { EncounterModel } from '../../classes/encounter-model';
import { GeneralTestIds } from './general.testids';
/** component declaration for discharge general */
@Component({
  standalone: false,
  selector: 'cm-encounter-discharge-general',
  templateUrl: './general.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./general.component.scss'],
})

/** class definition for the General Component which contains all functionality for the General tab on the Discharge Event Form */
export class DischargeGeneralComponent
  extends MidasTabComponent<EncounterModel>
  implements OnDestroy, OnInit, OnChanges, AfterViewInit
{
  readonly testIds: Readonly<Record<string, string>> = GeneralTestIds;


  @HostListener('wheel')
  onWheel() {
    this.typeAh.updateTypeAheadPosition(0);
  }

  @HostListener('touchend')
  onTouchEnd() {
    this.typeAh.updateTypeAheadPosition(0);
  }

  @HostListener('window:orientationchange')
  onOrientationChange() {
    this.typeAh.updateTypeAheadPosition(0);
  }
  /** presentOnAdmission dictionary array. */
  @Input() presentOnAdmission: DictLookupAndLookupResults;
  /** status dictionary array. */
  @Input() status: DictLookupAndLookupResults;
  /** APC dictionary array. */
  @Input() APC: DictLookupResults;
  /** diagnosis template */
  @Input() diagnosesTemplate = {};
  /** isGeneralTabBtnClicked button clicked or not */
  @Input() isGeneralTabBtnClicked: boolean;
  /** get the view more or less button status */
  @Output() viewMoreLessDiagnosesBtnClicked = new EventEmitter<Boolean>();

  /** display view more button for diagnoses grid using Length */
  public diagnosesGridLength: number;
  /** hasValue component function: allow imported function to run from HTML Template. */
  hasValue = hasValue;
  /** Empty dict entry of encounter component */
  emptyDictEntry = { OID: 0, Code: '', Name: '' };
  /** active is a JSON object which determines if the facility is active or not */
  active = { facility: false };
  /** custom validators object for use in class */
  customValidators = new CMValidators();
  /** Diagnosis error message of discharge general component */
  diagnosisErrorMessage = '';
  /** APC template holds the template for new APC for the multi dictionary control */
  APCTemplate = { APC: [''], APCName: '' };
  /** Default number of rows for grid */
  public intialNumofRows = 3;
  /** Check if device is smaller than 1024px */
  public isSmallerDeviceWidth = false;

  /** Construct Current Instance
   * @param modalService - BSModalService is the service that manages modal pop-ups
   * @param fb - FormBuilder is the instance used to manage Reactive Forms
   * @param utils - Utilities class is used for utility functions
   */
  constructor(
    protected modalService: BsModalService,
    protected uiControlComponentService: UIControlComponentService,
    private typeAh: TypeaheadService
  ) {
    super(modalService, uiControlComponentService);
  }

  /** cleanup on destroying the component - currently unsubscribes to form changes */
  ngOnDestroy() {
    super.ngOnDestroy();
  }

  /** ngOnInit method for General tab */
  ngOnInit() {
    this.onResize();
    this.subSink.sink = this.typeAh.typeAheadPosition().subscribe();
  }

  /** subscribing to the add or delete items subject to set the length of the grid */
  ngAfterViewInit() {
    this.subSink.sink = this.getAddOrDeleteItems().subscribe(() => this.setDiagnosesBtnClicked());
  }

  /** Used to detect invalid form submission
   * @param changes - SimpleChanges Reactive Form Changes
   */
  ngOnChanges(changes: SimpleChanges) {
    if (changes.isLoading?.previousValue === true && changes.isLoading.currentValue === false) {
      setTimeout(() => {
        if (this.theForm && this.theForm.get('Diagnoses')) {
          const fa = this.getControls(this.theForm, 'Diagnoses');
          const item = fa[0] as UntypedFormGroup;
          this.errorCheck(item, this.diagnosesTemplate);
        }
      }, 10);
    }
    if (changes && changes.submittedInvalid) {
      const fa = this.getControls(this.theForm, 'Diagnoses');
      const item = fa[0] as UntypedFormGroup;
      this.errorCheck(item, this.diagnosesTemplate);
    }
    if (changes && changes.APC) {
      this.multiDictChanged(this.theForm, this.APC, 'APC', 'APC');
    }
  }

  /** error Check for Diagnosis Data */
  errorCheck(item: UntypedFormGroup, itemTemplate) {
    if (item.get('Dx') && item.get('Dx').value && item.get('Dx').value.OID === 0) {
      item.get('DxPrincipal').setValue('');
    }
    item.updateValueAndValidity();
    item.get('Dx').updateValueAndValidity();
    // This needs to change to investigate the entire array.
    const ref: UntypedFormArray = this.theForm.get('Diagnoses') as UntypedFormArray;
    this.diagnosesGridLength = ref.length;
    let refmsg = '';
    for (let i = 0; i < ref.length; i++) {
      // process one row at a time; exit after a single invalid item if dates, if other then build invalid characters.
      if (ref.controls[i].get('Dx').hasError('conditionallyRequired') && this.submittedInvalid) {
        refmsg = 'Diagnosis is required when the row has data';
        break;
      }

      const dateOfOnset = ref.controls[i].get('DateOfOnset');
      if (this.hasError(dateOfOnset)) {
        refmsg = this.validationError(dateOfOnset, 'Date') as string;
        break;
      }
    }
    this.diagnosisErrorMessage = refmsg;
    this.fillLastItem(item, itemTemplate);
  }

  /**
   * Determines whether date change on
   * @returns nothing to act as a break if invalid date
   */
  onDateChange() {
    if (
      !this.theForm.get('StartDate').valid ||
      !this.theForm.get('EndDate').valid ||
      this.theForm.get('EndDate').value === ''
    ) {
      this.theForm.controls.LOS.setValue('');
      return;
    }
    const los = this.utils.calculateDays(this.theForm.get('StartDate').value, this.theForm.get('EndDate').value);
    this.theForm.controls.LOS.setValue(los);
  }

  /** GetContextDate returns the context date for a DRG
   * @return Date of Encounter end or current date in MM/DD/YYYY format
   */
  getContextDate() {
    return this.theForm.get('EndDate').value
      ? (this.theForm.get('EndDate').value as string)
      : moment().format('MM/DD/YYYY');
  }

  /** getPayer returns the payer for a DRG
   * @return 0 or PrincipalPayer
   */
  getPayer() {
    return this.theForm.get('PrincipalPayer').value ? (this.theForm.get('PrincipalPayer').value.OID as number) : 0;
  }

  /** setting Diagnoses grid length for view more less button */
  public setDiagnosesBtnClicked(): void {
    const ref: UntypedFormArray = this.theForm.get('Diagnoses') as UntypedFormArray;
    this.diagnosesGridLength = ref.length;
    if (this.isGeneralTabBtnClicked && this.diagnosesGridLength === this.intialNumofRows) {
      this.isGeneralTabBtnClicked = false;
      this.viewMoreLessDiagnosesBtnClicked.emit(this.isGeneralTabBtnClicked);
    }
  }

  /** view more or less button toggle */
  public toggleDiagnosesBtnClicked(): void {
    this.isGeneralTabBtnClicked = !this.isGeneralTabBtnClicked;
    this.viewMoreLessDiagnosesBtnClicked.emit(this.isGeneralTabBtnClicked);
  }

  public clearErrorMsg(): void {
    if (this.theForm?.get('Diagnoses')?.valid) {
      this.diagnosisErrorMessage = '';
    }
  }

  /** Detect window width of browser */
  @HostListener('window:resize')
  onResize() {
    const deviceWidth = window.innerWidth;
    if (deviceWidth >= 768 && deviceWidth < 1024) {
      this.isSmallerDeviceWidth = true;
    } else {
      this.isSmallerDeviceWidth = false;
    }
  }
}
