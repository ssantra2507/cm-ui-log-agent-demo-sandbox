import { Component, OnInit, ViewEncapsulation, Input, Output, EventEmitter } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DictDisplayFields, DictLookupResults, DictionaryObject } from 'projects/cm-midas-api';
import { debounceTime } from 'rxjs';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { AuthenticationService, DictionaryService } from 'src/cm-services/public-api';

@Component({
  selector: 'cm-app-focus-restriction-modal',
  templateUrl: './focus-restriction-modal.component.html',
  styleUrls: ['./focus-restriction-modal.component.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class FocusRestrictionModalComponent implements OnInit {
  title: string;
  cancelbuttontext: string;
  protected dropDownValues: any = [
    { option: 'Name', name: 'Description' },
    { option: 'Code', name: 'Code' },
  ];
  protected tableData: DictLookupResults[];
  protected noRecord: boolean;
  protected selectedRowValue;
  protected selectedField;
  protected selectedDropValue = DictDisplayFields.DefaultValue;
  protected beginValue = '';
  protected containsValue = '';
  @Output() passEntry: EventEmitter<DictionaryObject> = new EventEmitter();
  protected modalForm: FormGroup;
  protected securityCheck: boolean;

  constructor(
    private dictionaryService: DictionaryService,
    protected modalRef: BsModalRef,
    private authenticationService: AuthenticationService
  ) {}

  ngOnInit() {
    this.modalForm = new FormGroup({
      Begin: new FormControl(),
      contains: new FormControl(),
      searchBy: new FormControl(),
    });
    this.dictionaryService
      .getDictionary(DictionaryEnum.FocusRestriction, { DictNum: DictionaryEnum.FocusRestriction }, false)
      .subscribe((response) => {
        if (response?.Results?.Dict?.length > 0) {
          this.tableData = response.Results.Dict;
        } else {
          this.noRecord = true;
        }
      });

    this.modalForm
      .get('Begin')
      .valueChanges.pipe(debounceTime(100))
      .subscribe((data) => {
        this.beginValue = data;
        const searchQuery = this.buildSearchValue();
        this.dictonaryLookServiceCall(searchQuery, this.selectedDropValue);
      });
    this.modalForm
      .get('contains')
      .valueChanges.pipe(debounceTime(100))
      .subscribe((data) => {
        this.containsValue = data;

        const searchQuery = this.buildSearchValue();
        this.dictonaryLookServiceCall(searchQuery, this.selectedDropValue);
      });
    this.securityCheck = this.authenticationService.hasFunctionOrWorklistFunctionSecurity('FD', true, false, false);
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
    this.dictionaryService
      .getDictionary(
        DictionaryEnum.FocusRestriction,
        {
          DictNum: DictionaryEnum.FocusRestriction,
          Input: inputValue,
          DisplayFields: displayFields,
        },
        false
      )
      .subscribe((response) => {
        if (response?.Results?.Dict?.length !== 0) {
          this.tableData = response.Results.Dict;
        } else {
          this.tableData = [];
          this.noRecord = true;
        }
      });
  }

  protected onSelectRow(event) {
    this.selectedRowValue = event.data;
  }

  protected onChangeDropDown(event) {
    this.selectedDropValue = event.target.value;
    const searchQuery = this.buildSearchValue();
    if (event.target.value !== 'none') {
      this.dictonaryLookServiceCall(searchQuery, this.selectedDropValue);
    } else {
      this.selectedDropValue = DictDisplayFields.DefaultValue;
      this.dictonaryLookServiceCall(searchQuery, DictDisplayFields.DefaultValue);
    }
  }

  protected onClickSelect() {
    this.passEntry.emit(this.selectedRowValue);
    this.close();
  }

  protected close(): void {
    this.modalRef.hide();
  }
}
