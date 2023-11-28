import { Component } from '@angular/core';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';

@Component({
  selector: 'cm-app-buttons',
  templateUrl: './buttons.component.html',
  styleUrls: ['./buttons.component.scss'],
})
export class ButtonsTabComponent {
  constructor(public formDefinitionService: FormDefinitionService) {}
  onCancel() {}
  onSaveCont() {
    this.formDefinitionService.triggersaveAndContinue();
  }
  onSaveClose() {
    this.formDefinitionService.triggersaveAndClose();
  }
}
