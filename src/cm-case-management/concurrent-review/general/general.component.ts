import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input, OnInit, ViewChild } from '@angular/core';
import { UntypedFormGroup } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { DictTerm, HCMConcurrentReview, MidasFunctions } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { HCMService } from 'src/cm-services/hcm/hcm.service';
import { ActivatedRoute } from '@angular/router';
import { PatientService } from 'src/cm-services/public-api';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DateComponent } from 'src/cm-core/controls/date/date.component';

@Component({
  selector: 'cm-concurrent-review-general',
  templateUrl: './general.component.html',
  styleUrls: ['./general.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HCMConcurrentReviewGeneralComponent extends MidasTabPushComponent<HCMConcurrentReview> implements OnInit {
  /** the model containing all of the data being stored */
  @Input() theModel: HCMConcurrentReview;
  /** the form containing all of the inputs */
  @Input() theForm: UntypedFormGroup;
  /** boolean variable to determine if the form has been submitted with validation errors */
  @Input() submittedInvalid: boolean;
  /** function code is the function code for this form.  It is used to determine inquiry mode. */
  @Input() functionCode: MidasFunctions;
  /** Used to determine inquiry mode. */
  @Input() isInquiry: boolean;
  /** Episode OID */
  episodeOID: number;
  /** warningRef is the BSModalRef for the non-critical warning modals */
  warningRef: BsModalRef;
  /** HTML Element for Date Of Review (for auto focus) */
  @ViewChild('dateOfReview') elDateOfReview: DateComponent;
  /** HTML Element for Care Date (for auto focus) */
  @ViewChild('careDate') elCareDate: DateComponent;

  constructor(
    modalService: BsModalService,
    cdRef: ChangeDetectorRef,
    protected patientService: PatientService,
    protected hcmService: HCMService,
    private toastr: ToastrService,
    protected route: ActivatedRoute
  ) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.episodeOID = Number(this.route.snapshot.paramMap.get('EpisodeOID'));
  }

  /** Non-Critical Validator for displaying modal if date is before Encounter Start Date
   * @param fieldLabel is the form label used for modal popup (e.g. 'Review Date')
   * @param fieldName is the model name used for getting field value (e.g. 'DateOfReview')
   */
  notBeforeStartDateValidator(fieldLabel: string, fieldName: string): void {
    const fieldValue = this.theForm?.get(fieldName).value;
    const fieldDate: Date = new Date(fieldValue);
    const encStartDate: Date = new Date(this.patientService.getPatient().Info?.EncStartDate);
    // Display Warning Modal
    if (fieldDate < encStartDate) {
      // Get Element
      const element = fieldName === 'DateOfReview' ? this.elDateOfReview : this.elCareDate;
      // Build modal
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          message: fieldLabel + ' is prior to the Encounter Start Date.  Continue?',
          icon: MessageIcon.warning,
          cancelbuttontext: 'No',
          cancelstyle: 'btn-light',
          responseButtons: [{ text: 'Yes', value: 'Yes', class: '' }],
        },
        'message-dialog'
      );
      // Open modal
      this.warningRef = this.modalService.show(MessageComponent, modalOptions);
      const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
        if (this.warningRef.content.formclosed) {
          finishedSubscriber.unsubscribe();
          // Re-focus field element for (cancel) response
          if (this.warningRef.content.value === '') {
            element.inp.nativeElement.focus();
          }
        }
      });
    }
  }

  /**
   * When you change a DRG option in the list, we need to retrieve its
   * values for Length of Stay from the cache server to display in
   * read-only fields.
   *
   * @param selection The choice selected in the DRG list
   */
  onDrgHcmChanged(selection: DictTerm) {
    const fieldLosGeometric = this.theForm?.get('LOSGeometric');
    const fieldLos = this.theForm?.get('LOS');

    fieldLosGeometric?.setValue('');
    fieldLos?.setValue('');

    if (selection?.OID > 0) {
      // Get the updated LOS Items from server and set into fields
      this.hcmService.getHCMEntryDRGLOS(selection.OID).subscribe((response) => {
        if (response) {
          fieldLosGeometric?.setValue(response?.GeometricLengthOfStay);
          fieldLos?.setValue(response?.AverageLengthOfStay);
        } else {
          this.toastr.error('A communication error occurred while trying to retrieve the LOS items.');
        }
      });
    }
  }
}
