import {
  Component,
  Input,
  OnInit,
  ViewEncapsulation,
  OnChanges,
  SimpleChanges,
  ChangeDetectionStrategy,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { MidasFunctions } from 'projects/cm-midas-api';
import { RdeService } from 'src/cm-services/core/rde.service';
import { FormGroup } from '@angular/forms';

@Component({
  selector: 'cm-app-response-type-subtab-config',
  templateUrl: './response-type-subtab-config.component.html',
  styleUrls: ['./response-type-subtab-config.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResponseTypeSubtabConfigComponent implements OnInit, OnChanges {
  @Input() defGridRowData: FormGroup;
  @Input() isInquiryMode;
  @Input() screenModeValue;
  @Input() index;
  @Input() selectedResponse;

  private functionCode;
  private isRDE: boolean = false;
  private rdeFormMandatoryFields;
  private isESD = false;
  tabSetConfig = [];
  responseType;
  responseTypeTabs;

  constructor(
    private formDefinitionService: FormDefinitionService,
    private fieldTabService: FieldTabService,
    private route: ActivatedRoute,
    private rdeService: RdeService
  ) {}

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode');
    this.isRDE = this.fieldTabService.isRDEForm(this.functionCode);
    this.rdeFormMandatoryFields = this.rdeService.getRDEFormTypeMandatoryFields(this.functionCode);
    this.isESD = this.functionCode === MidasFunctions.ESD;
    this.responseType = this.defGridRowData?.get('ResponseValidation')?.get('Name')?.value;
    this.responseTypeTabs = this.formDefinitionService?.getResponseTypeSubtabConfig(this.functionCode, this.isRDE);
    this.updateResponseTab();
    this.checkMandatoryField();
  }

  private checkMandatoryField() {
    if (this.isMandatoryFieldDisabled(this.defGridRowData) || this.isReadOnlyDisabled(this.responseType)) {
      this.defGridRowData?.get('Mandatory')?.disable();
    } else {
      this.defGridRowData?.get('Mandatory')?.enable();
    }
  }
  private updateResponseTab() {
    Object.keys(this.responseTypeTabs).forEach((tabKey) => {
      if (tabKey === this.responseType) {
        const headerData = this.responseTypeTabs[tabKey]?.split('|');
        if (headerData && headerData.length > 0) {
          this.tabSetConfig = headerData.map((tabName, index) => {
            return { tabTitle: tabName, id: index };
          });
        }
      }
    });
  }

  public isMandatoryFieldDisabled(rowData) {
    let isDisabled: boolean = false;
    isDisabled =
      this.fieldTabService?.checkRDEDBFormFields(rowData, this.isRDE, this.rdeFormMandatoryFields) ||
      (this.isESD && rowData?.value?.SystemField);
    return isDisabled;
  }

  public isReadOnlyDisabled(resType: string): boolean {
    let isReadOnlyEnabled: boolean = false;
    isReadOnlyEnabled =
      this.isInquiryMode || this.formDefinitionService?.checkValidity(resType, 'ExcludeFromMandatory');
    return isReadOnlyEnabled;
  }
  ngOnChanges(changes: SimpleChanges) {
    if (changes?.selectedResponse?.currentValue) {
      this.responseType = changes?.selectedResponse?.currentValue?.responseType;
      this.tabSetConfig = [];
      if (this.responseTypeTabs) {
        this.updateResponseTab();
      }
      this.checkMandatoryField();
    }
  }

  checkSubTabshow(tabName) {
    return this.tabSetConfig.length > 0 && this.tabSetConfig.filter((tab) => tab.tabTitle === tabName).length > 0;
  }
}
