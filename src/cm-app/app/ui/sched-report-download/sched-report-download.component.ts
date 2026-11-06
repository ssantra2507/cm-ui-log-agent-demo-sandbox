import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Subscription } from 'rxjs';
import { fileSaver } from 'src/cm-core/classes/file-saver';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import { Utilities, ModalResponseButton } from 'src/cm-core/classes/utilities';
import {
  MessageComponent,
  MessageIcon,
  MessageButtonType,
  MessageAction,
} from 'src/cm-core/modal/message/message.component';

@Component({
  selector: 'cm-sched-report-download',
  standalone: true,
  imports: [CommonModule, NgxSpinnerModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [BsModalService],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<ngx-spinner [fullScreen]="true" type="ball-clip-rotate" size="medium"></ngx-spinner>`,
})
export class SchedReportDownloadComponent implements OnInit, OnDestroy {
  private messageRef: BsModalRef;
  private routeSub: Subscription;
  private onHideSub: Subscription;

  constructor(
    private route: ActivatedRoute,
    private spinner: NgxSpinnerService,
    private scheduledReportService: ScheduledReportService,
    private modalService: BsModalService
  ) {}

  ngOnInit(): void {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    this.routeSub = this.route.queryParamMap.subscribe((params) => {
      const oid = params.get('schedOid') || '';
      const format = params.get('format') || 'excel';
      const delimiter = params.get('delimiter') || '\t';
      const name = params.get('name') || 'Report';

      if (!oid) {
        this.showError('Missing report OID.');
        return;
      }

      if (format === 'excel') {
        this.scheduledReportService.exportSchedReportToExcel(oid).subscribe({
          next: (blob: Blob) => {
            fileSaver.saveAs(blob, `${name}.xlsx`);
            this.spinner.hide();
            window.close();
          },
          error: () => this.showError('Failed to export report to Excel.'),
        });
      } else {
        this.scheduledReportService.exportSchedReportToText(oid, delimiter).subscribe({
          next: (blob: Blob) => {
            fileSaver.saveAs(blob, `${name}.txt`);
            this.spinner.hide();
            window.close();
          },
          error: () => this.showError('Failed to save report as text file.'),
        });
      }
    });
  }

  ngOnDestroy(): void {
    this.spinner.hide();
    this.routeSub?.unsubscribe();
    this.onHideSub?.unsubscribe();
  }

  private showError(msg: string): void {
    this.spinner.hide();
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Export Failed',
        message: msg,
        icon: MessageIcon.error,
        responseButtons: [
          { text: 'OK', value: 'OK', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        ] as ModalResponseButton[],
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
    this.onHideSub = this.messageRef.onHide.subscribe(() => window.close());
  }
}
