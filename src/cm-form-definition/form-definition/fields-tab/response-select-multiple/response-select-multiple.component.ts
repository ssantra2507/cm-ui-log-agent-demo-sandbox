import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input, OnInit } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { warningMessages } from 'src/cm-core/classes/constant';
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

  termsModel;
  columnHeader;
  selectedField;
  selectSubCriteria;
  beginWithemptyDictEntry = { SubCriteriaBeginWith: { OID: 0, Code: '', Name: '' } };
  subCriteriaBeginWithTemplate = {
    SubCriteriaBeginWith: [this.beginWithemptyDictEntry],
    SubCriteriaBeginWithName: [''],
  };
  endWithWithemptyDictEntry = { SubCriteriaEndWith: { OID: 0, Code: '', Name: '' } };
  subCriteriaEndWithTemplate = {
    SubCriteriaEndWith: [this.endWithWithemptyDictEntry],
    SubCriteriaEndWithName: [''],
  };

  subCriteriaEmptyDictEntry = { SubCriteria: { OID: 0, Code: '', Name: '' } };
  SubCriteriaWithTemplate = {
    SubCriteria: [this.subCriteriaEmptyDictEntry],
    SubCriteriaName: [''],
  };
  public displayOrderOption = [
    { name: 'Default Dictionary', value: '1' },
    { name: 'Specified', value: '2' },
  ];
  subCriteria;
  subCriteriaBeginWith;
  subCriteriaEndWith;
  previousValue;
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

    this.procedureChanged();
  }
  selectTerms(selectedTearm) {
    if (this.previousValue !== selectedTearm?.target?.value) {
      let previousTerms = this.previousValue;

      if (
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
            this.previousValue = selectedTearm?.target?.value;
            this.removeSubCriteriaControls('SubCriteriaBeginWith');
            this.removeSubCriteriaControls('SubCriteriaEndWith');
            this.removeSubCriteriaControls('SubCriteria');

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
        this.previousValue = selectedTearm?.target?.value;
        this.definitionGridData?.get('DictTermsToUse')?.setValue(this.previousValue);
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
    this.definitionGridData?.get(controlName)?.controls?.map((data) => {
      data.removeControl(controlName);
    });
  }
}
