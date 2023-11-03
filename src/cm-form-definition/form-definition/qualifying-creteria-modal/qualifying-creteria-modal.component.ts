import { Component, Input, OnInit } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { FocusService } from 'src/cm-services/core/focus.service';

@Component({
  selector: 'cm-app-qualifying-creteria-modal',
  templateUrl: './qualifying-creteria-modal.component.html',
  styleUrls: ['./qualifying-creteria-modal.component.scss'],
})
export class QualifyingCreteriaModalComponent implements OnInit {
  // public QCModalForm: UntypedFormGroup;
  // QCText: FormGroup = new FormGroup({ NewComment: new FormControl['']() });

  QCText: FormControl = new FormControl('');
  FocusID: number;
  public title: string = 'Focus qualifying criteria';
  constructor(private QCService: FocusService) {}

  ngOnInit(): void {
    if (this.FocusID) {
      //this.QCService?.fetchQCData(this.FocusID).subscribe((qc) => this.QCText.get('NewComment').setValue(qc));
      this.QCService?.fetchQCData(this.FocusID)?.subscribe((qc) => this.QCText?.setValue(qc));
    }
  }
  public closeModal(): void {
    // this.modalService.hide(QualifyingCreteriaModalComponent, modalOptions);
  }
  loadHelpDocument() {}
}
