import { Component, OnInit, ViewEncapsulation, Output, EventEmitter, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DictDisplayFields, DictLookupResults } from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { debounceTime, switchMap } from 'rxjs';
import { DictionaryObject } from 'src/cm-model/form-definition';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { DictionaryService } from 'src/cm-services/public-api';
import { SubSink } from 'subsink';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { Dictionary } from 'projects/cm-midas-api';
import { FocusRestrictionInnerModalComponent } from '../forms-tab/focus-restriction-inner-modal/focus-restriction-inner-modal.component';
import { ADD_TITLE, DICTIONARY_NAME, EDIT_TITLE } from './focus-restriction.modal.const';
import { FocusRestrictionModalTestIds } from './focus-restriction-modal.testids';

@Component({
  standalone: false,
  selector: 'cm-app-focus-restriction-modal',
  templateUrl: './focus-restriction-modal.component.html',
  styleUrls: ['./focus-restriction-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  encapsulation: ViewEncapsulation.None,
})
export class FocusRestrictionModalComponent implements OnInit, OnDestroy {
  readonly testIds: Readonly<Record<string, string>> = FocusRestrictionModalTestIds;


  public title: string;
  public cancelbuttontext: string;
  protected dropDownValues = [
    { option: 'Code', name: 'Code' },
    { option: 'Description', name: 'Description' },
  ];
  public tableHeader: string[];
  public tableData: DictLookupResults['Results'][] = [];
  public noRecord: string;
  public selectedRowValue;
  /** OID of the restriction already on the definition; its row is shown disabled, as `cm-dictionary` does. */
  public selectedOID: number;
  public selectedField;
  public selectedDropValue = DictDisplayFields.Description;
  public beginValue: string = '';
  public containsValue: string = '';
  @Output() passEntry: EventEmitter<DictionaryObject> = new EventEmitter();
  public modalForm: FormGroup;
  public securityCheck: boolean = false;
  private subSink = new SubSink();
  protected isRowSelectedCheck: boolean = true;
  public isTabDevice: boolean = false;
  tooltipVar: boolean;
  constructor(
    private dictionaryService: DictionaryService,
    protected modalRef: BsModalRef,
    private modalService: BsModalService,
    private helpService: HelpService
  ) {
    this.isTabDevice = isIOSDevice();
  }
  ngOnInit() {
    this.disableEditMode();
    this.modalForm = new FormGroup({
      Begin: new FormControl(),
      contains: new FormControl(),
      searchBy: new FormControl(),
    });
    this.modalForm?.patchValue({
      searchBy: this.dropDownValues[1]?.name,
    });
    this.noRecord = 'no-records';
    this.subSink.sink = this.dictionaryService
      .getDictionary(
        DictionaryEnum.FocusRestriction,
        { DictNum: DictionaryEnum.FocusRestriction, SearchColumn: 'description' },
        false
      )
      .subscribe((response) => {
        if (response?.Results?.Dict?.length > 0) {
          this.tableData = response?.Results?.Dict;
          this.tableHeader = response?.ColumnHeaders;
          this.noRecord = '';
        } else {
          this.noRecord = 'no-records';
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
  public buildSearchValue(): string {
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
  public dictonaryLookServiceCall(inputValue: string, displayFields?: DictDisplayFields) {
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
          this.tableData = response?.Results?.Dict;
          this.noRecord = '';
        } else {
          this.tableData = [];
          this.noRecord = 'no-records';
        }
      });
  }
  /** Mirrors `DictLookupComponent.rowDisabled`: the current value can't be re-selected. OID may arrive as a string. */
  public isRowDisabled(row): boolean {
    return !!Number(this.selectedOID) && Number(row?.OID) === Number(this.selectedOID);
  }
  public onSelectRow(event) {
    this.selectedRowValue = event?.data;
    this.isRowSelectedCheck = false;
  }
  public unSelectRow() {
    this.selectedRowValue = '';
    this.isRowSelectedCheck = true;
  }
  public onChangeDropDownValue(event) {
    this.selectedDropValue = event;
    const searchQuery = this.buildSearchValue();
    if (event === 'Code') {
      this.dictonaryLookServiceCall(searchQuery, this.selectedDropValue);
    }else if(event === 'Description'){
      this.dictonaryLookServiceCall(searchQuery, this.selectedDropValue);
    }
     else {
      this.selectedDropValue = DictDisplayFields.DefaultValue;
      this.dictonaryLookServiceCall(searchQuery, DictDisplayFields.DefaultValue);
    }
  }
  public onClickSelect() {
    this.passEntry.emit(this.selectedRowValue);
    this.dictionaryService?.selectedValuePass(this.selectedRowValue);
    this.close();
  }
  public close(): void {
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
          OID: 0,
        },
        dictionaryType: Dictionary.FocusRestriction105,
        dictionaryName: DICTIONARY_NAME,
      },
      'focus-restriction-inner-modal modal-dialog-centered center'
    );
    modalOptions.ignoreBackdropClick = true;
    this.modalRef = this.modalService.show<FocusRestrictionInnerModalComponent>(
      FocusRestrictionInnerModalComponent,
      modalOptions
    );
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
          OID: dictionaryData.OID,
        },
        inEditMode: true,
        dictionaryType: Dictionary.FocusRestriction105,
        dictionaryName: DICTIONARY_NAME,
      },
      'focus-restriction-inner-modal modal-dialog-centered center'
    );
    modalOptions.ignoreBackdropClick = true;
    this.modalRef = this.modalService.show<FocusRestrictionInnerModalComponent>(
      FocusRestrictionInnerModalComponent,
      modalOptions
    );
    this.subSink.sink = this.modalService.onHidden.subscribe();
  }

  public disableEditMode(): void {
    this.subSink.sink = this.dictionaryService
      .hasAddOrEditPermission(Dictionary.FocusRestriction105)
      .subscribe((allowed: boolean) => {
        this.securityCheck = allowed;
      });
  }
  disableTooltip(elementRef) {
    let cm_TooltipElement = elementRef?.querySelector('.focus-restriction');
    this.tooltipVar = cm_TooltipElement?.offsetWidth >= cm_TooltipElement?.scrollWidth;
  }

  public helpIconClick(): void {
    this.helpService?.loadHelpDocument('');
  }
  ngDestory() {
    this.modalService.hide();
  }
}
