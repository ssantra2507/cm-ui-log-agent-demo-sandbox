import { Component, OnInit } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FocusService } from 'src/cm-services/core/focus.service';
import { isIOSDevice } from 'src/cm-core/classes/utilities';
import { QualifyingCreteriaModalTestIds } from './qualifying-creteria-modal.testids';

@Component({
  standalone: false,
  selector: 'cm-app-qualifying-creteria-modal',
  templateUrl: './qualifying-creteria-modal.component.html',
  styleUrls: ['./qualifying-creteria-modal.component.scss'],
})
export class QualifyingCreteriaModalComponent implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = QualifyingCreteriaModalTestIds;


  public QCText: string = 'No text on file.';
  /** Text is withheld until the criteria fetch settles, so the placeholder never flashes first. */
  public isLoaded: boolean = false;
  public FocusID: number;
  public title: string = 'Focus qualifying criteria';
  public message;
  public payerStatus;
  constructor(private QCService: FocusService, protected modalService: BsModalService) {}
  isIOSDevice = isIOSDevice;

  ngOnInit(): void {
    // Two mutually exclusive modes. Payer info passes `message` straight in (certification /
    // concurrent-review-entry); focus criteria is fetched from `FocusID`. The payer message wins and
    // returns early — starting the fetch as well would let a late `next` overwrite it.
    if (this.payerStatus) {
      this.QCText = this.message;
      this.isLoaded = true;
      return;
    }
    const qcData$ = this.FocusID ? this.QCService?.fetchQCData(this.FocusID) : null;
    if (qcData$) {
      qcData$.subscribe({
        next: (qc) => {
          if (qc) this.QCText = qc;
          this.isLoaded = true;
        },
        error: () => (this.isLoaded = true),
      });
    } else {
      this.isLoaded = true;
    }
  }
  public closeModal(): void {
    this.modalService?.hide();
  }
}
