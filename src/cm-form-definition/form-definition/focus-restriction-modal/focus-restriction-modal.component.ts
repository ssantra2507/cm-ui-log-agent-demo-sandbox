import { Component, OnInit, ViewEncapsulation, Input, Output, EventEmitter } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DictDisplayFields } from 'projects/cm-midas-api';
import { debounceTime } from 'rxjs';
import { Dictionaries, DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { ModalResponseButton } from 'src/cm-core/classes/utilities';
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
  protected tableData;
  protected noRecord: boolean;
  protected selectedRowValue;
  protected selectedField;
  protected selectedDropValue = DictDisplayFields.DefaultValue;
  protected beginValue = '';
  protected containsValue = '';
  @Output() passEntry: any = new EventEmitter();
  protected mform: FormGroup;
  value: string = '';
  @Input() user;
  constructor(
    private dictionaryService: DictionaryService,
    protected modalRef: BsModalRef,
    private authenticationService: AuthenticationService
  ) {}

  ngOnInit() {
    this.mform = new FormGroup({
      Begin: new FormControl(),
      contains: new FormControl(),
      searchBy: new FormControl(),
    });
    this.dictionaryService
      .getDictionary(DictionaryEnum.FocusRestriction, { DictNum: DictionaryEnum.FocusRestriction }, false)
      .subscribe((response) => {
        if (response.Results.Dict.length > 0) {
          this.tableData = response.Results.Dict;
        } else {
          this.noRecord = true;
        }
      });

    this.mform
      .get('Begin')
      .valueChanges.pipe(debounceTime(500))
      .subscribe((data) => {
        this.beginValue = data;
        const searchQuery = this.buildSearchQuery();
        this.dictonaryLookServiceCall(searchQuery, this.selectedDropValue);

        // console.log('Begin', data);
        // this.beginValue = '';
        // this.beginValue = this.containsValue ? `${data}` + '[' + this.containsValue : data;
        // console.log('beginValue', this.beginValue);

        // this.dictonaryLookServiceCall(this.beginValue, this.selectedDropValue);
      });
    this.mform
      .get('contains')
      .valueChanges.pipe(debounceTime(500))
      .subscribe((data) => {
        this.containsValue = data;
        console.log('contains', data);
        // if (data === '') {
        //   this.containsValue = '';
        //   this.checkInputStatus();
        // } else {
        //   this.containsValue = '';
        //   this.containsValue = this.beginValue ? this.beginValue + `[${data}` : `[${data}`;
        //   this.dictonaryLookServiceCall(this.containsValue, this.selectedDropValue);
        // }
        const searchQuery = this.buildSearchQuery();
        this.dictonaryLookServiceCall(searchQuery, this.selectedDropValue);
        console.log('containsValue', this.containsValue);
      });

    // console.log(
    //   this.authenticationService.hasFunctionOrWorklistFunctionSecurity(, true, false, false)
    // );
  }

  private buildSearchQuery(): string {
    let searchQuery = '';
    if (this.beginValue) {
      searchQuery = this.beginValue.trim();
    }
    if (this.containsValue) {
      if (!this.containsValue.startsWith('[')) {
        searchQuery += '[';
      }
      searchQuery += this.containsValue.trim();
    }

    return searchQuery;
  }

  private checkInputStatus() {
    if (this.beginValue !== '') {
      this.dictonaryLookServiceCall(this.beginValue, DictDisplayFields.DefaultValue);
    }
    if (this.containsValue !== '') {
      this.dictonaryLookServiceCall(this.containsValue, DictDisplayFields.DefaultValue);
    }
  }

  dictonaryLookServiceCall(inputValue: string, displayFields?: DictDisplayFields) {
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
        if (response.Results.Dict.length !== 0) {
          this.tableData = response.Results.Dict;
        } else {
          this.tableData = [];
          this.noRecord = true;
        }
      });
  }

  onSelectRow(event) {
    this.selectedRowValue = event.data;
  }

  onChangeDropDown(event) {
    this.selectedDropValue = event.target.value;
    const searchQuery = this.buildSearchQuery();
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

  public close(): void {
    this.modalRef.hide();
  }
}
