import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input, OnInit } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { warningMessages } from 'src/cm-core/classes/constant';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';

@Component({
  selector: 'cm-app-response-select-multiple',
  templateUrl: './response-select-multiple.component.html',
  styleUrls: ['./response-select-multiple.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResponseSelectMultipleComponent implements OnInit {
  @Input() responseTypeTitle;
  @Input() definitionGridData;
  displayOrderCollection = [];
  dictionaryToSearch: string;

  private beginWithemptyDictEntry = { SubCriteriaBeginWith: { OID: 0, Code: '', Name: '' } };
  private subCriteriaBeginWithTemplate = {
    SubCriteriaBeginWith: [this.beginWithemptyDictEntry],
    SubCriteriaBeginWithName: [''],
  };
  private endWithWithemptyDictEntry = { SubCriteriaEndWith: { OID: 0, Code: '', Name: '' } };
  private subCriteriaEndWithTemplate = {
    SubCriteriaEndWith: [this.endWithWithemptyDictEntry],
    SubCriteriaEndWithName: [''],
  };

  private subCriteriaEmptyDictEntry = { SubCriteria: { OID: 0, Code: '', Name: '' } };
  private SubCriteriaWithTemplate = {
    SubCriteria: [this.subCriteriaEmptyDictEntry],
    SubCriteriaName: [''],
  };
  private displayOrderOption = [
    { name: 'Default Dictionary', value: '1' },
    { name: 'Specified', value: '2' },
  ];
  private defaultValue = {
    OID: 236,
    Name: 'FOCUS-SUBCRITERIA',
    Code: '',
  };

  private subCriteria;
  private subCriteriaBeginWith;
  private subCriteriaEndWith;
  public previousValue;
  constructor(
    protected modalService: BsModalService,
    public cdRef: ChangeDetectorRef,
    private fieldTabService: FieldTabService,
    private formDefinitionService: FormDefinitionService
  ) {}
  ngOnInit(): void {
    this.subCriteriaBeginWith = this.definitionGridData?.get('SubCriteriaBeginWith')?.value;
    this.subCriteriaEndWith = this.definitionGridData?.get('SubCriteriaEndWith')?.value;
    this.subCriteria = this.definitionGridData?.get('SubCriteria')?.value;
    this.previousValue = this.definitionGridData?.get('DictTermsToUse')?.value;
    if (this.definitionGridData?.get('MidicDictionary')?.value === '') {
      this.definitionGridData?.get('MidicDictionary')?.setValue(this.defaultValue);
      this.definitionGridData?.get('DictTermsToUse')?.setValue('All');
      this.previousValue = 'All';
    }
    this.fieldTabService?.selectTerm.next(true);
    this.procedureChanged();
  }
  selectTerms(selectedTerm) {
    if (this.previousValue !== selectedTerm?.target?.value) {
      let previousTerms = this.previousValue;
      if (this.previousValue === 'All') {
        this.subCriteria = [];
        this.subCriteriaBeginWith = [];
        this.subCriteriaEndWith = [];
        this.definitionGridData?.get('SubCriteriaBeginWith')?.patchValue([]);
        this.definitionGridData?.get('SubCriteriaEndWith')?.patchValue([]);
        this.definitionGridData?.get('SubCriteria')?.patchValue([]);
      }
      if (this.definitionGridData?.get('MidicDictionary')?.value === '') {
        this.definitionGridData?.get('MidicDictionary')?.setValue(this.defaultValue);
      }
      if (
        this.previousValue !== 'All' &&
        (this.definitionGridData?.get('SubCriteriaBeginWith')?.get('0')?.get('SubCriteriaBeginWith')?.value?.Name ||
          this.definitionGridData?.get('SubCriteriaEndWith')?.get('0')?.get('SubCriteriaEndWith')?.value?.Name ||
          this.definitionGridData?.get('SubCriteria')?.get('0')?.get('SubCriteria')?.value?.Name) !== undefined
      ) {
        const message = warningMessages.selectTermChange;
        const modalOptions = this.formDefinitionService.modalWindowConfig(message, true);
        modalOptions.ignoreBackdropClick = true;
        const responseTypeChangeModelRef = this.modalService?.show(MessageComponent, modalOptions);

        let removeData = this.modalService?.onHide?.subscribe(() => {
          if (this.fieldTabService?.modalServiceResposeCheck(responseTypeChangeModelRef)) {
            this.previousValue = selectedTerm?.target?.value;
            this.removeSubCriteriaControls('SubCriteriaBeginWith');
            this.removeSubCriteriaControls('SubCriteriaEndWith');
            this.removeSubCriteriaControls('SubCriteria');
            this.definitionGridData?.get('MidicDictionary')?.setValue(this.defaultValue);
            this.definitionGridData?.get('DisplayOrder')?.setValue({ name: 'Default Dictionary', value: '1' });
            this.definitionGridData?.get('DictTermsToUse')?.setValue(this.previousValue);

            this.subCriteria = [];
            this.subCriteriaBeginWith = [];
            this.subCriteriaEndWith = [];
            this.cdRef?.detectChanges();
            removeData?.unsubscribe();
          } else {
            this.previousValue = previousTerms;
            this.definitionGridData?.get('DictTermsToUse')?.setValue(this.previousValue);
          }
        });
      } else {
        this.previousValue = selectedTerm?.target?.value;
        this.definitionGridData?.get('DictTermsToUse')?.setValue(this.previousValue);
        this.definitionGridData?.get('MidicDictionary')?.setValue(this.defaultValue);
      }
    }
  }
  procedureChanged() {
    let midicDictionary = this.definitionGridData?.get('MidicDictionary');

    let midicDictionaryName = midicDictionary?.value?.Name;

    let splitmidicDictionaryName =
      midicDictionaryName?.indexOf('-') !== -1
        ? midicDictionaryName?.split('-')
        : midicDictionaryName?.indexOf(' ') !== -1
        ? midicDictionaryName?.split(' ')
        : midicDictionaryName;
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    let splitedName = Array.isArray(splitmidicDictionaryName)
      ? `${this.toTitleCase(splitmidicDictionaryName[0])}${this.toTitleCase(splitmidicDictionaryName[1])}`
      : this.toTitleCase(splitmidicDictionaryName);
    this.dictionaryToSearch = `${splitedName}`;
  }
  toTitleCase(valueToConvert: string) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return valueToConvert[0]?.toUpperCase() + valueToConvert?.slice(1).toLowerCase();
  }

  removeSubCriteriaControls(controlName) {
    this.definitionGridData?.removeControl(controlName);
  }
  validationError(validate: AbstractControl) {
    return Utilities.validationError(validate);
  }
}
