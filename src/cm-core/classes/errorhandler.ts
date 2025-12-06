/* eslint-disable @typescript-eslint/no-explicit-any */
import { HttpErrorResponse } from '@angular/common/http';
import { ErrorHandler, Injectable, Injector } from '@angular/core';
import { from } from 'linq-to-typescript';
import { CoreService, HomeService, ModelError } from 'projects/cm-midas-api';
import { AuthenticationService, LogoutReason } from 'src/cm-services/public-api';
import * as StackTrace from 'stacktrace-js';
import { ToastrService } from 'ngx-toastr';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private authenticationService: AuthenticationService;
  private toaster: ToastrService;

  constructor(private injector: Injector,
    private coreService: CoreService,
    private ToastNotification: ToastNotificationService) {
    setTimeout(() => (this.authenticationService = this.injector.get(AuthenticationService)));
    setTimeout(() => (this.toaster = this.injector.get(ToastrService)));
  }

  handleError(error): void {
    if (error.promise && error.rejection) {
      // Promise rejection wrapped by zone.js
      error = error.rejection;
    }
    console.log('Global error handler caught an error:', error);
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

  private logErrorToBE(error: any) {

    const errorEntry: ModelError = {
      DateTime: error.dateTime || new Date().toISOString(),
      UserOID: error.userId || '',
      SessionID: error.sessionId || '',
      ErrorID: error.code || '',
      PatientOID: error.patientId || '',
      EncounterOID: error.encounterId || '',
      EpisodeOID: error.episodeId || '',
      FuncCode: error.funcCode || null,
      WorkstationInfo: error.workstationInfo || '',
      ContextInfo: error.contextInfo || '',
      OtherInfo: error.otherInfo || '',
      Message: error.message || '',
      InnerException: error.innerException || '',
      Source: error.source || '',
      Queued: error.queued || false,
      StackTrace: error.stackTrace || '',
      AuthenticationSource: error.authenticationSource || '',
      APIUrlInfo: error.url || '',
      BrowserInfo: error.browserInfo || '',
      DeviceInfo: error.deviceInfo || '',
      StatusCode: error.status || 0,
      ProductInfo: "CMANGULAR",
    };

    this.coreService.saveErrorEntry(errorEntry).subscribe({
      next: (id) => console.log('Error logged with ID:', id),
      error: (err) => console.error('Failed to log error:', err)
    });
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
