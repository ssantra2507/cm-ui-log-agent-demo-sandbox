import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, OnDestroy, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import {
  DictTerm,
  HCMService,
  HCMStaffWorkReassign,
  HCMStaffWorkReassignResults,
  HCMStaffWorkReassignReview,
} from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { SubSink } from 'subsink';
import { tap } from 'rxjs/operators';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

@Component({
  selector: 'cm-staff-worklist-reassignment-processing',
  templateUrl: './staff-worklist-reassignment-processing.component.html',
  styleUrls: ['./staff-worklist-reassignment-processing.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class StaffWorklistReassignmentProcessingComponent
  extends MidasTabComponent<unknown>
  implements OnInit, OnDestroy
{
  @Output() closeRequested = new EventEmitter<void>();

  override theForm: FormGroup;

  reviewerTemplate = { Reviewer: [null] };

  public reassignedReviewsSidebarEnabled: boolean = false;

  private reassignedReviews: HCMStaffWorkReassignReview[] = [];

  private reassignedReviewerNames = new Set<string>();

  public activeReviewerName: string = '';

  isReviewerReassigned(name: string): boolean {
    return this.reassignedReviewerNames.has(name);
  }

  private reassignSubSink = new SubSink();

  constructor(
    private fb: FormBuilder,
    modalService: BsModalService,
    private hcmApiService: HCMService,
    private toastService: ToastNotificationService,
    private sidebarCommentsService: SidebarCommentsService,
    private authenticationService: AuthenticationService
  ) {
    super(modalService);
  }

  override ngOnInit(): void {
    this.theForm = this.fb.group({
      StartDate: [null, Validators.required],
      ReviewerLookup: [null],
      OriginalReviewers: this.fb.array([]),
    });
    this.registerForSidebarReassignedReviews();
  }

  override ngOnDestroy(): void {
    this.sidebarCommentsService.setReassignedReviewsSidebarStatus(false);
    this.reassignSubSink.unsubscribe();
    super.ngOnDestroy();
  }

  get originalReviewersArray(): FormArray {
    return this.theForm.get('OriginalReviewers') as FormArray;
  }

  getOriginalReviewerControls(): AbstractControl[] {
    return this.originalReviewersArray.controls;
  }

  get reassignDisabled(): boolean {
    if (!this.theForm) {
      return true;
    }
    return this.theForm.invalid || this.originalReviewersArray?.length === 0;
  }

  /** onReviewerSelected adds the picked employee to the reviewers list and resets the lookup */
  onReviewerSelected(reviewer: DictTerm): void {
    if (!reviewer?.OID) {
      return;
    }
    this.addReviewer(reviewer);
    this.theForm.markAsDirty();
    this.theForm.get('ReviewerLookup')?.reset(null, { emitEvent: false });
  }

  selectReviewer(reviewerName?: string): void {
    this.activeReviewerName = reviewerName ?? '';
    const alreadyReassigned = this.reassignedReviewerNames.has(this.activeReviewerName);
    const review = this.reassignedReviews.find(r => r.Reviewer === this.activeReviewerName);
    const details = {
      title: 'Reassignment Processing',
      reviewerName: this.activeReviewerName,
      reviews: review ? [review] : [],
      hasResults: alreadyReassigned,
    };
    if (this.reassignedReviewsSidebarEnabled) {
      this.sidebarCommentsService.setReassignedReviewsDetails(details);
    } else {
      this.sidebarCommentsService.setReassignedReviewsDetails(details);
      this.toggleReassignedReviewsSidebar();
    }
  }

  removeReviewer(index: number): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Delete reviewer?',
        message: 'Are you sure you want to delete this reviewer?',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Delete', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    modalOptions.ignoreBackdropClick = true;
    const modalRef = this.modalService.show(MessageComponent, modalOptions);
    const sub = this.modalService.onHide.subscribe(() => {
      sub.unsubscribe();
      if (modalRef?.content?.value === 'OK') {
        const reviewerName = this.originalReviewersArray.at(index)?.get('Reviewer')?.value?.Name ||
                             this.originalReviewersArray.at(index)?.get('Reviewer')?.value?.Description;

        this.originalReviewersArray.removeAt(index);
        this.theForm.markAsDirty();

        // Close sidebar if the deleted reviewer is currently selected
        if (this.activeReviewerName === reviewerName && this.reassignedReviewsSidebarEnabled) {
          this.sidebarCommentsService.setReassignedReviewsSidebarStatus(false);
        }
      }
    });
  }

  reassign(): void {
    this.theForm.markAllAsTouched();
    if (!this.theForm.get('StartDate')?.value || this.theForm.get('StartDate')?.invalid) {
      this.toastService.ErrorToast('Invalid Date', 'Please select a valid start date before reassigning.');
      return;
    }
    if (!this.activeReviewerName) {
      return;
    }

    const startDate = this.theForm.get('StartDate').value as string;
    const reviewerCtrl = this.originalReviewersArray.controls.find(c => {
      const v = c.get('Reviewer')?.value as DictTerm;
      return (v?.Name || v?.Description) === this.activeReviewerName;
    });
    if (!reviewerCtrl) return;

    const reviewer = reviewerCtrl.get('Reviewer')?.value as DictTerm;
    const request: HCMStaffWorkReassign = {
      StartDate: startDate,
      Reviewers: [{ Reviewer: reviewer }],
    };

    this.hcmApiService.hCMStaffWorkReassignSet(request).subscribe({
      next: (response: HCMStaffWorkReassignResults) => {
        const newReviews = response?.Reviews ?? [];
        newReviews.forEach(r => {
          if (r.Reviewer != null) {
            this.reassignedReviewerNames.add(r.Reviewer);
            const idx = this.reassignedReviews.findIndex(x => x.Reviewer === r.Reviewer);
            if (idx >= 0) {
              this.reassignedReviews[idx] = r;
            } else {
              this.reassignedReviews.push(r);
            }
          }
        });
        this.reassignedReviewerNames.add(this.activeReviewerName);
        const review = this.reassignedReviews.find(r => r.Reviewer === this.activeReviewerName);

        // Keep reviewer in list (don't remove)
        this.theForm.markAsPristine();

        // Update sidebar to show results
        this.sidebarCommentsService.setReassignedReviewsDetails({
          title: 'Reassignment Processing',
          reviewerName: this.activeReviewerName,
          reviews: review ? [review] : [],
          hasResults: true,
        });
      },
      error: (err) => this.toastService.ErrorToast('Unable to reassign', err?.message ?? 'An error occurred'),
    });
  }

  reassignAndClose(): void {
    this.theForm.markAllAsTouched();
    if (this.reassignDisabled || this.theForm.invalid) {
      return;
    }

    const startDate = this.theForm.get('StartDate').value as string;
    const request: HCMStaffWorkReassign = {
      StartDate: startDate,
      Reviewers: this.originalReviewersArray.controls
        .map((c) => c.get('Reviewer').value as DictTerm)
        .filter((r): r is DictTerm => !!r)
        .map((Reviewer) => ({ Reviewer })),
    };

    this.hcmApiService.hCMStaffWorkReassignSet(request).subscribe({
      next: () => this.closeRequested.emit(),
      error: (err) => this.toastService.ErrorToast('Unable to reassign', err?.message ?? 'An error occurred'),
    });
  }

  toggleReassignedReviewsSidebar(): void {
    if (!this.authenticationService.getSideBarState()) {
      this.authenticationService.setSideBarState(true, false);
    }
    this.sidebarCommentsService.setReassignedReviewsSidebarStatus(!this.reassignedReviewsSidebarEnabled);
  }

  public registerForSidebarReassignedReviews(): void {
    this.reassignSubSink.sink = this.sidebarCommentsService
      .getReassignedReviewsSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.reassignedReviewsSidebarEnabled = status;
          if (status) {
            this.sidebarCommentsService.setReassignedReviewsDetails({
              title: 'Reassignment Processing',
              reviewerName: this.activeReviewerName,
              reviews: this.reassignedReviews,
              hasResults: this.reassignedReviewerNames.has(this.activeReviewerName),
            });
          }
        })
      )
      .subscribe();

    // Subscribe to reassign requests from sidebar
    this.reassignSubSink.sink = this.sidebarCommentsService.reassignmentProcessingReassign$.subscribe(() => {
      this.reassign();
    });
  }

  private addReviewer(item: DictTerm): void {
    const alreadyAdded = this.originalReviewersArray.controls.some(
      (c) => (c.get('Reviewer').value as DictTerm)?.OID === item.OID
    );
    if (alreadyAdded) {
      return;
    }
    this.originalReviewersArray.push(this.fb.group({ Reviewer: [item] }));

    // Close sidebar if it's open
    if (this.reassignedReviewsSidebarEnabled) {
      this.sidebarCommentsService.setReassignedReviewsSidebarStatus(false);
    }
  }
}