import { ChangeDetectionStrategy, ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, ViewEncapsulation } from '@angular/core';
import { ReactiveFormsModule, UntypedFormGroup } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { SubSink } from 'subsink';
import {
  CERMEReviewDone,
  HCMConcurrentReviewConcurrentReviewsInterQualMRS,
  InterQualIntegrationService,
  ReviewData,
} from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ReviewComponent } from 'src/cm-case-management/concurrent-review-entry/interqual/review.component';
import { InterqualSaveReview } from 'src/cm-model/interqual-save-review.model';
import { Patient } from 'src/cm-model/patient';
import { PatientInfo } from 'src/cm-model/patient-info.model';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { InterqualReviewTestIds } from './interqual-review.testids';

/** The InterQual review statuses that identify a review CERMe can still re-open. Anything else
 * (including an absent status) means the stored review id cannot be handed back to CERMe.
 */
const REOPENABLE_REVIEW_STATUSES = ['Completed', 'In Progress', 'In Primary', 'Pending Secondary'];

/** InterqualReviewComponent is the InterQual Criteria Review side panel for a single QM
 * provider-attribution row.
 *
 * It edits the row's form group in place - there is deliberately no Save/Cancel pair in the panel
 * footer, because the InterQual values are part of the QM event and are committed by the screen's
 * own Save. The panel only:
 *   1. shows the five CERMe-owned fields read-only,
 *   2. lets the user edit the one field they own (InterQual Comments),
 *   3. launches the CERMe review UI and folds the result back onto the row.
 *
 * The CERMe UI itself is the existing HCM `ReviewComponent`, reused unchanged. That component
 * injects `BsModalRef` and hides itself through it, so it is launched exactly the way HCM launches
 * it - `BsModalService.show(...)` - rather than being projected into this panel.
 *
 * The panel renders inside the shared `app-sidebar` (same as the Comments/Document sections),
 * not as a QM-local split-pane - that is what makes it a true page-level sidebar column, sized
 * and positioned exactly like Comments instead of being confined below the QM screen's own patient
 * header. It has no direct binding to `quality-management.component`: instead it subscribes to
 * `SidebarCommentsService.getInterQualDetails()` for its row/context data and reports back through
 * `notifyInterQualReviewSaved()`/`setInterQualSidebarStatus()`.
 */
@Component({
  standalone: true,
  selector: 'cm-quality-management-interqual-review',
  templateUrl: './interqual-review.component.html',
  styleUrls: ['./interqual-review.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  // Global styling to match every other cm-quality-management component's convention.
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class InterqualReviewComponent implements OnDestroy {
  readonly testIds: Readonly<Record<string, string>> = InterqualReviewTestIds;


  /** The encounter the review is keyed on. QM reviews are encounter-scoped - there is no episode. */
  public encounterOID: number = 0;
  /** The loaded patient, used to seed a new CERMe review with patient demographics. */
  public patient: Patient = null;
  /** True when the whole screen is read-only (inquiry function code or insufficient permissions). */
  public isInquiry: boolean = false;
  /** True when the InterQual Comments field is secured for this user. */
  public secureComments: boolean = false;
  /** True when this user holds the ESCM override permission. */
  public secureOverride: boolean = false;

  /** The Events[].Physicians[] form group currently being reviewed. Null while the panel is closed. */
  public physicianGroup: UntypedFormGroup = null;
  /** Set while the SaveInterQualQMReview round trip is in flight. */
  public isSaving = false;

  private modalRef: BsModalRef;
  private subSink = new SubSink();

  constructor(
    private interQualService: InterQualIntegrationService,
    private modalService: BsModalService,
    private rulesService: RulesService,
    private toastService: ToastNotificationService,
    private cdRef: ChangeDetectorRef,
    private sidebarCommentService: SidebarCommentsService
  ) {
    // Replaces the old @Input() bindings from quality-management.component.html: the QM screen
    // that triggered the review pushes its context here rather than projecting this component
    // directly, since it now renders inside the shared app-sidebar. A `physicianGroup` on the
    // payload is also the open trigger - same role `openWithReview()` played when QM called it
    // through a @ViewChild.
    this.subSink.sink = this.sidebarCommentService.getInterQualDetails().subscribe((details) => {
      if (typeof details === 'string' || !details) {
        return;
      }
      this.encounterOID = details.encounterOID ?? 0;
      this.patient = details.patient ?? null;
      this.isInquiry = details.isInquiry ?? false;
      this.secureComments = details.secureComments ?? false;
      this.secureOverride = details.secureOverride ?? false;
      if (details.physicianGroup) {
        this.openWithReview(details.physicianGroup);
      }
    });
  }

  ngOnDestroy(): void {
    this.subSink.unsubscribe();
    this.modalRef?.hide();
  }

  /** open shows the panel for the given provider-attribution row. Closes the Comments/Document
   * sidebar sections first - they render in the same host pane (app-sidebar), so leaving one open
   * while this one opens stacks both instead of switching, the same mutual-exclusion rule
   * quality-management.component.ts's toggleCommentSidebar()/toggleDocumentSidebar() already apply
   * to each other.
   * @param physicianGroup the Events[].Physicians[] form group to review
   */
  public open(physicianGroup: UntypedFormGroup): void {
    this.physicianGroup = physicianGroup;
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.sidebarCommentService.setInterQualSidebarStatus(true);
    this.cdRef.detectChanges();
  }

  /** openWithReview launches the InterQual review modal first, then opens the sidebar after successful completion.
   * If a review already exists, opens the sidebar directly to view it.
   * @param physicianGroup the Events[].Physicians[] form group to review
   */
  public openWithReview(physicianGroup: UntypedFormGroup): void {
    this.physicianGroup = physicianGroup;
    const hasExistingReview = !!this.physicianGroup?.get('InterQualReviewID')?.value;

    if (hasExistingReview) {
      // Review already exists, open the sidebar to view it - same Comments/Document close as open().
      this.sidebarCommentService.setCommentSidebarStatus(false);
      this.sidebarCommentService.setDocumentSidebarStatus(false);
      this.sidebarCommentService.setInterQualSidebarStatus(true);
      this.cdRef.detectChanges();
    } else {
      // No review exists, launch the InterQual modal to create one
      // Don't open sidebar yet - it will open after successful save
      this.generateNewReview();
    }
  }

  /** close hides the panel. The row keeps whatever the user typed - nothing is discarded here,
   * because the panel never owned a copy of the data. Blocked while InterQualComments is invalid
   * (e.g. an invalid-character error) - same rule the actual Comments sidebar's closeSideBar()
   * applies to commentsForm, so the user can't hide the error and leave it unresolved (it would
   * otherwise also silently block Save, per the field's own validators).
   */
  public close(): void {
    if (this.physicianGroup?.get('InterQualComments')?.invalid) {
      return;
    }
    this.physicianGroup = null;
    this.sidebarCommentService.setInterQualSidebarStatus(false);
    this.cdRef.detectChanges();
  }

  /** True while the panel should be shown. Kept for any caller that still wants a synchronous
   * read - the host screen's `.visible` class binding now reads the same state off
   * SidebarCommentsService (see quality-management.component.ts's interQualSidebarOpen signal).
   */
  public get visible(): boolean {
    return !!this.physicianGroup;
  }

  /** True when the row already carries a review CERMe is able to re-open. */
  public get hasReopenableReview(): boolean {
    const reviewID = this.physicianGroup?.get('InterQualReviewID')?.value;
    const statusName = this.physicianGroup?.get('InterQualReviewStatus')?.value?.Name;
    return !!reviewID && REOPENABLE_REVIEW_STATUSES.includes(statusName);
  }

  /** True when no review has been generated for this row yet. */
  public get hasReview(): boolean {
    return !!this.physicianGroup?.get('InterQualReviewID')?.value;
  }

  /** True only when the stored review has actually completed. Book View is reference material for a
   * finished review, so the design suppresses it for a review still in progress / in primary /
   * pending secondary.
   */
  public get isReviewCompleted(): boolean {
    return this.hasReview && this.physicianGroup?.get('InterQualReviewStatus')?.value?.Name === 'Completed';
  }

  /** Launches CERMe to create a brand new review for this row. */
  public generateNewReview(): void {
    this.launchCermeReview('New');
  }

  /** Re-opens the review already stored on this row. */
  public editReview(): void {
    this.launchCermeReview(this.hasReopenableReview ? this.physicianGroup.get('InterQualReviewID').value : '');
  }

  /** Launches CERMe in Book View - reference-only, nothing is written back. */
  public bookView(): void {
    this.launchCermeReview('Book');
  }

  /** Builds the PatientInfo CERMe needs from the loaded patient, mirroring the HCM InterQual tab. */
  private buildPatientInfo(): PatientInfo {
    const info = this.patient?.Info;
    const name = info?.Name ?? '';
    const commaIdx = name.indexOf(',');
    return {
      FirstName: commaIdx >= 0 ? name.slice(commaIdx + 1).trim() : '',
      LastName: commaIdx >= 0 ? name.slice(0, commaIdx).trim() : name,
      Gender: info?.Sex === 'M' ? 'MALE' : info?.Sex === 'F' ? 'FEMALE' : 'OTHER',
      DOB: Utilities.formatDOBDate(info?.DOB),
      UID: info?.EncLevelID,
      Name: name,
    };
  }

  /** Shows the reused HCM ReviewComponent and wires its reviewSaved output back to this row.
   * @param reviewMode 'New', 'Book', or a saved review id
   */
  private launchCermeReview(reviewMode: string): void {
    const modalOptions = Utilities.getModalOptions<ReviewComponent>(
      {
        encounterId: this.encounterOID,
        patientInfo: this.buildPatientInfo(),
        patientData: this.patient,
        reviewMode,
      },
      'hcm-book-view-modal'
    );
    this.modalRef = this.modalService.show(ReviewComponent, modalOptions);

    this.subSink.sink = this.modalRef?.content?.reviewSaved.subscribe((res: InterqualSaveReview) => {
      if (res) {
        this.onReviewSaved(res);
      }
    });
  }

  /** Posts the CERMe review XML to the QM save endpoint, then folds the parsed values back onto the
   * row's form group. Book View emits no review, so this is never reached for that mode.
   * After successful save, opens the sidebar to show the review results.
   * @param data the review id and XML CERMe emitted
   */
  private onReviewSaved(data: InterqualSaveReview): void {
    const reviewData: ReviewData = { ReviewID: data?.uuid, ReviewXML: data?.reviewXML };
    this.isSaving = true;
    this.subSink.sink = this.interQualService.saveInterQualQMReview(this.encounterOID, reviewData).subscribe({
      next: (res: CERMEReviewDone) => {
        this.isSaving = false;
        this.applyReviewResult(res);
        this.modalRef?.hide();
        this.sidebarCommentService.notifyInterQualReviewSaved();
        // Open the sidebar to show the completed review results - same Comments/Document close as open().
        this.sidebarCommentService.setCommentSidebarStatus(false);
        this.sidebarCommentService.setDocumentSidebarStatus(false);
        this.sidebarCommentService.setInterQualSidebarStatus(true);
        this.cdRef.detectChanges();
      },
      error: () => {
        this.isSaving = false;
        this.toastService.ErrorToast();
        this.cdRef.detectChanges();
      },
    });
  }

  /** Writes the five CERMe-owned fields onto the row and marks it dirty so Save picks it up.
   * InterQualComments is deliberately NOT patched - it belongs to the user, not to CERMe.
   * @param res the parsed review the server returned
   */
  private applyReviewResult(res: CERMEReviewDone): void {
    if (!this.physicianGroup) {
      return;
    }
    this.physicianGroup.patchValue({
      InterQualReviewID: res?.ReviewID ?? '',
      InterQualCriteriaSubset: res?.CriteriaSubset ?? '',
      InterQualCriteriaStatus: res?.CriteriaStatus ?? '',
      InterQualReviewResults: res?.Results ?? '',
      InterQualReviewStatus: res?.ReviewStatus ?? '',
    });
    this.physicianGroup.markAsTouched();
    this.physicianGroup.markAsDirty();
    this.physicianGroup.updateValueAndValidity();
    // Criteria Status is the field the rule engine watches. The rules service reads it off a
    // fixed INTERQUALCRITERIACriteriaStatus key, which is the HCM field name, so the QM value is
    // handed over under that key.
    this.rulesService?.setInterQualValue(
      { INTERQUALCRITERIACriteriaStatus: res?.CriteriaStatus } as HCMConcurrentReviewConcurrentReviewsInterQualMRS,
      'InterqualCriteriaStatus'
    );
    this.cdRef.detectChanges();
  }
}
