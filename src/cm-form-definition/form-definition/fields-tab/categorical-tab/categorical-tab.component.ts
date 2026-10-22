import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input, OnInit, ViewEncapsulation } from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, FormGroup } from '@angular/forms';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { CategoricalTabTestIds } from './categorical-tab.testids';

@Component({
  standalone: false,
  selector: 'cm-app-categorical-tab',
  templateUrl: './categorical-tab.component.html',
  styleUrls: ['./categorical-tab.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoricalTabComponent implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = CategoricalTabTestIds;


  @Input() definitionGridData;
  @Input() isInquiryMode: boolean;

  protected isTabDevice: boolean = false;
  public categoricalTab: FormArray;
  public categoricalContextList: Array<{}> = []; // This will hold conext menu items list based on row
  protected addedNewRow: boolean = false;
  protected newRowAdded: boolean = false;
  protected selectedField;
  private workId;
  public lookUpID;
  protected dragging = false;

  constructor(
    private cdRef: ChangeDetectorRef,
    private fieldTabService: FieldTabService,
    private formDefinitionService: FormDefinitionService,
    private fb: FormBuilder
  ) {
    this.isTabDevice = isIOSDevice();
  }

  ngOnInit(): void {
    let responseType = JSON.parse(sessionStorage?.getItem('MidasUser')) || {};
    this.lookUpID = `${responseType?.SessionID}.${this.fieldTabService?.workId}`;

    this.categoricalTab = this.definitionGridData?.get('CategoricalFields') as FormArray;
    if (!this.categoricalTab?.value?.length) {
      this.addRow();
    }
  }

  validationError(validate: AbstractControl) {
    return Utilities?.validationError(validate);
  }

  get CategoricalGroup(): FormArray {
    return this.definitionGridData?.get('CategoricalFields') as FormArray;
  }

  public addRow() {
    this.categoricalTab?.push(this.createRow());
  }

  private createRow(): FormGroup {
    const newRow = this.fieldTabService?.getCategoricalGroup({});
    this.assignNextIdentifier(newRow);
    return newRow;
  }

  /** Values the hidden `Identifier` the way legacy `GetNextCategoricalID` does — Cache never allocates it. */
  private assignNextIdentifier(row: FormGroup): void {
    row?.get('Identifier')?.setValue(this.formDefinitionService?.nextOptionId(this.categoricalTab?.getRawValue(), 'Identifier'));
  }

  generateUniqueFieldID() {
    return this.formDefinitionService?.ReturnMax(this.categoricalTab?.value);
  }

  onHeaderMenu(menuItemKey, index: number): void {
    switch (menuItemKey?.detail) {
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
    const selectedRow = this.categoricalTab?.at(index) as FormGroup;
    const clonedRow = this.fb?.group(selectedRow?.value);
    // The copy is a new option, so it takes a new id rather than sharing its source's.
    this.assignNextIdentifier(clonedRow);
    this.categoricalTab?.insert(index + 1, clonedRow);
    this.cdRef?.detectChanges();
  }

  deleteRow(index: number) {
    this.categoricalTab?.removeAt(index);
    this.cdRef?.detectChanges();
  }

  setHeaderItems(categoricalGridData) {
    this.categoricalContextList = this.fieldTabService?.setCategoricalMenuItems(categoricalGridData);
    this.cdRef?.detectChanges();
  }
}
