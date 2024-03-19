import { ChangeDetectorRef, Component, Input, OnInit, ViewEncapsulation } from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { FocusCriteriaDefnCriteriaRadioGroups } from 'projects/cm-midas-api';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';

@Component({
  selector: 'cm-app-response-radiogroup',
  templateUrl: './response-radiogroup.component.html',
  styleUrls: ['./response-radiogroup.component.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class ResponseRadiogroupComponent implements OnInit {
  @Input() definitionGridData;
  @Input() isInquiryMode: boolean;

  protected isTabDevice: boolean = false;
  public radioGroupTab: FormArray;
  public radiogroupContextList: Array<{}> = []; // This will hold conext menu items list based on row
  protected fieldsData = new Set<FocusCriteriaDefnCriteriaRadioGroups>();
  protected addedNewRow: boolean = false;
  protected newRowAdded: boolean = false;
  protected selectedField;

  constructor(
    public cdRef: ChangeDetectorRef,
    private fieldTabService: FieldTabService,
    public formDefinitionService: FormDefinitionService,
    private fb: FormBuilder
  ) {
    this.isTabDevice = isIOSDevice();
  }

  ngOnInit(): void {
    this.radioGroupTab = this.definitionGridData?.get('RadioGroups') as FormArray;
    if (!this.radioGroupTab?.value?.length) {
      this.addRow();
    }
  }

  validationError(validate: AbstractControl) {
    return Utilities.validationError(validate);
  }

  get radioGroup(): FormArray {
    return this.definitionGridData?.get('RadioGroups') as FormArray;
  }

  public addRow() {
    this.radioGroupTab?.push(this.createRow());
  }

  private createRow(): FormGroup {
    return this.fb.group({
      RadioButtonLabel: ['', [Validators.required, Validators.maxLength(80), Validators.minLength(1)]],
      RadioButtonValue: ['', [Validators.required, Validators.maxLength(40), Validators.minLength(1)]],
      RadioButtonActive: [false],
      RadioGroupDefault: [false],
    });
  }

  generateUniqueFieldID() {
    return this.formDefinitionService.ReturnMax(this.radioGroup.value);
  }

  onHeaderMenu(menuItemKey, index: number): void {
    switch (menuItemKey.detail) {
      case 'CloneRow':
        this.cloneRow(index);
        break;
      case 'Delete':
        this.deleteRow(index);
        break;
    }
    return;
  }

  cloneRow(index: number) {
    const selectedRow = this.radioGroupTab?.at(index) as FormGroup;
    const clonedRow = this.fb.group(selectedRow.value);
    this.radioGroupTab?.insert(index + 1, clonedRow);
    this.cdRef.detectChanges();
  }

  deleteRow(index: number) {
    this.radioGroupTab?.removeAt(index);
    this.cdRef.detectChanges();
  }

  setHeaderItems(RadioGridData) {
    this.radiogroupContextList = this.fieldTabService.setRadiogroupMenuItems(RadioGridData);
    this.cdRef?.detectChanges();
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  checkGroupDefault(event: any, index: number) {
    const isChecked = event.target.checked;
    for (let i = 0; i < this.radioGroupTab?.length; i++) {
      if (i !== index) {
        const control = this.radioGroupTab?.at(i).get('RadioGroupDefault');
        if (isChecked) {
          control.setValue(false);
        }
      }
    }
  }

  isScrollable(): boolean {
    const rowCount = this.radioGroupTab?.length || 0;
    return rowCount > 3; // Enable scrollbar if there are more than 3 rows
  }
}
