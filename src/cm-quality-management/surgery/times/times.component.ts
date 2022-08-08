import { AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Surgery } from 'projects/cm-midas-api';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';

@Component({
  selector: 'cm-surgery-times',
  templateUrl: './times.component.html',
  styleUrls: ['./times.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SurgeryTimesComponent extends MidasTabComponent<Surgery> implements AfterViewInit {
  constructor(modalService: BsModalService, private cdRef: ChangeDetectorRef) {
    super(modalService);
  }

  ngAfterViewInit(): void {
    this.cdRef.detectChanges();
  }
  /** Method to calculate Elapsed time
   * @param startTimeCtrl : Start Time field control
   * @param endTimeCtrl : End Time field control
   * @param elapsedTimeCtrl : Elapsed Time field  control
   */

  public calculateElapsedTime(
    startTimeCtrl: AbstractControl,
    endTimeCtrl: AbstractControl,
    elapsedTimeCtrl: AbstractControl
  ): void {
    elapsedTimeCtrl?.setValue(this.utils?.elapsedTime(startTimeCtrl?.value, endTimeCtrl?.value, true));
  }
}
