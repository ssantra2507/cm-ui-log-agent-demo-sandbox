import { AfterViewInit, Component, inject, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DictTerm } from 'projects/cm-midas-api';
import { take } from 'rxjs/operators';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { DictionaryComponent } from 'src/cm-core/controls/dictionary/dictionary.component';
import { FormlyBaseComponent } from '../formly-base.component';

@Component({
  standalone: false,
  selector: 'formly-field-custom-dictionary',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <cm-dictionary
      #dictControl
      [formControl]="formControl"
      [dictionary]="props.dictionary || to.dictionary"
      [fieldLabelText]="props.label ?? to.label ?? ''"
      [filter]="props.filter || to.filter"
      [filterParameter]="props.filterParameter || to.filterParameter"
      [dictUserOID]="props.dictUserOID || to.dictUserOID"
      [displayFields]="props.displayFields || to.displayFields || ['Name']"
      [requestDisplayFields]="props.requestDisplayFields || to.requestDisplayFields"
      [dictLookupID]="props.dictLookupID || to.dictLookupID"
      [functionCode]="props.functionCode || to.functionCode"
      [searchIndices]="props.searchIndices || to.searchIndices"
      [sortColumnDirection]="props.sortColumnDirection || to.sortColumnDirection"
    ></cm-dictionary>
    @if (props.description || to.description) {
    <small class="form-text text-muted">{{ props.description || to.description }}</small>
    }
  `,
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
    if (this.isMultiSelect && this.dictControl?.openDictionarySearch !== this.multiSelectLookupFn) {
      this.overrideDictionarySearch();
    }
  }

  private readonly multiSelectLookupFn = (_index?, _item?, seed?) => {
    this.openMultiSelectLookup(seed);
  };

  private overrideDictionarySearch(): void {
    this.dictControl.openDictionarySearch = this.multiSelectLookupFn;
  }

  private openMultiSelectLookup(seed?: string): void {
    const dictionary = this.props?.dictionary || this.to?.dictionary;
    const fieldLabel = this.props?.label || this.to?.label;

    // Additional parameters for the modal, including display fields and filters
    const requestDisplayFields = this.props?.requestDisplayFields || this.to?.requestDisplayFields;
    const addlParams = requestDisplayFields
      ? {
          DisplayFields: requestDisplayFields,
          Filter: this.props?.filter || this.to?.filter,
          FilterParameter: this.props?.filterParameter || this.to?.filterParameter,
        }
      : {};

    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: this.dictionaryList[dictionary],
        lookuptitle: null,
        fieldLabelText: fieldLabel,
        seedValue: seed || null,
        selectionMode: 'multiple',
        searchSelectors: ['Code', 'Description'],
        ignoreList: [],
        addlParams,
      },
      'dictionary-lookup-modal',
      false
    );
    this.bsModalRef = this.modalService.show(DictLookupComponent, modalOptions);

    const openedModalRef = this.bsModalRef;
    this.subSink.sink = openedModalRef.onHide.pipe(take(1)).subscribe(() => {
      const selectedData: DictTerm[] = openedModalRef.content?.selectedData;
      if (selectedData?.length > 0) {
        for (const item of selectedData) {
          this.formControl.setValue(item);
        }
      }
    });
  }
}
