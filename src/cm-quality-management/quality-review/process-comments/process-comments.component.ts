import { Component, DoCheck, Input, OnDestroy, OnInit } from '@angular/core';
import { UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { hasValue, updateFormValidity, Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { QualityMgmtReviewReview } from 'projects/cm-midas-api/model/qualityMgmtReviewReview';
import { QREvent } from 'src/cm-model/public-api';

@Component({
  standalone: false,
  selector: 'cm-quality-review-process-comments',
  templateUrl: './process-comments.component.html',
  styleUrls: ['./process-comments.component.scss'],
})
export class ProcessComentsComponent extends MidasTabComponent<QREvent> implements OnInit, DoCheck, OnDestroy {
  /** Dictionary Enum for Outcomes */
  @Input() qmoutcomes;
  /** Dictionary Enum for Physician type */
  @Input() qmphysiciantype;
  /** Dictionary Enum for Service Committee */
  @Input() serviceCommitte;
  /** Dictionary Enum for Significances */
  @Input() significances;
  /** Dictionary Enum for Disposition */
  @Input() qmDisposition;
  /** Dictionary Enum for Reviewer */
  @Input() qmReviewer;
  /** Dictionary Enum for Review Template */
  @Input() qmReviewTemplate;
  /** Dictionary Enum for Std Of Care */
  @Input() qmStdOfCare;
  /** Dictionary Enum for Major Issue */
  @Input() qmMajorIssue;
  /** Flag that indicates whether secure comments may be modified */
  @Input() secureOverride: boolean;
  /** Flag that indicates whether Abstracts are secure */
  @Input() secureAbstract: boolean;
  /** Form Title for the Quality Review attachment files */
  @Input() formTitle: string;
  /** Review series for Quality review */
  @Input() reviewSeries: Array<QualityMgmtReviewReview>;

  /** Selected Form Group */
  public currentFormGroup: UntypedFormGroup = null;
  /** Error message for invalid interview data */
  public eventGridErrorMessage = '';
  /** object containing modal panel */
  public bsModalRef: BsModalRef;
  /** Checking Invalid date error message */
  public errorMessage: string;
  /** Routing Disposition grid length */
  public routingDisLength: number;

  /** Attribute Grid Object Initialization for Routing Dispositions Grid*/
  public attributeGridTemplate = {
    RoutingDate: ['', this.customValidators.dateSyntaxValidator()],
    RoutingDisposition: ['', this.customValidators.conditionallyRequired()],
    ServiceCommitteeReferral: ['', this.customValidators.conditionallyRequired()],
    Template: [''],
    ReviewExists: [''],
  };

  /** Constructor for current instance.
   * @param qmEventService is the qm event service
   * @param fb is the form builder
   * @param modalService is the service that manages modal windows
   */
  constructor(protected modalService: BsModalService) {
    super(modalService);
  }

  /** Intialization of component */
  ngOnInit(): void {
    this.setCurrentRow(0);
    const fa = this.getControls(this.theForm, 'ReviewSeries');
    this.currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
  }

  /** Detech the Changes */
  ngDoCheck() {
    this.validateErrorFields();
  }

  /** cleanup on destroying the component - currently unsubscribes to form changes */
  ngOnDestroy() {
    if (this.bsModalRef) {
      this.bsModalRef.hide();
    }
  }

  /** sets the current row for the Review grid */
  public setCurrentRow(reviewGridIndex: number): void {
    this.currentRow = reviewGridIndex;
    this.dateValidation();
  }

  /** error Check for Events Grid Data */
  public errorCheck(item?: UntypedFormGroup): void {
    if (item) {
      item.updateValueAndValidity();
      item.get('RoutingDisposition').updateValueAndValidity();
      item.get('ServiceCommitteeReferral').updateValueAndValidity();
      // This needs to change to investigate the entire array.
      updateFormValidity(item);
    }
    this.validateErrorFields();
  }

  /** Validate Error Fields for Review Series grid */
  public validateErrorFields(): void {
    let refmsg = '';
    const revSeries: UntypedFormArray = this.theForm.get('ReviewSeries') as UntypedFormArray;
    const routeDisp: UntypedFormArray = revSeries.controls[this.currentRow].get(
      'RoutingDispositions'
    ) as UntypedFormArray;
    this.routingDisLength = routeDisp.length - 1;
    for (let i = 0; i < routeDisp.length; i++) {
      const routingDispositionHasError = routeDisp.controls[i]
        .get('RoutingDisposition')
        .hasError('conditionallyRequired');
      const serviceCommitteeRefHasError = routeDisp.controls[i]
        .get('ServiceCommitteeReferral')
        .hasError('conditionallyRequired');
      const serCommitteeRefHasValue = hasValue(routeDisp.controls[i].get('ServiceCommitteeReferral'));
      const templateHasValue = hasValue(routeDisp.controls[i].get('Template'));
      const routeDispHasValue = hasValue(routeDisp.controls[i].get('RoutingDisposition'));
      const routingDateHasValue = hasValue(routeDisp.controls[i].get('RoutingDate'));
      if (this.hasError(routeDisp.controls[i].get('RoutingDate'))) {
        refmsg = this.validationError(routeDisp.controls[i].get('RoutingDate')) as string;
        break;
      }

      if (
        (routingDispositionHasError ||
          ((serCommitteeRefHasValue || templateHasValue || routingDateHasValue) && !routeDispHasValue)) &&
        this.submittedInvalid
      ) {
        refmsg = 'Routing is required when the row has data';
        break;
      }
      if (
        (serviceCommitteeRefHasError ||
          ((routeDispHasValue || templateHasValue || routingDateHasValue) && !serCommitteeRefHasValue)) &&
        this.submittedInvalid
      ) {
        refmsg = 'Service/Committee is required when the row has data';
        break;
      }
    }
    this.eventGridErrorMessage = refmsg;
  }

  public setDefaultServiceCommittee(item: UntypedFormGroup): void {
    if (item.get('RoutingDisposition').value?.OID) {
      item.get('ServiceCommitteeReferral').setValue(this.theForm.get('ServiceCommittee').value);
    }
  }

  /** get Row Detail Label will set the label for the dependent grid. */
  public getRowDetailLabel(): string {
    const eventField = this.theModel ? this.theModel.ReviewSeries[this.currentRow] : undefined;
    if (eventField) {
      if (eventField.ReviewType || eventField.ServiceCommitteeReviewing) {
        return 'Details for ' + eventField.ReviewType.Name + ' - ' + eventField.ServiceCommitteeReviewing.Name;
      }
    }
    return 'Details for ';
  }

  /** triggers when ever template is added and will check if Routing is present */
  public addedTemplate(item: UntypedFormGroup): void {
    const routeDispHasValue = hasValue(item.get('RoutingDisposition'));
    const templateHasValue = hasValue(item.get('Template'));
    if (!routeDispHasValue && templateHasValue) {
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Cannot Enter Template',
          message: 'You must first enter a routing disposition.',
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
          ],
        },
        'message-dialog'
      );
      this.bsModalRef = this.modalService.show(MessageComponent, modalOptions);
      item.get('Template').setValue({ Code: '', Name: '', OID: '' });
    }
  }

  /**
   * showFileNumber - returns the number of files attached and also does an error check to update validation message
   * @param item Control used for file count
   */
  public showFileNumber(item: UntypedFormGroup): string | number {
    const fileNumber = this.CountFiles(item);
    return fileNumber >= 10 ? '9+' : fileNumber;
  }
  /** Validating date for the reviews */
  public dateValidation(): void {
    const revSeries: UntypedFormArray = this.theForm?.get('ReviewSeries') as UntypedFormArray;
    let refmsg = '';

    if (this.hasError(revSeries?.controls[this.currentRow]?.get('DateOfReview'))) {
      refmsg = this.validationError(revSeries?.controls[this.currentRow]?.get('DateOfReview')) as string;
    }
    this.errorMessage = refmsg;
  }
}
