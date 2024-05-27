import { CUSTOM_ELEMENTS_SCHEMA, Component, Input, ViewEncapsulation, OnDestroy } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CheckboxModule } from 'primeng/checkbox';
import { ListboxModule } from 'primeng/listbox';
import { RadioButtonModule } from 'primeng/radiobutton';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Utilities } from 'src/cm-core/classes/utilities';
import { Subscription } from 'rxjs';
import { CoreService } from 'projects/cm-midas-api';
import { QualifyingCreteriaModalComponent } from 'src/cm-form-definition/form-definition/qualifying-creteria-modal/qualifying-creteria-modal.component';

@Component({
  selector: 'cm-app-payer-information',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  imports: [CmCoreModule, CheckboxModule, ListboxModule, RadioButtonModule],
  templateUrl: './payer-information.component.html',
  styleUrl: './payer-information.component.scss',
})
export class PayerInformationComponent implements OnDestroy {
  payers: object;
  protected message;
  @Input() patientOID;
  @Input() payerOID;
  @Input() payerName;
  protected payerStatus;

  private hcmSub: Subscription;

  ngOnDestroy() {
    if (this.hcmSub) {
      this.hcmSub?.unsubscribe();
    }
  }
  constructor(protected modalService: BsModalService, private coreService: CoreService, public modalRef: BsModalRef) {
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

  protected displayPayerInfo(): void {
    if (this.payerOID) {
      this.hcmSub = this.coreService?.getPayerRequirements(this.patientOID, this.payerOID).subscribe((response) => {
        if (response?.Requirements) {
          this.message = response?.Requirements;
        }
        this.showPayerModal();
      });
    }
  }
  protected showPayerModal(): void {
    const modalOptions = Utilities?.getModalOptions<QualifyingCreteriaModalComponent>(
      {
        title: 'Payer info for ' + this.payerName,
        message: this.message,
        payerStatus: true,
      },
      'payer-info-inner-modal .modal-content'
    );
    modalOptions.ignoreBackdropClick = false;
    this.modalRef = this.modalService?.show(QualifyingCreteriaModalComponent, modalOptions);
  }
}
