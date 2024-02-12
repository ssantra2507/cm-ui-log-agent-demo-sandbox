import { ChangeDetectorRef, Component, Input, OnInit } from '@angular/core';
import { SelectItem } from 'primeng/api';
import { map } from 'rxjs';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { SubSink } from 'subsink';
@Component({
  selector: 'cm-app-pdropdown-general',
  templateUrl: './pdropdown-general.component.html',
  styleUrls: ['./pdropdown-general.component.scss'],
})
export class PdropdownGeneralComponent implements OnInit {
  @Input() lbldictonaryValue;
  @Input() lblGroupName;
  @Input() placeholder;
  @Input() lbldropdownData;
  lblSelect: SelectItem[] = [];
  private subSink = new SubSink();
  /** constructor for the control (does nothing right now) */
  constructor(
    private cdRef: ChangeDetectorRef,
    private formDefinitionService: FormDefinitionService,
    private fieldTabService: FieldTabService
  ) {}

  ngOnInit(): void {
    this.dropdownLoad();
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
    // this.subSink.sink = this.formDefinitionService.getDropdownlist(this.lbldictonaryValue).subscribe((response) => {
    //   this.lblSelect = [emptyListElement, ...response];
    //   });

    // this.lbldictonaryData = this.formDefinitionService
    //   ?.getDropdownlist(this.lbldictonaryValue)
    //   ?.pipe(
    //     map((res) => {
    //       // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    //       return res?.Results?.Dict;
    //     })
    //   )
    //   .subscribe((response) => {
    //     this.lblSelect = [emptyListElement, ...response];
    //     this.subSink.sink?.unsubscribe();
    //   });
  }
}
