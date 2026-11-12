import { Component, Optional, ViewChildren, QueryList, AfterViewInit, ChangeDetectionStrategy } from '@angular/core';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { DictionaryMultRComponent } from '../controls/dictionarymultr/dictionarymultr.component';
import { MultitextComponent } from '../controls/multitext/multitext.component';

@Component({
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  template: '',
})
export abstract class UiFaControlComponent implements AfterViewInit {
  /** Construct Current Instance
   * @param uiControlComponentService is the instance of uiControlComponentService which is used to emit changeevent for custom control
   */
  constructor(@Optional() protected uiControlComponentService?: UIControlComponentService) {}

  //get refrence of all the DictionaryMultrComponent
  @ViewChildren(DictionaryMultRComponent) dictMultrComponents: QueryList<DictionaryMultRComponent>;

  @ViewChildren(MultitextComponent) multitextComponents: QueryList<MultitextComponent>;

  ngAfterViewInit(): void {
    if (this.uiControlComponentService) {
      //looping dictMultrComponents viewchildren and automatically add all the dictionaryMultr fgName to the _dictMultrList of dictionaryMultrService
      [...this.dictMultrComponents, ...this.multitextComponents].forEach((uiComponent) => {
        this.uiControlComponentService?.addUIControlNameToList(uiComponent?.fgName);
      });
    }
  }
  /**
   * Emit the controlName via the subject in the uiControlComponentService
   * @param uiControlName
   */
  public onUIControlValueChange(uiControlName: string, uiControlValue: unknown) {
    this.uiControlComponentService?.onUIControlValueChange(uiControlName, uiControlValue);
  }
}
