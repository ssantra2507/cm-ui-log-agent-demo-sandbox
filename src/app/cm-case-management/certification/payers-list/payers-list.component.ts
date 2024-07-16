import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, EventEmitter, Input, Output } from '@angular/core';
import { CmCoreModule } from 'src/app/cm-core/cm-core.module';

@Component({
  selector: 'hcm-payers-list',
  standalone: true,
  imports: [CommonModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './payers-list.component.html',
  styleUrl: './payers-list.component.scss',
})
export class HCMPayersListComponent {
  @Input() isInquiryMode: boolean = false;
  @Input() payers = [];

  @Output() selectedPayer = new EventEmitter();

  public openPayerModal(index = -1) {
    this.selectedPayer.emit(index);
  }
}
