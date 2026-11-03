import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input, OnInit, ViewEncapsulation } from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, FormGroup } from '@angular/forms';
import { FocusCriteriaDefnCriteriaRadioGroups } from 'projects/cm-midas-api';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { ResponseRadiogroupTestIds } from './response-radiogroup.testids';

@Component({
  standalone: false,
  selector: 'cm-app-response-radiogroup',
  templateUrl: './response-radiogroup.component.html',
  styleUrls: ['./response-radiogroup.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResponseRadiogroupComponent implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = ResponseRadiogroupTestIds;


  @Input() definitionGridData;
  @Input() isInquiryMode: boolean;

  protected isTabDevice: boolean = false;
  public radioGroupTab: FormArray;
  public radiogroupContextList: Array<{}> = []; // This will hold conext menu items list based on row
  protected fieldsData = new Set<FocusCriteriaDefnCriteriaRadioGroups>();
  protected selectedField;
  protected dragging = false;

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
    return Utilities?.validationError(validate);
  }

  get radioGroup(): FormArray {
    return this.definitionGridData?.get('RadioGroups') as FormArray;
  }

  public addRow() {
    this.radioGroupTab?.push(this.createRow());
    this.fieldTabService?.tabvalid.next(true);
  }

  private createRow(): FormGroup {
    const newRow = this.fieldTabService?.getRadioGroups({});
    newRow?.get('RadioButtonActive')?.setValue(true);
    this.assignNextRadioButtonID(newRow);
    return newRow;
  }

  /** Values the hidden `RadioButtonID` the way legacy `GetNextRadioButtonID` does — Cache never allocates it. */
  private assignNextRadioButtonID(row: FormGroup): void {
    row?.get('RadioButtonID')?.setValue(this.formDefinitionService?.nextOptionId(this.radioGroupTab?.getRawValue(), 'RadioButtonID'));
  }

  generateUniqueFieldID() {
    return this.formDefinitionService?.ReturnMax(this.radioGroup?.value);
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
    const clonedRow = this.fieldTabService?.getRadioGroups(selectedRow?.value);
    clonedRow?.get('RadioButtonValue').setValue('');
    clonedRow?.get('RadioGroupDefault').setValue(false);
    clonedRow?.get('RadioButtonActive').setValue(selectedRow?.get('RadioButtonActive')?.value);
    // The copy is a new button, so it takes a new id rather than sharing its source's.
    this.assignNextRadioButtonID(clonedRow);
    this.radioGroupTab?.insert(index + 1, clonedRow);
    this.cdRef?.detectChanges();
  }

  deleteRow(index: number) {
    this.radioGroupTab?.removeAt(index);
    if (this.definitionGridData.status === 'VALID') {
      this.fieldTabService?.tabvalid.next(false);
    } else {
      this.fieldTabService?.tabvalid.next(true);
    }
    this.cdRef?.detectChanges();
  }

  setHeaderItems(RadioGridData) {
    this.radiogroupContextList = this.fieldTabService?.setRadiogroupMenuItems(
      RadioGridData,
      this.radioGroupTab?.length === 1 ? true : false
    );
    this.cdRef?.detectChanges();
  }

  checkGroupDefault(index: number) {
    for (let i = 0; i < this.radioGroupTab?.length; i++) {
      if (i !== index) {
        const control = this.radioGroupTab?.at(i).get('RadioGroupDefault');
        control?.setValue(false);
      }
    }
  }
}
