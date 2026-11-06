import { CUSTOM_ELEMENTS_SCHEMA, Component, OnDestroy, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { BsModalService } from 'ngx-bootstrap/modal';
import { SubSink } from 'subsink';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';

@Component({
  standalone: true,
  selector: 'crystal-viewer',
  templateUrl: './crystal-viewer.component.html',
  styleUrls: ['./crystal-viewer.component.scss'],
  imports: [NgxSpinnerModule, FormsModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class CrystalViewerComponent implements OnInit, OnDestroy {
  readonly page = signal(1);
  readonly pageCount = signal(1);
  readonly searchTerm = signal('');
  readonly reportName = signal('');
  readonly ready = signal(false);

  private route = inject(ActivatedRoute);
  private modalService = inject(BsModalService);
  private sessionStorage = inject(SessionStorageService);
  private spinner = inject(NgxSpinnerService);
  private toastService = inject(ToastNotificationService);

  private subSink = new SubSink();
  private reportInstance = 0;
  private errorShown = false;
  private searchEndShown = false;

  private readonly onFrameMessage = (event: MessageEvent): void => {
    if (event.origin !== window.location.origin) {
      return;
    }
    const data = event.data as {
      type?: string;
      instance?: number;
      message?: string;
      page?: number;
      pageCount?: number;
    };
    if (data?.instance !== this.reportInstance) {
      return;
    }
    if (data.type === 'crystal-viewer-state') {
      this.ready.set(true);
      this.page.set(data.page || 1);
      this.pageCount.set(data.pageCount || 1);
      return;
    }
    if (data.type === 'crystal-search-end') {
      this.spinner.hide();
      this.showSearchEndModal(data.message || 'Finished searching the document.');
      return;
    }
    if (data.type !== 'crystal-report-error') {
      return;
    }
    if (this.errorShown) {
      return;
    }
    this.errorShown = true;
    this.spinner.hide();
    this.showErrorModal(data.message || 'An error occurred while building the report.');
  };

  private showModal(message: string, icon: MessageIcon, buttonType: MessageButtonType) {
    return this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          message,
          icon,
          responseButtons: [{ text: 'OK', value: 'OK', buttonType, action: MessageAction.close }],
        },
        'message-dialog'
      )
    );
  }

  /**
   * Repeatable, unlike the error modal — every exhausted search says so — but only one at a
   * time, so hammering Find Next can't stack dialogs the user has to dismiss one by one.
   */
  private showSearchEndModal(message: string): void {
    if (this.searchEndShown) {
      return;
    }
    this.searchEndShown = true;
    const ref = this.showModal(message, MessageIcon.info, MessageButtonType.primary);
    this.subSink.sink = ref.onHide?.subscribe(() => (this.searchEndShown = false));
  }

  /** Errors are terminal for this tab — dismissing the modal closes it. */
  private showErrorModal(message: string): void {
    const ref = this.showModal(message, MessageIcon.error, MessageButtonType.secondary);
    this.subSink.sink = ref.onHide?.subscribe(() => window.close());
  }

  ngOnInit(): void {
    window.addEventListener('message', this.onFrameMessage);

    this.subSink.sink = this.route.queryParamMap.subscribe((params) => {
      this.reportInstance = Number(params.get('instance')) || 0;

      if (!this.readPayloadMetadata()) {
        this.spinner.hide();
        this.toastService.ErrorToast(
          'Unable to open the report',
          'No report parameters were found for this viewer. Please launch the report again.'
        );
        return;
      }
      document.title = this.reportName() ? `Crystal Viewer - ${this.reportName()}` : 'Crystal Viewer';
      this.loadFrame();
    });
  }

  ngOnDestroy(): void {
    window.removeEventListener('message', this.onFrameMessage);
    this.spinner.hide();
    this.subSink.unsubscribe();
  }

  /** Reads this tab's report parameters. Returns false if none are found. */
  private readPayloadMetadata(): boolean {
    if (!this.reportInstance) {
      return false;
    }
    const raw = this.sessionStorage.getItemAsString(`user-report-parameters|${this.reportInstance}`);
    if (!raw) {
      return false;
    }
    try {
      const payload = JSON.parse(raw) as { name?: string };
      this.reportName.set(payload?.name || '');
      return true;
    } catch {
      return false;
    }
  }

  onPageChange(event: CustomEvent<{ page?: number }>): void {
    const page = event?.detail?.page || 1;
    this.page.set(page);
    this.sendCommand({ action: 'page', page });
  }

  /** Each call resumes the search forward from the page currently displayed. */
  findNext(): void {
    const text = this.searchTerm();
    if (text) {
      this.sendCommand({ action: 'search', text });
    }
  }

  downloadPdf(): void {
    this.sendCommand({ action: 'download' });
  }

  private sendCommand(command: { action: string; page?: number; text?: string }): void {
    const frame = document.getElementById('crystalViewerFrame') as HTMLIFrameElement;
    if (!frame?.contentWindow) {
      return;
    }
    if (command.action !== 'download') {
      // The download response is an attachment, so the iframe never fires load again.
      this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    }
    frame.contentWindow.postMessage({ type: 'crystal-viewer-command', ...command }, window.location.origin);
  }

  private loadFrame(): void {
    const frame = document.getElementById('crystalViewerFrame') as HTMLIFrameElement;
    if (!frame) {
      return;
    }
    this.errorShown = false;
    this.searchEndShown = false;
    this.ready.set(false);
    this.page.set(1);
    this.pageCount.set(1);
    this.searchTerm.set('');
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    frame.onload = () => this.spinner.hide();
    frame.src = this.resolveViewerUrl();
  }

  private resolveViewerUrl(): string {
    const href = window.location.href;
    const spaMarker = '/CMAngular/#';
    const idx = href.indexOf(spaMarker);
    const base =
      idx > 0
        ? href.substring(0, idx) + '/CrystalReportsWeb/CrystalReportViewer.aspx'
        : `${window.location.origin}/CrystalReportsWeb/CrystalReportViewer.aspx`;
    return `${base}?instance=${this.reportInstance}`;
  }
}
