import { CUSTOM_ELEMENTS_SCHEMA, Component, ViewEncapsulation } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'cm-app-payer-infomation-modal',
  standalone: true,
  templateUrl: './payer-infomation-modal.component.html',
  styleUrl: './payer-infomation-modal.component.scss',
  imports: [CommonModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
})
export class PayerInfomationModalComponent {
  public message: string;
  public title;
  constructor(private payerInfoRef: BsModalRef) {}

  public closeModal(): void {
    this.payerInfoRef?.hide();
  }
}
