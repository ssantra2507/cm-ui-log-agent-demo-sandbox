import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
} from '@angular/core';
import {
  AbstractControl,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
} from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DictTerm } from 'projects/cm-midas-api';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { hasValue, Utilities, isEmpty } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { EncounterModel } from 'src/cm-encounter/classes/encounter-model';
import { RulesService } from 'src/cm-services/core/rules.service';
import { PatientService } from 'src/cm-services/public-api';
import { EncounterComponent } from '../encounter.component';
import { GeneralTestIds } from './general.testids';
/** Encounter Id Validation Item Interface */
interface EncounterIdValidationItem {
  /** PatientIDNumber */
  PatientIDNumber: string;
  /** PatientIDType */
  PatientIDType: { OID: number };
  /** Valid */
  Valid: string;
}

/**Grid name Enum - contains list of grid name */
enum GridNameEnum {
  EncounterIDNumbersGrid = 'EncounterIDNumbersGrid',
  ProvidersGrid = 'ProvidersGrid',
}

/** component declaration for encounter general */
@Component({
  standalone: false,
  selector: 'cm-encounter-encounter-general',
  templateUrl: './general.component.html',
  styleUrls: ['./general.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})

/** class definition for the General Component which contains all functionality for the General tab on the Encounter Event Form */
export class EncounterGeneralComponent
  extends MidasTabComponent<EncounterModel>
  implements OnDestroy, OnInit, AfterViewInit, OnChanges
{
  readonly testIds: Readonly<Record<string, string>> = GeneralTestIds;


  /** Used to determine inpatient mode. */
  @Input() isInpatient: boolean;
  /** encounteridtypes dictionary data */
  @Input() encounteridtypes: DictLookupAndLookupResults;
  /** providertypes dictionary data */
  @Input() providertypes: DictLookupAndLookupResults;
  /** encounterTypeCached is the cached Encounter Type used to determine display properties on the form. */
  @Input() encounterTypeCached: object;
  /** AccountNumberMessage is the cached failure message for the account number. */
  @Input() accountNumberMessage: string;
  /** providerTypeSettings is the cached settings for Provider Types. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  @Input() ProviderTypeSettings: any;
  /** encounterOID is the encounter OID being edited */
  @Input() encounterOID: number;
  /** encounterIdValidation */
  @Input() encounterIdValidation: EncounterIdValidationItem[];
  /** Validate account number exist or not */
  @Output() validateEncounterAccountNumber = new EventEmitter<string>();
  /** isProvidersTabBtnClicked button clicked or not */
  @Input() isProvidersTabBtnClicked: boolean;
  /** get the view more or less button status */
  @Output() viewMoreLessProvidersBtnClicked = new EventEmitter<Boolean>();
  /** variable for length of provider grid */
  public providersGridLength: number;
  /** Input variable for goggle button lable and styling */
  @Input() isGeneralTabBtnClicked: boolean;
  /** Output variable for maintaining view moreview lessbutton state */
  @Output() viewMoreLessBtnClicked = new EventEmitter<Boolean>();
  /** Payer Modal Reference */
  payermodal: BsModalRef;
  /** custom validators object for use in class */
  customValidators = new CMValidators();
  /** Error message for invalid referral data */
  encounterIdErrorMessage = '';
  /** active is a JSON object which determines if the facility is active or not */
  active = { facility: false };
  /** Default no of rows for Grid */
  public intialNumofRows = 4;
  /** parameterTemplate is the empty object type for the risk Parameter dictionary - required on all multiple dictionary searches */
  parameterTemplate = { Parameter: [''], ParameterName: '' };

  /** encounterIDNumbersTemplate - A JSON object to act as a template for adding blank rows to the FormArray for encounter ID Numbers */
  encounterIDNumbersTemplate = {
    EncounterIDNumber: ['', [this.customValidators.noInvalidCacheCharacters()]],
    EncounterIDType: [this.emptyDictEntry, this.customValidators.conditionallyRequired()],
  };

  /** providersTemplate - A JSON object to act as a template for adding blank rows to the FormArray for providers */
  providersTemplate = {
    Provider: [this.emptyDictEntry, this.customValidators.conditionallyRequired()],
    ProviderType: [this.emptyDictEntry, [this.customValidators.conditionallyRequired(), this.duplicateProviderType()]],
  };

  /** Grid Name List - contains list of grid name used as key to identify each grid */
  gridNameList = GridNameEnum;

  /** variable for length of encounterIdNumbers Grid */
  public encounterIdNumGridLength: number;

  /** Construct Current Instance
   * @param modalService BsModalService is the service that manages modal pop-ups
   * @param patientService patientService is the service that allows the tab to determine what patient is in context
   * @param fb FormBuilder is the tool used to build reactive forms
   */
  changeFacilityFlag: boolean = false;
  constructor(
    protected modalService: BsModalService,
    protected patientService: PatientService,
    protected rulesService: RulesService,
    private fb: UntypedFormBuilder,
    private encounterContoler: EncounterComponent,
    protected cd: ChangeDetectorRef
  ) {
    super(modalService);
  }

  /** cleanup on destroying the component - currently unsubscribes to form changes */
  ngOnDestroy() {}

  /** ngOn Init method for General tab */
  ngOnInit() {
    this.changeFacilityFlag = !this.changeFacilityFlag;
    super.ngOnDestroy();
  }

  /** subscribing to the add or delete items subject to set the length of the grid   */
  ngAfterViewInit() {
    // this.cd.detectChanges();
    this.setProvidersGridLength();
    this.subSink.sink = this.getAddOrDeleteItems()?.subscribe(() => this.setProvidersGridLength());
    this.changeFacilityFlag = !this.changeFacilityFlag;
  }

  /** Calculate the Elapsed Time between End Time and Start Time
   * @return Elapsed Time between StartTime and End Time as string
   */
  private calcElapsedTime(): string {
    try {
      if (this.theForm?.get('StartTime')?.value && this.theForm?.get('EndTime')?.value) {
        const ut = new Utilities();
        return ut?.elapsedTime(this.theForm?.get('StartTime')?.value, this.theForm?.get('EndTime')?.value, true);
      }
    } catch (err) {
      console.log(err);
    }
    return '';
  }

  /** updateProviders will force updates for validators to the providers fields when the alternate field is updated. */
  updateProviders() {
    this.updateFormValidity(this.theForm?.get('Providers'));
  }

  /** trigger errorCheck on value changes. */
  ngOnChanges() {}

  /** change the encounter types from being inside of individual array items to being in one array for the dictionary filter */
  encounterTypesToDictionaryFilter() {
    const ects: DictTerm[] = [];
    const fa: UntypedFormArray = this.theForm?.get('EncounterIDNumbers') as UntypedFormArray;
    for (let i = 0; i < fa?.controls?.length - 1; i++) {
      if (hasValue(fa?.controls[i]?.get('EncounterIDType'))) {
        ects.push(fa?.controls[i]?.get('EncounterIDType')?.value);
      }
    }
    return ects;
  }

  /** clear account number */
  clearAccountNumber() {
    if (!this.isLoading && !this.changeFacilityFlag) {
      this.theForm.get('AccountNo').setValue('');
      this.theForm.get('AccountNo').setErrors(null);
      this.encounterContoler.AccountNumberCached = null;
    }
  }

  /** duplicateProviderType checks for the providerTypeMultipleValidator boolean and returns it to the validation routines in Angular
   * @return AbstractControl (validator)
   */
  duplicateProviderType() {
    return (control: AbstractControl): { [key: string]: string } | null => {
      if (!this.theForm) {
        // console.log('PTI: not initialized');
        return null;
      }

      let fa: UntypedFormArray = null;
      if (this.theForm?.get('GeneralTab')) {
        fa = this.theForm?.get('GeneralTab')?.get('Providers') as UntypedFormArray;
      } else {
        fa = this.theForm?.get('Providers') as UntypedFormArray;
      }

      if (!control.value.OID) {
        // console.log('PTI: no value');
        fa.updateValueAndValidity();
        return null;
      }
      if (!this.ProviderTypeSettings[control.value.OID]) {
        // console.log('PTI: evaluating' + JSON.stringify(control.value));
        let cnt = 0;
        for (let i = 0; i < fa?.length; i++) {
          const cont: UntypedFormControl = fa.controls[i]?.get('ProviderType') as UntypedFormControl;
          if (cont.value.OID.toString() === control.value.OID.toString()) {
            cnt++;
          }
          if (cnt > 1) {
            break;
          }
        }
        if (cnt > 1) {
          // console.log('PTI: invalid OID' + control.value.OID);
          fa.updateValueAndValidity();
          return { invalid: 'Duplicate Provider Types not allowed.' };
        }
      }
      // console.log('PTI: pass');
      fa.updateValueAndValidity();
      return null;
    };
  }

  /** onStartDateChange Encounter Startdate event
   * should trigger follow up
   */
  onStartDateChange() {
    const followUp = this.theForm?.parent?.get('ProceduresDRGsTab')?.get('DateOfFollowUp');
    this.onDateChange(followUp);
    this.appVarDateTimeChange();
  }
  appVarDateTimeChange() {
    Utilities?.appVarUpdateDateTimeCombo(
      this.theForm.get('StartDate'),
      this.theForm.get('StartTime'),
      this.theForm.get('DateTimeStart')
    );
  }

  /** error Check for PatientID Data
   * @param item FormGroup - The actual formgroup to check for errors
   */
  errorCheck(item: UntypedFormGroup) {
    if (item.get('EncounterIDType').value && item?.get('EncounterIDType').value.Code === 'SSN') {
      item
        ?.get('EncounterIDNumber')
        ?.setValidators([this.customValidators?.noInvalidCacheCharacters(), this.customValidators?.ssnValidator]);
    } else {
      item?.get('EncounterIDNumber')?.setValidators([this.customValidators?.noInvalidCacheCharacters()]);
    }

    // This needs to change to investigate the entire array.
    const ref: UntypedFormArray = this.theForm?.get('EncounterIDNumbers') as UntypedFormArray;
    this.encounterIdNumGridLength = ref.length;
    if (this.isGeneralTabBtnClicked && this.encounterIdNumGridLength === this.intialNumofRows) {
      this.isGeneralTabBtnClicked = false;
      this.viewMoreLessBtnClicked?.emit(this.isGeneralTabBtnClicked);
    }
    let refmsg = '';
    for (let i = 0; i < ref?.length; i++) {
      // process one row at a time; exit after a single invalid item if dates, if other then build invalid characters.
      if (ref?.controls[i]?.get('EncounterIDType')?.hasError('conditionallyRequired')) {
        refmsg = 'Encounter ID Type is required when the row has data.';
        break;
      }
      const EncounterIDNumber = ref?.controls[i]?.get('EncounterIDNumber');
      if (EncounterIDNumber?.hasError('conditionallyRequired')) {
        refmsg = 'Encounter ID Number is required when the row has data.';
        console.log(refmsg);
        break;
      }
      if (EncounterIDNumber.hasError('invalidCacheCharacters')) {
        const invalidCacheCharacters = 'invalidCacheCharacters';
        refmsg = `Cannot contain  ${EncounterIDNumber.errors[invalidCacheCharacters]}`;
        break;
      }
      if (EncounterIDNumber.hasError('invalidSSN')) {
        refmsg = 'SSN must be valid. Please use the 123-45-6789 format.';
        break;
      }
      // process one row at a time; exit after a single invalid item if dates, if other then build invalid characters.
      if (ref?.controls[i]?.get('EncounterIDType').hasError('conditionallyRequired')) {
        refmsg = 'Encounter ID Type is required when the row has data.';
        break;
      }
    }
    this.encounterIdErrorMessage = refmsg;
  }

  /** Determine if there is an error message for a Patient ID Number in the encounterIdValidation array
   * @param item FormGroup - item of EncounterIDNumbers control
   * @return boolean - Whether or not the patient ID is valid
   */
  public isInvalidPatientID(item: UntypedFormGroup): boolean {
    if (this.encounterIdValidation?.length === 0) {
      return false;
    }
    const encounterIDNumber = item.get('EncounterIDNumber')?.value as string;
    const encounterIDType = item.get('EncounterIDType')?.value as DictTerm;

    return this.encounterIdValidation?.some(
      (o) =>
        o.PatientIDType?.OID === +encounterIDType?.OID && o.PatientIDNumber === encounterIDNumber && o.Valid?.length > 0
    );
  }

  /**
   * Determine if there exist an item in EncounterIDNumbers Array for the item of EncounterIdValidation
   * @param item - EncounterIdValidationItem : item of encounterIdValidation
   * @returns Boolean- Whether or not the encounterIdValidation item is valid against the item of EncounterIDNumbers
   */
  public hasEncounterIdValidationError(item: EncounterIdValidationItem): boolean {
    return this.theForm?.value?.EncounterIDNumbers?.some(
      (o) => o.EncounterIDNumber === item.PatientIDNumber && +o.EncounterIDType?.OID === item.PatientIDType?.OID
    ) as boolean;
  }

  /** setting providers grid length */
  public setProvidersGridLength(): void {
    const thePTypes: UntypedFormArray = this.theForm?.get('Providers') as UntypedFormArray;
    this.providersGridLength = thePTypes?.length;
    if (this.isProvidersTabBtnClicked && this.providersGridLength === this.intialNumofRows) {
      this.isProvidersTabBtnClicked = false;
      this.viewMoreLessProvidersBtnClicked?.emit(this.isProvidersTabBtnClicked);
    }
    this.cd.detectChanges();
  }

  /** view more or less button toggle */
  public toggleProvidersBtnClicked(): void {
    this.isProvidersTabBtnClicked = !this.isProvidersTabBtnClicked;
    this.viewMoreLessProvidersBtnClicked?.emit(this.isProvidersTabBtnClicked);
  }

  /** Method for toggle viewmore and viewless button */
  public toggleViewMoreViewLess(): void {
    this.isGeneralTabBtnClicked = !this.isGeneralTabBtnClicked;
    this.viewMoreLessBtnClicked?.emit(this.isGeneralTabBtnClicked);
  }
  public accountNumberValidation() {
    if (this.theForm?.get('AccountNo')?.value !== '') {
      this.validateEncounterAccountNumber?.emit(this.theForm.get('AccountNo').value);
    }
  }
}
