import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { BsModalService } from 'ngx-bootstrap/modal';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { OpenitemsService, closePillEventData } from 'src/cm-services/app/openitems.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { PillEntity } from 'src/cm-model/public-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';

interface CrystalViewerState extends PillEntity {
  reportInstance?: number;
  reportName?: string;
}

@Component({
  standalone: true,
  selector: 'crystal-viewer',
  templateUrl: './crystal-viewer.component.html',
  styleUrls: ['./crystal-viewer.component.scss'],
  imports: [NgxSpinnerModule],
})
export class CrystalViewerComponent extends OpenComponent<CrystalViewerState> implements OnInit, OnDestroy {
  public readonly: boolean = true;

  private route = inject(ActivatedRoute);
  protected helpService = inject(HelpService);
  private spinner = inject(NgxSpinnerService);
  private toastService = inject(ToastNotificationService);

  private reportInstance = 0;
  private reportName = '';
  private reportOID = 0;

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    sessionStorage: SessionStorageService = new SessionStorageService()
  ) {
    super(openItemsService, modalService, router, null, sessionStorage);
  }

  // Bound reference so add/removeEventListener target the same function.
  private readonly onFrameMessage = (event: MessageEvent): void => {
    // Same-origin iframe only — ignore anything else.
    if (event.origin !== window.location.origin) {
      return;
    }
    const data = event.data as { type?: string; instance?: number; message?: string };
    if (data?.type !== 'crystal-report-error' || data.instance !== this.reportInstance) {
      return;
    }
    this.spinner.hide();
    this.showErrorModal(data.message || 'An error occurred while building the report.');
  };

  /** Shows the same error dialog other report compilations use (MessageComponent). */
  private showErrorModal(message: string): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'The report could not be generated',
        message,
        icon: MessageIcon.error,
        responseButtons: [
          { text: 'OK', value: 'OK', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );
    const ref = this.modalService.show(MessageComponent, modalOptions);
    // On dismiss, close this viewer pill (same cleanup the pill X triggers).
    ref.onHide?.subscribe(() => this.openItemsService.closePill(this.footerItemIndex));
  }

  ngOnInit() {
    window.addEventListener('message', this.onFrameMessage);
    this.subscribeToPillClose();
    // Route reuse: same component instance is kept when switching between
    // /reporting/crystalviewer/<n> pills, so ngOnInit doesn't refire.
    // paramMap does — re-bind every switch so the correct pill + iframe shows.
    this.subSink.sink = this.route.paramMap.subscribe((params) => {
      this.reportInstance = Number(params.get('reportInstance')) || 0;
      if (!this.readPayloadMetadata()) {
        this.spinner.hide();
        this.toastService.ErrorToast(
          'Unable to open the report',
          'No report parameters were found for this viewer. Please launch the report again.'
        );
        return;
      }
      this.initializePill();
      const frame = document.getElementById('crystalViewerFrame') as HTMLIFrameElement;
      if (frame) {
        this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
        frame.onload = () => this.spinner.hide();
        frame.src = this.resolveViewerUrl();
      }
    });
  }

  public close(): void {}

  override ngOnDestroy(): void {
    window.removeEventListener('message', this.onFrameMessage);
    this.spinner.hide();
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }

  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('User_Reports');
  }

  protected getDataToStore(): CrystalViewerState {
    return {
      reportInstance: this.reportInstance,
      reportName: this.reportName,
    };
  }

  /** Reads this pill's report parameters. Returns false if none are found. */
  private readPayloadMetadata(): boolean {
    if (!this.reportInstance) {
      return false;
    }
    const raw = this.sessionStorage.getItemAsString(`user-report-parameters|${this.reportInstance}`);
    if (!raw) {
      return false;
    }
    try {
      const payload = JSON.parse(raw) as { name?: string; OID?: number };
      this.reportName = payload?.name || '';
      this.reportOID = payload?.OID || 0;
      return true;
    } catch {
      return false;
    }
  }

  private initializePill(): void {
    const componentKey = `CRV|${this.reportOID}|${this.reportInstance}`;
    const route = this.reportInstance ? `/reporting/crystalviewer/${this.reportInstance}` : '/reporting/crystalviewer';
    const displayName = this.reportName ? `Crystal Viewer - ${this.reportName}` : 'Crystal Viewer';
    this.getOrInitializePill({
      Name: displayName,
      Description: this.reportName || '',
      Route: route,
      componentKey,
    });
    this.openItemsService.setItemRoute(this.footerItemIndex, route);
  }

  private subscribeToPillClose(): void {
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.sessionStorage.removeItem(`user-report-parameters|${this.reportInstance}`);
        this.purgeSelf();
        this.router.navigate([this.getReturnRoute()]);
      }
    });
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
