import { Component, CUSTOM_ELEMENTS_SCHEMA, ChangeDetectionStrategy } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { RiskEventService } from 'src/cm-services/public-api';

@Component({
  selector: 'cm-app-risk-copy-modal',
  standalone: true,
  imports: [CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './risk-copy-modal.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './risk-copy-modal.component.scss',
})
export class RiskCopyModalComponent {
  public title: string;
  public message: string;
  constructor(protected modalService: BsModalService, private riskEventService: RiskEventService) {}
  public closeModal(): void {
    this.modalService?.hide();
  }
  copyRiskToCompliance() {
    this.riskEventService.setCopyRiskToCompliance(true);
    this.closeModal();
  }
}
