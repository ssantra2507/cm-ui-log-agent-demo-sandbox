import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input, OnInit } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { warningMessages } from 'src/cm-core/classes/constant';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';

import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';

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
  userresponse: boolean = false;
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
  prevviousValue;
  constructor(protected modalService: BsModalService, public cdRef: ChangeDetectorRef) {}
  ngOnInit(): void {
    this.subCriteriaBeginWith = this.definitionGridData?.get('SubCriteriaBeginWith').value;
    this.subCriteriaEndWith = this.definitionGridData?.get('SubCriteriaEndWith').value;
    this.subCriteria = this.definitionGridData?.get('SubCriteria').value;
    this.prevviousValue = this.definitionGridData?.get('DictTermsToUse').value;

    this.procedureChanged();
  }
  selectTerms($event) {
    if (this.prevviousValue !== $event?.target?.value) {
      let oldTeam = this.prevviousValue;

      if (
        !this.isNullOrUndefined(
          this.definitionGridData?.get('SubCriteriaBeginWith')?.get('0')?.get('SubCriteriaBeginWith')?.value?.Name
        ) ||
        !this.isNullOrUndefined(
          this.definitionGridData?.get('SubCriteriaEndWith')?.get('0')?.get('SubCriteriaEndWith')?.value?.Name
        ) ||
        !this.isNullOrUndefined(this.definitionGridData?.get('SubCriteria')?.get('0')?.get('SubCriteria')?.value?.Name)
      ) {
        const message = warningMessages.selectTeamChange;
        const modalOptions = this.modelWindow(message, true);
        modalOptions.ignoreBackdropClick = true;
        const responseTypeChangeModelRef = this.modalService?.show(MessageComponent, modalOptions);

        let removeData = this.modalService?.onHide?.subscribe(() => {
          if (this.modalServiceRespoceCheck(responseTypeChangeModelRef, removeData)) {
            this.prevviousValue = $event?.target?.value;
            this.userresponse = true;
            this.definitionGridData?.get('SubCriteriaBeginWith')?.controls?.map((data) => {
              data.removeControl('SubCriteriaBeginWith');
            });
            this.definitionGridData?.get('SubCriteriaEndWith')?.controls?.map((data) => {
              data.removeControl('SubCriteriaEndWith');
            });
            this.definitionGridData?.get('SubCriteria')?.controls?.map((data) => {
              data.removeControl('SubCriteria');
            });
            this.definitionGridData?.get('DisplayOrder').setValue({ name: 'Default Dictionary', value: '1' });

            this.subCriteria = [];
            this.subCriteriaBeginWith = [];
            this.subCriteriaEndWith = [];
            this.cdRef?.detectChanges();
            removeData?.unsubscribe();
          } else {
            this.prevviousValue = oldTeam;
            this.definitionGridData?.get('DictTermsToUse').setValue(this.prevviousValue);
          }
        });
      } else {
        this.prevviousValue = $event?.target?.value;
        this.definitionGridData?.get('DictTermsToUse').setValue(this.prevviousValue);
      }
    }
  }
  procedureChanged() {
    let midicDictionary = this.definitionGridData?.get('MidicDictionary');

    let midicDictionaryName = midicDictionary?.value?.Name;

    let splitmidicDictionaryName =
      midicDictionaryName.indexOf('-') !== -1
        ? midicDictionaryName.split('-')
        : midicDictionaryName.indexOf(' ') !== -1
        ? midicDictionaryName.split(' ')
        : midicDictionaryName;
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    let splitedName = Array.isArray(splitmidicDictionaryName)
      ? `${this.toTitleCase(splitmidicDictionaryName[0])}${this.toTitleCase(splitmidicDictionaryName[1])}`
      : this.toTitleCase(splitmidicDictionaryName);
    this.dictionaryToSearch = `${splitedName}`;

    console.log(this.dictionaryToSearch);
  }
  toTitleCase(valueToConvert: string) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return valueToConvert[0].toUpperCase() + valueToConvert.slice(1).toLowerCase();
  }
  public modelWindow(windowMessage, canButton: boolean = false) {
    return Utilities?.getModalOptions<MessageComponent>(
      {
        title: 'Caution',
        message: windowMessage,
        icon: MessageIcon?.warning,
        cancelbuttontext: canButton ? 'Cancel' : 'OK',
        cancelstyle: 'btn-primary',
        responseButtons: canButton ? [{ text: 'OK', value: 'OK', class: '' }] : [],
      },
      'message-dialog'
    );
  }
  public modalServiceRespoceCheck(responseTypeSubscribe, subscribe) {
    let modelresponce: boolean = false;

    if (responseTypeSubscribe) {
      responseTypeSubscribe?.hide();
      if (responseTypeSubscribe?.content?.value === 'OK') {
        modelresponce = true;
      } else {
        modelresponce = false;
      }
    }
    subscribe.unsubscribe();
    return modelresponce;
  }
  isNullOrUndefined(value) {
    return value === undefined || value === null;
  }
}
