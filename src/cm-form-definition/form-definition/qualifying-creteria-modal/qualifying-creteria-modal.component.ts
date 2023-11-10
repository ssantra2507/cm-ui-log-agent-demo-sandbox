import { Component, OnInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FocusService } from 'src/cm-services/core/focus.service';

@Component({
  selector: 'cm-app-qualifying-creteria-modal',
  templateUrl: './qualifying-creteria-modal.component.html',
  styleUrls: ['./qualifying-creteria-modal.component.scss'],
})
export class QualifyingCreteriaModalComponent implements OnInit {
  QCText: FormControl = new FormControl('No text on file.');
  public FocusID: number;
  public title: string = 'Focus qualifying criteria';
  constructor(private QCService: FocusService, protected modalService: BsModalService) {}

  ngOnInit(): void {
    if (this.FocusID) {
      this.QCService?.fetchQCData(this.FocusID)?.subscribe((qc) => {
        if (qc) this.QCText?.setValue(qc);
      });
    }
  }
  public closeModal(): void {
    this.modalService.hide();
  }
}
