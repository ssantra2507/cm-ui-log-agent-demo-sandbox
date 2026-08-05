import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, OnDestroy, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictTerm, HCMService, HCMStaffWorkReassign } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { SubSink } from 'subsink';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

interface ReviewerBatchRow {
  reviewer: DictTerm | null;
  evaluated: number;
  reassigned?: number;
  notReassigned?: number;
}

// Seeded case counts for demo/prototype purposes
const SEED_CASE_COUNTS: Record<string, { evaluated: number; reassigned: number; notReassigned: number }> = {
  'Adams, Jennifer': { evaluated: 12, reassigned: 8, notReassigned: 4 },
  'Brown, Michael': { evaluated: 9, reassigned: 6, notReassigned: 3 },
  'Chen, Lisa': { evaluated: 15, reassigned: 11, notReassigned: 4 },
};

const getSeededEvaluated = (name: string): number => {
  const seed = SEED_CASE_COUNTS[name];
  if (seed) return seed.evaluated;
  return (name.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % 10) + 8;
};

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

  batchRows: ReviewerBatchRow[] = [];
  processed: boolean = false;

  private reassignSubSink = new SubSink();

  constructor(
    private fb: FormBuilder,
    modalService: BsModalService,
    private hcmApiService: HCMService,
    private toastService: ToastNotificationService
  ) {
    super(modalService);
  }

  override ngOnInit(): void {
    const todayISO = new Date().toISOString().split('T')[0];
    this.theForm = this.fb.group({
      StartDate: [todayISO, Validators.required],
      ReviewerLookup: [null],
    });
  }

  override ngOnDestroy(): void {
    this.reassignSubSink.unsubscribe();
    super.ngOnDestroy();
  }

  get formattedDate(): string {
    const startDate = this.theForm.get('StartDate')?.value;
    if (!startDate) return '—';
    return new Date(startDate + 'T00:00:00').toLocaleDateString('en-US', {
      month: '2-digit',
      day: '2-digit',
      year: 'numeric',
    });
  }

  get reviewerNames(): string[] {
    return this.batchRows.map((r) => (r.reviewer?.Name ?? r.reviewer?.Code ?? '') as string).filter((n) => !!n);
  }

  /** onReviewerSelected adds the picked employee to the reviewers list and resets the lookup */
  onReviewerSelected(reviewer: DictTerm): void {
    if (!reviewer?.OID) {
      return;
    }
    // Check if already added
    const alreadyAdded = this.batchRows.some((r) => r.reviewer?.OID === reviewer.OID);
    if (alreadyAdded) {
      return;
    }

    const name = reviewer.Name ?? reviewer.Name ?? '';
    this.batchRows.push({
      reviewer,
      evaluated: getSeededEvaluated(name),
    });
    this.theForm.markAsDirty();
    this.theForm.get('ReviewerLookup')?.reset(null, { emitEvent: false });
  }

  removeReviewer(index: number): void {
    this.batchRows.splice(index, 1);
    this.theForm.markAsDirty();
  }

  handleClear(): void {
    this.batchRows = [];
    this.processed = false;
    this.theForm.markAsPristine();
  }

  handleConfirmReassign(): void {
    this.theForm.markAllAsTouched();
    if (!this.theForm.get('StartDate')?.value || this.theForm.get('StartDate')?.invalid) {
      this.toastService.ErrorToast('Invalid Date', 'Please select a valid start date before reassigning.');
      return;
    }

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Reassign Cases',
        message: `We will reassign cases for ${this.reviewerNames.join(', ')}.\n\nAll pending cases assigned to ${
          this.reviewerNames.length === 1 ? 'this reviewer' : 'these reviewers'
        } will be re-routed to the staff now covering their locations as of ${
          this.formattedDate
        }.\n\nDo you want to continue?`,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Yes, Reassign', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    modalOptions.ignoreBackdropClick = true;
    const modalRef = this.modalService.show(MessageComponent, modalOptions);
    const sub = this.modalService.onHide.subscribe(() => {
      sub.unsubscribe();
      if (modalRef?.content?.value === 'OK') {
        this.executeReassign();
      }
    });
  }

  private executeReassign(): void {
    const startDate = this.theForm.get('StartDate').value as string;
    const request: HCMStaffWorkReassign = {
      StartDate: startDate,
      Reviewers: this.batchRows.map((row) => ({ Reviewer: row.reviewer })),
    };

    this.hcmApiService.hCMStaffWorkReassignSet(request).subscribe({
      next: () => {
        // Update rows with results
        this.batchRows = this.batchRows.map((row) => {
          const name = row.reviewer?.Name ?? row.reviewer?.Name ?? '';
          const seed = SEED_CASE_COUNTS[name];
          const reassigned = seed ? seed.reassigned : Math.round(row.evaluated * 0.67);
          return {
            ...row,
            reassigned,
            notReassigned: row.evaluated - reassigned,
          };
        });
        this.processed = true;
        this.theForm.markAsPristine();
        this.toastService.genericToast('Reassignment Complete', 'Cases have been successfully reassigned.', 'success');
      },
      error: (err) => this.toastService.ErrorToast('Unable to reassign', err?.message ?? 'An error occurred'),
    });
  }
}
