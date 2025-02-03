import { Component, OnInit } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FocusService } from 'src/cm-services/core/focus.service';
import { isIOSDevice } from 'src/cm-core/classes/utilities';

@Component({
  selector: 'cm-app-qualifying-creteria-modal',
  templateUrl: './qualifying-creteria-modal.component.html',
  styleUrls: ['./qualifying-creteria-modal.component.scss'],
})
export class QualifyingCreteriaModalComponent implements OnInit {
  public QCText: string = 'No text on file.';
  public FocusID: number;
  public title: string = 'Focus qualifying criteria';
  public message;
  public payerStatus;
  public riskStatus;
  constructor(private QCService: FocusService, protected modalService: BsModalService) {}
  isIOSDevice = isIOSDevice;

  ngOnInit(): void {
    if (this.FocusID) {
      this.QCService?.fetchQCData(this.FocusID)?.subscribe((qc) => {
        if (qc) this.QCText = qc;
      });
    }
    if (this.payerStatus || this.riskStatus) {
      this.QCText = this.message;
    }
  }
  public closeModal(): void {
    this.modalService?.hide();
  }
}
