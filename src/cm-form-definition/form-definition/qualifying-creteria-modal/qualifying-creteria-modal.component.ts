import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FocusService } from 'src/cm-services/core/focus.service';
import { isIOSDevice } from 'src/cm-core/classes/utilities';
import { QualifyingCreteriaModalTestIds } from './qualifying-creteria-modal.testids';

@Component({
  standalone: false,
  selector: 'cm-app-qualifying-creteria-modal',
  templateUrl: './qualifying-creteria-modal.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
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
          if (qc) this.QCText = this.toMultiLineHtml(qc);
          this.isLoaded = true;
        },
        error: () => (this.isLoaded = true),
      });
    } else {
      this.isLoaded = true;
    }
  }

  /**
   * The criteria are authored in a multi-line textarea and stored with their newlines, but the body is
   * bound with `[innerHTML]`, where HTML collapses every newline into a single space. Without this the
   * text renders as one unbroken line — which also stretches the content-sized modal to its width cap.
   *
   * Mirrors the payer path's `handleMutliLineMessage`, widened to `\r\n` / `\r` / `\n` because the
   * stored line ending isn't guaranteed to be the bare `\r` that one assumes.
   */
  private toMultiLineHtml(text: string): string {
    return text?.split(/\r\n|\r|\n/).join('<br/>');
  }
  public closeModal(): void {
    this.modalService?.hide();
  }
}
