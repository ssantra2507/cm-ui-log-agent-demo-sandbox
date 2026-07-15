import { Injectable, inject } from '@angular/core';
import { Observable, EMPTY } from 'rxjs';
import { map } from 'rxjs/operators';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

/**
 * Generates and launches the DataVision SmartReport URL.
 * Function Code: DVR. Required security sublevels: Full (0), EntryOnly (1), EntryView (2).
 */
@Injectable({
  providedIn: 'root'
})
export class SmartReportService {
  private authService = inject(AuthenticationService);
  private coreService = inject(CoreService);
  private toastService = inject(ToastNotificationService);

  /** Check if user has DVR access (Full, EntryOnly, or EntryView) */
  hasSmartReportAccess(): boolean {
    try {
      const user = this.authService.getUser();
      if (!user) return false;

      const dvrSublevel = (user.AuthFunctionsObj as Record<string, number>)?.DVR;
      return dvrSublevel !== undefined && dvrSublevel !== null && dvrSublevel >= 0 && dvrSublevel <= 2;
    } catch {
      return false;
    }
  }

  /** Build the SmartReport URL, warning via toast if permissions or site configuration are missing */
  buildSmartReportUrl(): Observable<string> {
    if (!this.hasSmartReportAccess()) {
      this.toastService.genericToast('Notice', 'You do not have access to SmartReport', 'warning');
      return EMPTY;
    }

    return this.coreService.getSiteParameter('DV-WEB SERVER NAME').pipe(
      map((dvServer) => {
        if (!dvServer) {
          this.toastService.genericToast('Configuration', 'SmartReport is not configured for this site', 'warning');
          return '';
        }
        const separator = dvServer.includes('?') ? '&' : '?';
        return `${dvServer}${separator}Site=Midas&Option=Smart`;
      })
    );
  }

  /** Launch SmartReport in a new browser tab */
  launchSmartReport(): void {
    this.buildSmartReportUrl().subscribe({
      next: (url) => {
        if (url) {
          window.open(url, '_blank');
        }
      },
      error: () => {
        this.toastService.genericToast('Error', 'Failed to open SmartReport', 'error');
      },
    });
  }
}
