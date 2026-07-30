import { AfterViewInit, Component, inject, ViewChild } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DictTerm } from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { DictionaryComponent } from 'src/cm-core/controls/dictionary/dictionary.component';
import { FormlyBaseComponent } from '../formly-base.component';

@Component({
  standalone: false,
  selector: 'formly-field-custom-dictionary',
  template: `
    <cm-dictionary
      #dictControl
      [formControl]="formControl"
      [dictionary]="props.dictionary || to.dictionary"
      [fieldLabelText]="props.label ?? to.label ?? ''"
      [filter]="props.filter || to.filter"
      [filterParameter]="props.filterParameter || to.filterParameter"
      [dictUserOID]="props.dictUserOID || to.dictUserOID"
      [dictLookupID]="props.dictLookupID || to.dictLookupID"
      [functionCode]="props.functionCode || to.functionCode"
      [searchIndices]="props.searchIndices || to.searchIndices"
      [sortColumnDirection]="props.sortColumnDirection || to.sortColumnDirection"
    ></cm-dictionary>
    @if (props.description || to.description) {
      <small class="form-text text-muted">{{ props.description || to.description }}</small>
    }
  `
})
export class FormlyDictionaryComponent extends FormlyBaseComponent implements AfterViewInit {
  @ViewChild('dictControl') dictControl: DictionaryComponent;

  private modalService = inject(BsModalService);
  private bsModalRef: BsModalRef;
  private dictionaryList = DictionaryEnum;

  get isMultiSelect(): boolean {
    return !!(this.props?.multiple || this.to?.multiple);
  }

  ngAfterViewInit(): void {
    super.ngAfterViewInit();
    if (this.isMultiSelect) {
      this.overrideDictionarySearch();
    }
  }

  private overrideDictionarySearch(): void {
    this.dictControl.openDictionarySearch = (_index?, _item?, seed?) => {
      this.openMultiSelectLookup(seed);
    };
  }

  private openMultiSelectLookup(seed?: string): void {
    const dictionary = this.props?.dictionary || this.to?.dictionary;
    const fieldLabel = this.props?.label || this.to?.label;

    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: this.dictionaryList[dictionary],
        lookuptitle: null,
        fieldLabelText: fieldLabel,
        seedValue: seed || null,
        selectionMode: 'multiple',
        searchSelectors: ['Code', 'Description'],
        ignoreList: [],
        addlParams: {},
      },
      'dictionary-lookup-modal',
      false
    );
    this.bsModalRef = this.modalService.show(DictLookupComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHide.subscribe(() => {
      finishedSubscriber.unsubscribe();
      const selectedData: DictTerm[] = this.bsModalRef.content.selectedData;
      if (selectedData?.length > 0) {
        for (const item of selectedData) {
          this.formControl.setValue(item);
        }
      }
    });
  }
}
