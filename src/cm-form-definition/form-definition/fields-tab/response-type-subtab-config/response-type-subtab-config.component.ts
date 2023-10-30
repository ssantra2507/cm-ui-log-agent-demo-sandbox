import { Component, Input, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';

@Component({
  selector: 'cm-app-response-type-subtab-config',
  templateUrl: './response-type-subtab-config.component.html',
  styleUrls: ['./response-type-subtab-config.component.scss'],
})
export class ResponseTypeSubtabConfigComponent implements OnInit {
  @Input() index;
  @Input() theForm;
  @Input() defGridRowData;

  private functionCode;
  private isRDE: boolean = false;
  private rdeFormMandatoryFields;

  constructor(
    private formDefinitionService: FormDefinitionService,
    private fieldTabService: FieldTabService,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode');
    this.isRDE = this.fieldTabService.isRDEForm(this.functionCode);
    this.rdeFormMandatoryFields = this.rdeService.getRDEFormTypeMandatoryFields(this.functionCode);
  }

  private isMandatoryFieldDisabled(rowData) {
    return this.fieldTabService.checkRDEDBFormFields(rowData, this.isRDE, this.rdeFormMandatoryFields);
  }
}
