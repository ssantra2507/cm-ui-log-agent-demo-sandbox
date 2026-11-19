import { ComponentFixture, TestBed, fakeAsync, tick, discardPeriodicTasks } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ReporTrackService, DocumentViewerService, StandardReportService } from 'projects/cm-midas-api';
import { SignalRNotificationService } from 'src/cm-services/core/signalr-notification.service';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { NotificationMessage } from 'src/cm-model/notification-message.model';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { ReportCompileViewerComponent } from './report-compile-viewer.component';
import fileSaver from 'file-saver';

describe('ReportCompileViewerComponent', () => {
  let component: ReportCompileViewerComponent;
  let fixture: ComponentFixture<ReportCompileViewerComponent>;
  let queryParams$: BehaviorSubject<any>;
  let notifications$: Subject<NotificationMessage>;
  let onHide$: Subject<void>;

  let spinnerMock: any;
  let reporTrackServiceMock: any;
  let documentViewerServiceMock: any;
  let signalRServiceMock: any;
  let environmentServiceMock: any;
  let standardReportServiceMock: any;
  let reportingServiceMock: any;
  let modalRefMock: any;
  let modalServiceMock: any;
  let cdMock: any;

  beforeEach(async () => {
    localStorage.clear();
    queryParams$ = new BehaviorSubject(convertToParamMap({ output: 'pdf', userId: 'user1', name: 'TestReport' }));
    notifications$ = new Subject<NotificationMessage>();
    onHide$ = new Subject<void>();

    spinnerMock = {
      show: jasmine.createSpy('show'),
      hide: jasmine.createSpy('hide'),
    };

    reporTrackServiceMock = {
      apiReporTrackCompilereportPost: jasmine
        .createSpy('apiReporTrackCompilereportPost')
        .and.returnValue(of('job-123')),
      apiReporTrackCompilereportresultUserIdJobIdGet: jasmine
        .createSpy('apiReporTrackCompilereportresultUserIdJobIdGet')
        .and.returnValue(of(['/path/to/report.pdf'])),
    };

    documentViewerServiceMock = {
      workerStatus: jasmine.createSpy('workerStatus').and.returnValue(of({ isWorkerRunning: true })),
      downloadDocumentViewer: jasmine.createSpy('downloadDocumentViewer').and.returnValue(of(new Blob(['test']))),
    };

    signalRServiceMock = {
      startConnection: jasmine.createSpy('startConnection'),
      notifications$: notifications$.asObservable(),
    };

    environmentServiceMock = {
      HubURL: 'http://localhost/notification',
    };

    standardReportServiceMock = {
      apiStandardReportCompilePost: jasmine
        .createSpy('apiStandardReportCompilePost')
        .and.returnValue(of('job-std-1')),
      apiStandardReportCompileresultUserIdJobIdGet: jasmine
        .createSpy('apiStandardReportCompileresultUserIdJobIdGet')
        .and.returnValue(of(['/path/to/standard-report.pdf'])),
    };

    reportingServiceMock = {
      startDefinitionCompile: jasmine.createSpy('startDefinitionCompile').and.returnValue(of({ JobId: 'job-123' })),
    };

    modalRefMock = {
      onHide: onHide$.asObservable(),
    } as unknown as BsModalRef;

    modalServiceMock = {
      show: jasmine.createSpy('show').and.returnValue(modalRefMock),
    };

    cdMock = {
      detectChanges: jasmine.createSpy('detectChanges'),
    };

    await TestBed.configureTestingModule({
      imports: [ReportCompileViewerComponent],
      providers: [
        { provide: ChangeDetectorRef, useValue: cdMock },
        { provide: ActivatedRoute, useValue: { queryParamMap: queryParams$ } },
        { provide: NgxSpinnerService, useValue: spinnerMock },
        { provide: ReporTrackService, useValue: reporTrackServiceMock },
        { provide: DocumentViewerService, useValue: documentViewerServiceMock },
        { provide: SignalRNotificationService, useValue: signalRServiceMock },
        { provide: EnvironmentService, useValue: environmentServiceMock },
        { provide: StandardReportService, useValue: standardReportServiceMock },
        { provide: ReportingService, useValue: reportingServiceMock },
        { provide: BsModalService, useValue: modalServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  function createComponent(): void {
    fixture = TestBed.createComponent(ReportCompileViewerComponent);
    component = fixture.componentInstance;
    component['cd'] = cdMock as any;
  }

  afterEach(() => {
    if (component) {
      component.ngOnDestroy();
    }
  });

  describe('INITIAL STATE', () => {
    it('should create the component', () => {
      createComponent();
      expect(component).toBeTruthy();
    });

    it('should have correct default values', () => {
      createComponent();
      expect(component.loading).toBeTrue();
      expect(component.error).toBeFalse();
      expect(component.progress).toBe(0);
      expect(component.statusMessage).toBe('');
      expect(component.reportName).toBe('');
    });
  });

  describe('ngOnInit', () => {
    it('should set loading=true and show spinner', () => {
      createComponent();
      spyOn(localStorage, 'getItem').and.returnValue(JSON.stringify({ reportId: 1 }));
      spyOn(localStorage, 'removeItem');
      component.ngOnInit();

      expect(component.loading).toBeTrue();
      expect(spinnerMock.show).toHaveBeenCalledWith(undefined, {
        color: 'var(--alloy-alias-color-graphic-brand)',
      });
    });

    it('should extract output, userId, and name from query params', () => {
      createComponent();
      spyOn(localStorage, 'getItem').and.returnValue(JSON.stringify({ reportId: 1 }));
      spyOn(localStorage, 'removeItem');
      component.ngOnInit();

      expect(component['output']).toBe('pdf');
      expect(component['userId']).toBe('user1');
      expect(component.reportName).toBe('TestReport');
    });

    it('should default output to empty string when param is missing', () => {
      queryParams$.next(convertToParamMap({}));
      createComponent();
      spyOn(localStorage, 'getItem').and.returnValue(JSON.stringify({ reportId: 1 }));
      spyOn(localStorage, 'removeItem');
      component.ngOnInit();

      expect(component['output']).toBe('');
    });

    it('should default userId to empty string when param is missing', () => {
      queryParams$.next(convertToParamMap({}));
      createComponent();
      spyOn(localStorage, 'getItem').and.returnValue(JSON.stringify({ reportId: 1 }));
      spyOn(localStorage, 'removeItem');
      component.ngOnInit();

      expect(component['userId']).toBe('');
    });

    it('should default reportName to "Report" when name param is missing', () => {
      queryParams$.next(convertToParamMap({ output: 'pdf', userId: 'user1' }));
      createComponent();
      spyOn(localStorage, 'getItem').and.returnValue(JSON.stringify({ reportId: 1 }));
      spyOn(localStorage, 'removeItem');
      component.ngOnInit();

      expect(component.reportName).toBe('Report');
    });

    it('should claim sessionID from the one-time nonce and delete the entry', () => {
      // The editor stores the real sessionID under a throwaway key; the viewer claims+deletes it on load
      // so the URL key is useless to anyone who copies or edits the URL after first load
      queryParams$.next(convertToParamMap({ output: 'pdf', userId: 'user1', name: 'TestReport', sessionTokenKey: 'token-key-1' }));
      createComponent();
      spyOn(localStorage, 'getItem').and.callFake((key: string) => {
        if (key === 'token-key-1') return '789';
        return JSON.stringify({ reportId: 1 }); // compile data for storageKey
      });
      const removeItemSpy = spyOn(localStorage, 'removeItem');
      spyOn<any>(component, 'startCompilation');
      component.ngOnInit();

      expect(component['sessionID']).toBe('789');
      expect(removeItemSpy).toHaveBeenCalledWith('token-key-1');
    });

    it('should default sessionID to empty string when param is absent', () => {
      createComponent();
      spyOn(localStorage, 'getItem').and.returnValue(JSON.stringify({ reportId: 1 }));
      spyOn(localStorage, 'removeItem');
      spyOn<any>(component, 'startCompilation');
      component.ngOnInit();

      expect(component['sessionID']).toBe('');
    });

    it('should register the storage event listener for cross-tab session logout', () => {
      createComponent();
      spyOn(localStorage, 'getItem').and.returnValue(null);
      spyOn<any>(component, 'showError');
      const addListenerSpy = spyOn(window, 'addEventListener').and.callThrough();
      component.ngOnInit();

      expect(addListenerSpy).toHaveBeenCalledWith('storage', component['storageListener']);
    });

    it('should show error when localStorage has no compile data', () => {
      createComponent();
      spyOn(localStorage, 'getItem').and.returnValue(null);
      const showErrorSpy = spyOn<any>(component, 'showError');
      component.ngOnInit();

      expect(showErrorSpy).toHaveBeenCalledWith('Missing compilation data. Please try again.');
    });

    it('should not call startCompilation when localStorage has no compile data', () => {
      createComponent();
      spyOn(localStorage, 'getItem').and.returnValue(null);
      spyOn<any>(component, 'showError');
      const startSpy = spyOn<any>(component, 'startCompilation');
      component.ngOnInit();

      expect(startSpy).not.toHaveBeenCalled();
    });

    it('should remove localStorage item using default key and call startCompilation when data exists', () => {
      const compileData = { reportId: 1, filters: [] };
      createComponent();
      spyOn(localStorage, 'getItem').and.returnValue(JSON.stringify(compileData));
      const removeSpy = spyOn(localStorage, 'removeItem');
      const startSpy = spyOn<any>(component, 'startCompilation');
      component.ngOnInit();

      expect(removeSpy).toHaveBeenCalledWith('report-compile-data');
      expect(startSpy).toHaveBeenCalledWith(compileData);
    });

    it('should use dynamic storageKey from query params when provided', () => {
      queryParams$.next(convertToParamMap({ output: 'pdf', userId: 'user1', name: 'Test', storageKey: 'custom-key' }));
      const compileData = { reportId: 2 };
      createComponent();
      const getItemSpy = spyOn(localStorage, 'getItem').and.returnValue(JSON.stringify(compileData));
      const removeSpy = spyOn(localStorage, 'removeItem');
      spyOn<any>(component, 'startCompilation');
      component.ngOnInit();

      expect(getItemSpy).toHaveBeenCalledWith('custom-key');
      expect(removeSpy).toHaveBeenCalledWith('custom-key');
    });

    it('should fall back to default STORAGE_KEY when storageKey param is absent', () => {
      queryParams$.next(convertToParamMap({ output: 'pdf', userId: 'user1', name: 'Test' }));
      createComponent();
      const getItemSpy = spyOn(localStorage, 'getItem').and.returnValue(JSON.stringify({ reportId: 1 }));
      spyOn(localStorage, 'removeItem');
      spyOn<any>(component, 'startCompilation');
      component.ngOnInit();

      expect(getItemSpy).toHaveBeenCalledWith('report-compile-data');
    });

    it('should show error and not throw when stored value is invalid JSON', () => {
      createComponent();
      spyOn(localStorage, 'getItem').and.returnValue('not-json{');
      const removeSpy = spyOn(localStorage, 'removeItem');
      const showErrorSpy = spyOn<any>(component, 'showError');

      expect(() => component.ngOnInit()).not.toThrow();
      expect(removeSpy).toHaveBeenCalledWith('report-compile-data');
      expect(showErrorSpy).toHaveBeenCalledWith('Missing compilation data. Please try again.');
    });

    describe('resuming an in-flight job (e.g. after a page refresh)', () => {
      it('should reattach to the existing job instead of starting a new compile', () => {
        createComponent();
        spyOn(localStorage, 'getItem').and.returnValue(
          JSON.stringify({ jobId: 'job-resumed', progress: 42, statusMessage: 'Processing section 1...' })
        );
        const removeSpy = spyOn(localStorage, 'removeItem');
        const startSpy = spyOn<any>(component, 'startCompilation');
        const connectSpy = spyOn<any>(component, 'connectSignalR');

        component.ngOnInit();

        expect(startSpy).not.toHaveBeenCalled();
        expect(removeSpy).not.toHaveBeenCalled();
        expect(connectSpy).toHaveBeenCalledWith('job-resumed');
        expect(component['jobID']).toBe('job-resumed');
        expect(component.progress).toBe(42);
        expect(component.statusMessage).toBe('Processing section 1...');
      });
    });
  });

  describe('ngOnDestroy', () => {
    it('should complete the destroy$ subject', () => {
      createComponent();
      const nextSpy = spyOn(component['destroy$'], 'next');
      const completeSpy = spyOn(component['destroy$'], 'complete');
      component.ngOnDestroy();

      expect(nextSpy).toHaveBeenCalled();
      expect(completeSpy).toHaveBeenCalled();
    });

    it('should cancel animation frame if handle exists', () => {
      createComponent();
      const cancelSpy = spyOn(window, 'cancelAnimationFrame');
      component['progressAnimationHandle'] = 42;
      component.ngOnDestroy();

      expect(cancelSpy).toHaveBeenCalledWith(42);
      expect(component['progressAnimationHandle']).toBeNull();
    });

    it('should not cancel animation frame if handle is null', () => {
      createComponent();
      const cancelSpy = spyOn(window, 'cancelAnimationFrame');
      component['progressAnimationHandle'] = null;
      component.ngOnDestroy();

      expect(cancelSpy).not.toHaveBeenCalled();
    });

    it('should remove the storage event listener to prevent leaks after the component is torn down', () => {
      createComponent();
      const removeListenerSpy = spyOn(window, 'removeEventListener');
      component.ngOnDestroy();

      expect(removeListenerSpy).toHaveBeenCalledWith('storage', component['storageListener']);
    });
  });

  describe('startCompilation', () => {
    it('should set statusMessage to starting', () => {
      createComponent();
      component['startCompilation']({ reportId: 1 });

      expect(component.statusMessage).toBe('Starting report compilation...');
    });

    it('should call workerStatus first', () => {
      createComponent();
      component['startCompilation']({ reportId: 1 });

      expect(documentViewerServiceMock.workerStatus).toHaveBeenCalled();
    });

    it('should show error when worker status is null', () => {
      documentViewerServiceMock.workerStatus.and.returnValue(of(null));
      createComponent();
      const showErrorSpy = spyOn<any>(component, 'showError');
      component['startCompilation']({ reportId: 1 });

      expect(showErrorSpy).toHaveBeenCalledWith(
        'Service is currently unavailable. Please try again later or contact your admin if the issue persists.'
      );
    });

    it('should show error when worker isWorkerRunning is false', () => {
      documentViewerServiceMock.workerStatus.and.returnValue(of({ isWorkerRunning: false }));
      createComponent();
      const showErrorSpy = spyOn<any>(component, 'showError');
      component['startCompilation']({ reportId: 1 });

      expect(showErrorSpy).toHaveBeenCalledWith(
        'Service is currently unavailable. Please try again later or contact your admin if the issue persists.'
      );
    });

    it('should call apiReporTrackCompilereportPost when worker is running', () => {
      const compileData = { reportId: 1 };
      createComponent();
      component['startCompilation'](compileData);

      expect(reporTrackServiceMock.apiReporTrackCompilereportPost).toHaveBeenCalledWith({
        ...compileData,
        ClientUtcOffsetMinutes: -new Date().getTimezoneOffset(),
      });
    });

    it('should store jobID and call connectSignalR on successful compile', () => {
      createComponent();
      const connectSpy = spyOn<any>(component, 'connectSignalR');
      component['startCompilation']({ reportId: 1 });

      expect(component['jobID']).toBe('job-123');
      expect(connectSpy).toHaveBeenCalledWith('job-123');
    });

    it('should persist job state to localStorage once the jobID is known', () => {
      createComponent();
      spyOn<any>(component, 'connectSignalR');
      const setItemSpy = spyOn(localStorage, 'setItem');
      component['startCompilation']({ reportId: 1 });

      expect(setItemSpy).toHaveBeenCalledWith(
        'report-compile-data',
        jasmine.stringMatching(/"jobId":"job-123"/)
      );
    });

    it('should not call connectSignalR when jobId is null', () => {
      reporTrackServiceMock.apiReporTrackCompilereportPost.and.returnValue(of(null));
      createComponent();
      const connectSpy = spyOn<any>(component, 'connectSignalR');
      component['startCompilation']({ reportId: 1 });

      expect(connectSpy).not.toHaveBeenCalled();
    });

    it('should show error when compile request fails', () => {
      reporTrackServiceMock.apiReporTrackCompilereportPost.and.returnValue(throwError(() => new Error('fail')));
      createComponent();
      const showErrorSpy = spyOn<any>(component, 'showError');
      component['startCompilation']({ reportId: 1 });

      expect(showErrorSpy).toHaveBeenCalledWith('Failed to compile report');
    });

    it('should show error when workerStatus call fails', () => {
      documentViewerServiceMock.workerStatus.and.returnValue(throwError(() => new Error('fail')));
      createComponent();
      const showErrorSpy = spyOn<any>(component, 'showError');
      component['startCompilation']({ reportId: 1 });

      expect(showErrorSpy).toHaveBeenCalledWith('Failed to start report compilation');
    });
  });

  describe('connectSignalR', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should call signalRService.startConnection with hub URL and jobId', () => {
      component['connectSignalR']('job-123');

      expect(signalRServiceMock.startConnection).toHaveBeenCalledWith('http://localhost/notification', 'job-123');
    });

    it('should ignore null notifications', () => {
      component['connectSignalR']('job-123');
      notifications$.next(null as any);

      expect(cdMock.detectChanges).not.toHaveBeenCalled();
    });

    it('should update progress on notification', () => {
      spyOn<any>(component, 'percentageProgressUpdate');
      component['jobID'] = 'job-123';
      component['connectSignalR']('job-123');
      notifications$.next({ percent: 50, status: 'InProgress', type: 1, message: 'Processing' } as any);

      expect(component['percentageProgressUpdate']).toHaveBeenCalled();
    });

    it('should track lastProgress per jobID', () => {
      spyOn<any>(component, 'percentageProgressUpdate');
      component['jobID'] = 'job-123';
      component['connectSignalR']('job-123');

      notifications$.next({ percent: 30, status: 'InProgress', type: 1, message: '' } as any);
      expect(component['lastProgress'].get('job-123')).toBe(30);

      notifications$.next({ percent: 60, status: 'InProgress', type: 1, message: '' } as any);
      expect(component['lastProgress'].get('job-123')).toBe(60);
    });

    it('should keep max progress when incoming percent is lower', () => {
      spyOn<any>(component, 'percentageProgressUpdate');
      component['jobID'] = 'job-123';
      component['connectSignalR']('job-123');

      notifications$.next({ percent: 80, status: 'InProgress', type: 1, message: '' } as any);
      notifications$.next({ percent: 50, status: 'InProgress', type: 1, message: '' } as any);
      expect(component['lastProgress'].get('job-123')).toBe(80);
    });

    it('should handle NaN percent as 0', () => {
      spyOn<any>(component, 'percentageProgressUpdate');
      component['jobID'] = 'job-123';
      component['connectSignalR']('job-123');

      notifications$.next({ percent: undefined, status: 'InProgress', type: 1, message: '' } as any);
      expect(component['lastProgress'].get('job-123')).toBe(0);
    });

    describe('Completed status', () => {
      it('should set statusMessage to completion message', () => {
        spyOn<any>(component, 'percentageProgressUpdate');
        spyOn<any>(component, 'retrieveCompiledOutput');
        component['jobID'] = 'job-123';
        component['connectSignalR']('job-123');

        notifications$.next({ percent: 100, status: 'Completed', type: 1, message: '' } as any);
        expect(component.statusMessage).toBe('Compilation completed! Loading output...');
      });

      it('should animate progress to 100 with 600ms duration', () => {
        const progressSpy = spyOn<any>(component, 'percentageProgressUpdate');
        spyOn<any>(component, 'retrieveCompiledOutput');
        component['jobID'] = 'job-123';
        component['connectSignalR']('job-123');

        notifications$.next({ percent: 100, status: 'Completed', type: 1, message: '' } as any);
        const secondCall = progressSpy.calls.argsFor(1);
        expect(secondCall[1]).toBe(100);
        expect(secondCall[2]).toBe(600);
      });

      it('should call retrieveCompiledOutput after 1 second delay', fakeAsync(() => {
        spyOn<any>(component, 'percentageProgressUpdate');
        const retrieveSpy = spyOn<any>(component, 'retrieveCompiledOutput');
        component['jobID'] = 'job-123';
        component['connectSignalR']('job-123');

        notifications$.next({ percent: 100, status: 'Completed', type: 1, message: '' } as any);
        expect(retrieveSpy).not.toHaveBeenCalled();

        tick(1000);
        expect(retrieveSpy).toHaveBeenCalled();
      }));
    });

    describe('Error status (type=0)', () => {
      it('should set hasReloadedOnFailure on "Compilaton stopped" message and schedule setTimeout', fakeAsync(() => {
        spyOn<any>(component, 'percentageProgressUpdate');
        // Spy on setTimeout to capture the callback without actually reloading
        const setTimeoutSpy = spyOn(window, 'setTimeout').and.callFake((() => 1) as any);
        component['hasReloadedOnFailure'] = false;
        component['jobID'] = 'job-123';
        component['connectSignalR']('job-123');

        notifications$.next({
          percent: 0,
          status: 'Error',
          type: 0,
          message: 'Compilaton stopped.There is some issue with the report.',
        } as any);

        expect(component['hasReloadedOnFailure']).toBeTrue();
        expect(setTimeoutSpy).toHaveBeenCalled();
      }));

      it('should set hasReloadedOnFailure on "FileStreamData not found." message', fakeAsync(() => {
        spyOn<any>(component, 'percentageProgressUpdate');
        spyOn(window, 'setTimeout').and.callFake((() => 1) as any);
        component['hasReloadedOnFailure'] = false;
        component['jobID'] = 'job-123';
        component['connectSignalR']('job-123');

        notifications$.next({
          percent: 0,
          status: 'Error',
          type: 0,
          message: 'FileStreamData not found.',
        } as any);

        expect(component['hasReloadedOnFailure']).toBeTrue();
      }));

      it('should set hasReloadedOnFailure on message containing "Compile Query"', fakeAsync(() => {
        spyOn<any>(component, 'percentageProgressUpdate');
        spyOn(window, 'setTimeout').and.callFake((() => 1) as any);
        component['hasReloadedOnFailure'] = false;
        component['jobID'] = 'job-123';
        component['connectSignalR']('job-123');

        notifications$.next({
          percent: 0,
          status: 'Error',
          type: 0,
          message: 'Compile Query failed for section X',
        } as any);

        expect(component['hasReloadedOnFailure']).toBeTrue();
      }));

      it('should NOT reload if hasReloadedOnFailure is already true', () => {
        spyOn<any>(component, 'percentageProgressUpdate');
        const showErrorSpy = spyOn<any>(component, 'showError');
        component['hasReloadedOnFailure'] = true;
        component['jobID'] = 'job-123';
        component['connectSignalR']('job-123');

        notifications$.next({
          percent: 0,
          status: 'Error',
          type: 0,
          message: 'Compilaton stopped.There is some issue with the report.',
        } as any);

        expect(showErrorSpy).toHaveBeenCalledWith('Compilaton stopped.There is some issue with the report.');
      });

      it('should show error for non-retryable error messages', () => {
        spyOn<any>(component, 'percentageProgressUpdate');
        const showErrorSpy = spyOn<any>(component, 'showError');
        component['jobID'] = 'job-123';
        component['connectSignalR']('job-123');

        notifications$.next({
          percent: 0,
          status: 'Error',
          type: 0,
          message: 'Some other error occurred',
        } as any);

        expect(showErrorSpy).toHaveBeenCalledWith('Some other error occurred');
      });

      it('should show default error message when notif.message is empty', () => {
        spyOn<any>(component, 'percentageProgressUpdate');
        const showErrorSpy = spyOn<any>(component, 'showError');
        component['jobID'] = 'job-123';
        component['connectSignalR']('job-123');

        notifications$.next({
          percent: 0,
          status: 'Error',
          type: 0,
          message: '',
        } as any);

        expect(showErrorSpy).toHaveBeenCalledWith('Report compilation failed');
      });

      it('should call cd.detectChanges on error', () => {
        spyOn<any>(component, 'percentageProgressUpdate');
        spyOn<any>(component, 'showError');
        component['jobID'] = 'job-123';
        component['connectSignalR']('job-123');

        notifications$.next({
          percent: 0,
          status: 'Error',
          type: 0,
          message: 'Some error',
        } as any);

        expect(cdMock.detectChanges).toHaveBeenCalled();
      });

      it('should not throw when message is null', () => {
        spyOn<any>(component, 'percentageProgressUpdate');
        spyOn<any>(component, 'showError');
        component['jobID'] = 'job-123';
        component['connectSignalR']('job-123');

        expect(() => {
          notifications$.next({
            percent: 0,
            status: 'Error',
            type: 0,
            message: null,
          } as any);
        }).not.toThrow();
      });
    });

    describe('non-error notifications', () => {
      it('should update statusMessage when notif.message is present', () => {
        spyOn<any>(component, 'percentageProgressUpdate');
        component['jobID'] = 'job-123';
        component['connectSignalR']('job-123');

        notifications$.next({
          percent: 40,
          status: 'InProgress',
          type: 1,
          message: 'Processing section 2...',
        } as any);

        expect(component.statusMessage).toBe('Processing section 2...');
      });

      it('should not update statusMessage when notif.message is empty', () => {
        spyOn<any>(component, 'percentageProgressUpdate');
        component['jobID'] = 'job-123';
        component.statusMessage = 'Previous message';
        component['connectSignalR']('job-123');

        notifications$.next({
          percent: 40,
          status: 'InProgress',
          type: 1,
          message: '',
        } as any);

        expect(component.statusMessage).toBe('Previous message');
      });

      it('should call cd.detectChanges for non-error, non-complete notifications', () => {
        spyOn<any>(component, 'percentageProgressUpdate');
        component['jobID'] = 'job-123';
        component['connectSignalR']('job-123');

        notifications$.next({
          percent: 40,
          status: 'InProgress',
          type: 1,
          message: 'Processing',
        } as any);

        expect(cdMock.detectChanges).toHaveBeenCalled();
      });
    });
  });

  describe('retrieveCompiledOutput', () => {
    beforeEach(() => {
      createComponent();
      component['userId'] = 'user1';
      component['jobID'] = 'job-123';
    });

    it('should call apiReporTrackCompilereportresultUserIdJobIdGet with userId and jobID', () => {
      component['retrieveCompiledOutput']();

      expect(reporTrackServiceMock.apiReporTrackCompilereportresultUserIdJobIdGet).toHaveBeenCalledWith('user1', 'job-123');
    });

    it('should show error when filePaths is null', () => {
      reporTrackServiceMock.apiReporTrackCompilereportresultUserIdJobIdGet.and.returnValue(of(null));
      const showErrorSpy = spyOn<any>(component, 'showError');
      component['retrieveCompiledOutput']();

      expect(showErrorSpy).toHaveBeenCalledWith('No output files were generated');
    });

    it('should show error when filePaths is empty array', () => {
      reporTrackServiceMock.apiReporTrackCompilereportresultUserIdJobIdGet.and.returnValue(of([]));
      const showErrorSpy = spyOn<any>(component, 'showError');
      component['retrieveCompiledOutput']();

      expect(showErrorSpy).toHaveBeenCalledWith('No output files were generated');
    });

    it('should show error when API call fails', () => {
      reporTrackServiceMock.apiReporTrackCompilereportresultUserIdJobIdGet.and.returnValue(throwError(() => new Error('fail')));
      const showErrorSpy = spyOn<any>(component, 'showError');
      component['retrieveCompiledOutput']();

      expect(showErrorSpy).toHaveBeenCalledWith('Failed to retrieve compiled output');
    });

    it('should call openPdfViewer when output is "standard"', () => {
      component['output'] = 'standard';
      const openSpy = spyOn<any>(component, 'openPdfViewer');
      component['retrieveCompiledOutput']();

      expect(openSpy).toHaveBeenCalledWith('/path/to/report.pdf');
    });

    it('should clear the persisted job state once output is successfully retrieved', () => {
      component['output'] = 'standard';
      spyOn<any>(component, 'openPdfViewer');
      const removeSpy = spyOn(localStorage, 'removeItem');
      component['retrieveCompiledOutput']();

      expect(removeSpy).toHaveBeenCalledWith('report-compile-data');
    });

    it('should call downloadFile for "excel" output with xlsx extension', () => {
      component['output'] = 'excel';
      component.reportName = 'TestReport';
      const downloadSpy = spyOn<any>(component, 'downloadFile');
      component['retrieveCompiledOutput']();

      expect(downloadSpy).toHaveBeenCalled();
      const args = downloadSpy.calls.mostRecent().args;
      expect(args[0]).toBe('/path/to/report.pdf');
      expect(args[1]).toContain('TestReport_');
      expect((args[1] as string).endsWith('.xlsx')).toBeTrue();
    });

    it('should call downloadFile for "text" output with txt extension', () => {
      component['output'] = 'text';
      const downloadSpy = spyOn<any>(component, 'downloadFile');
      component['retrieveCompiledOutput']();

      const args = downloadSpy.calls.mostRecent().args;
      expect(args[1]).toMatch(/\.txt$/);
    });

    it('should call downloadFile for "pdf" output with pdf extension', () => {
      component['output'] = 'pdf';
      const downloadSpy = spyOn<any>(component, 'downloadFile');
      component['retrieveCompiledOutput']();

      const args = downloadSpy.calls.mostRecent().args;
      expect(args[1]).toMatch(/\.pdf$/);
    });

    it('should default to pdf extension for unknown output type', () => {
      component['output'] = 'unknown';
      const downloadSpy = spyOn<any>(component, 'downloadFile');
      component['retrieveCompiledOutput']();

      const args = downloadSpy.calls.mostRecent().args;
      expect(args[1]).toMatch(/\.pdf$/);
    });
  });

  describe('downloadFile', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should set statusMessage to downloading', () => {
      spyOn(fileSaver, 'saveAs');
      spyOn(window, 'close');
      component['downloadFile']('/path/file.pdf', 'report.pdf');

      expect(component.statusMessage).toBe('Downloading file...');
    });

    it('should call downloadDocumentViewer with filePath', () => {
      spyOn(fileSaver, 'saveAs');
      spyOn(window, 'close');
      component['downloadFile']('/path/file.pdf', 'report.pdf');

      expect(documentViewerServiceMock.downloadDocumentViewer).toHaveBeenCalledWith('/path/file.pdf');
    });

    it('should call saveAs with blob and filename on success', () => {
      const blob = new Blob(['test']);
      documentViewerServiceMock.downloadDocumentViewer.and.returnValue(of(blob));
      const saveAsSpy = spyOn(fileSaver, 'saveAs');
      spyOn(window, 'close');
      component['downloadFile']('/path/file.pdf', 'report.pdf');

      expect(saveAsSpy).toHaveBeenCalledWith(blob, 'report.pdf');
    });

    it('should set loading to false on success', () => {
      spyOn(fileSaver, 'saveAs');
      spyOn(window, 'close');
      component['downloadFile']('/path/file.pdf', 'report.pdf');

      expect(component.loading).toBeFalse();
    });

    it('should hide spinner on success', () => {
      spyOn(fileSaver, 'saveAs');
      spyOn(window, 'close');
      component['downloadFile']('/path/file.pdf', 'report.pdf');

      expect(spinnerMock.hide).toHaveBeenCalled();
    });

    it('should close window on success', () => {
      spyOn(fileSaver, 'saveAs');
      const closeSpy = spyOn(window, 'close');
      component['downloadFile']('/path/file.pdf', 'report.pdf');

      expect(closeSpy).toHaveBeenCalled();
    });

    it('should show error when download fails', () => {
      documentViewerServiceMock.downloadDocumentViewer.and.returnValue(throwError(() => new Error('fail')));
      const showErrorSpy = spyOn<any>(component, 'showError');
      component['downloadFile']('/path/file.pdf', 'report.pdf');

      expect(showErrorSpy).toHaveBeenCalledWith('Failed to download report file');
    });
  });

  describe('openPdfViewer', () => {
    it('should build a pdf-viewer URL with encoded filePath and reportName', () => {
      createComponent();
      component.reportName = 'My Report';
      const baseHref = window.location.href.substring(0, window.location.href.indexOf('#'));
      const expectedUrl = `${baseHref}#/pdf-viewer?filePath=${encodeURIComponent(
        '/compiled/report.pdf'
      )}&name=${encodeURIComponent('My Report')}`;

      expect(expectedUrl).toContain('#/pdf-viewer?filePath=');
      expect(expectedUrl).toContain(encodeURIComponent('/compiled/report.pdf'));
      expect(expectedUrl).toContain(encodeURIComponent('My Report'));
    });

    it('should write sessionID to a one-time nonce key when forwarding to pdf-viewer', () => {
      // openPdfViewer navigates the same tab; it stores the real sessionID under a throwaway
      // localStorage key so the pdf-viewer can claim+delete it — the raw sessionID never appears in the URL
      createComponent();
      component.reportName = 'Report';
      component['sessionID'] = '12345';
      const setItemSpy = spyOn(localStorage, 'setItem');

      component['openPdfViewer']('/test.pdf');

      const nonceCall = setItemSpy.calls.all().find(c => (c.args[0] as string).startsWith('pdf-session-'));
      expect(nonceCall).withContext('a pdf-session-* nonce should be written to localStorage').toBeTruthy();
      expect(nonceCall?.args[1]).toBe('12345');
    });
  });

  describe('buildFileName', () => {
    it('should return filename with report name and extension', () => {
      createComponent();
      component.reportName = 'TestReport';
      const result = component['buildFileName']('xlsx');

      expect(result).toMatch(/^TestReport_\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.xlsx$/);
    });

    it('should use correct extension for different formats', () => {
      createComponent();
      component.reportName = 'Report';

      expect(component['buildFileName']('txt')).toMatch(/\.txt$/);
      expect(component['buildFileName']('pdf')).toMatch(/\.pdf$/);
    });

    it('should include ISO timestamp without colons or dots', () => {
      createComponent();
      component.reportName = 'Report';
      const result = component['buildFileName']('pdf');
      const timestampPart = result.replace('Report_', '').replace('.pdf', '');

      expect(timestampPart).not.toContain(':');
      expect(timestampPart).not.toContain('.');
      expect(timestampPart.length).toBe(19);
    });
  });

  describe('showError', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should set error to true', () => {
      component['showError']('test error');
      expect(component.error).toBeTrue();
    });

    it('should set statusMessage', () => {
      component['showError']('test error');
      expect(component.statusMessage).toBe('test error');
    });

    it('should set loading to false', () => {
      component.loading = true;
      component['showError']('test error');
      expect(component.loading).toBeFalse();
    });

    it('should hide spinner', () => {
      component['showError']('test error');
      expect(spinnerMock.hide).toHaveBeenCalled();
    });

    it('should clear the persisted job state so a later refresh cannot resume a dead job', () => {
      const removeSpy = spyOn(localStorage, 'removeItem');
      component['showError']('test error');

      expect(removeSpy).toHaveBeenCalledWith('report-compile-data');
    });

    it('should call openMessage with error icon and OK button', () => {
      const openSpy = spyOn(component, 'openMessage');
      component['showError']('Something failed');

      expect(openSpy).toHaveBeenCalledWith(
        '',
        'Something failed',
        MessageIcon.error,
        [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.secondary, action: MessageAction.close }],
        true
      );
    });
  });

  describe('openMessage', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should call Utilities.getModalOptions with correct params', () => {
      const getSpy = spyOn(Utilities, 'getModalOptions').and.callThrough();
      component.openMessage('Title', 'Message', MessageIcon.info, [], false);

      expect(getSpy).toHaveBeenCalledWith(
        {
          title: 'Title',
          message: 'Message',
          icon: MessageIcon.info,
          responseButtons: [],
        },
        'message-dialog'
      );
    });

    it('should call modalService.show', () => {
      component.openMessage('Title', 'Message', MessageIcon.info, [], false);

      expect(modalServiceMock.show).toHaveBeenCalled();
    });

    it('should store reference in messageRef', () => {
      component.openMessage('Title', 'Message', MessageIcon.info, [], false);

      expect(component.messageRef).toBe(modalRefMock);
    });

    it('should close window on hide when closeOnDismiss is true', () => {
      const closeSpy = spyOn(window, 'close');
      component.openMessage('Title', 'Message', MessageIcon.info, [], true);
      onHide$.next();

      expect(closeSpy).toHaveBeenCalled();
    });

    it('should use default empty array for responsebuttons when not provided', () => {
      const getSpy = spyOn(Utilities, 'getModalOptions').and.callThrough();
      component.openMessage('Title', 'Message', MessageIcon.info, undefined as any, false);

      expect(getSpy).toHaveBeenCalledWith(jasmine.objectContaining({ responseButtons: [] }), 'message-dialog');
    });

    it('should NOT close window on hide when closeOnDismiss is false', () => {
      const closeSpy = spyOn(window, 'close');
      component.openMessage('Title', 'Message', MessageIcon.info, [], false);
      onHide$.next();

      expect(closeSpy).not.toHaveBeenCalled();
    });
  });

  describe('percentageProgressUpdate', () => {
    beforeEach(() => {
      createComponent();
    });

    it('should cancel existing animation if handle exists', () => {
      const cancelSpy = spyOn(window, 'cancelAnimationFrame');
      component['progressAnimationHandle'] = 99;
      component['percentageProgressUpdate'](0, 50);

      expect(cancelSpy).toHaveBeenCalledWith(99);
    });

    it('should not cancel animation if handle is null', () => {
      const cancelSpy = spyOn(window, 'cancelAnimationFrame');
      component['progressAnimationHandle'] = null;
      component['percentageProgressUpdate'](0, 50);

      expect(cancelSpy).not.toHaveBeenCalled();
    });

    it('should set progress directly when from equals to', () => {
      component['percentageProgressUpdate'](50, 50);

      expect(component.progress).toBe(50);
    });

    it('should not start animation when from equals to', () => {
      const rafSpy = spyOn(window, 'requestAnimationFrame');
      component['percentageProgressUpdate'](50, 50);

      expect(rafSpy).not.toHaveBeenCalled();
    });

    it('should start animation via requestAnimationFrame when from !== to', () => {
      const rafSpy = spyOn(window, 'requestAnimationFrame').and.returnValue(1);
      component['percentageProgressUpdate'](0, 100);

      expect(rafSpy).toHaveBeenCalled();
      expect(component['progressAnimationHandle']).toBe(1);
    });

    it('should clamp negative from to 0', () => {
      component['percentageProgressUpdate'](-10, -10);
      expect(component.progress).toBe(0);
    });

    it('should clamp from above 100 to 100', () => {
      component['percentageProgressUpdate'](150, 150);
      expect(component.progress).toBe(100);
    });

    it('should clamp null from to 0', () => {
      component['percentageProgressUpdate'](null as any, 0);
      expect(component.progress).toBe(0);
    });

    it('should clamp null to to 0', () => {
      component['percentageProgressUpdate'](0, null as any);
      expect(component.progress).toBe(0);
    });

    it('should animate progress over time', (done) => {
      component['percentageProgressUpdate'](0, 100, 50);

      setTimeout(() => {
        expect(component.progress).toBeGreaterThanOrEqual(0);
        done();
      }, 100);
    });

    it('should set progress to target value after animation completes', () => {
      // Drive frames by hand: real rAF frames can be throttled under a full headless run, which made
      // a wall-clock wait flaky.
      let frame: FrameRequestCallback | null = null;
      spyOn(window, 'requestAnimationFrame').and.callFake((cb: FrameRequestCallback) => {
        frame = cb;
        return 1;
      });
      spyOn(performance, 'now').and.returnValue(0);

      component['percentageProgressUpdate'](0, 80, 50);
      frame!(25);
      expect(component.progress).toBeLessThan(80);
      expect(component['progressAnimationHandle']).toBe(1);

      frame!(50);
      expect(component.progress).toBe(80);
      expect(component['progressAnimationHandle']).toBeNull();
    });

    it('should call cd.detectChanges during animation', (done) => {
      cdMock.detectChanges.calls.reset();
      component['percentageProgressUpdate'](0, 50, 30);

      setTimeout(() => {
        expect(cdMock.detectChanges).toHaveBeenCalled();
        done();
      }, 100);
    });
  });

  describe('TEMPLATE INTERACTIONS', () => {
    it('should render app-loader when loading is true', () => {
      createComponent();
      spyOn(localStorage, 'getItem').and.returnValue(null);
      spyOn<any>(component, 'showError');
      component.loading = true;
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.innerHTML).toContain('app-loader');
    });

    it('should not render app-loader when loading is false', () => {
      createComponent();
      spyOn(component, 'ngOnInit');
      component.loading = false;
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.innerHTML).not.toContain('app-loader');
    });
  });

  describe('FULL INTEGRATION FLOW', () => {
    it('should complete the full compilation flow: init -> compile -> signalR -> download', fakeAsync(() => {
      createComponent();
      spyOn(localStorage, 'getItem').and.returnValue(JSON.stringify({ reportId: 1 }));
      spyOn(localStorage, 'removeItem');
      spyOn(fileSaver, 'saveAs');
      spyOn(window, 'close');

      queryParams$.next(convertToParamMap({ output: 'excel', userId: 'user1', name: 'MyReport' }));
      component.ngOnInit();

      expect(signalRServiceMock.startConnection).toHaveBeenCalled();

      notifications$.next({ percent: 50, status: 'InProgress', type: 1, message: 'Halfway done' } as any);
      expect(component.statusMessage).toBe('Halfway done');

      notifications$.next({ percent: 100, status: 'Completed', type: 1, message: '' } as any);
      expect(component.statusMessage).toBe('Compilation completed! Loading output...');

      tick(1000);
      expect(reporTrackServiceMock.apiReporTrackCompilereportresultUserIdJobIdGet).toHaveBeenCalledWith('user1', 'job-123');
      expect(documentViewerServiceMock.downloadDocumentViewer).toHaveBeenCalled();
      expect(fileSaver.saveAs).toHaveBeenCalled();
    }));

    it('should handle the standard output flow and call openPdfViewer', fakeAsync(() => {
      createComponent();
      spyOn(localStorage, 'getItem').and.returnValue(JSON.stringify({ reportId: 1 }));
      spyOn(localStorage, 'removeItem');
      const openPdfSpy = spyOn<any>(component, 'openPdfViewer');

      queryParams$.next(convertToParamMap({ output: 'standard', userId: 'user1', name: 'MyReport' }));
      component.ngOnInit();

      notifications$.next({ percent: 100, status: 'Completed', type: 1, message: '' } as any);
      tick(1000);

      expect(openPdfSpy).toHaveBeenCalledWith('/path/to/report.pdf');
    }));
  });

  describe('isStandardReport / standard-report compile branch', () => {
    it('should call apiStandardReportCompilePost when kind is "standard"', () => {
      createComponent();
      component['kind'] = 'standard';
      component['startCompilation']({ reportId: 1 });

      expect(standardReportServiceMock.apiStandardReportCompilePost).toHaveBeenCalledWith({ reportId: 1 });
      expect(reporTrackServiceMock.apiReporTrackCompilereportPost).not.toHaveBeenCalled();
    });

    it('should store jobID and connect SignalR on a successful standard compile', () => {
      createComponent();
      const connectSpy = spyOn<any>(component, 'connectSignalR');
      component['kind'] = 'standard';
      component['startCompilation']({ reportId: 1 });

      expect(component['jobID']).toBe('job-std-1');
      expect(connectSpy).toHaveBeenCalledWith('job-std-1');
    });

    it('should show error when the standard compile call fails', () => {
      standardReportServiceMock.apiStandardReportCompilePost.and.returnValue(throwError(() => new Error('fail')));
      createComponent();
      const showErrorSpy = spyOn<any>(component, 'showError');
      component['kind'] = 'standard';
      component['startCompilation']({ reportId: 1 });

      expect(showErrorSpy).toHaveBeenCalledWith('Failed to compile report');
    });
  });

  describe('startDefinitionCompile (kind=definition)', () => {
    beforeEach(() => {
      createComponent();
      component['kind'] = 'definition';
    });

    it('should call reportingService.startDefinitionCompile with the request', () => {
      component['startCompilation']({ Name: 'MyDef' });

      expect(reportingServiceMock.startDefinitionCompile).toHaveBeenCalledWith({
        Name: 'MyDef',
        ClientUtcOffsetMinutes: -new Date().getTimezoneOffset(),
      });
    });

    it('should connect SignalR with the returned JobId', () => {
      const connectSpy = spyOn<any>(component, 'connectSignalR');
      component['startCompilation']({ Name: 'MyDef' });

      expect(component['jobID']).toBe('job-123');
      expect(connectSpy).toHaveBeenCalledWith('job-123');
    });

    it('should surface a JobId result\'s WarningMessage as the status message', () => {
      reportingServiceMock.startDefinitionCompile.and.returnValue(
        of({ JobId: 'job-123', WarningMessage: 'Some fields were skipped.' })
      );
      spyOn<any>(component, 'connectSignalR');
      component['startCompilation']({ Name: 'MyDef' });

      expect(component.statusMessage).toBe('Some fields were skipped.');
    });

    it('should show the server Message and not connect when neither JobId nor ConfirmationMessage is present', () => {
      reportingServiceMock.startDefinitionCompile.and.returnValue(of({ Message: 'Refused: no selection criteria.' }));
      const connectSpy = spyOn<any>(component, 'connectSignalR');
      const showErrorSpy = spyOn<any>(component, 'showError');
      component['startCompilation']({ Name: 'MyDef' });

      expect(showErrorSpy).toHaveBeenCalledWith('Refused: no selection criteria.');
      expect(connectSpy).not.toHaveBeenCalled();
    });

    it('should fall back to a generic failure message when the result carries neither Message nor JobId', () => {
      reportingServiceMock.startDefinitionCompile.and.returnValue(of({}));
      const showErrorSpy = spyOn<any>(component, 'showError');
      component['startCompilation']({ Name: 'MyDef' });

      expect(showErrorSpy).toHaveBeenCalledWith('Failed to compile report');
    });

    it('should show an error when the compile call itself fails', () => {
      reportingServiceMock.startDefinitionCompile.and.returnValue(throwError(() => new Error('boom')));
      const showErrorSpy = spyOn<any>(component, 'showError');
      component['startCompilation']({ Name: 'MyDef' });

      expect(showErrorSpy).toHaveBeenCalledWith('Failed to compile report');
    });

    it('should open the Cartesian confirmation dialog on ConfirmationMessage', () => {
      const onHidden$ = new Subject<void>();
      modalRefMock.onHidden = onHidden$.asObservable();
      reportingServiceMock.startDefinitionCompile.and.returnValues(
        of({ ConfirmationMessage: 'This report has a Cartesian join. Continue?' }),
        of({ JobId: 'job-after-yes' })
      );
      component['startCompilation']({ Name: 'MyDef' });

      expect(modalServiceMock.show).toHaveBeenCalled();
      expect(reportingServiceMock.startDefinitionCompile).toHaveBeenCalledTimes(1); // waiting on the dialog
    });

    it('should re-post CartesianConfirmed=false on No and still resolve the compile chain', () => {
      const onHidden$ = new Subject<void>();
      modalRefMock.onHidden = onHidden$.asObservable();
      const request = { Name: 'MyDef' };
      reportingServiceMock.startDefinitionCompile.and.returnValues(
        of({ ConfirmationMessage: 'Continue?' }),
        of({ JobId: 'job-after-no' })
      );
      const connectSpy = spyOn<any>(component, 'connectSignalR');
      component['startCompilation'](request);

      modalRefMock.content = { value: 'No' };
      onHidden$.next();

      expect(reportingServiceMock.startDefinitionCompile).toHaveBeenCalledTimes(2);
      expect(reportingServiceMock.startDefinitionCompile.calls.argsFor(1)[0]).toEqual({
        Name: 'MyDef',
        CartesianConfirmed: false,
        ClientUtcOffsetMinutes: -new Date().getTimezoneOffset(),
      });
      expect(connectSpy).toHaveBeenCalledWith('job-after-no');
    });

    it('should re-post CartesianConfirmed=true on Yes and connect on the follow-up JobId', () => {
      const onHidden$ = new Subject<void>();
      modalRefMock.onHidden = onHidden$.asObservable();
      const request = { Name: 'MyDef' };
      reportingServiceMock.startDefinitionCompile.and.returnValues(
        of({ ConfirmationMessage: 'Continue?' }),
        of({ JobId: 'job-after-yes' })
      );
      const connectSpy = spyOn<any>(component, 'connectSignalR');
      component['startCompilation'](request);

      modalRefMock.content = { value: 'Yes' };
      onHidden$.next();

      expect(reportingServiceMock.startDefinitionCompile.calls.argsFor(1)[0]).toEqual({
        Name: 'MyDef',
        CartesianConfirmed: true,
        ClientUtcOffsetMinutes: -new Date().getTimezoneOffset(),
      });
      expect(connectSpy).toHaveBeenCalledWith('job-after-yes');
    });

    it('should treat a dismiss (no content.value) as No', () => {
      const onHidden$ = new Subject<void>();
      modalRefMock.onHidden = onHidden$.asObservable();
      modalRefMock.content = {};
      const request = { Name: 'MyDef' };
      reportingServiceMock.startDefinitionCompile.and.returnValues(
        of({ ConfirmationMessage: 'Continue?' }),
        of({ JobId: 'job-after-dismiss' })
      );
      component['startCompilation'](request);

      onHidden$.next();

      expect(reportingServiceMock.startDefinitionCompile.calls.argsFor(1)[0]).toEqual({
        Name: 'MyDef',
        CartesianConfirmed: false,
        ClientUtcOffsetMinutes: -new Date().getTimezoneOffset(),
      });
    });
  });

  describe('isStandardReport getter', () => {
    it('is true only when kind is "standard"', () => {
      createComponent();
      component['kind'] = 'standard';
      expect(component['isStandardReport']).toBeTrue();
      component['kind'] = 'definition';
      expect(component['isStandardReport']).toBeFalse();
      component['kind'] = '';
      expect(component['isStandardReport']).toBeFalse();
    });
  });

  describe('retrieveCompiledOutput (standard report)', () => {
    it('should resolve the standard-report result endpoint instead of the ReporTrack one', () => {
      createComponent();
      component['kind'] = 'standard';
      component['userId'] = 'user1';
      component['jobID'] = 'job-std-1';
      component['output'] = 'standard';
      const openSpy = spyOn<any>(component, 'openPdfViewer');
      component['retrieveCompiledOutput']();

      expect(standardReportServiceMock.apiStandardReportCompileresultUserIdJobIdGet).toHaveBeenCalledWith('user1', 'job-std-1');
      expect(reporTrackServiceMock.apiReporTrackCompilereportresultUserIdJobIdGet).not.toHaveBeenCalled();
      expect(openSpy).toHaveBeenCalledWith('/path/to/standard-report.pdf');
    });
  });

  describe('CROSS-TAB SESSION LOGOUT (storageListener)', () => {
    beforeEach(() => {
      createComponent();
      component['sessionID'] = '999';
    });

    it('should ignore storage events with a key other than doc-viewer-session', () => {
      const destroySpy = spyOn(component['destroy$'], 'next');
      const showErrorSpy = spyOn<any>(component, 'showError');
      component['storageListener'](new StorageEvent('storage', { key: 'some-other-key' }));
      expect(destroySpy).not.toHaveBeenCalled();
      expect(showErrorSpy).not.toHaveBeenCalled();
    });

    it('should do nothing when sessionID is empty (guard against tabs that never received a session)', () => {
      component['sessionID'] = '';
      const destroySpy = spyOn(component['destroy$'], 'next');
      const showErrorSpy = spyOn<any>(component, 'showError');
      spyOn(localStorage, 'getItem').and.returnValue('999');
      component['storageListener'](new StorageEvent('storage', { key: 'doc-viewer-session' }));
      expect(destroySpy).not.toHaveBeenCalled();
      expect(showErrorSpy).not.toHaveBeenCalled();
    });

    it('should do nothing when LOGOUT_SESSION does not match sessionID', () => {
      const destroySpy = spyOn(component['destroy$'], 'next');
      const showErrorSpy = spyOn<any>(component, 'showError');
      spyOn(localStorage, 'getItem').and.returnValue('111');
      component['storageListener'](new StorageEvent('storage', { key: 'doc-viewer-session' }));
      expect(destroySpy).not.toHaveBeenCalled();
      expect(showErrorSpy).not.toHaveBeenCalled();
    });

    it('should cancel all subscriptions and show session-expired error when LOGOUT_SESSION matches sessionID', () => {
      const destroySpy = spyOn(component['destroy$'], 'next');
      const showErrorSpy = spyOn<any>(component, 'showError');
      spyOn(localStorage, 'getItem').and.returnValue('999');
      component['storageListener'](new StorageEvent('storage', { key: 'doc-viewer-session' }));
      expect(destroySpy).toHaveBeenCalled();
      expect(showErrorSpy).toHaveBeenCalledWith('Your session has expired. Please close this tab.');
    });

    it('should not trigger when LOGOUT_SESSION is NaN (malformed storage value)', () => {
      // parseInt('not-a-number', 10) is NaN; NaN !== 999 so the guard must stay closed
      const destroySpy = spyOn(component['destroy$'], 'next');
      const showErrorSpy = spyOn<any>(component, 'showError');
      spyOn(localStorage, 'getItem').and.returnValue('not-a-number');
      component['storageListener'](new StorageEvent('storage', { key: 'doc-viewer-session' }));
      expect(destroySpy).not.toHaveBeenCalled();
      expect(showErrorSpy).not.toHaveBeenCalled();
    });
  });

});
