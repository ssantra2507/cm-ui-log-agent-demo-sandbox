import { AfterViewInit, ChangeDetectorRef, Component, inject, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { ApplicationRef } from '@angular/core';
import { ControlContainer, FormGroupDirective } from '@angular/forms';
import { DictionaryMultRComponent } from 'src/cm-core/controls/dictionarymultr/dictionarymultr.component';
import { FormlyBaseComponent } from '../formly-base.component';

/** Formly wrapper for cm-dictionarymultr — multi-row dictionary selection */
@Component({
  standalone: false,
  selector: 'formly-field-dictionary-multr',
  viewProviders: [
    {
      provide: ControlContainer,
      useExisting: FormGroupDirective,
    },
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <cm-dictionarymultr
      #multr
      [fgName]="fieldID"
      [dictionary]="props.dictionary || to.dictionary"
      [fieldLabelText]="props.label ?? to.label ?? ''"
      [templateItem]="templateItem"
      [parentArray]="[]"
      displayField="Name"
      [filter]="props.filter || to.filter"
      [filterParameter]="props.filterParameter || to.filterParameter"
      [dictUserOID]="props.dictUserOID || to.dictUserOID"
      [dictLookupID]="props.dictLookupID || to.dictLookupID"
      [functionCode]="props.functionCode || to.functionCode"
      [searchIndices]="props.searchIndices || to.searchIndices"
      [sortColumnDirection]="props.sortColumnDirection || to.sortColumnDirection"
    ></cm-dictionarymultr>
  `,
})
export class FormlyDictionaryMultrComponent extends FormlyBaseComponent implements AfterViewInit {
  @ViewChild('multr') multr: DictionaryMultRComponent;

  private cdr = inject(ChangeDetectorRef);
  private appRef = inject(ApplicationRef);
  // dictKeyValue = 'Name' (first key), dictDisplaySuffix defaults to 'Name',
  // so dictDisplayValue = 'NameName'. Both keys must be present on every inserted group
  // or the [formControlName]="dictDisplayValue" binding finds no control.
  readonly templateItem = { Name: '', NameName: '' };

  ngAfterViewInit(): void {
    // cm-dictionarymultr.buildControl() runs in ngOnChanges (before AfterViewInit) and
    // registers its internal FormArray via direct object mutation on the parent FormGroup,
    // bypassing Angular's addControl API. Subscribe to the live fa after it is built.
    const fa = this.multr?.fa;
    if (fa) {
      this.subSink.sink = fa.valueChanges.subscribe(() => {
        // Force a full app tick so OnPush ancestors and the dictionarymultr template both update.
        this.appRef.tick();
      });
    }
  }
}
