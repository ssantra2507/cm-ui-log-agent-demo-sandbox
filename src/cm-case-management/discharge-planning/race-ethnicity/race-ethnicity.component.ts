import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, Input, OnChanges, OnInit, ViewEncapsulation } from '@angular/core';
import { AbstractControl, FormGroup, UntypedFormArray, UntypedFormGroup, Validators } from '@angular/forms';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HCMService } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
@Component({
  selector: 'cm-race-ethnicity',
  standalone: true,
  imports: [CmCoreModule, CommonModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './race-ethnicity.component.html',
  styleUrl: './race-ethnicity.component.scss',
})
export class RaceEthnicityComponent implements OnInit, OnChanges {
  @Input() theForm: FormGroup;
  @Input() theModel;
  @Input() isInquiry: boolean;
  public tableData: Array<customTable> = [];
  public tableParam: pTableParameters;
  public selectedIndex;
  public raceEthnicities = [];
  public isDatainput: boolean = false;
  public race;
  public isDataChanged: boolean = false;
  constructor(public hcmService: HCMService, private customValidators: CMValidators) {}
  ngOnInit(): void {
    this.initialConfig();
  }
  ngOnChanges(): void {
    this.updateFormMandatoryStatus();
  }
  public updateFormMandatoryStatus() {
    if (this.theForm?.controls?.length) {
      Object.keys(this.theForm?.controls)?.forEach((key) => {
        const causeGrid = this.theForm?.controls[key];
        if (causeGrid?.get('RaceEthnicities')?.value) {
          const gridCtrl = causeGrid?.get('Race');
          gridCtrl?.setValidators([Validators.required, this.customValidators?.dictionaryRequiredValidator()]);
        }
      });
    }
  }
  public getEthnicity(events) {
    if (this.race !== events.OID) {
      this.isDataChanged = true;
    }
    if (events.Code !== '') {
      this.raceEthnicities = [];
      this.hcmService.getSDOHRaceEthnicity(events.OID).subscribe((response) => {
        if (response) {
          this.isDatainput = true;
          response.RaceEthnicities.forEach((ethnicities) => {
            this.raceEthnicities.push(ethnicities.RaceEthnicity);
          });
        }
      });
    }
  }
  public getSelectedRowIndex(event) {
    this.selectedIndex = event;
    const fa = this.theForm.controls;
    const currentFormGroup = fa[this.selectedIndex] as UntypedFormGroup;
    const race = currentFormGroup?.get('Race');
    this.race = race?.value?.OID;
  }
  getControls(form, fieldName): AbstractControl[] {
    const fa = form?.get(fieldName) as UntypedFormArray;
    if (fa) {
      return fa.controls;
    }
    return;
  }
  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }
  private initialConfig() {
    this.tableData = [
      {
        tableHeader: {
          headerName: 'Race',
          headerCssClass: 'typeWidth',
          isSortEnabled: false,
        },
        formControl: 'Race',
        isSearchable: false,
      },
      {
        tableHeader: {
          headerName: 'Ethnicity',
          headerCssClass: 'typeWidth',
          isSortEnabled: false,
        },
        formArray: 'RaceEthnicities',
        isSearchable: false,
        isFormArray: true,
        formControl: 'RaceEthnicity',
      },
    ];
    this.tableParam = {
      cssClass: 'color-table',
      id: 'SDOHRaceEthnicityGroups',
      dataKey: 'value.FieldID',
      scrollHeight: 240,
      lazy: true,
      responsiveLayout: 'scroll',
      emptyGridMessage: 'No data has been added.',
      actionsRowFrozen: false,
      addText: 'Add Race',
      editText: 'Edit Race',
      deleteText: ' type </br> and  all its associated information',
      tableHeight: '224px',
      heightPro: '224px',
      deleteTitle: 'entry?',
      SelectionRequired: true,
      headerConfigSort: [],
      isExpandInError: true,
      searchData: {},
    };
  }
}
