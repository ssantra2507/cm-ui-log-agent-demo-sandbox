import { Component, OnInit } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FocusService } from 'src/cm-services/core/focus.service';
import { isIOSDevice } from 'src/cm-core/classes/utilities';

@Component({
  standalone: false,
  selector: 'cm-app-qualifying-creteria-modal',
  templateUrl: './qualifying-creteria-modal.component.html',
  styleUrls: ['./qualifying-creteria-modal.component.scss'],
})
export class QualifyingCreteriaModalComponent implements OnInit {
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
    if (this.payerStatus) {
      this.QCText = this.message;
      this.isLoaded = true;
    }
  }
  public closeModal(): void {
    this.modalService?.hide();
  }
}
