import { Component, Input, OnChanges, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { hasValue } from 'src/cm-core/classes/utilities';
import { CoreService, DictTerm } from 'projects/cm-midas-api';
import { PatientService, RiskEventService } from 'src/cm-services/public-api';
import { tap } from 'rxjs/operators';
import { RiskEvent } from 'src/cm-model/risk-event';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';

/** component declarator for the General tab on the Risk Events form */
@Component({
  standalone: false,
  selector: 'cm-risk-event-general',
  templateUrl: './general.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./general.component.scss'],
})

/** class definition for the General Component which contains all functionality for the General tab on the Risk Event Form */
export class GeneralComponent extends MidasTabComponent<RiskEvent> implements OnInit, OnChanges {
  /** Used to disable form by user permissions. */
  @Input() disableGeneralForm: boolean;
  /** Used to disable facility field based on non patient status */
  @Input() disableFacilityField: boolean;
  /** active is a JSON object which determines if the facility is active or not */
  active = { facility: false };
  /** riskParameterTemplate is the empty object type for the risk Parameter dictionary - required on all multiple dictionary searches */
  riskParameterTemplate = { Parameter: [''], ParameterName: '' };
  /** riskEventTypeClass is the Event Type Class OID used for filtering Event Parameters, if applicable */
  riskEventTypeClass: string = '';
  filter: string = '';
  /** Flag to check if the CopytoQM Button clicked.  */
  @Input() btnCopytoQMClicked: boolean = false;
  /** Used to check event details loaded or not. */
  @Input() isEventDetailLoaded: boolean;
  /** Validate event No only on after save of save and send to compliance scenario */
  @Input() EventNoValidation: boolean;

  /** constructor method for general tab */
  constructor(
    private riskEventService: RiskEventService,
    private patientservice: PatientService,
    protected modalService: BsModalService,
    public coreService: CoreService,
    protected uiControlComponentService: UIControlComponentService
  ) {
    super(modalService, uiControlComponentService);
  }

  /** Initialization routine for the General tab class */
  ngOnInit() {
    const dateOfEvent = this.theForm.get('DateOfEvent');
    const NonPTAge = this.theForm.get('NonPTAge');
    const nonPTDOB = this.theForm.get('NonPTDOB');

    if (nonPTDOB) {
      nonPTDOB.valueChanges.pipe(tap(() => this.disableFacilityFieldFn())).subscribe(() => {
        if (dateOfEvent) {
          dateOfEvent.updateValueAndValidity();
        }
      });
    }

    dateOfEvent.valueChanges.pipe(tap(() => this.disableFacilityFieldFn())).subscribe((eventDate: string) => {
      if (eventDate && hasValue(nonPTDOB)) {
        NonPTAge.setValue(this.patientservice.calculateMidasAge(eventDate, nonPTDOB.value));
      }
    });

    this.disableFacilityFieldFn();
    this.disableCheckboxesForInquiry();
  }

  /** The Physician Notified / Potential Liability checkboxes are plain
   *  `<input type="checkbox" formControlName>`, so their read-only state must come from the CONTROL — a
   *  reactive-forms control ignores `[attr.disabled]` entirely (Angular drives the DOM `disabled`
   *  property from the control's own state), which is why the old binding was inert (AB#1707171). Only
   *  ever disables: a parent-level `riskEventForm.disable()` must never be undone from here, and
   *  `buildRiskEvent` owns the enable/read/disable dance for these two controls in entry mode. */
  private disableCheckboxesForInquiry(): void {
    if (!this.isInquiry) {
      return;
    }
    this.theForm.get('physiciannotified')?.disable({ emitEvent: false });
    this.theForm.get('potentialliability')?.disable({ emitEvent: false });
  }

  /** isInquiry arrives as `isInquiryMode || disableGeneralForm` and can flip after init, so re-apply. */
  ngOnChanges(): void {
    this.disableCheckboxesForInquiry();
  }

  /** disableFacilityFieldFn - disable facility field   */
  private disableFacilityFieldFn(): void {
    if (this.disableFacilityField) {
      this.theForm.get('Facility').disable();
    } else {
      this.theForm.get('Facility').enable();
    }
  }

  /** updateEventNumber method updates the Event number field when it is empty and the event date is entered. */
  updateEventNumber() {
    if (!this.isLoading && this.isEventDetailLoaded) {
      if (this.theForm.get('DateOfEvent').value) {
        if (this.theForm.get('DateOfEvent').valid) {
          if (!this.theForm.get('EventNo').value) {
            this.riskEventService.createIncident(this.theForm.get('DateOfEvent').value).subscribe(
              (response) => {
                this.theForm.get('EventNo').setValue(response);
              },
              (err) => console.log(err)
            );
          }
        }
      }
    }
    // Event Date also needs to trigger a few other date validators.

    this.theForm.get('DateReceived')?.updateValueAndValidity();
    this.theForm.get('DateClosed')?.updateValueAndValidity();
    this.theForm.get('NonPTDOB')?.updateValueAndValidity();
  }

  /** onEventDateChanged - Sets the value of the age of the event when the event date changes */
  onEventDateChange() {
    this.updateEventNumber();
  }

  /** sets current Event Type Class
   * @param eventType - eventType object
   */
  onEventTypeChange(eventType: DictTerm) {
    //Update this.riskEventTypeClass once Server Method API is available
    this.coreService.riskMgmtIncTypeClass(eventType?.OID).subscribe((response) => {
      this.filter = response !== '' ? 'RiskMgmtIncParams' : null;
      this.riskEventTypeClass = response;
    });
  }
}
