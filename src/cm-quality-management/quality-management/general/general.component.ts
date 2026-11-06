import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  ChangeDetectionStrategy
} from '@angular/core';
import {
  AbstractControl,
  FormArray,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DictLookupAndLookupResults, DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { disableControl, hasValue, Utilities, trackByFn } from 'src/cm-core/classes/utilities';
import { DetailMessageComponent } from 'src/cm-core/modal/detailmessage/detailmessage.component';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { DictItem, DictProperty, DictTerm, QualityManagementEvent } from 'projects/cm-midas-api';
import { OpenButtonDetails, QMEvent } from 'src/cm-model/public-api';
import { CoreService, QMService } from 'src/cm-services/public-api';
import { Observable, of, Subscription } from 'rxjs';
import { filter, switchMap, take, tap } from 'rxjs/operators';
import { TypeaheadService } from 'src/cm-services/core/typeahead.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { interQualFormControls } from '../interqual/interqual-form';
import { GeneralTestIds } from './general.testids';
@Component({
  standalone: false,
  selector: 'cm-quality-management-general',
  templateUrl: './general.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./general.component.scss'],
})
export class GeneralComponent
  extends MidasTabComponent<QMEvent>
  implements OnInit, OnChanges, OnDestroy, AfterViewInit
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
  /** events data object to be used in the dictionary controls */
  @Input() qmeventsData: DictLookupAndLookupResults;
  /** outcomes data object to be used in the dictionary controls */
  @Input() qmoutcomes: DictLookupAndLookupResults;
  /** significances data object to be used in the dictionary controls */
  @Input() significances: DictLookupAndLookupResults;
  /** physiciantype data object to be used in the dictionary controls */
  @Input() qmphysiciantype: DictLookupAndLookupResults;
  /** serviceCommitte data object to be used in the dictionary controls */
  @Input() serviceCommitte: DictLookupAndLookupResults;
  /** disposition data object to be used in the dictionary controls */
  @Input() qmdisposition: DictLookupAndLookupResults;
  /** qmReviewer data object to be used in the dictionary controls */
  @Input() qmReviewer: DictLookupAndLookupResults;
  /** qmReviewTemplate data object to be used in the dictionary controls */
  @Input() qmReviewTemplate: DictLookupAndLookupResults;
  /** Form Title for the Quality Management attachment files */
  @Input() formTitle: string;
  /** Used to disable form by user permissions. */
  @Input() disableGeneralForm: boolean;
  /** Events Grid data object for checking open button review status */
  @Input() eventsObj;
  /** Getting user fields input from the parent component */
  @Input() child;
  /** getting surge flag status */
  @Input() surgeFlagStatus: DictionaryEnum;
  /** getting the Site parameter value for Provider */
  @Input() IsDefaultPhysServiceAllowed: boolean;
  /** It will tell is QRPill is opened or not */
  @Input() isNavigateToQR: boolean;
  /** Renders the InterQual column on the provider-attribution grid. False unless BOTH the QM
   * IsInterQualEnabled site parameter and the system-wide INTERQUALMRS? parameter are set, so on an
   * unlicensed site the column emits no markup at all rather than rendering disabled.
   */
  @Input() showInterQualColumn: boolean = false;
  /** Calling parent component save method from child */
  @Output() saveForm = new EventEmitter();
  /** Calling parent component open click method from child */
  @Output() openButtonClicked = new EventEmitter<OpenButtonDetails>();
  /** Calling parent component method createQmReview from child */
  @Output() updateEventObj = new EventEmitter();
  /** Asks the parent to open the InterQual Criteria Review panel for a provider-attribution row. */
  @Output() interQualClicked = new EventEmitter<OpenButtonDetails>();
  /** form group variable which points to the currently selected form group (Referral form object) */
  public currentFormGroup: UntypedFormGroup = null;
  /** hasValue component function: allow imported function to run from HTML Template. */
  public hasValue = hasValue;

  public trackByFn = trackByFn;
  /** disableControl being imported from utilities and made a local function */
  public disableControl = disableControl;
  /** object containing modal panel */
  public bsModalRef: BsModalRef;
  /** subscription for changes to any Event, used to manage enabled and disabled state for form fields in the dependent grid */
  public changesSub: Subscription;
  public eventSub: Subscription;
  /** Error message for invalid interview data */
  public eventGridErrorMessage = '';
  /** Error message for invalid interview data */
  public attributeErrorMsg = '';
  /** Payer Modal Reference for HTML page */
  public procedureInfoModal: BsModalRef;
  /** Error message for invalid date */
  public DateError = '';
  /** Checking if the form is valid */
  public isFormValid = false;
  /** AJS TODO Copy from tab-component.ts. Ideally we would move this function to utilities and out of both classes, and pull it in as needed. */
  public validationErrors = Utilities.validationError;
  /** Read Paramter PatientOID from route */
  public patientOID: string;
  /** Read Paramter encounterOID from route */
  public encounterOID: string;
  /** Read Paramter episodeOID from route */
  public episodeOID: string;
  /** Procedure Dictionary */
  public procedureDictionary: string;
  /** Subscription */
  public cancelSubscription: Subscription;

  /** Physicians-row indexes (within the currently-selected Event) already warned about losing
   * their InterQual review/comment - keyed by row index so clearing several rows in a row each
   * gets its own popup instead of only the first, and re-populating a row clears its entry so a
   * later re-clear can warn again. Scoped to the current event only, same as attributeErrorCheck's
   * own row loop - reset implicitly since row indexes are re-evaluated fresh per event selection. */
  private interQualClearWarnedRows = new Set<number>();
  /** Check if device is smaller than 1024px */
  public isSmallerDeviceWidth = false;

  /** Attribute Grid Object Initialization for Event Grid*/
  public attributeGrid = {
    ActionDate: [''],
    OriginalIndexValue: [''],
    ReviewsOID: [''],
    FinalDisposition: [''],
    MajorIssue: [''],
    StdOfCare: [''],
    Physician: [''],
    PhysType: [''],
    ServiceCommittee: ['', [this.customValidators.qmConditionallyRequired()]],
    QMDisposition: [''],
    ExpectedDate: ['', [this.customValidators.dateSyntaxValidator()]],
    Template: [''],
    ...interQualFormControls(this.customValidators),
  };

  /** eventGridTemplate is the template to be used for a new Event */
  public eventGridTemplate = {
    DateOfEvent: ['', [this.customValidators.dateSyntaxValidator(), this.customValidators.qmConditionallyRequired()]],
    Event: ['', [this.customValidators.qmConditionallyRequired()]],
    Outcome: [''],
    QMReviewer: [''],
    Significance: [''],
    OriginalIndexValue: [''],
    Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
    Physicians: this.fb.array([this.fb.group(this.attributeGrid)]),
  };

  constructor(
    protected modalService: BsModalService,
    private qmEventService: QMService,
    private fb: UntypedFormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private coreService: CoreService,
    public utils: Utilities,
    private cdRef: ChangeDetectorRef,
    private typeAh: TypeaheadService,
    private sidebarCommentService: SidebarCommentsService
  ) {
    super(modalService);
  }

  /** Intialization of component */
  ngOnInit(): void {
    this.setEventGridCurrentRow(0);
    this.patientOID = this.route.snapshot.paramMap.get('PatientOID');
    this.encounterOID = this.route.snapshot.paramMap.get('EncounterOID');
    this.episodeOID = this.route.snapshot.paramMap.get('EpisodeOID');
    this.procedureDictionary = DictionaryEnum.ProceduresICD9AndCPT4;
    this.onResize();
    this.subSink.sink = this.typeAh.typeAheadPosition().subscribe();
  }

  ngOnChanges(changes: SimpleChanges) {
    this.onEventsChanges();
    //if (changes && changes.submittedInvalid && this.currentFormGroup)
    if (changes && this.currentFormGroup) {
      this.errorCheck(this.currentFormGroup, this.eventGridTemplate);
      this.attributeErrorCheck();
    }
  }

  /** AfterViewInit - Potentially call onEeventsChanges */
  ngAfterViewInit() {
    this.onEventsChanges();
  }

  /** cleanup on destroying the component - currently unsubscribes to form changes */
  ngOnDestroy() {
    if (this.changesSub) {
      this.changesSub.unsubscribe();
    }
    if (this.bsModalRef) {
      this.bsModalRef.hide();
    }
    if (this.procedureInfoModal) {
      this.procedureInfoModal.hide();
    }
  }

  /** sets the current row for the Events grid */
  public setEventGridCurrentRow(eventGridIndex: number): void {
    this.currentRow = eventGridIndex;
    const fa = this.getControls(this.theForm, 'Events');
    this.currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
    this.manageDisabledDGridControls();
    this.eventGridTemplate = {
      DateOfEvent: ['', [this.customValidators.dateSyntaxValidator(), this.customValidators.qmConditionallyRequired()]],
      Event: ['', [this.customValidators.qmConditionallyRequired()]],
      Outcome: [''],
      QMReviewer: [''],
      Significance: [''],
      OriginalIndexValue: [''],
      Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
      Physicians: this.fb.array([this.fb.group(this.attributeGrid)]),
    };
  }

  public addRow(gridIndex: number, item: UntypedFormGroup): void {
    this.currentRow = gridIndex;
    const eventGrid = {
      DateOfEvent: ['', [this.customValidators.dateSyntaxValidator(), this.customValidators.qmConditionallyRequired()]],
      Event: ['', [this.customValidators.qmConditionallyRequired()]],
      Outcome: [''],
      QMReviewer: [''],
      Significance: [''],
      OriginalIndexValue: [''],
      Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
      Physicians: this.fb.array([this.fb.group(this.attributeGrid)]),
    };
    this.insertItem(gridIndex, item, eventGrid);
    this.updateEventObj.emit();
  }
  /** manages the dependent grid disabled state.  When a field value changes in the current form group, we check if the
   * entire group as a whole has a value and if not then we disable the dependent grid.
   */
  public manageDisabledDGridControls(): void {
    const dgridActive: boolean = hasValue(this.currentFormGroup);
    const ref: UntypedFormArray = this.currentFormGroup.get('Physicians') as UntypedFormArray;
    for (let i = 0; i < ref.length; i++) {
      const physicianValue = this.getControls(this.currentFormGroup, 'Physicians')[i] as UntypedFormGroup;
      this.disableControl(physicianValue.get('Physician') as UntypedFormControl, dgridActive);
      this.disableControl(physicianValue.get('PhysType') as UntypedFormControl, dgridActive);
      this.disableControl(physicianValue.get('ServiceCommittee') as UntypedFormControl, dgridActive);
      this.disableControl(physicianValue.get('QMDisposition') as UntypedFormControl, dgridActive);
      this.disableControl(physicianValue.get('ExpectedDate') as UntypedFormControl, dgridActive);
      this.disableControl(physicianValue.get('Template') as UntypedFormControl, dgridActive);
    }
  }

  /** Validate Error Fields for Events grid */
  public validateErrorFields(): void {
    const ref: UntypedFormArray = this.theForm.get('Events') as UntypedFormArray;
    let refmsg = '';
    for (let i = 0; i < ref.length; i++) {
      // process one row at a time; exit after a single invalid item if dates, if other then build invalid characters.
      const dateOfEventHasError = ref.controls[i].get('DateOfEvent').hasError('conditionallyRequired');

      const eventHasError = ref.controls[i].get('Event').hasError('conditionallyRequired');
      if (this.submittedInvalid && dateOfEventHasError && eventHasError) {
        refmsg = 'At least one Date and Event is required';
        break;
      }
      if ((this.submittedInvalid && dateOfEventHasError) || (this.submittedInvalid && eventHasError)) {
        refmsg = 'Date and Event are required when the row has data';
        break;
      }

      const dateOfEvent = ref.controls[i].get('DateOfEvent');
      if (this.hasError(dateOfEvent)) {
        refmsg = this.validationError(dateOfEvent, 'Date') as string;
        break;
      }
    }
    this.eventGridErrorMessage = refmsg;
  }

  /** error Check for Events Grid Data */
  public errorCheck(item?: UntypedFormGroup, itemTemplate?): void {
    if (item) {
      item.get('DateOfEvent').updateValueAndValidity({ onlySelf: true, emitEvent: false });
      item.get('Event').updateValueAndValidity({ onlySelf: true });
      if (item.get('DateOfEvent').value === '' && item.get('Event').value.OID === 0) {
        const ref: UntypedFormArray = this.currentFormGroup.get('Physicians') as UntypedFormArray;
        for (let i = 0; i < ref.length; i++) {
          const physiciansGroup = this.getControls(this.currentFormGroup, 'Physicians')[i] as UntypedFormGroup;
          // Adding this special check not to trigger conditionally required validators
          // in case of Physician rows data being removed manually
          if (
            (physiciansGroup.controls?.ServiceCommittee?.value?.OID === 0 &&
              physiciansGroup.controls?.Physician?.value?.OID === 0) ||
            physiciansGroup.controls?.ServiceCommittee.value === '' ||
            physiciansGroup.controls?.Physician?.value === ''
          ) {
            physiciansGroup.controls?.ServiceCommittee?.setValidators(null);
            physiciansGroup.updateValueAndValidity({ onlySelf: true, emitEvent: false });
            item.get('DateOfEvent').setValidators(null);
            item.get('Event').setValidators(null);
            item.updateValueAndValidity({ onlySelf: true, emitEvent: false });
          }
        }
      }
    }

    this.validateErrorFields();
    if (item) {
      this.fillLastItem(item, itemTemplate);
    }
  }

  /** method for checking service committee and qmDisposion feild values */
  public templateFlagStatus(index: number, eventItem: UntypedFormGroup): boolean {
    const eventsArr = ['DateOfEvent', 'Event', 'Outcome', 'QMReviewer', 'Significance'];
    let eventArrHasData = [];
    if (eventItem) {
      eventsArr.forEach((key) => {
        if (key === 'DateOfEvent') {
          eventArrHasData.push(eventItem.get(key).value);
        } else {
          eventArrHasData.push(eventItem.get(key).value.Name);
        }
      });

      const hasData = eventArrHasData.some((item) => !!item && item !== '');

      if (hasData) {
        const fa = this.getControls(this.currentFormGroup, 'Physicians')[index] as UntypedFormGroup;
        const serviceCommitteeName = fa?.get('ServiceCommittee')?.value?.Name;
        const qmDispositionName = fa?.get('QMDisposition')?.value?.Name;
        if (Object.keys(this.eventsObj).length && this.eventsObj && this.eventsObj[this.currentRow]) {
          if (serviceCommitteeName && qmDispositionName && this.eventsObj[this.currentRow][index]) {
            return false;
          }
        }
        if (!qmDispositionName) {
          if (fa?.get('Template').value.OID !== '') {
            fa?.get('Template').setValue({ OID: '', Code: '', Name: '' });
          }
        }
        return true;
      } else return true;
    }
  }
  /* Method to check if the Provider grid row has any values and display/hide red asterisk *
   on the Conditionally Rrequired Field ServiceCommitte Field */
  public providerGridHasValues(index: number, eventItem: UntypedFormGroup): boolean {
    let physiciansDataExists: boolean = false;
    const physiciansArr = ['Physician', 'PhysType', 'ServiceCommittee', 'QMDisposition', 'ExpectedDate', 'Template'];
    let physiciansArrHasData = [];
    if (eventItem) {
      const fa = this.getControls(eventItem, 'Physicians')[index] as UntypedFormGroup;
      if (fa) {
        physiciansArr.forEach((key) => {
          if (key === 'ExpectedDate') {
            physiciansArrHasData.push(fa.get(key)?.value);
          } else {
            physiciansArrHasData.push(fa.get(key)?.value?.Name);
          }
        });
        physiciansDataExists = physiciansArrHasData.some((item) => !!item && item !== '');
      }
    }
    return physiciansDataExists;
  }

  /* Method to check if the Event grid row has any values and display/hide red asterisk *
   on Conditionally Required Fields (DateOfEvent,Event)*/
  public eventGridHasValues(index: number, eventItem: UntypedFormGroup): boolean {
    let eventsDataExists: boolean = false;
    const eventsArr = ['DateOfEvent', 'Event', 'Outcome', 'QMReviewer', 'Significance', 'Files'];
    let eventArrHasData = [];
    if (eventItem) {
      eventsArr.forEach((key) => {
        if (key === 'DateOfEvent') {
          eventArrHasData.push(eventItem.get(key)?.value);
        } else {
          eventArrHasData.push(eventItem.get(key)?.value?.Name);
        }
        if (key === 'Files') {
          const filesArr = eventItem.get('Files') as UntypedFormArray;
          if (filesArr) {
            // Check if there are any files. we don't need to spin through all the file list.
            eventArrHasData.push(filesArr?.value[0]?.File?.Name);
          }
        }
      });
      eventsDataExists = eventArrHasData.some((item) => !!item && item !== '');
    }
    return eventsDataExists;
  }

  /** get Row Detail Label will set the label for the dependent grid. */
  public getRowDetailLabel(): string {
    const fa = this.getControls(this.theForm, 'Events');
    const currentFormGroup = fa?.[this?.currentRow] as UntypedFormGroup;
    const eventField = currentFormGroup?.get('Event');
    // Use optional chaining for safer property access
    const eventName = eventField?.value?.Name;

    if (eventName) {
      return 'Details for Provider Attributions - ' + eventName;
    }
    return 'Details for Provider Attributions - ';
  }

  /** validate errors for dependent fields */
  public attributeErrorCheck(): void {
    const ref: UntypedFormArray = this.currentFormGroup.get('Physicians') as UntypedFormArray;

    let refmsg = '';
    for (let i = 0; i < ref.length; i++) {
      const physiciansGroup = this.getControls(this.currentFormGroup, 'Physicians')[i] as UntypedFormGroup;
      this.checkInterQualRowCleared(physiciansGroup, i);
      // doing this additional check not  to trigger conditionally required Validators (inline)
      // in case of Physician rows data being removed manually
      if (
        physiciansGroup.controls?.ServiceCommittee?.value?.OID === 0 &&
        physiciansGroup.controls?.Physician?.value?.OID === 0 &&
        physiciansGroup.controls?.PhysType?.value?.OID === 0 &&
        physiciansGroup.controls?.QMDisposition?.value?.OID === 0 &&
        physiciansGroup.controls?.ExpectedDate?.value === ''
      ) {
        physiciansGroup.controls?.ServiceCommittee?.setValidators(null);
        physiciansGroup.updateValueAndValidity({ onlySelf: true });
        ref.updateValueAndValidity({ onlySelf: true });
      } else {
        physiciansGroup.controls?.ServiceCommittee?.setValidators([this.customValidators.qmConditionallyRequired()]);
        physiciansGroup.updateValueAndValidity();
        ref.updateValueAndValidity();
      }
      //const serviceHasError = physiciansGroup.get('ServiceCommittee').hasError('conditionallyRequired');
      const serviceHasError = physiciansGroup.get('ServiceCommittee')?.value?.Code;
      let serviceHasErrorFlag = true;
      const physician = physiciansGroup.controls?.Physician?.value?.OID;
      const physType = physiciansGroup.controls?.PhysType?.value?.OID;
      const qmDisposition = physiciansGroup.controls?.QMDisposition?.value?.OID;
      const ExpectedDate = physiciansGroup.controls?.ExpectedDate?.value;
      if (!serviceHasError) {
        if (physician === 0 && physType === 0 && qmDisposition === 0 && ExpectedDate === '') {
          serviceHasErrorFlag = false; // false - skipping if condition below such that no inline errors are shown
          physiciansGroup.controls?.ServiceCommittee?.setErrors(null);
          physiciansGroup.controls?.ServiceCommittee?.clearValidators();
        } else if (
          (physician !== 0 && physician !== undefined) ||
          (physType !== 0 && physType !== undefined) ||
          (qmDisposition !== 0 && qmDisposition !== undefined) ||
          (ExpectedDate !== '' && ExpectedDate !== undefined)
        ) {
          physiciansGroup.controls?.ServiceCommittee?.setErrors({ conditionallyRequired: true });
        }
      }
      if (
        this.hasValue(physiciansGroup) &&
        !serviceHasError &&
        serviceHasErrorFlag &&
        (this.submittedInvalid || physiciansGroup.status === 'INVALID')
      ) {
        refmsg = 'Service/Committee is required when the row has data';
        break;
      }
      if (this.hasValue(physiciansGroup) && this.hasError(physiciansGroup.get('ExpectedDate'))) {
        refmsg = this.validationError(physiciansGroup.get('ExpectedDate')) as string;
        break;
      }
      physiciansGroup.updateValueAndValidity();
      if (serviceHasError || !serviceHasErrorFlag) {
        refmsg = '';
        serviceHasErrorFlag = true;
      }
    }
    ref.updateValueAndValidity();
    this.attributeErrorMsg = refmsg;
  }

  /** Warns immediately - at clear time, not deferred to Save - when a provider-attribution row's
   * attribution fields have all been manually cleared while the row still carries an InterQual
   * review/comment. There is no delete-row control for Physicians rows, so a user can clear several
   * rows in a row before ever hitting Save; without a per-row warning they would not know each
   * clear is about to drop that row's linked InterQual data until the Save-time checkPhysicians()
   * gate fires for the whole grid at once.
   * @param physiciansGroup the row's form group
   * @param rowIndex the row's index within the current event's Physicians array
   */
  private checkInterQualRowCleared(physiciansGroup: UntypedFormGroup, rowIndex: number): void {
    const row = physiciansGroup?.value;
    if (!row) {
      return;
    }
    const isRowCleared =
      row?.Physician?.OID === 0 &&
      row?.PhysType?.OID === 0 &&
      row?.ServiceCommittee?.OID === 0 &&
      row?.QMDisposition?.OID === 0 &&
      (row?.Template?.OID === 0 || Object.values(row?.Template ?? {}).join('').length === 0);
    const hasInterQualData = !!(row?.InterQualReviewID || row?.InterQualComments);

    if (!isRowCleared || !hasInterQualData) {
      // Row still has attribution data, or never carried InterQual data - either way it can warn
      // again the next time it is cleared.
      this.interQualClearWarnedRows.delete(rowIndex);
      return;
    }
    if (this.interQualClearWarnedRows.has(rowIndex)) {
      return;
    }
    this.interQualClearWarnedRows.add(rowIndex);
    this.showInterQualRowClearedModal(physiciansGroup);
  }

  /** showInterQualRowClearedModal - acknowledgement-only (a single OK button, same shape as
   * showPhysicianChangeModal above), but unlike that dialog this one is no longer purely
   * informational: acknowledging it immediately clears the row's InterQual data rather than
   * deferring that to Save, and closes the InterQual sidebar if it is currently showing this
   * exact row - see removeInterQualData().
   * @param physiciansGroup the row's form group, carried through so the OK handler knows which
   * row to clear
   */
  private showInterQualRowClearedModal(physiciansGroup: UntypedFormGroup): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'InterQual Data Will Be Removed',
        message:
          'This row no longer has any provider attribution data.' +
          '</br>' +
          'Its linked InterQual review and comments will be removed.',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
    this.modalService.onHidden.pipe(take(1)).subscribe(() => this.removeInterQualData(physiciansGroup));
  }

  /** Clears the row's six InterQual controls (review + comment) back to their initial `''` state
   * and closes the InterQual sidebar if it currently has this exact row open - the sidebar would
   * otherwise keep showing review/comment content that no longer exists on the row. Runs once the
   * "InterQual Data Will Be Removed" warning is acknowledged (any dismissal - it carries only the
   * one OK button).
   * @param physiciansGroup the row's form group
   */
  private removeInterQualData(physiciansGroup: UntypedFormGroup): void {
    if (this.sidebarCommentService.isInterQualSidebarOpenFor(physiciansGroup)) {
      this.sidebarCommentService.setInterQualSidebarStatus(false);
    }
    physiciansGroup.patchValue({
      InterQualReviewID: '',
      InterQualCriteriaSubset: '',
      InterQualCriteriaStatus: '',
      InterQualComments: '',
      InterQualReviewResults: '',
      InterQualReviewStatus: '',
    });
    physiciansGroup.markAsDirty();
    physiciansGroup.updateValueAndValidity();
  }

  /** on Interview changed runs a subscription event which subscribes to changes in the Interview form Array */
  public onEventsChanges(): void {
    this.changesSub = this.theForm.get('Events').valueChanges.subscribe(() => {
      // set disabled items.
      this.manageDisabledDGridControls();
    });
  }

  /** Open procedure info modal
   *  control: AbstractControl
   *  @param control refers to Surgical Procedure Control
   *  iSurgOID?: number
   *  @param iSurgOID is the surg OID
   */
  public showProcedureInfo(control: AbstractControl, iSurgOID: number): void {
    if (this.surgeFlagStatus === this.procedureDictionary) {
      control.value.Name = control?.value?.Name?.includes(control?.value?.Code)
        ? control?.value?.Name
        : control?.value?.Code + ' ' + control?.value?.Name;
    } else if (this.surgeFlagStatus !== this.procedureDictionary) {
      control.value.Name = control?.value?.Name
        ? control?.value?.Name.replace(control?.value?.Code, '')
        : control?.value?.Name;
    }
    const modalOptions = Utilities.getModalOptions<DetailMessageComponent>(
      {
        dictionaryEntry: control.value,
        purpose: 'ProcedureCriteria',
        iSurgOID,
      },
      'qualifying-criteria'
    );
    this.qmEventService.isSurgeOID = true;
    this.procedureInfoModal = this.modalService.show(DetailMessageComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      finishedSubscriber.unsubscribe();
      this.qmEventService.isSurgeOID = false;
    });
  }

  /**
   * Override AttachFile to pass ChangeDetectorRef for immediate view updates
   * @param item is the object which the files are being attached to
   * @param modalRef is the modal reference being used to attach a file
   * @param isViewOnly is set to true if the file upload is in view only mode
   * @param title is the form title so that the attachments form will say Attachments - title
   * @param fileControlToRefresh optional array of control names to refresh
   */
  AttachFile(
    item: UntypedFormGroup,
    modalRef: BsModalRef,
    isViewOnly: boolean,
    title: string,
    fileControlToRefresh?: []
  ) {
    // Pass ChangeDetectorRef to parent so it can trigger change detection after file operations complete
    super.AttachFile(item, modalRef, isViewOnly, title, fileControlToRefresh, this.cdRef);
  }

  /**
   * showFileNumber - returns the number of files attached and also does an error check to update validation message
   * @param item Control used for file count
   */
  public showFileNumber(item: UntypedFormGroup): string | number {
    const fileNumber = this.CountFiles(item);
    return fileNumber >= 10 ? '9+' : fileNumber;
  }

  /** Method for opening QR Review form from Qm Entry
   * @param isOpenFlagExists based on this flag we are navigating to QR
   * @param physicianIndex is the current selected index of the physician grid
   */
  public openQrReview(isOpenFlagExists: boolean, physicianIndex: number): void {
    this.openButtonClicked.emit({ isOpenFlagExists, eventIndex: this.currentRow, physicianIndex });
  }

  /** Method for opening the InterQual Criteria Review panel for a provider-attribution row.
   * @param physicianIndex is the current selected index of the physician grid
   */
  public openInterQualReview(physicianIndex: number): void {
    this.interQualClicked.emit({ isOpenFlagExists: false, eventIndex: this.currentRow, physicianIndex });
  }

  /** True when the InterQual review CTA is available for the given row. A review is attached to a
   * provider, so there has to be one on the row before a review can be generated.
   * @param physiciansGroup the Events[].Physicians[] group for the row
   */
  public canOpenInterQual(physiciansGroup: UntypedFormGroup): boolean {
    return !!physiciansGroup?.get('Physician')?.value?.OID;
  }

  /** Builds the row's `Actions` quick-menu items — "Open Quality Review" always, "Open Retrospective
   * Review" only when the InterQual site-parameter gate (`showInterQualColumn`) is on. Per-item
   * `disabled` carries forward the two CTAs' original, unchanged gating rules.
   * @param physiciansGroup the Events[].Physicians[] group for the row
   * @param eventIndex the Events[] index the row belongs to
   * @param physicianIndex the row's index within Events[eventIndex].Physicians[]
   */
  public providerActionsMenu(
    physiciansGroup: UntypedFormGroup,
    eventIndex: number,
    physicianIndex: number
  ): Array<{ text: string; key: string; disabled: boolean }> {
    const items = [
      {
        text: 'Open Quality Review',
        key: 'OpenQualityReview',
        disabled:
          !(physiciansGroup.get('ServiceCommittee')?.value?.Name && this.eventsObj?.[eventIndex]?.[physicianIndex]) ||
          this.isNavigateToQR,
      },
    ];
    if (this.showInterQualColumn) {
      items.push({
        text: 'Open Retrospective Review',
        key: 'OpenRetrospectiveReview',
        disabled: !this.canOpenInterQual(physiciansGroup),
      });
    }
    return items;
  }

  /** Routes an `Actions` quick-menu selection to the existing, unchanged CTA handlers.
   * @param key the selected menu item's key
   * @param eventIndex the Events[] index the row belongs to
   * @param physicianIndex the row's index within Events[eventIndex].Physicians[]
   */
  public onProviderActionSelected(key: string, eventIndex: number, physicianIndex: number): void {
    this.currentRow = eventIndex;
    switch (key) {
      case 'OpenQualityReview':
        this.openQrReview(true, physicianIndex);
        return;
      case 'OpenRetrospectiveReview':
        this.openInterQualReview(physicianIndex);
        return;
    }
  }

  /** Method for Checking review status Y or N Based on qmDisposion dictionary selected value  */
  public setReviewStatus(physicianGroupIndex: number, physiciansGroup: UntypedFormGroup): void {
    this.updateEventObj.emit();
    setTimeout(() => {
      const qmDispositionOID = physiciansGroup?.get('QMDisposition')?.value?.OID;
      if (qmDispositionOID) {
        if (Object.keys(this.eventsObj).length && this.eventsObj && this.eventsObj[this.currentRow]) {
          this.coreService
            .dictPropertyGet('QMDisposition_40', qmDispositionOID, 'Review', '""')
            .subscribe((response) => {
              this.eventsObj[this.currentRow][physicianGroupIndex] = response === 'Y';
              this.cdRef.detectChanges();
            });
        }
      }
    }, 100);
  }
  /** Method for auto populating the Default Significance value,which is mapped in outcomes dictionary for a selected outcome */
  public getDefaultSignificance(): void {
    const fa = this.getControls(this.theForm, 'Events');
    const currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
    const outcomeField = currentFormGroup?.get('Outcome');
    const significanceField = currentFormGroup?.get('Significance');
    if (outcomeField?.value) {
      this.qmEventService
        .getDefaultSignificance(DictionaryEnum.QMOutcomes, outcomeField?.value.OID)
        .subscribe((response) => {
          if (response) {
            significanceField?.setValue({ OID: response?.OID, Code: response?.Code, Name: response?.Name });
          }
        });
    }
  }

  /** changes the procedure name value to the abbreviated procedure name to match .net */
  public procedureChanged(form: UntypedFormGroup): void {
    if (form.get('SurgicalProcedure')?.value?.OID) {
      const procedure: DictTerm = form.get('SurgicalProcedure')?.value;
      if (!procedure.Name?.startsWith(procedure.Code)) {
        form
          .get('SurgicalProcedure')
          .setValue({ OID: procedure.OID, Code: procedure.Code, Name: `${procedure.Code} ${procedure.Name}` });
      }
    }
  }

  /** surgical procedure name value to the name to match .net */
  public surgicalProcedureChanged(form: UntypedFormGroup): void {
    if (form.get('SurgicalProcedure')?.value.OID) {
      const surgicalProcedure: DictTerm = form.get('SurgicalProcedure')?.value;
      let valueName = '';
      if (/\{.*\}/.test(surgicalProcedure.Name)) {
        valueName = surgicalProcedure.Name.match(/\{([^)]+)\}/).pop();
      } else {
        valueName = surgicalProcedure.Name;
      }
      form
        .get('SurgicalProcedure')
        .setValue({ OID: surgicalProcedure.OID, Code: surgicalProcedure.Code, Name: `${valueName}` });
    }
  }

  /** To Validate the Changes in the three columns ServiceCommittee, QM Disposition, Provider in the Provider Attributions Grid
   * display the Warning/Info Messages and take applicable actions like deleting the QR etc
   * @param colName is the column name of the Provider Attribution grid
     @param childi row number of the Provider Attribution grid
   */
  public validateChanges(colName: string, childi: number): void {
    switch (colName) {
      case 'ServiceCommittee':
        this.validateServiceCommitteeChanges(childi);
        break;
      case 'QMDisposition':
        this.validateQMDispositionChanges(childi);
        break;
      case 'Physician':
        this.validatePhysicianChanges(childi);
        break;
    }
  }
  /** Function to Validate ServiceCommitte Field Changes.
   * Once a Review is created, it should only be modified on the Quality Review form.
   * If a user goes back to the Quality Management form and attempts to make a change to the Service/Committee field,
   * the user should be prompted with a warning that the existing Quality Review will be a deleted.
   * if the user proceeds with the change and clicks Open, a new Quality Review is created
   * with the changed information.
   * @param childi row number of the Provider Attribution grid
   * */

  private validateServiceCommitteeChanges(childi: number): void {
    const physiciansGroup = this.getControls(this.currentFormGroup, 'Physicians')[childi] as UntypedFormGroup;
    const newServiceCommitteeField = physiciansGroup?.get('ServiceCommittee');
    const oldServiceCommitteeField = this.theModel?.Events?.[this.currentRow]?.Physicians?.[childi]?.ServiceCommittee;
    const qmDispositionOID = physiciansGroup.get('QMDisposition')?.value?.OID;
    if (
      newServiceCommitteeField !== undefined &&
      newServiceCommitteeField?.value?.OID &&
      Object.keys(newServiceCommitteeField).length &&
      qmDispositionOID &&
      newServiceCommitteeField?.value?.OID !== oldServiceCommitteeField?.OID &&
      oldServiceCommitteeField?.OID !== 0
    ) {
      this.coreService
        .dictPropertyGet(DictionaryEnum.QMDisposition, qmDispositionOID, 'Review', '""')
        .pipe(
          filter((QmDispResponse) => QmDispResponse?.toString() === 'Y'),
          tap(() => this.showServiceCommiteeChangesModal()),
          switchMap(() => this.modalService.onHidden.pipe(take(1))),
          take(1)
        )
        .subscribe(() => {
          this.setValueAfterServiceCommiteeChanges(newServiceCommitteeField, oldServiceCommitteeField);
        });
    }
  }

  /** showServiceCommiteeChangesModal - intialize and shows servicecomittee change modal*/
  private showServiceCommiteeChangesModal(): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Confirm Delete Review',
        message:
          'Changing service will delete the existing review associated with this attribution.' +
          '</br>' +
          'Please confirm this action.',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
  }

  /**
   * setValueAfterServiceCommiteeChanges -set value to the controls
   * @param newServiceCommitteeField - formcontrol newServiceCommitteeField
   * @param oldServiceCommitteeField - dictterm
   */
  private setValueAfterServiceCommiteeChanges(
    newServiceCommitteeField: AbstractControl,
    oldServiceCommitteeField: DictTerm
  ): void {
    if (this.messageRef?.content?.formsaved && this.messageRef?.content?.value === 'OK') {
      const qmEvent = this.theForm?.value;
      if (qmEvent) {
        qmEvent.ReviewOID = 0;
        qmEvent.MajorIssue = null;
        qmEvent.ActionDate = '';
        qmEvent.Template = null;

        this.theModel = { ...this.theModel, ...qmEvent };
      }
    } else if (this.messageRef?.content?.formclosed && this.messageRef?.content?.value === '') {
      newServiceCommitteeField.setValue({
        OID: oldServiceCommitteeField?.OID,
        Code: oldServiceCommitteeField?.Code,
        Name: oldServiceCommitteeField?.Name,
      });
    }
  }

  /** Function to Validate Physician Changes.
   * When user attempts to change the Provider field and that provider is defined under
   * a different service type, then the user should receive an additional prompt
   * that there is a provider/service mismatch.The user can keep the mismatch (in which case the Review will be updated)
   * or they can change the Service field, in which case the above warning about deletion should occur.
   * @param childi row number of the Provider Attribution grid
   * */
  private validatePhysicianChanges(childi: number): void {
    const physiciansGroup = this.getControls(this.currentFormGroup, 'Physicians')[childi] as UntypedFormGroup;
    const physician = physiciansGroup?.get('Physician');

    if (this.IsDefaultPhysServiceAllowed) {
      this.coreService
        .dictPropertyGet(DictionaryEnum.Providers, physician?.value?.OID, DictProperty.PrimaryService, '""')
        .pipe(
          filter((response) => (Number(response) ? true : false)),
          switchMap((response) => this.validatePhysicianChangeDict(Number(response), childi)),
          take(1)
        )
        .subscribe();
    }
  }
  /**
   * validatePhysicianChangeDict
   * @param serviceOID - serviceOID as slected in the physician dictionary
   * @param childi - rowindex of the formgroup in formarray
   * @returns Observable<unknown>
   */
  private validatePhysicianChangeDict(serviceOID: number, childi: number): Observable<unknown> {
    return this.coreService
      .dictItemGet(DictionaryEnum.Services, serviceOID, 0)
      .pipe(switchMap((res) => this.showPhysicianChangeModalAndSetValue(res, childi)));
  }

  /**
   * showPhysicianChangeModalAndSetValue - show modal and set value if no change
   * @param res - dicterm
   * @param childi - rowindex of the formgroup in formarray
   * @returns Observable<unknown>
   */
  private showPhysicianChangeModalAndSetValue(res: DictItem, childi: number): Observable<unknown> {
    const physiciansGroup = this.getControls(this.currentFormGroup, 'Physicians')[childi] as UntypedFormGroup;
    const physician = physiciansGroup?.get('Physician');
    const serviceComField = physiciansGroup?.get('ServiceCommittee');
    const qmDispostionField = physiciansGroup?.get('QMDisposition');

    let oldServiceCommitteeField = this.theModel?.Events?.[this.currentRow]?.Physicians?.[childi]?.ServiceCommittee;
    const oldPhysician = this.theModel?.Events?.[this.currentRow]?.Physicians?.[childi]?.Physician;
    if (
      physician &&
      serviceComField.value !== '' &&
      qmDispostionField.value !== '' &&
      physician?.value?.OID !== oldPhysician?.OID
    ) {
      let newServiceName = res?.Name?.toString();
      return this.coreService
        .dictPropertyGet(DictionaryEnum.QMDisposition, qmDispostionField?.value?.OID, 'Review', '""')
        .pipe(
          filter((reviewRes) => reviewRes?.toString() === 'Y'),
          tap(() => this.showPhysicianChangeModal(newServiceName, oldServiceCommitteeField)),
          switchMap(() => this.modalService.onHidden.pipe(take(1)))
        );
    } else if (
      (physician && serviceComField.value === '' && qmDispostionField.value === '') ||
      (physician && serviceComField.value !== '' && qmDispostionField.value === '')
    ) {
      serviceComField.setValue({
        OID: res?.OID,
        Code: res?.Code,
        Name: res?.Name,
      });
    }
    return of(null);
  }

  /**
   * showPhysicianChangeModal
   * @param newServiceName -new service Name
   * @param oldServiceCommitteeField - old service committeefield
   */
  private showPhysicianChangeModal(newServiceName: string, oldServiceCommitteeField: DictTerm) {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: '',
        message:
          'The new providers defaulted service of ' +
          `${newServiceName}` +
          ' does not match the' +
          '</br>' +
          'previously defaulted service of ' +
          `${oldServiceCommitteeField?.Name}` +
          '.To avoid an' +
          '</br>' +
          'incorrect service attribution, change the service to ' +
          `${newServiceName}` +
          '.' +
          '</br>' +
          '</br>' +
          'Note: Changing the service will delete the review attributed to the' +
          '<br>' +
          'previous provider and defaulted service.',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );

    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
  }

  /** Function to Validate QMDisposition Changes.
   * If an user creates a Review and then returns back to QM form to change the QM Disposition
   * to one that does not require a Review, the user should receive the below prompt.
   * If user clicks No, user is returned to QM screen with no changes. If user clicks Yes, the QM Disposition is updated to the new value,
   * the Open button is disabled, and the existing Review is deleted.
   * @param childi row number of the Provider Attribution grid
   * */
  private validateQMDispositionChanges(childi: number): void {
    const physiciansGroup = this.getControls(this.currentFormGroup, 'Physicians')[childi] as UntypedFormGroup;
    const newQMDispositionField = physiciansGroup?.get('QMDisposition');
    const oldQMDispositionField = this.theModel?.Events?.[this.currentRow]?.Physicians?.[childi]?.QMDisposition;
    const newServiceCommitteeField = physiciansGroup?.get('ServiceCommittee');
    if (
      newQMDispositionField?.value?.OID !== oldQMDispositionField?.OID &&
      this.theModel?.Events?.[this.currentRow]?.Physicians?.[childi]?.ReviewsOID > 0
    ) {
      if (newServiceCommitteeField?.value?.OID > 0 && newQMDispositionField?.value?.OID) {
        this.coreService
          .dictPropertyGet(DictionaryEnum.QMDisposition, newQMDispositionField?.value?.OID, DictProperty.Review, '""')
          .pipe(
            filter((response) => response?.toString() === 'N'),
            tap(() => this.showQMDispositionChangesModal()),
            switchMap(() => this.modalService.onHidden.pipe(take(1))),
            take(1)
          )
          .subscribe(() => {
            this.setValueOnQMDispositionChanges(newQMDispositionField, oldQMDispositionField);
          });
      }
    }
  }

  /**
   * setValueOnQMDispositionChanges
   * @param newQMDispositionField -new QM Disposition field
   * @param oldQMDispositionField - old QM disposition field dicterm
   */
  private setValueOnQMDispositionChanges(
    newQMDispositionField: AbstractControl,
    oldQMDispositionField: DictTerm
  ): void {
    if (this.messageRef.content.formsaved && this.messageRef.content.value === 'OK') {
      // The below code block will clear the QR record (after Save event on QM)
      const qmEvent = this.theForm?.value;
      if (qmEvent) {
        qmEvent.ReviewOID = 0;
        qmEvent.MajorIssue = null;
        qmEvent.ActionDate = '';
        qmEvent.Template = null;

        this.theModel = { ...this.theModel, ...qmEvent };
      }
    } else if (this.messageRef.content.formclosed && this.messageRef.content.value === '') {
      // set the old values
      newQMDispositionField.setValue({
        OID: oldQMDispositionField?.OID,
        Code: oldQMDispositionField?.Code,
        Name: oldQMDispositionField?.Name,
      });
    }
  }

  /** showQMDispositionChangesModal - Initialize and show Modal for QM Disposition changes */
  private showQMDispositionChangesModal(): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Confirm Delete',
        message:
          'This new disposition will disassociate this' +
          '</br>' +
          'physician with an existing review. Please confirm this action.',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
  }

  /**
   * Removes row
   * @param index row index value
   * @param item is the form field being checked.
   */
  private deleteItem(index: number, item: AbstractControl, eventGridTemplate: QualityManagementEvent): void {
    const fa = item?.parent as UntypedFormArray;
    if (fa?.length === 1) {
      return;
    } else if (this.canDeleteItem(index, item)) {
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Confirm Delete',
          message:
            'You are about to delete this event and related information from this episode. ' +
            '</br>' +
            'Confirm this action.',
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
            { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      );

      this.messageRef = this.modalService.show(MessageComponent, modalOptions);
      const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
        finishedSubscriber.unsubscribe();

        if (this.messageRef?.content?.formsaved && this.messageRef?.content?.value === 'OK') {
          const ref: UntypedFormArray = this.currentFormGroup.get('Physicians') as UntypedFormArray;
          // The event being deleted takes its Physicians rows with it - if the InterQual sidebar is
          // currently open against one of them, close it first so it doesn't keep showing
          // review/comment content for a row that no longer exists (same rule removeInterQualData()
          // applies when a row is cleared instead of the whole event being deleted).
          if (
            this.getControls(this.currentFormGroup, 'Physicians').some((physiciansGroup: UntypedFormGroup) =>
              this.sidebarCommentService.isInterQualSidebarOpenFor(physiciansGroup)
            )
          ) {
            this.sidebarCommentService.setInterQualSidebarStatus(false);
          }
          for (let i = 0; i < ref.length - 1; i++) {
            const physicianValue = this.getControls(this.currentFormGroup, 'Physicians')[i] as UntypedFormGroup;
            physicianValue.get('Physician').reset(null, { emitEvent: false });
            physicianValue.get('PhysType').reset(null, { emitEvent: false });
            physicianValue.get('ServiceCommittee').reset(null, { emitEvent: false });
            physicianValue.get('QMDisposition').reset(null, { emitEvent: false });
          }
          fa.removeAt(index);

          this.fillLastItem(item, eventGridTemplate);

          // Handle new selection
          if (fa.length > 0) {
            const newIndex = index === 0 ? 0 : index - 1;
            this.setEventGridCurrentRow(newIndex);
          } else {
            // No events left
            this.currentRow = -1;
            this.currentFormGroup = null;
            this.manageDisabledDGridControls();
          }

          this.addOrDeleteItems.next();
          this.theForm.markAsDirty();
          this.cdRef.detectChanges();
        }
      });
    }
  }

  /** gridPasteItem takes a field and the index for the field and pastes into it.
   * @param index integer value for the row being checked.
   * @param item is the form field being checked.
   * @param itemName is the text name of the field being saved to the clipboard
   * @param itemTemplate is the empty template that would be added at the end of the list if the item being removed is the last one in the list.
   * @param gridName - Name of the Grid
   */
  public gridPasteItem(
    index: number,
    item: AbstractControl,
    itemName: string,
    itemTemplate: QualityManagementEvent,
    gridName: string
  ): void {
    const pasteItem = this.clipboard[itemName] as UntypedFormControl;
    if (pasteItem) {
      const fa = item.parent as FormArray;
      const clonedControl = Utilities.cloningFormControl(pasteItem);
      try {
        if (hasValue(item)) {
          fa.insert(index + 1, clonedControl);
          this.setCurrentRow(index + 1, gridName);
        } else {
          item.setValue(clonedControl.value);
          this.setCurrentRow(index, gridName);
        }
      } catch (_err) {
        // eslint-disable-next-line no-empty
      }
      this.fillLastItem(item, itemTemplate);
    }
  }

  /** Detect window width of browser */
  @HostListener('window:resize')
  onResize() {
    const deviceWidth = window.innerWidth;
    if (deviceWidth >= 768 && deviceWidth < 1024) {
      this.isSmallerDeviceWidth = true;
    } else {
      this.isSmallerDeviceWidth = false;
    }
  }
}
