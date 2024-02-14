import { ChangeDetectorRef, Component, Input, OnInit, forwardRef } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import { SelectItem } from 'primeng/api';
import { map } from 'rxjs';
import { UIControlComponent } from 'src/cm-core/controls/uicontrol.component';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
//import { SubSink } from 'subsink';

@Component({
  selector: 'cm-app-pdropdown-general',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => PdropdownGeneralComponent),
      multi: true,
    },
  ],
  templateUrl: './pdropdown-general.component.html',
  styleUrls: ['./pdropdown-general.component.scss'],
})
export class PdropdownGeneralComponent extends UIControlComponent<string> implements OnInit {
  @Input() lbldictonaryValue;
  @Input() lblGroupName;
  @Input() lbldropdownData;
  lblSelect: SelectItem[] = [];
  // private subSink = new SubSink();
  /** constructor for the control (does nothing right now) */
  constructor(
    private cdRef: ChangeDetectorRef,
    private formDefinitionService: FormDefinitionService,
    private fieldTabService: FieldTabService
  ) {
    super();
  }

  ngOnInit(): void {
    this.dropdownLoad();
  }
  /** value getter */
  public get value(): string {
    return this._value;
  }

  /** value setter */
  public set value(val: string) {
    if (this._value !== val) {
      this._value = val;
    }
  }
  dropdownOnChange(definitionGridData, dropval, selectedDropdownVal) {
    const searchValue = definitionGridData.get(dropval)?.get('Name')?.value;
    const foundObject = this.fieldTabService.setDropdownList(searchValue, selectedDropdownVal);
    definitionGridData.get(dropval)?.patchValue(foundObject[0]);
  }
  dropdownLoad() {
    const emptyListElement = { OID: '', DisplayValue: '', Code: '', Description: '' };
    this.subSink.add(
      this.formDefinitionService
        ?.getDropdownlist(this.lbldictonaryValue)
        ?.pipe(
          map((res) => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-return
            return res?.Results?.Dict;
          })
        )
        .subscribe((response) => {
          this.lblSelect = [emptyListElement, ...response];
          this.subSink.sink?.unsubscribe();
        })
    );
  }
  public onChange(event) {
    this.value = event.srcElement.value;
  }
}
