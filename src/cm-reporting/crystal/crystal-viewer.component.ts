import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { BsModalService } from 'ngx-bootstrap/modal';
import { SubSink } from 'subsink';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';

/** localStorage key naming the Crystal tab currently allowed to compile. */
const LOCK_KEY = 'crystal-viewer-compiling';

/** How often a waiting tab retries, and how often the holder refreshes its heartbeat. */
const LOCK_POLL_MS = 500;

/**
 * A held lock older than this is treated as abandoned and stolen — covers a tab closed or
 * crashed mid-build, which would otherwise stall every queued tab indefinitely. The holder
 * heartbeats while it compiles, so a legitimately slow report never looks abandoned.
 */
const LOCK_STALE_MS = 90_000;

@Component({
  standalone: true,
  selector: 'crystal-viewer',
  templateUrl: './crystal-viewer.component.html',
  styleUrls: ['./crystal-viewer.component.scss'],
  imports: [NgxSpinnerModule],
})
export class CrystalViewerComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private modalService = inject(BsModalService);
  private sessionStorage = inject(SessionStorageService);
  private spinner = inject(NgxSpinnerService);
  private toastService = inject(ToastNotificationService);

  /** Shown while this tab waits for another Crystal tab to finish compiling. */
  public queueMessage = '';

  private subSink = new SubSink();
  private reportInstance = 0;
  private reportName = '';
  private errorShown = false;
  /** Identifies this tab in the lock value; instance ids are already unique per launch. */
  private tabId = '';
  private waitTimer: ReturnType<typeof setInterval> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  private readonly onFrameMessage = (event: MessageEvent): void => {
    if (event.origin !== window.location.origin) {
      return;
    }
    const data = event.data as { type?: string; instance?: number; message?: string };
    if (data?.type !== 'crystal-report-error' || data.instance !== this.reportInstance) {
      return;
    }
    if (this.errorShown) {
      return;
    }
    this.errorShown = true;
    this.spinner.hide();
    // A failed build releases the server just like a successful one — let the next tab go.
    this.releaseLock();
    this.showErrorModal(data.message || 'An error occurred while building the report.');
  };

  /** Closing the tab must release the lock, or queued tabs wait out the stale timeout. */
  private readonly onPageHide = (): void => this.releaseLock();

  /** Errors are terminal for this tab — dismissing the modal closes it. */
  private showErrorModal(message: string): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        message,
        icon: MessageIcon.error,
        responseButtons: [
          { text: 'OK', value: 'OK', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );
    const ref = this.modalService.show(MessageComponent, modalOptions);
    this.subSink.sink = ref.onHide?.subscribe(() => window.close());
  }

  ngOnInit(): void {
    window.addEventListener('message', this.onFrameMessage);
    window.addEventListener('pagehide', this.onPageHide);

    this.subSink.sink = this.route.queryParamMap.subscribe((params) => {
      this.reportInstance = Number(params.get('instance')) || 0;
      this.tabId = `crv-${this.reportInstance}`;

      if (!this.readPayloadMetadata()) {
        this.spinner.hide();
        this.toastService.ErrorToast(
          'Unable to open the report',
          'No report parameters were found for this viewer. Please launch the report again.'
        );
        return;
      }
      document.title = this.reportName ? `Crystal Viewer - ${this.reportName}` : 'Crystal Viewer';
      this.loadFrameWhenLockAcquired();
    });
  }

  ngOnDestroy(): void {
    window.removeEventListener('message', this.onFrameMessage);
    window.removeEventListener('pagehide', this.onPageHide);
    this.clearTimers();
    this.releaseLock();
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
      this.reportName = payload?.name || '';
      return true;
    } catch {
      return false;
    }
  }

  /**
   * The Web Forms viewer takes an exclusive ASP.NET session lock for the whole of a build, so
   * concurrent tabs serialize on the server anyway — and enough of them trips the Crystal SDK's
   * report-job limit, turning "slow" into "failed". Tabs are all opened up front (a deferred
   * window.open would be popup-blocked), so each waits here until no other Crystal tab is
   * compiling. The lock is global rather than per-launch: a report opened minutes ago is
   * contending for the same server just as much as a sibling from the same click.
   *
   * ponytail: cooperative localStorage lock, so two tabs claiming in the same tick can both
   * proceed (last writer wins the key, both load). It caps the common 7-tabs case at ~1 extra
   * concurrent build, not 7. Move the ReportDocument cache off Session server-side if reports
   * need to genuinely build in parallel.
   */
  private loadFrameWhenLockAcquired(): void {
    if (this.tryAcquireLock()) {
      this.loadFrame();
      return;
    }

    this.spinner.hide();
    this.queueMessage = 'Waiting for another report to finish compiling…';

    this.waitTimer = setInterval(() => {
      if (!this.tryAcquireLock()) {
        return;
      }
      this.clearWaitTimer();
      this.queueMessage = '';
      this.loadFrame();
    }, LOCK_POLL_MS);
  }

  private loadFrame(): void {
    const frame = document.getElementById('crystalViewerFrame') as HTMLIFrameElement;
    if (!frame) {
      this.releaseLock();
      return;
    }
    this.errorShown = false;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    frame.onload = () => {
      this.spinner.hide();
      this.releaseLock();
    };
    frame.src = this.resolveViewerUrl();
  }

  /** Claims the lock if it's free or the current holder has gone stale. */
  private tryAcquireLock(): boolean {
    const holder = this.readLock();
    if (holder && holder.tabId !== this.tabId && Date.now() - holder.at < LOCK_STALE_MS) {
      return false;
    }
    this.writeLock();
    // Refresh while the report builds so a long compile isn't mistaken for an abandoned tab.
    this.heartbeatTimer ??= setInterval(() => this.writeLock(), LOCK_POLL_MS);
    return true;
  }

  private readLock(): { tabId: string; at: number } | null {
    try {
      const raw = localStorage.getItem(LOCK_KEY);
      return raw ? (JSON.parse(raw) as { tabId: string; at: number }) : null;
    } catch {
      return null;
    }
  }

  private writeLock(): void {
    localStorage.setItem(LOCK_KEY, JSON.stringify({ tabId: this.tabId, at: Date.now() }));
  }

  private releaseLock(): void {
    this.clearHeartbeat();
    if (this.readLock()?.tabId === this.tabId) {
      localStorage.removeItem(LOCK_KEY);
    }
  }

  private clearWaitTimer(): void {
    if (this.waitTimer) {
      clearInterval(this.waitTimer);
      this.waitTimer = null;
    }
  }

  private clearHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private clearTimers(): void {
    this.clearWaitTimer();
    this.clearHeartbeat();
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
