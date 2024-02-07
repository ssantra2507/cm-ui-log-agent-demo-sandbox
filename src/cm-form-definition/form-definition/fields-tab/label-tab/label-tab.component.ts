import { ChangeDetectorRef, Component, Input, OnInit } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { map, take } from 'rxjs';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { SelectItem } from 'primeng/api';
import { Dictionary } from 'projects/cm-midas-api';

@Component({
  selector: 'cm-app-label-tab',
  templateUrl: './label-tab.component.html',
  styleUrls: ['./label-tab.component.scss'],
})
export class LabelTabComponent implements OnInit {
  FunctionCode = Dictionary.RdedFont2100;
  lblSelect: SelectItem[] = [];

  multiDropdowns = {
    lblFont: [],
    lblStyle: [],
    lblSize: [],
    lblColor: [],
  };

  constructor(
    protected modalService: BsModalService,
    private cdRef: ChangeDetectorRef,
    public formDefinitionService: FormDefinitionService,
    private fieldTabService: FieldTabService
  ) {}
  @Input() definitionGridData: FormGroup;
  ngOnInit() {
    this.dropdownLoad(Dictionary.RdedFont2100);
    this.dropdownLoad(Dictionary.RdedFontStyle2101);
    this.dropdownLoad(Dictionary.RdedFontSize2102);
    this.dropdownLoad(Dictionary.RdedColor2103);
  }
  dropdownOnChange(definitionGridData, dropval, selectedDropdownVal) {
    const searchValue = definitionGridData.get(dropval)?.get('Name')?.value;
    const foundObject = this.fieldTabService.setDropdownList(searchValue, selectedDropdownVal);
    definitionGridData.get(dropval)?.patchValue(foundObject[0]);
  }
  dropdownLoad(funcValue) {
    const emptyListElement = { OID: '', DisplayValue: '', Code: '', Description: '' };
    this.FunctionCode = funcValue;
    const labelData = this.formDefinitionService
      ?.getDropdownlist(this.FunctionCode)
      ?.pipe(
        map((res) => {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          return res?.Results?.Dict;
        }),
        take(1)
      )
      .subscribe((response) => {
        this.lblSelect = [emptyListElement, ...response];
        if (funcValue === Dictionary.RdedFont2100) {
          this.multiDropdowns.lblFont = this.lblSelect;
        } else if (funcValue === Dictionary.RdedFontStyle2101) {
          this.multiDropdowns.lblStyle = this.lblSelect;
        } else if (funcValue === Dictionary.RdedFontSize2102) {
          this.multiDropdowns.lblSize = this.lblSelect;
        } else if (funcValue === Dictionary.RdedColor2103) {
          this.multiDropdowns.lblColor = this.lblSelect;
        }
        labelData.unsubscribe();
      });
  }
}
