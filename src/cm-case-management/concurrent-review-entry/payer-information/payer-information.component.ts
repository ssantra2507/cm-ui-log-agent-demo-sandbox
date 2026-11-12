import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  Input,
  ViewEncapsulation,
  OnDestroy,
  OnChanges,
  SimpleChanges,
  ChangeDetectionStrategy
} from '@angular/core';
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
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './payer-information.component.scss',
})
export class PayerInformationComponent implements OnDestroy, OnChanges {
  payers: object;
  protected message;
  @Input() theModel;
  @Input() patientOID;
  protected payerStatus;

  private hcmSub: Subscription;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.theModel) {
      const previousValue = changes.theModel.previousValue;
      const currentValue = changes.theModel.currentValue;

      if (currentValue && currentValue !== previousValue) {
        // Update the 'payers' property only if 'theModel' has changed
        this.payers = currentValue;
      }
    }
  }

  ngOnDestroy() {
    if (this.hcmSub) {
      this.hcmSub?.unsubscribe();
    }
  }
  constructor(protected modalService: BsModalService, private coreService: CoreService, public modalRef: BsModalRef) {}

  protected displayPayerInfo(payerInfo): void {
    if (payerInfo?.Payer?.OID) {
      this.hcmSub = this.coreService
        ?.getPayerRequirements(this.patientOID, payerInfo.Payer.OID)
        .subscribe((response) => {
          if (response?.Requirements) {
            this.message = response?.Requirements;
          }
          this.showPayerModal(payerInfo.Payer.Name);
        });
    }
  }

  protected showPayerModal(payerName: string): void {
    const modalOptions = Utilities?.getModalOptions<QualifyingCreteriaModalComponent>(
      {
        title: 'Payer info for ' + payerName,
        message: this.handleMutliLineMessage(this.message),
        payerStatus: true,
      },
      'payer-info-inner-modal .modal-content'
    );
    modalOptions.ignoreBackdropClick = false;
    this.modalRef = this.modalService?.show(QualifyingCreteriaModalComponent, modalOptions);
  }

  private handleMutliLineMessage(message): string {
    return message?.split('\r').join(' <br/>') as string;
  }
}
