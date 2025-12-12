/* eslint-disable @typescript-eslint/no-explicit-any */
import { HttpErrorResponse } from '@angular/common/http';
import { ErrorHandler, Injectable, Injector } from '@angular/core';
import { from } from 'linq-to-typescript';
import { CoreService, HomeService, ModelError } from 'projects/cm-midas-api';
import { AuthenticationService, LogoutReason } from 'src/cm-services/public-api';
import * as StackTrace from 'stacktrace-js';
import { ToastrService } from 'ngx-toastr';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CoreService as CommonService } from 'src/cm-services/core/core.service';

@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private authenticationService: AuthenticationService;
  private toaster: ToastrService;
  private recentKeys = new Set<string>();
  private dedupeWindowMs = 5000; // skip duplicates seen in the last 5s

  constructor(
    private injector: Injector,
    private coreService: CoreService,
    private ToastNotification: ToastNotificationService,
    private commonService: CommonService
  ) {
    setTimeout(() => (this.authenticationService = this.injector.get(AuthenticationService)));
    setTimeout(() => (this.toaster = this.injector.get(ToastrService)));
  }

  handleError(error): void {
    if (!error) {
      return;
    }
    if (error.promise && error.rejection) {
      // Promise rejection wrapped by zone.js
      error = error.rejection;
    }
    this.logErrorToBE(error);

    GlobalErrorHandler.logError(error, true);

    if (error instanceof HttpErrorResponse) {
      //unauthorized calls because of expirations or any other reasons? Log off
      if (error.status === 401 && this.authenticationService) {
        this.authenticationService.logout(LogoutReason.Unauthorized);
      }

      if (
        error.status === 500 &&
        this.authenticationService?.isUserLoggedIn &&
        error.url?.toLowerCase().indexOf('keepsessionalive') < 0
      ) {
        const homeService = this.injector.get(HomeService);
        if (homeService) {
          homeService.keepSessionAlive().subscribe(
            (result) => {
              if (result.Terminate) {
                this.authenticationService.logout(LogoutReason.SessionExpired);
              } else {
                this.showErrorToast(error);
              }
            },
            (e) => {
              GlobalErrorHandler.logError(e, true);
              this.showErrorToast(error);
            }
          );
        }
      } else {
        this.showErrorToast(error);
      }
    }
  }

  private rememberKeyForAWhile(key: string) {
    this.recentKeys.add(key);
    setTimeout(() => this.recentKeys.delete(key), this.dedupeWindowMs);
  }


  private makeErrorKey(error): string {
    const cc = this.commonService.getCommonCodes();
    // Choose fields that uniquely identify an "same error"
    return JSON.stringify({
      code: error?.code,
      message: error?.message,
      url: error?.url,
      status: error?.status,
      source: error?.source,
      func: cc.functionCode,
      patient: cc.patientOID,
      encounter: cc.encounterOID,
      episode: cc.episodeOID,
    });
  }

  private logErrorToBE(error) {
    if (!error) {
      return;
    }
    const key = this.makeErrorKey(error);
    if (this.recentKeys.has(key)) {
      console.warn('Duplicate error (windowed) skipped');
      return;
    }
    this.rememberKeyForAWhile(key);

    const errorEntry: ModelError = {
      DateTime: new Date().toISOString(),
      UserOID: this.authenticationService.getUser()?.OID || 0,
      SessionID: this.authenticationService.getSessionId() || 0,
      ErrorID: error?.ErrorID,
      PatientOID: this.commonService.getCommonCodes().patientOID || 0,
      EncounterOID: this.commonService.getCommonCodes().encounterOID || 0,
      EpisodeOID: this.commonService.getCommonCodes().episodeOID || 0,
      FuncCode: this.commonService.getCommonCodes().functionCode || '',
      WorkstationInfo: `${window.location.hostname}, ${navigator.platform}`,
      ContextInfo: error?.ContextInfo || '',
      OtherInfo: error?.name || '',
      Message: error?.message || '',
      InnerException: error?.InnerException || '',
      Source: error?.Source || '',
      Queued: error?.Queued || false,
      StackTrace: error?.StackTrace || '',
      AuthenticationSource: error?.AuthenticationSource || '',
      APIUrlInfo: error?.url || '',
      BrowserInfo: navigator.userAgent,
      DeviceInfo: `${navigator.platform}, ${window.screen.width}x${window.screen.height}`,
      StatusCode: error?.status || 0,
      ProductInfo: 'CMANGULAR',
      status: 0,
      url: ''
    };
    this.coreService.saveErrorEntry(errorEntry).subscribe();
  }


  private showErrorToast(error: HttpErrorResponse) {
    if ((error as any).error?.Error) {
      this.ToastNotification.genericToast(
        'Server Error',
        `${(error as any).error?.Error} ${error.url}`,
        'error',
        'Click to copy details to clipboard',
        error
      );
    } else {
      this.ToastNotification.genericToast(
        'Server Error',
        `${error.statusText} ${error.url}`,
        'error',
        'Click to copy details to clipboard',
        error
      );
    }
  }

  public static logError(error, throwError: boolean): void {
    // Exception in formly we cannot fix right now. We are swallowing it
    if (
      error?.message?.indexOf('Cannot set property model') >= 0 ||
      error?.message?.indexOf('setting getter-only property "model"') >= 0 ||
      error?.message?.indexOf('Attempted to assign to readonly property.') >= 0
    ) {
      return;
    }

    if (error instanceof HttpErrorResponse) {
      console.error(`Midas API Exception : ${error.message}`);
      console.error(error);
    } else {
      if (error instanceof Error) {
        // We will output only our app frames, filtered by projects in file names
        // Not sure if it will be helpful or opposite, but easy to remove
        StackTrace.fromError(error).then((st) => {
          let outFrames = from(st)
            .where((f) => f.fileName?.indexOf('projects') > 0)
            .toArray();
          if (outFrames?.length > 0) {
            console.table(outFrames);
          }
        });
      } else {
        console.error(`Unknown error`);
      }

      console.error(error);

      if (throwError) {
        throw error;
      }
    }
  }

  public static ErrorPage = '/CriticalError';
}
