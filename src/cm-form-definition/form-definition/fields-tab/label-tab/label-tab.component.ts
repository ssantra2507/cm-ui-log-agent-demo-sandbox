import { ChangeDetectorRef, Component, Input, OnInit } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { map } from 'rxjs';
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
  lblFont: SelectItem[] = [];
  lblStyle: SelectItem[] = [];
  lblSize: SelectItem[] = [];
  lblColor: SelectItem[] = [];
  constructor(
    protected modalService: BsModalService,
    private cdRef: ChangeDetectorRef,
    public formDefinitionService: FormDefinitionService,
    private fieldTabService: FieldTabService
  ) {}
  @Input() definitionGridData: FormGroup;
  ngOnInit() {
    this.dropdownLoad('labelFont');
    this.dropdownLoad('labelStyle');
    this.dropdownLoad('labelSize');
    this.dropdownLoad('labelColor');
  }
  dropdownOnChange(definitionGridData, dropval) {
    const searchValue = definitionGridData.get(dropval)?.get('Name')?.value;
    const foundObject = this.fieldTabService.setDropdownList(searchValue, this.lblFont);
    definitionGridData.get(dropval)?.patchValue(foundObject[0]);
  }
  dropdownLoad(dropdownType) {
    const emptyListElement = { OID: '', DisplayValue: '', Code: '', Description: '' };
    if (dropdownType === 'labelFont') {
      this.FunctionCode = Dictionary.RdedFont2100;
    } else if (dropdownType === 'labelStyle') {
      this.FunctionCode = Dictionary.RdedFontStyle2101;
    } else if (dropdownType === 'labelSize') {
      this.FunctionCode = Dictionary.RdedFontSize2102;
    } else if (dropdownType === 'labelColor') {
      this.FunctionCode = Dictionary.RdedColor2103;
    }
    const dropDownListApi = this.formDefinitionService
      ?.getDropdownlist(this.FunctionCode)
      ?.pipe(
        map((res) => {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          return res?.Results?.Dict;
        })
      )
      .subscribe((response) => {
        this.lblSelect = [emptyListElement, ...response];
        if (dropdownType === 'labelFont') {
          this.lblFont = this.lblSelect;
        } else if (dropdownType === 'labelStyle') {
          this.lblStyle = this.lblSelect;
        } else if (dropdownType === 'labelSize') {
          this.lblSize = this.lblSelect;
        } else if (dropdownType === 'labelColor') {
          this.lblColor = this.lblSelect;
        }
        dropDownListApi.unsubscribe();
      });
  }
}
