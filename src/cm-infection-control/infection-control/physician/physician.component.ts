import { Component, ChangeDetectionStrategy, ChangeDetectorRef, Input } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { InfectionControl } from 'projects/cm-midas-api';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-infection-control-physician',
  templateUrl: './physician.component.html',
  styleUrls: ['./physician.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhysicianComponent extends MidasTabPushComponent<InfectionControl> {
  /** surgicalProcedure dictionary array. */
  @Input() surgicalProcedureDataDict: DictLookupAndLookupResults;
  /** surgicalProcedure grid Template */
  @Input() surgicalProcedureTemplate;
  /** encounterProcedure dictionary array. */
  @Input() encounterProcedureDataDict: DictLookupAndLookupResults;
  /** encounterProcedure grid Template */
  @Input() encounterProcedureTemplate;

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);

    this.initialNumOfRows?.set('Procedures', 3);
    this.initialNumOfRows?.set('EncounterProcedures', 3);
  }

  public calculateElapsedTime(
    startTimeCtrl: AbstractControl,
    endTimeCtrl: AbstractControl,
    elapsedTimeCtrl: AbstractControl
  ): void {
    elapsedTimeCtrl?.setValue(this.utils?.elapsedTime(startTimeCtrl?.value, endTimeCtrl?.value, true));
  }
}
