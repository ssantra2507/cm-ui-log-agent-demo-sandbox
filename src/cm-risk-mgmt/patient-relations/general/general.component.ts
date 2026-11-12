import { Component, EventEmitter, HostListener, Input, OnChanges, OnDestroy, OnInit, Output, ChangeDetectionStrategy } from '@angular/core';
import { AbstractControl, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { tap } from 'rxjs/operators';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { hasValue } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { PatientRelationsEvent } from 'src/cm-model/patient-relations';
import { PatientService } from 'src/cm-services/public-api';
import { PatientRelationsService } from 'src/cm-services/risk-mgmt/patient-relations.service';
import { TypeaheadService } from 'src/cm-services/core/typeahead.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';

/** Component declaration for the patient relations general page */
@Component({
  standalone: false,
  selector: 'cm-patient-relations-general',
  templateUrl: './general.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./general.component.scss'],
})

/** class definition for the General Component which contains all functionality for the General tab on the Risk Event Form */
export class PatientRelationsGeneralComponent
  extends MidasTabComponent<PatientRelationsEvent>
  implements OnInit, OnDestroy, OnChanges
{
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
  /** Patient Relatinos Event Types is the local dictionary for event types since this is in a grid. */
  @Input() patientRelationsEventTypes: DictLookupAndLookupResults;
  /** Used to disable form by user permissions. */
  @Input() disableGeneralForm: boolean;
  /** Used to disable facility field based on non patient status */
  @Input() disableFacilityField: boolean;
  /** Toggle the boolean value of General tab view more or less button */
  @Input() isGeneralTabBtnClicked: boolean;
  /** Boolean variable used check initila patient data loaded or not.*/
  @Input() isPatientDetailLoaded: boolean;
  /** Used to store general button flag status */
  @Output() viewMoreLessBtnClicked = new EventEmitter<Boolean>();
  /** hasValue component function: allow imported function to run from HTML Template. */
  hasValue = hasValue;

  /** active is a JSON object which determines if the facility is active or not */
  active = { facility: false };
  /** parameterTemplate is the empty object type for the risk Parameter dictionary - required on all multiple dictionary searches */
  parameterTemplate = { Parameter: [''], ParameterName: '' };
  /** error message for date received validation */
  dateReceivedError = '';
  /** error message for date received validation */
  eventDateError = '';
  /** error message for closed date validation */
  closedDateError = '';
  /** error message for followUp date validation */
  followUpDateError = '';
  /** custom validators object for use in class */
  customValidators = new CMValidators();
  /** typeErrorMessage is the string that shows what the current error is with the type grid if any */
  typeErrorMessage: string;
  /** eventTypesTemplate is the template to be used for a new Event Types */
  eventTypesTemplate = {
    Type: [{ OID: 0, Code: '', Name: '' }, this.customValidators.conditionallyRequired()],
    Quantity: ['', this.customValidators.integer(0, 999)], // validate characters 0 to 9 and allow a length of 0 to 3 characters.
    Files: this.fb.array([[{ File: { OID: 0, Code: '', Name: '' } }]]),
  };
  /** Used to update the length of the patient event types */
  public eventTypeGridLength: number;
  /** Default number of rows for grid */
  public intialNumofRows = 2;

  currentFormGroup: UntypedFormGroup = null;

  /** Construct Current Instance
   * @param modalService is the service that manages modal pop-ups
   */
  constructor(
    protected modalService: BsModalService,
    private patientRelationsService: PatientRelationsService,
    private fb: UntypedFormBuilder,
    private patientservice: PatientService,
    protected uiControlComponentService: UIControlComponentService,
    private typeAh: TypeaheadService
  ) {
    super(modalService, uiControlComponentService);
  }

  /** Initialization routine for the General tab class */
  ngOnInit() {
    const dateOfEvent = this.theForm.get('DateOfEvent');
    const NonPTAge = this.theForm.get('NonPTAge');
    const nonPTDOB = this.theForm.get('NonPTDOB');

    this.subSink.sink = dateOfEvent.valueChanges
      .pipe(tap(() => this.disableFacilityFieldFn()))
      .subscribe((eventDate: string) => {
        if (NonPTAge && nonPTDOB.value) {
          NonPTAge.setValue(this.patientservice.calculateMidasAge(eventDate, nonPTDOB.value));
        }
        this.onDateChange(this.theForm.get('DateReceived'));
        this.onDateChange(this.theForm.get('FollowUpDate'));
        this.onDateChange(this.theForm.get('DateClosed'));
      });
    if (nonPTDOB) {
      this.subSink.sink = nonPTDOB.valueChanges.pipe(tap(() => this.disableFacilityFieldFn())).subscribe(() => {
        if (dateOfEvent) {
          dateOfEvent.updateValueAndValidity();
        }
      });
    }

    this.disableFacilityFieldFn();
    this.subSink.sink = this.typeAh.typeAheadPosition().subscribe();
    this.setGridCurrentRow(0);
    this.disableCheckboxesForInquiry();
  }

  /** The Risk Mgmt. / Phys. Notified checkboxes are plain `<input type="checkbox" formControlName>`, so
   *  their read-only state must come from the CONTROL — a reactive-forms control ignores
   *  `[attr.disabled]` entirely (Angular drives the DOM `disabled` property from the control's own
   *  state), which is why the old binding was inert (AB#1707171). Only ever disables: a parent-level
   *  `theForm.disable()` must never be undone from here, and `buildPatientRelations` owns the
   *  enable/read/disable dance for these two controls in entry mode. */
  private disableCheckboxesForInquiry(): void {
    if (!this.isInquiry) {
      return;
    }
    this.theForm.get('riskmanagement')?.disable({ emitEvent: false });
    this.theForm.get('physiciannotified')?.disable({ emitEvent: false });
  }

  /** disableFacilityFieldFn - disable facility field   */
  private disableFacilityFieldFn(): void {
    if (this.disableFacilityField) {
      this.theForm.get('Facility').disable();
    } else {
      this.theForm.get('Facility').enable();
    }
  }

  /** cleanup on destroying the component - currently unsubscribes to form changes */
  ngOnDestroy() {
    super.ngOnDestroy();
  }

  /** trigger errorCheck on value changes. */
  ngOnChanges() {
    this.errorCheck();
    // isInquiry arrives as `isInquiryMode || disableGeneralForm` and can flip after init, so re-apply.
    this.disableCheckboxesForInquiry();
  }

  /** isInalid takes a string field and if it isn't valid, returns true.
   * @param field is the field being evaluated (must match a FormControlName)
   * @return returns boolean true if the control is not valid.
   */
  isInvalid(field: string): boolean {
    const fld = this.theForm.get(field);
    if (fld !== undefined && fld !== null) {
      return fld.invalid;
    }
    return false;
  }

  /** updateEventNumber method updates the Event number field when it is empty and the event date is entered. */
  updateEventNumber() {
    if (!this.isLoading && this.isPatientDetailLoaded) {
      if (this.theForm.get('DateOfEvent').value) {
        if (this.theForm.get('DateOfEvent').valid) {
          if (!this.theForm.get('EventNo').value) {
            this.subSink.sink = this.patientRelationsService
              .createIncident(this.theForm.get('DateOfEvent').value)
              .subscribe(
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
    this.theForm.get('FollowUpDate')?.updateValueAndValidity();
    this.theForm.get('NonPTDOB')?.updateValueAndValidity();
  }

  /** error Check for Type Data
   * @param item is the form group being checked
   * @param itemTemplate the item template used to create a new item
   */
  errorCheck(item?: UntypedFormGroup, itemTemplate?) {
    if (item) {
      this.fillLastItem(item, itemTemplate);
      item.get('Type').updateValueAndValidity();
    }

    // This needs to change to investigate the entire array.
    const ref: UntypedFormArray = this.theForm.get('Types') as UntypedFormArray;
    this.eventTypeGridLength = ref.length;
    if (this.isGeneralTabBtnClicked && this.eventTypeGridLength === this.intialNumofRows) {
      this.isGeneralTabBtnClicked = false;
      this.viewMoreLessBtnClicked.emit(this.isGeneralTabBtnClicked);
    }
    let refmsg = '';
    this.typeErrorMessage = '';

    if (this.submittedInvalid) {
      for (let i = 0; i < ref.length; i++) {
        if (ref.controls[i].get('Type').hasError('conditionallyRequired')) {
          refmsg = 'Event Type is required';
          this.typeErrorMessage = refmsg;
          return true;
        }
        if (ref.controls[i].get('Quantity').hasError('integer')) {
          refmsg = 'Enter an integer';
          this.typeErrorMessage = refmsg;
          return true;
        }
      }

      if (ref.hasError('gridFieldAllRequired')) {
        refmsg = 'Event Type is required';
        this.typeErrorMessage = refmsg;
        return true;
      }

      if (ref.hasError('rowRequired') || ref.hasError('gridFieldRequired')) {
        refmsg = 'At least one Event Type is required';
        this.typeErrorMessage = refmsg;
        return true;
      }
    }

    this.typeErrorMessage = refmsg;

    return true;
  }

  /** isEventTypeValid - Checks the formArray for Types and makes sure the Type field is populated.
   * @param i - number - The index to check in the formArray
   * @return - boolean - Whether or not the event type is valid.
   */
  isEventTypeValid(i: number) {
    const fArray: UntypedFormArray = this.theForm.get('Types') as UntypedFormArray;
    if (fArray.length === 1 || i < fArray.length - 1) {
      if (!hasValue(fArray.controls[i].get('Type'))) {
        return false;
      }
    }
    return true;
  }

  /**
   * showFileNumber - returns the number of files attached and also does an error check to update validation message
   * @param item - item used to attch files to
   */
  showFileNumberAndErrorCheck(item: AbstractControl) {
    this.errorCheck();
    const fileNumber = this.CountFiles(item);
    return fileNumber >= 10 ? '9+' : fileNumber;
  }

  /** General tab view more less toggle button for EventID grid*/
  public toggleViewMoreLessButton(): void {
    this.isGeneralTabBtnClicked = !this.isGeneralTabBtnClicked;
    this.viewMoreLessBtnClicked.emit(this.isGeneralTabBtnClicked);
  }

  public addGeneralRow(gridIndex: number, item: UntypedFormGroup): void {
    this.currentRow = gridIndex;
    const eventTypesTemplate = {
      Type: [{ OID: 0, Code: '', Name: '' }, this.customValidators.conditionallyRequired()],
      Quantity: ['', this.customValidators.integer(0, 999)], // validate characters 0 to 9 and allow a length of 0 to 3 characters.
      Files: this.fb.array([[{ File: { OID: 0, Code: '', Name: '' } }]]),
    };
    this.insertItem(gridIndex, item, eventTypesTemplate);
  }

  public gridPasteItem(
    index: number,
    item: AbstractControl,
    itemName: string,
    itemTemplate: PatientRelationsGeneralComponent,
    gridName: string
  ): void {
    this.gridPasteItemRow(index, item, itemName, itemTemplate, gridName);
  }

  setGridCurrentRow(index) {
    this.currentRow = index;
    const fa = this.getControls(this.theForm, 'Types');
    this.currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
    this.eventTypesTemplate = {
      Type: [{ OID: 0, Code: '', Name: '' }, this.customValidators.conditionallyRequired()],
      Quantity: ['', this.customValidators.integer(0, 999)], // validate characters 0 to 9 and allow a length of 0 to 3 characters.
      Files: this.fb.array([[{ File: { OID: 0, Code: '', Name: '' } }]]),
    };
  }
}
