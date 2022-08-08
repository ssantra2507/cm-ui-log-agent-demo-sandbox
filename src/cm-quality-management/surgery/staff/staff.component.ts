import { AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, Input } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Surgery } from 'projects/cm-midas-api';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';

@Component({
  selector: 'cm-surgery-staff',
  templateUrl: './staff.component.html',
  styleUrls: ['./staff.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SurgeryStaffComponent extends MidasTabComponent<Surgery> implements AfterViewInit {
  /** Surgical Team Grid grid template. */
  @Input() surgTeamTemplate;
  /** Hospital Team  grid template. */
  @Input() hospitalTeamTemplate;
  /** Surgery Team Data Dictionary */
  @Input() surgTeamDataDict: DictLookupAndLookupResults;
  /** Hospital Team Data Dictionary */
  @Input() hospitalTeamDataDict: DictLookupAndLookupResults;
  /** Positions (Employee/Physician) Data Dictionary */
  @Input() positionsDataDict: DictLookupAndLookupResults;

  constructor(modalService: BsModalService, private cdRef: ChangeDetectorRef) {
    super(modalService);
    this.initialNumOfRows.set('SurgTeam', 3);
    this.initialNumOfRows.set('HospSupport', 3);
  }

  ngAfterViewInit(): void {
    this.cdRef.detectChanges();
  }
}
