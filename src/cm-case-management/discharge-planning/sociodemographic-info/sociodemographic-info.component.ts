import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, Input, OnInit, ViewEncapsulation } from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-sociodemographic-info',
  standalone: true,
  imports: [CmCoreModule, CommonModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './sociodemographic-info.component.html',
  styleUrl: './sociodemographic-info.component.scss',
})
export class SociodemographicInfoComponent implements OnInit {
  @Input() theForm: FormGroup;
  @Input() theModel;
  @Input() isInquiry: boolean;
  public tableData: Array<customTable> = [];
  public tableParam: pTableParameters;
  public genderOptionList = [];
  public SDOHSex: boolean = false;
  public SDOHSexualOrientation: boolean = false;
  public SDOHGenderIdentity: boolean = false;

  ngOnInit(): void {
    this.initialConfig();
    this.genderOptionList = [
      { key: 'Male', text: 'Male' },
      { key: 'Female', text: 'Female' },
      { key: 'Unknown', text: 'Unknown' },
      { key: 'Other', text: 'Other' },
    ];
    const customEvent = new CustomEvent('', {
      detail: 'Other',
    });
    if (this.theForm?.get('SDOHSex')?.value === 'Other') this.updatedValue(customEvent, 'SDOHSex');
  }
  updatedValue(event, fieldName, isSDOHSex: boolean = false) {
    const fa = this.theForm?.controls[fieldName];
    this[fieldName] = false;
    if (event?.detail) {
      const sdofSex = this.theForm.get(fieldName).value;
      fa?.setValue(event?.detail);
      if (event?.detail === 'Other') {
        this[fieldName] = true;
        if (isSDOHSex && sdofSex !== event?.detail) {
          this.theForm?.get('SDOHSexOther')?.setValue('');
        }
      }
    } else if (event?.Name === 'Other') {
      this[fieldName] = true;
    }
    fa?.markAsTouched();
    fa?.markAsDirty();
  }
  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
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
        formControl: 'Group',
        isSearchable: true,
      },
      {
        tableHeader: {
          headerName: 'SDOH class',
          headerCssClass: 'dateWidth',
          isSortEnabled: true,
        },
        formControl: 'Class',
        isSearchable: true,
      },
      {
        tableHeader: {
          headerName: 'Date entered',
          headerCssClass: 'daysWidth',
          isSortEnabled: true,
        },
        formControl: 'Date',
        rowCssClass: 'text-end',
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
      editText: 'Edit entry',
      deleteText: ' type </br> and  all its associated information',
      tableHeight: '224px',
      heightPro: '224px',
      deleteTitle: 'entry?',
      SelectionRequired: true,
      headerConfigSort: [
        { field: 'Term', dataType: 'string', isDictionary: true },
        { field: 'Date', dataType: 'date' },
      ],
      isExpandInError: true,
      searchData: {
        searchLabel: 'Social determinants of health',
        searchPlaceholder: 'Search ceartifications',
      },
    };
  }
}
