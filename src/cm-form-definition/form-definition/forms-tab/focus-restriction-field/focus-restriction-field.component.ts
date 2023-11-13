import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DictionaryService } from 'src/cm-services/public-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { FormControl, FormGroup } from '@angular/forms';
import { debounceTime, switchMap } from 'rxjs';
import { DictDisplayFields, DictLookupResults } from 'projects/cm-midas-api';

@Component({
  selector: 'cm-app-focus-restriction-field',
  templateUrl: './focus-restriction-field.component.html',
  styleUrls: ['./focus-restriction-field.component.scss'],
})
export class FocusRestrictionFieldComponent implements OnInit{
  @Input() focusRestrictionValue;
  @Output() ClickFocusRestrictionText = new EventEmitter<string>();
  protected focusModal: FormGroup;
  protected listDisable:boolean = false;
  protected beginValue: string = '';
  protected containsValue: string = '';
  public tableData: DictLookupResults['Results'][];
  constructor(private http:HttpClient, protected dictionaryService:DictionaryService){
    
  }

  ngOnInit(): void {
    this.focusModal = new FormGroup({
      focusRestricationField: new FormControl(),
    });
    this.dictionaryService.getfocusOutObs().subscribe(data => {    
      this.listDisable = false;
    });
  }

  focusInput(){
    if(this.focusModal.get('focusRestricationField').value !== '') {      
      const searchQuery = this.buildSearchValue(this.focusModal.get('focusRestricationField').value);
      this.dictonaryLookServiceCall(searchQuery);
    } else {
      this.tableData  = [];
      this.listDisable = false;
    }
  }

  focusOut(){
    this.listDisable = false;
  }

  onClickFocusRestriction() {
    this.ClickFocusRestrictionText.emit();
  }

  public buildSearchValue(value): string {
    return '['+ value;
  }

  public dictonaryLookServiceCall(inputValue: string, displayFields?: DictDisplayFields) {
    this.dictionaryService
      .getDictionary(
        DictionaryEnum.FocusRestriction,
        {
          DictNum: DictionaryEnum.FocusRestriction,
          Input: inputValue,
          DisplayFields: displayFields,
          SearchColumn:'Both'
        },
        false
      )
      .subscribe((response) => {
       if(response?.Results?.Dict?.length > 0){
        this.listDisable = true;
        this.tableData  = response?.Results?.Dict;
       }     
      });
  }

  public selectRow(row){
    this.listDisable = false;
    this.tableData = [];
    this.focusRestrictionValue = row?.DisplayValue;
    this.focusModal.patchValue({
      'focusRestricationField':row?.DisplayValue,
    });
  }
}
