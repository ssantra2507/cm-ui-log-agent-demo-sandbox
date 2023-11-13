import { Component, OnInit, ViewEncapsulation, Output, EventEmitter, OnDestroy } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DictDisplayFields, DictLookupResults, DictionaryObject } from 'projects/cm-midas-api';
import { debounceTime, switchMap } from 'rxjs';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { DictionaryService } from 'src/cm-services/public-api';
import { SubSink } from 'subsink';
import { Utilities } from 'src/cm-core/classes/utilities';
import { Dictionary } from 'projects/cm-midas-api';
import { FocusRestrictionInnerModalComponent } from '../forms-tab/focus-restriction-inner-modal/focus-restriction-inner-modal.component';
import { ADD_TITLE, DICTIONARY_NAME, EDIT_TITLE } from './focus-restriction.modal.const';

@Component({
  selector: 'cm-app-focus-restriction-modal',
  templateUrl: './focus-restriction-modal.component.html',
  styleUrls: ['./focus-restriction-modal.component.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class FocusRestrictionModalComponent implements OnInit, OnDestroy {
  public title: string;
  public cancelbuttontext: string;
  protected dropDownValues = [
    { option: 'Code', name: 'Code' },
    { option: 'Description', name: 'Description' },
  ];
  public tableHeader: string[];
  public tableData: DictLookupResults['Results'][];
  public noRecord: boolean;
  public selectedRowValue;
  public selectedField;
  public selectedDropValue = DictDisplayFields.DefaultValue;
  public beginValue: string = '';
  public containsValue: string = '';
  @Output() passEntry: EventEmitter<DictionaryObject> = new EventEmitter();
  public modalForm: FormGroup;
  public securityCheck: boolean = false;
  private subSink = new SubSink();
  protected isRowSelectedCheck:boolean = true;

  constructor(
    private dictionaryService: DictionaryService,
    protected modalRef: BsModalRef,
    private modalService: BsModalService
  ) {}
  ngOnInit() {
    this.disableEditMode();
    this.modalForm = new FormGroup({
      Begin: new FormControl(),
      contains: new FormControl(),
      searchBy: new FormControl(),
    });
    this.subSink.sink = this.dictionaryService
      .getDictionary(DictionaryEnum.FocusRestriction, { DictNum: DictionaryEnum.FocusRestriction, SearchColumn: 'description' }, false)
      .subscribe((response) => {
        if (response?.Results?.Dict?.length > 0) {
          this.tableData = response.Results.Dict;
          this.tableHeader = response.ColumnHeaders;
        } else {
          this.noRecord = true;
        }
      });

    this.subSink.sink = this.modalForm
      .get('Begin')
      .valueChanges.pipe(
        debounceTime(300),
        switchMap((val: string) => {
          this.beginValue = val;
          const searchQuery = this.buildSearchValue();
          this.dictonaryLookServiceCall(searchQuery, this.selectedDropValue);
          return val;
        })
      )
      .subscribe();
    this.subSink.sink = this.modalForm
      .get('contains')
      .valueChanges.pipe(
        debounceTime(300),
        switchMap((value: string) => {
          this.containsValue = value;
          const searchQuery = this.buildSearchValue();
          this.dictonaryLookServiceCall(searchQuery, this.selectedDropValue);
          return value;
        })
      )
      .subscribe();
  }
  private buildSearchValue(): string {
    let searchValue = '';
    if (this.beginValue) {
      searchValue = this.beginValue.trim();
    }
    if (this.containsValue) {
      if (!this.containsValue.startsWith('[')) {
        searchValue += '[';
      }
      searchValue += this.containsValue.trim();
    }

    return searchValue;
  }
  private dictonaryLookServiceCall(inputValue: string, displayFields?: DictDisplayFields) {
    this.subSink.sink = this.dictionaryService
      .getDictionary(
        DictionaryEnum.FocusRestriction,
        {
          DictNum: DictionaryEnum.FocusRestriction,
          Input: inputValue,
          SearchColumn: displayFields,
        },
        false
      )
      .subscribe((response) => {
        if (response?.Results?.Dict?.length) {
          this.tableData = response.Results.Dict;
        } else {
          this.tableData = [];
          this.noRecord = true;
        }
      });
  }
  protected onSelectRow(event) {
    this.selectedRowValue = event.data;
    this.isRowSelectedCheck = false;
  }
  protected onChangeDropDown(event) {
    this.selectedDropValue = event.target.value;
    const searchQuery = this.buildSearchValue();
    if (event === 'Code') {
      this.dictonaryLookServiceCall(searchQuery, this.selectedDropValue);
    } else {
      this.selectedDropValue = DictDisplayFields.DefaultValue;
      this.dictonaryLookServiceCall(searchQuery, DictDisplayFields.DefaultValue);
    }
  }
  protected onClickSelect() {
    this.passEntry.emit(this.selectedRowValue);
    this.dictionaryService?.selectedValuePass(this.selectedRowValue);
    this.close();
  }
  protected close(): void {
    this.modalRef.hide();
  }
  ngOnDestroy() {
    this.subSink.unsubscribe();
  }
  public triggerModal(): void {
    this.close();
    const modalOptions = Utilities.getModalOptions(
      {
        title: ADD_TITLE,
        restrictionData: {
          desc: '',
          code: '',
          OID: 0
        },
        dictionaryType: Dictionary.FocusRestriction105,
        dictionaryName: DICTIONARY_NAME
      },
      'focus-restriction-inner-modal'
    );
    modalOptions.ignoreBackdropClick = true;
    this.modalRef = this.modalService.show<FocusRestrictionInnerModalComponent>(FocusRestrictionInnerModalComponent, modalOptions);
    this.subSink.sink = this.modalService.onHidden.subscribe();
  }
  public editDictionaryEntry(dictionaryData): void {
    this.close();
    const modalOptions = Utilities.getModalOptions(
      {
        title: EDIT_TITLE,
        restrictionData: {
          desc: dictionaryData.Description,
          code: dictionaryData.Code,
          OID: dictionaryData.OID
          },
        inEditMode: true,
        dictionaryType: Dictionary.FocusRestriction105,
        dictionaryName: DICTIONARY_NAME
      },
      'focus-restriction-inner-modal'
    );
    modalOptions.ignoreBackdropClick = true;
    this.modalRef = this.modalService.show<FocusRestrictionInnerModalComponent>(FocusRestrictionInnerModalComponent, modalOptions);
    this.subSink.sink = this.modalService.onHidden.subscribe();
  }

  public disableEditMode(): void {
    this.subSink.sink = this.dictionaryService.hasAddOrEditPermission(Dictionary.FocusRestriction105).subscribe((allowed: boolean) => {
      this.securityCheck = allowed;
    });
  }
}
