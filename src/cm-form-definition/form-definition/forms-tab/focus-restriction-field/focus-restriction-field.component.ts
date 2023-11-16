import { Component, EventEmitter, Input, OnInit, OnChanges, Output, ViewEncapsulation} from '@angular/core';
import { DictionaryService } from 'src/cm-services/public-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { FormControl, FormGroup } from '@angular/forms';
import { DictDisplayFields, DictLookupResults } from 'projects/cm-midas-api';

@Component({
  selector: 'cm-app-focus-restriction-field',
  templateUrl: './focus-restriction-field.component.html',
  styleUrls: ['./focus-restriction-field.component.scss'],
  encapsulation:ViewEncapsulation.None
})
export class FocusRestrictionFieldComponent implements OnInit, OnChanges{
  @Input() focusRestrictionValue;
  @Output() ClickFocusRestrictionText = new EventEmitter<string>();
  protected focusModal: FormGroup;
  protected listDisable:boolean = false;
  protected closeIcon:boolean = false;
  protected TooltipDisable:boolean;
  protected beginValue: string = '';
  protected containsValue: string = '';
  public tableData: DictLookupResults['Results'][];
  public tableValues = [];
  constructor(protected dictionaryService:DictionaryService){
  }
  ngOnInit(): void {
    this.focusModal = new FormGroup({
      focusRestricationField: new FormControl(),
    });
    this.dictionaryService.getfocusOutObs().subscribe(() => {
      this.listDisable = false;
    });
  }

  ngOnChanges(){
    if(this.focusRestrictionValue){
      this.closeIcon = true;
    }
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

  close(){
    this.closeIcon = false;
    this.focusModal.patchValue({
      focusRestricationField:null
    });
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
        this.tableData = response?.Results?.Dict;
        this.tableData.forEach((each) => {
          if(each){
            this.tableValues?.push({DisplayValue:each?.DisplayValue, OID:each?.OID, isDisable:each?.DisplayValue.length <= 21 ? true : false});
          }
        });
      }
    });
  }
  public selectRow(row){
    this.listDisable = false;
    this.closeIcon = true;
    this.tableData = [];
    this.focusRestrictionValue = row?.DisplayValue;
    this.focusModal.patchValue({
      focusRestricationField:row?.DisplayValue,
    });
  }
}
