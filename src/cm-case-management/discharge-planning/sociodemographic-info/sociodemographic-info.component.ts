import { CommonModule } from '@angular/common';
import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Input,
  OnInit,
  Output,
  ViewEncapsulation,
} from '@angular/core';
import { AbstractControl, FormGroup, UntypedFormArray, UntypedFormGroup, Validators } from '@angular/forms';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { customTable, dischargeGridStateManagement, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HCMService } from 'projects/cm-midas-api';
import { sdohDataInfo } from 'src/cm-model/case-management';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { SubSink } from 'subsink';
import { CMValidators } from 'src/cm-core/classes/validators';
import { RaceEthnicityComponent } from '../race-ethnicity/race-ethnicity.component';
@Component({
  selector: 'cm-sociodemographic-info',
  standalone: true,
  imports: [CmCoreModule, CommonModule, GridComponent, RaceEthnicityComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './sociodemographic-info.component.html',
  styleUrl: './sociodemographic-info.component.scss',
})
export class SociodemographicInfoComponent implements OnInit {
  @Input() theForm: FormGroup;
  @Input() theModel;
  @Input() isInquiry: boolean;
  @Input() customGridState: dischargeGridStateManagement;
  @Input() multiSelect;
  @Input() saveClicked;
  @Output() selectedindexfromassesment = new EventEmitter<object>();
  public tableData: Array<customTable> = [];
  public tableParam: pTableParameters;
  public genderOptionList = [];
  public SDOHSex: boolean = false;
  public SDOHSexualOrientation: boolean = false;
  public SDOHGenderIdentity: boolean = false;
  public selectedIndex;
  public term;
  protected subSink = new SubSink();
  constructor(
    public hcmService: HCMService,
    private commonProperties: CommonPropertiesService,
    private customValidators: CMValidators
  ) {}
  ngOnInit(): void {
    this.initialConfig();
    this.checkNoteValid();
    this.genderOptionList = [
      { key: 'M', text: 'Male' },
      { key: 'F', text: 'Female' },
      { key: 'U', text: 'Unknown' },
      { key: 'O', text: 'Other' },
    ];
    const customEvent = new CustomEvent('', {
      detail: 'O',
    });
    if (this.theForm?.get('SDOHSex')?.value === 'O') this.updatedValue(customEvent, 'SDOHSex');
    if (this.customGridState?.SDOHTerms?.Status) {
      this.selectedIndex = this.customGridState.SDOHTerms.ID;
      this.getClassAndGroup();
    }
  }

  checkNoteValid() {
    this.subSink.sink = this.commonProperties.inlineError.subscribe((data) => {
      const fa = this.getControls(this.theForm, 'SDOHTerms');
      const currentFormGroup = fa[this.selectedIndex] as UntypedFormGroup;
      if (data && this.theForm?.status === 'VALID') {
        currentFormGroup?.get('Notes')?.setErrors({ incorrect: true });
      } else if (!data && this.theForm?.status === 'INVALID') {
        currentFormGroup?.get('Notes')?.setErrors(null);
      }
    });
  }
  updatedValue(event, fieldName, isSDOHSex: boolean = false) {
    const fa = this.theForm?.controls[fieldName];
    this[fieldName] = false;
    if (event?.detail) {
      const sdofSex = this.theForm.get(fieldName).value;
      fa?.setValue(event?.detail);

      if (event?.detail === 'O') {
        this[fieldName] = true;
        this.theForm
          ?.get('SDOHSexOther')
          .setValidators([Validators.required, this.customValidators.noInvalidCacheCharacters()]);

        if (isSDOHSex && sdofSex !== event?.detail) {
          this.theForm?.get('SDOHSexOther')?.setValue('');

          fa?.markAsTouched();
          fa?.markAsDirty();
        }
      } else {
        if (isSDOHSex && sdofSex !== event?.detail) {
          this.theForm?.get('SDOHSexOther')?.markAsUntouched();
          this.theForm?.get('SDOHSexOther').clearValidators();
          this.theForm?.get('SDOHSexOther').updateValueAndValidity();
          fa?.markAsTouched();
          fa?.markAsDirty();
        }
      }
    } else if (event?.Name === 'Other') {
      this[fieldName] = true;
      this.theForm
        ?.get(`${fieldName}Other`)
        .setValidators([Validators.required, this.customValidators.noInvalidCacheCharacters()]);
    } else if (event?.Name !== 'Other') {
      this.theForm?.get(`${fieldName}Other`)?.setValue('');
      this.theForm?.get(`${fieldName}Other`)?.markAsUntouched();
      this.theForm?.get(`${fieldName}Other`).clearValidators();
      this.theForm?.get(`${fieldName}Other`).updateValueAndValidity();
    }
  }
  public hasError(field: AbstractControl): boolean {
    return Utilities.hasError(field, this.saveClicked);
  }
  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }
  public getSelectedRowIndex(event) {
    this.selectedIndex = event;
    const fa = this.getControls(this.theForm, 'SDOHTerms');
    const currentFormGroup = fa[this.selectedIndex] as UntypedFormGroup;
    const term = currentFormGroup?.get('Term');
    this.term = term?.value?.OID;
  }
  public getClassAndGroup() {
    const fa = this.getControls(this.theForm, 'SDOHTerms');
    const currentFormGroup = fa[this.selectedIndex] as UntypedFormGroup;
    const term = currentFormGroup?.get('Term');
    const sdohClass = currentFormGroup?.get('SDOHClassName');
    const sdohGroup = currentFormGroup?.get('SDOHGroupName');
    const note = currentFormGroup?.get('Notes').value;
    const termDate = currentFormGroup?.get('SDOHTermDate').value;
    if (term?.value?.OID === 0) {
      if (note || termDate) {
        term.setValidators([this.customValidators.dictionaryRequiredValidator()]);
        term.updateValueAndValidity();
      }
      sdohClass.setValue('');
      sdohGroup.setValue('');
    } else if (term?.value?.OID !== this.term) {
      this.hcmService.getSDOHClassGroup(term?.value?.OID).subscribe((response) => {
        if (response) {
          sdohClass.setValue(response.SDOHClass.Name);
          sdohGroup.setValue(response.SDOHGroup.Name);
        }
      });
    }
  }

  //cm-app-grid state management
  public updateSelectedIndex(EventIndex, gridName) {
    this.selectedindexfromassesment.emit({ selectedIndex: EventIndex, gridname: gridName });
  }

  getControls(form, fieldName): AbstractControl[] {
    const fa = form?.get(fieldName) as UntypedFormArray;
    if (fa) {
      return fa.controls;
    }
    return;
  }
  validateTerms(event, control) {
    let termDate;
    let notes;
    termDate = this.theForm?.value?.SDOHTerms[0]?.SDOHTermDate;
    notes = this.theForm?.value?.SDOHTerms[0]?.Notes;

    const fa = this.getControls(this.theForm, 'SDOHTerms');
    const currentFormGroup = fa[this.selectedIndex] as UntypedFormGroup;
    const term = currentFormGroup?.get('Term');
    if (control === 'SDOHTermDate') {
      termDate = event;
    }
    if (control === 'Note') {
      notes = event;
    }
    if (!termDate && !notes) {
      term.clearValidators();
      term.updateValueAndValidity();
    } else if (termDate || notes || termDate === '' || termDate === undefined || notes === undefined || notes === '') {
      term.setValidators([this.customValidators.dictionaryRequiredValidator()]);
      term.updateValueAndValidity();
    } else {
      term.clearValidators();
      term.updateValueAndValidity();
    }
  }
  checkSpelling() {
    Utilities.refreshKeyotiControls();
  }
  private initialConfig() {
    this.tableData = [
      {
        tableHeader: {
          headerName: 'SDOH term',
          headerCssClass: 'typeWidth',
          isSortEnabled: true,
        },
        formControl: 'Term',
        isSearchable: true,
      },
      {
        tableHeader: {
          headerName: 'SDOH group',
          headerCssClass: 'dateWidth',
          isSortEnabled: true,
        },
        formControl: 'SDOHGroupName',
        isSearchable: true,
      },
      {
        tableHeader: {
          headerName: 'SDOH class',
          headerCssClass: 'dateWidth',
          isSortEnabled: true,
        },
        formControl: 'SDOHClassName',
        isSearchable: true,
      },
      {
        tableHeader: {
          headerName: 'Date entered',
          headerCssClass: 'daysWidth',
          isSortEnabled: true,
        },
        formControl: 'SDOHTermDate',

        isSearchable: true,
      },
      {
        tableHeader: {
          headerName: 'Notes',
          headerCssClass: 'typeWidth',
        },
        formControl: 'Notes',
      },
    ];
    this.tableParam = {
      cssClass: 'color-table',
      id: 'SDOHTerms',
      dataKey: 'value.FieldID',
      scrollHeight: 240,
      lazy: true,
      responsiveLayout: 'scroll',
      emptyGridMessage: 'No data has been added.',
      actionsRowFrozen: false,
      addText: 'Add term',
      editText: 'Edit term',
      deleteText: ' SDOH term </br> and all its associated information',
      tableHeight: '224px',
      heightPro: '224px',
      deleteTitle: 'SDOH term?',
      SelectionRequired: true,
      headerConfigSort: [
        { field: 'Term', dataType: 'string', isDictionary: true },
        { field: 'SDOHGroupName', dataType: 'string', isDictionary: false },
        { field: 'SDOHClassName', dataType: 'string', isDictionary: false },
        { field: 'SDOHTermDate', dataType: 'date' },
      ],
      isExpandInError: true,
      searchData: {
        searchValue: '',
        searchLabel: '',
        searchPlaceholder: 'Filter entries',
      },
    };
  }

  saveDatatoStore() {
    const sdohData = {
      searchValue: this.tableParam?.searchData?.searchValue,
    };
    return sdohData;
  }

  updateDataFromStore(sdofInfo: sdohDataInfo) {
    if (sdofInfo.searchValue) {
      this.tableParam.searchData.searchValue = sdofInfo.searchValue;
    }
  }
}
