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

  ngOnInit(): void {
    this.dropdownLoad('lblStyle');
    this.dropdownLoad('lblSize');
    this.dropdownLoad('lblColor');
  }
  dropdownOnChange(definitionGridData, dropval) {
    if (dropval === 1) {
      const searchValue = definitionGridData.get('LabelFont')?.get('Name')?.value;
      const foundObject = this.fieldTabService.setDropdownList(searchValue, this.lblFont);
      definitionGridData.get('LabelFont')?.patchValue(foundObject[0]);
    } else if (dropval === 2) {
      const searchValue = definitionGridData.get('LabelStyle')?.get('Name')?.value;
      const foundObject = this.fieldTabService.setDropdownList(searchValue, this.lblStyle);
      definitionGridData.get('LabelStyle')?.patchValue(foundObject[0]);
    } else if (dropval === 3) {
      const searchValue = definitionGridData.get('LabelSize')?.get('Name')?.value;
      const foundObject = this.fieldTabService.setDropdownList(searchValue, this.lblSize);
      definitionGridData.get('LabelStyle')?.patchValue(foundObject[0]);
    } else if (dropval === 4) {
      const searchValue = definitionGridData.get('LabelColor')?.get('Name')?.value;
      const foundObject = this.fieldTabService.setDropdownList(searchValue, this.lblColor);
      definitionGridData.get('LabelStyle')?.patchValue(foundObject[0]);
    }
  }
  dropdownLoad(dropdownType) {
    console.log('test');
    const emptyListElement = { OID: '', DisplayValue: '', Code: '', Description: '' };
    if (dropdownType === 'lblFont') {
      this.FunctionCode = Dictionary.RdedFont2100;
    } else if (dropdownType === 'lblStyle') {
      this.FunctionCode = Dictionary.RdedFontStyle2101;
    } else if (dropdownType === 'lblSize') {
      this.FunctionCode = Dictionary.RdedFontSize2102;
    } else if (dropdownType === 'lblColor') {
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
        if (dropdownType === 'lblFont') {
          this.lblFont = this.lblSelect;
        } else if (dropdownType === 'lblStyle') {
          this.lblStyle = this.lblSelect;
        } else if (dropdownType === 'lblSize') {
          this.lblSize = this.lblSelect;
        } else if (dropdownType === 'lblColor') {
          this.lblColor = this.lblSelect;
        }
        dropDownListApi.unsubscribe();
      });
  }
}
