/* eslint-disable @typescript-eslint/prefer-for-of */
import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, Input, OnInit, ViewEncapsulation } from '@angular/core';
import { AbstractControl, FormGroup, UntypedFormArray, UntypedFormGroup, Validators } from '@angular/forms';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { customTable, dischargeGridStateManagement, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HCMService } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { SubSink } from 'subsink';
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
export class RaceEthnicityComponent implements OnInit {
  @Input() customGridState: dischargeGridStateManagement;
  @Input() theForm: FormGroup;
  @Input() theModel;
  @Input() isInquiry: boolean;
  @Input() multiSelect;
  public tableData: Array<customTable> = [];
  public tableParam: pTableParameters;
  public selectedIndex;
  public duplicateValue;
  public raceEthnicities;
  public isDatainput: boolean = false;
  public race;
  public hasraceEthnicities;
  public isDataChanged: boolean = false;
  public checkData: boolean = true;
  public currentindex = null;
  private subSink = new SubSink();
  constructor(
    public hcmService: HCMService,
    public cmcasemanagement: CmCaseManagementService,
    private customValidators: CMValidators
  ) {}
  ngOnInit(): void {
    this.initialConfig();
    this.addNewEntry();
  }

  public getEthnicity(events) {
    const fa = this.theForm.controls;
    const currentFormGroup = fa[this.selectedIndex] as UntypedFormGroup;
    const removeEthnicities = currentFormGroup?.get('RaceEthnicities') as UntypedFormArray;
    if (this.hasraceEthnicities !== '') {
      removeEthnicities.enable();
    }
    if (this.race !== events.OID) {
      this.isDataChanged = true;
      this.removeItem(removeEthnicities, removeEthnicities?.length);
    }

    if (events.Code !== '') {
      removeEthnicities.enable();
      this.raceEthnicities = events.Name;

      currentFormGroup
        ?.get('RaceEthnicities')
        .setValidators([Validators.required, this.customValidators.noDuplicateValidator('RaceEthnicity')]);
      currentFormGroup?.get('RaceEthnicities').updateValueAndValidity();
    } else {
      this.removeItem(removeEthnicities, removeEthnicities?.length);
      removeEthnicities.disable();
      this.raceEthnicities = '';
    }
  }
  validateRace(dictKeyValue) {
    const dupObject = {};
    this.duplicateValue = [];
    const fa = this.theForm.value;

    for (let i = 0; i < fa.length; i++) {
      if (fa[i][dictKeyValue]?.OID !== undefined && dupObject[fa[i][dictKeyValue]?.OID] !== undefined) {
        this.duplicateValue[i] = 1;
        this.duplicateValue[dupObject[fa[i][dictKeyValue]?.OID]] = 1;
      } else {
        dupObject[fa[i][dictKeyValue]?.OID] = i;
      }
    }
    if (this.duplicateValue?.length) {
      const selectedGrid = this.theForm.controls;
      const currentFormGroup = selectedGrid[this.selectedIndex] as UntypedFormGroup;
      currentFormGroup.get(dictKeyValue).setValidators([this.customValidators.noDuplicateValidator(dictKeyValue)]);
      currentFormGroup.get(dictKeyValue).setErrors({ duplicates: true });
      currentFormGroup.get(dictKeyValue).updateValueAndValidity();
    }
  }
  private addNewEntry() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this.subSink.sink = this.cmcasemanagement.getNewRow().subscribe((data) => {
      // eslint-disable-next-line @typescript-eslint/dot-notation
      if (data['pTableId'] === 'SDOHRaceEthnicityGroups') {
        const fa = this.theForm.controls;
        const currentFormGroup = fa[this.selectedIndex] as UntypedFormGroup;

        const ethnicities = currentFormGroup?.get('RaceEthnicities') as UntypedFormArray;
        if (this.currentindex !== this.selectedIndex) {
          ethnicities.disable();
          this.currentindex = this.selectedIndex;
        }
      }
    });
  }
  public removeItem(fa, rcLength) {
    for (let i = 0; i < rcLength; i++) {
      if (i !== rcLength - 1) {
        fa.removeAt(0);
      }
    }
  }

  //cm-app-grid state management
  public updateSelectedIndex(EventIndex, gridName) {
    this.cmcasemanagement.updateGridSelection(EventIndex, gridName);
  }
  public getSelectedRowIndex(event) {
    this.selectedIndex = event;
    const fa = this.theForm.controls;
    const currentFormGroup = fa[this.selectedIndex] as UntypedFormGroup;
    const race = currentFormGroup?.get('Race');
    this.hasraceEthnicities = currentFormGroup?.get('RaceEthnicities').value[0]?.RaceEthnicity?.Code;
    this.race = race?.value?.OID;
    currentFormGroup?.get('RaceEthnicities').disable();
    this.addNewEntry();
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
        isMultyDictionary: true,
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
      addText: 'Add race',
      editText: 'Edit race',
      deleteText: ' race </br> and all its associated ethnicities',
      tableHeight: '224px',
      heightPro: '224px',
      deleteTitle: 'race?',
      SelectionRequired: true,
      headerConfigSort: [],
      isExpandInError: true,
      searchData: {},
    };
  }
}
