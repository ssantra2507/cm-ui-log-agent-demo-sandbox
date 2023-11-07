import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DictionaryService } from 'src/cm-services/public-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { FormControl, FormGroup } from '@angular/forms';
import { debounceTime, switchMap } from 'rxjs';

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
  constructor(private http:HttpClient, private dictionaryService:DictionaryService){}

  ngOnInit(): void {
    this.focusModal = new FormGroup({
      focusRestricationField: new FormControl(),
    });
  }

  onInput(event){
    console.log(event);
    // this.dictionaryService
    //   .getDictionary(DictionaryEnum.FocusRestriction, { DictNum: DictionaryEnum.FocusRestriction, SearchColumn: 'description' }, false)
    //   .subscribe((response) => {
    //     this.listDisable = true;
    //     console.log(response);
    //   });

    this.subSink.sink = this.focusModal
      .get('focusRestricationField')
      .valueChanges.pipe(
        debounceTime(300),
        switchMap((value: string) => {
          const searchQuery = this.buildSearchValue();
          this.dictonaryLookServiceCall(searchQuery, this.selectedDropValue);
          return value;
        })
      )
      .subscribe();
  }
  onClickFocusRestriction() {
    this.ClickFocusRestrictionText.emit();
  }
}
