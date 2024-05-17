import { CUSTOM_ELEMENTS_SCHEMA, Component, ViewEncapsulation } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CheckboxModule } from 'primeng/checkbox';
import { ListboxModule } from 'primeng/listbox';
import { RadioButtonModule } from 'primeng/radiobutton';

@Component({
  selector: 'cm-app-payer-information',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  imports: [CmCoreModule, CheckboxModule, ListboxModule, RadioButtonModule],
  templateUrl: './payer-information.component.html',
  styleUrl: './payer-information.component.scss',
})
export class PayerInformationComponent {
  payers: object;

  constructor() {
    //Dummy data added for testing Skeleton of the Table(UI changes) to be removed with original data when working on getData US.
    this.payers = [
      {
        Payer: {
          OID: 146,
          Name: 'AXP-Demo',
          Code: '14',
        },
        CertificationRequired: true,
        Status: {
          OID: 1,
          Name: 'PRINCIPAL',
          Code: 'P',
        },
        AuthorizationNo: 'asdasd',
        PolicyNo: '1234567890',
      },
    ];
  }
}
