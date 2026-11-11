import { Component, HostListener, Input, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { constantRDE } from 'src/cm-core/classes/constant';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { MemberRelationsEvent } from 'src/cm-model/member-relations';
import { MemberRelationsService } from 'src/cm-services/registration/member-relations.service';
import { TypeaheadService } from 'src/cm-services/core/typeahead.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { GeneralTestIds } from './general.testids';

/** Component declaration for the Member Relations General tab */
@Component({
  standalone: false,
  selector: 'cm-member-relations-general',
  templateUrl: './general.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./general.component.scss'],
})

/** General tab of the Member Relations form (function codes MRELE / MRELI).
 * Nine scalar fields plus the Event Type multi-select, laid out per the Figma frame as two sections - Event Tracking
 * (the three date/time fields, the Event No. and the two flags) and Event Details (the four dictionaries).  There is
 * deliberately no User-Fields date/time AppVar composition and no DateTimeEvent field on this tab; the extended
 * screen is rendered by the container's own User Fields tab.
 */
export class MemberRelationsGeneralComponent extends MidasTabComponent<MemberRelationsEvent>
  implements OnInit, OnDestroy
{
  readonly testIds: Readonly<Record<string, string>> = GeneralTestIds;


  @HostListener('wheel')
  onWheel() {
    this.typeAh.updateTypeAheadPosition(0);
  }

  @HostListener('touchend')
  onTouchEnd() {
    this.typeAh.updateTypeAheadPosition(0);
  }

  @HostListener('window:orientationchange')
  onOrientationChange() {
    this.typeAh.updateTypeAheadPosition(0);
  }

  /** Used to disable the tab by user permissions. */
  @Input() disableGeneralForm: boolean;
  /** True once the patient record has been loaded - the event-number allocation must not fire before then. */
  @Input() isPatientDetailLoaded: boolean;

  /** eventTypesTemplate is the empty row for the Event Types multi-select.  The first key is the dictionary key,
   * which is how cm-dictionarymultr derives dictKeyValue / dictDisplayValue.
   */
  eventTypesTemplate = { EventType: [''], EventTypeName: '' };

  /** The shared asterisk legend, from constantRDE so the wording stays in one place. */
  asterisksMessage = constantRDE.asterisksMessage;

  /** Construct current instance.
   * @param modalService is the service that manages modal pop-ups
   * @param memberRelationsService supplies the event-number allocation endpoint
   * @param uiControlComponentService coordinates the multi-select controls
   * @param typeAh keeps typeahead popups positioned while the tab scrolls
   */
  constructor(
    protected modalService: BsModalService,
    private memberRelationsService: MemberRelationsService,
    protected uiControlComponentService: UIControlComponentService,
    private typeAh: TypeaheadService
  ) {
    super(modalService, uiControlComponentService);
  }

  /** Initialization routine for the General tab class */
  ngOnInit() {
    const dateOfEvent = this.theForm.get('DateOfEvent');

    // The two dates carry each other's cross-field validator, so a change to one has to revalidate the other -
    // otherwise the sibling's error stays stale until it is touched.  Each side must revalidate its sibling
    // *silently*: these two subscriptions are mutually triggering, and updateValueAndValidity() emits valueChanges
    // by default, so revalidating with events on makes the pair ping-pong until the call stack blows
    // (RangeError: Maximum call stack size exceeded).  emitEvent: false still recomputes the sibling's errors and
    // still propagates validity to the parent form - it only suppresses the re-notification that closes the loop.
    this.subSink.sink = dateOfEvent.valueChanges.subscribe(() => {
      this.revalidateSilently(this.theForm.get('DateReceived'));
    });
    this.subSink.sink = this.theForm.get('DateReceived').valueChanges.subscribe(() => {
      this.revalidateSilently(dateOfEvent);
    });

    this.subSink.sink = this.typeAh.typeAheadPosition().subscribe();
  }

  /** revalidateSilently re-runs a control's validators without emitting valueChanges/statusChanges.
   *
   * Used instead of the base class's onDateChange() wherever the caller is itself inside a valueChanges handler for
   * the sibling control.  onDateChange() deliberately emits - it is the right call from a user-driven (changed) /
   * (cleared) template event - but emitting from inside the sibling's own subscription is what creates the cycle.
   */
  private revalidateSilently(itemToUpdate?: AbstractControl): void {
    itemToUpdate?.updateValueAndValidity({ emitEvent: false });
  }

  /** cleanup on destroying the component */
  ngOnDestroy() {
    super.ngOnDestroy();
  }

  /** updateEventNumber allocates an Event Number when the Event Date becomes valid and EventNo is still blank.
   * Mirrors the legacy behaviour of calling the allocator once, on the first valid event date.
   */
  updateEventNumber() {
    const dateOfEvent = this.theForm.get('DateOfEvent');
    const eventNo = this.theForm.get('EventNo');

    if (!this.isLoading && this.isPatientDetailLoaded && dateOfEvent.value && dateOfEvent.valid && !eventNo.value) {
      this.subSink.sink = this.memberRelationsService.createEvent(dateOfEvent.value as string).subscribe(
        (response) => {
          eventNo.setValue(response);
        },
        (err) => console.log(err)
      );
    }

    // Event Date also drives the Date Received cross-field rule.
    this.onDateChange(this.theForm.get('DateReceived'));
  }

  /** uppercaseEventNumber upper-cases the Event Number on blur, matching legacy. */
  uppercaseEventNumber() {
    const eventNo = this.theForm.get('EventNo');
    const value = eventNo?.value as string;
    if (value) {
      eventNo.setValue(value.toUpperCase());
    }
  }

  /** Event Date's cross-field error, worded to match legacy's datIncidentDate_Validating message exactly
   * ("Event Date may not be after Date Received.") rather than the shared Utilities "cannot be after" phrasing
   * validationError() uses for every other dateAfterEvent field on the codebase.
   */
  public eventDateError(): string | boolean {
    const dateOfEvent = this.theForm.get('DateOfEvent');
    if (dateOfEvent?.hasError('dateAfterEvent')) {
      return `Event Date may not be after ${dateOfEvent.errors?.dateAfterEvent}.`;
    }
    return this.validationError(dateOfEvent, '');
  }
}
