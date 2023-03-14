import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { HCMConcurrentReview } from 'projects/cm-midas-api';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { CoreService } from 'src/cm-services/public-api';

@Component({
  selector: 'cm-concurrent-review-payers',
  templateUrl: './payers.component.html',
  styleUrls: ['./payers.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HCMConcurrentReviewPayerComponent extends MidasTabPushComponent<HCMConcurrentReview> {
  @Input() payersDataDict: DictLookupAndLookupResults;
  @Input() payerStatusDataDict: DictLookupAndLookupResults;
  @Input() payersTemplate;
  @Input() patientOID;

  constructor(
    modalService: BsModalService,
    cdRef: ChangeDetectorRef,
    protected toastr: ToastrService,
    protected coreService: CoreService
  ) {
    super(modalService, cdRef);

    this.initialNumOfRows.set('Payers', 3);
  }

  /** Click handler for the View Payer button. Launches modal with string retrieved from db */
  onClickViewPayerButton() {
    const currentRow = this.getCurrentRow('Payers');
    const payer = this.theForm?.get('Payers')?.value[currentRow]?.Payer;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this.coreService.loadPayerRequirement(this.patientOID, payer?.OID).subscribe((response: any) => {
      if (response !== -1) {
        this.launchPayerDetailsModal(response.Requirements, response.PayerURL, payer?.Name);
      } else {
        this.toastr.error('Unable to load payer information');
      }
    });
  }

  /**
   * Opens a simple message modal displaying the details about a given payer.
   *
   * @param requirements The requirements string containing the primary message.
   * @param url The url of the external site of the payer
   * @param payerName The name of the payer
   */
  private launchPayerDetailsModal(requirements: string, url: string, payerName: string): void {
    if (!payerName) {
      return;
    }

    let modalMessage = requirements;

    if (url) {
      url = url.trim();
      // Append http:// if it's not there, because otherwise it's a relative link
      if (!url.match(/^.{3,5}\:\/\//)) {
        url = `http://${url}`;
      }

      // Add URL link to message
      modalMessage += `<div class="pt-3"><a href="${url}" target="_blank">Payer Web Site</a></div>`;
    }
    const modalOptions = Utilities.getModalOptions(
      {
        title: `Payer info for ${payerName}`,
        message: modalMessage,
        icon: MessageIcon.info,
        cancelbuttontext: 'Close',
        cancelstyle: 'btn-primary',
        responseButtons: [],
      },
      'message-dialog'
    );
    this.modalService.show(MessageComponent, modalOptions);
  }

  /**
   * Disables the payer info button if the user has selected a row that doesn't have data.
   * @param payerIndex The index of the payer in the grid.
   * @returns True if the button should be disabled, false if it should not.
   */
  disablePayerInfoButton(payerIndex: number) {
    if (payerIndex < 0) {
      return true;
    }

    try {
      const payer = this.theForm.get('Payers').value[payerIndex].Payer;
      if (payer.OID > 0) {
        return false;
      }
    } catch {
      return true;
    }

    return true;
  }
}
