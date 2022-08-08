import { ChangeDetectionStrategy, ChangeDetectorRef, Component } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MemberRelations, RegistrationService } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-member-relations-general',
  templateUrl: './general.component.html',
  styleUrls: ['./general.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MemberRelationsGeneralComponent extends MidasTabPushComponent<MemberRelations> {
  constructor(
    modalService: BsModalService,
    cdRef: ChangeDetectorRef,
    private registrationAPIService: RegistrationService
  ) {
    super(modalService, cdRef);
  }

  /** updateEventNumber method updates the Event number field when it is empty and the event date is entered. */
  private updateMemberRelEventNumber() {
    if (!this.isLoading) {
      if (
        this.theForm.get('DateOfEvent')?.valid &&
        this.theForm.get('DateOfEvent')?.value &&
        !this.theForm.get('EventNo')?.value
      ) {
        this.registrationAPIService.getMemberRelationIncidentNumber(this.theForm.get('DateOfEvent').value).subscribe(
          (response) => {
            this.theForm.get('EventNo').setValue(response);
          },
          (err) => console.log(err)
        );
      }
    }
    // Event Date also needs to trigger a few other date validators.

    this.theForm.get('DateReceived')?.updateValueAndValidity();
  }

  /** onEventDateChanged - Sets the value of the age of the event when the event date changes */
  public onEventDateChange() {
    this.updateMemberRelEventNumber();
  }
}
