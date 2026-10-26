import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { CoreService } from 'src/cm-services/core/core.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { RuleIndicatorProcessingApiService } from 'src/cm-services/system-management/rule-indicator-processing-api.service';
import { RuleIndicatorProcessingService } from 'src/cm-services/system-management/rule-indicator-processing.service';
import { StartState } from '../../models/rule-indicator-processing-tab';
import { START_JOB_STATUS_REFRESH_MS, StartDailyWeeklyTabComponent } from './start-daily-weekly-tab.component';

describe('StartDailyWeeklyTabComponent (T11)', () => {
  let fixture: ComponentFixture<StartDailyWeeklyTabComponent>;
  let component: StartDailyWeeklyTabComponent;
  let api: jasmine.SpyObj<RuleIndicatorProcessingApiService>;
  let core: jasmine.SpyObj<CoreService>;
  let toast: jasmine.SpyObj<ToastNotificationService>;
  let service: RuleIndicatorProcessingService;
  let emitted: StartState[];
  let dialogValue: string | null;
  let dialogs: string[];

  beforeEach(() => {
    api = jasmine.createSpyObj('RuleIndicatorProcessingApiService', ['status', 'startJob', 'stopJob']);
    api.status.and.returnValue(
      of({
        CurrentJobStatus: 'TRACKING COMPLETED',
        JobsRunning: [{ JobType: 'WEEKLYUPDATE', JobID: 'J1', User: 'Last, First', Requested: 12, Processed: 0, Remaining: 12 }],
      })
    );
    api.startJob.and.returnValue(of(''));
    api.stopJob.and.returnValue(of(''));
    core = jasmine.createSpyObj('CoreService', ['getSiteParameter']);
    core.getSiteParameter.and.returnValue(of(''));
    dialogValue = 'start';
    dialogs = [];
    const modalService = jasmine.createSpyObj('BsModalService', ['show', 'getModalsCount'], { onHidden: of(undefined) });
    modalService.show.and.callFake(((component: unknown, options: { initialState?: Record<string, unknown> }) => {
      if (component === MessageComponent) {
        dialogs.push(`${options?.initialState?.message}`);
      }
      return { content: { formsaved: dialogValue !== null, value: dialogValue }, onHidden: of(undefined) };
    }) as never);
    toast = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);

    TestBed.configureTestingModule({
      imports: [StartDailyWeeklyTabComponent],
      providers: [
        RuleIndicatorProcessingService,
        { provide: RuleIndicatorProcessingApiService, useValue: api },
        { provide: CoreService, useValue: core },
        { provide: DictionaryService, useValue: jasmine.createSpyObj('DictionaryService', ['getDictionary']) },
        { provide: BsModalService, useValue: modalService },
        { provide: ToastNotificationService, useValue: toast },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    });
    TestBed.overrideComponent(StartDailyWeeklyTabComponent, { set: { template: '', imports: [] } });
    service = TestBed.inject(RuleIndicatorProcessingService);
  });

  const create = (opts: { restored?: StartState | null; active?: boolean; readOnly?: boolean } = {}) => {
    fixture = TestBed.createComponent(StartDailyWeeklyTabComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('restoredState', opts.restored ?? null);
    fixture.componentRef.setInput('active', opts.active ?? false);
    fixture.componentRef.setInput('readOnly', opts.readOnly ?? false);
    emitted = [];
    component.stateChange.subscribe((s) => emitted.push(s));
    fixture.detectChanges();
  };

  const activate = (active: boolean) => {
    fixture.componentRef.setInput('active', active);
    fixture.detectChanges();
  };

  it('defaults to Daily with months back cleared and disabled (T0.7); one emission, none on destroy', () => {
    create();
    expect(component.jobType()).toBe('D');
    expect(component.monthsBack.disabled).toBeTrue();
    expect(component.monthsBack.value).toBe('');
    expect(emitted.length).toBe(1);
    fixture.destroy();
    expect(emitted.length).toBe(1);
  });

  it('coerces a tampered restore (Daily never carries months back)', () => {
    create({ restored: { jobType: 'D', monthsBack: '7', monthsBackSubmitted: false } });
    expect(component.monthsBack.value).toBe('');
    create({ restored: { jobType: 'X', monthsBack: '' } as unknown as StartState });
    expect(component.jobType()).toBe('D');
  });

  it('re-reads the status on every activation', () => {
    create();
    expect(api.status).not.toHaveBeenCalled();
    activate(true);
    activate(false);
    activate(true);
    expect(api.status).toHaveBeenCalledTimes(2);
    expect(component.jobs().length).toBe(1);
  });

  it('Weekly enables and prefills months back from the site parameter, falling back to 3 (CF-018)', () => {
    service.loadMonthsToRefreshWeekly().subscribe();
    create();
    component.onJobTypeChange('W');
    expect(component.monthsBack.enabled).toBeTrue();
    expect(component.monthsBack.value).toBe('3');
    expect(emitted[emitted.length - 1]).toEqual({ jobType: 'W', monthsBack: '3', monthsBackSubmitted: false });
    component.onJobTypeChange('D');
    expect(component.monthsBack.value).toBe('');
    expect(component.monthsBack.disabled).toBeTrue();
  });

  it('requires 0-99 when Weekly and sends nothing otherwise (user feedback — 0 is valid, not just 1-99)', () => {
    create();
    component.onJobTypeChange('W');
    component.monthsBack.setValue('100');
    component.onStartJob();
    expect(api.startJob).not.toHaveBeenCalled();
    expect(component.monthsBackError()).toBe('Enter a whole number from 0 to 99.');
  });

  it('accepts 0 when Weekly (user feedback — the site parameter can itself be 0)', () => {
    create();
    component.onJobTypeChange('W');
    component.monthsBack.setValue('0');
    component.onStartJob();
    expect(component.monthsBackError()).toBe('');
    expect(api.startJob).toHaveBeenCalled();
  });

  it('Start Job: confirm with the BR-13 caution → POST → toast → one refresh after 2500 ms', fakeAsync(() => {
    create({ active: true });
    api.status.calls.reset();
    component.onJobTypeChange('W');
    component.monthsBack.setValue('4');
    let started = 0;
    component.jobStarted.subscribe(() => started++);
    component.onStartJob();
    expect(dialogs[0]).toContain('Start Weekly Update job now?');
    expect(dialogs[0]).toContain('This processes everything in the job queue, including items set to Run Tonight');
    expect(api.startJob).toHaveBeenCalledWith({ StartOption: 'W', StartMonthsBack: '4' });
    expect(toast.genericToast).toHaveBeenCalledWith('Start Success!', 'The job has been started.', 'success');
    expect(started).toBe(1);
    expect(api.status).not.toHaveBeenCalled();
    tick(START_JOB_STATUS_REFRESH_MS);
    expect(api.status).toHaveBeenCalledTimes(1);
  }));

  it('Start Job cancelled sends nothing (CF-008)', () => {
    create();
    dialogValue = null;
    component.onStartJob();
    expect(api.startJob).not.toHaveBeenCalled();
  });

  it('Start Job failure emits jobStartFailed and toasts the error (audit log must post on failure too)', () => {
    create();
    api.startJob.and.returnValue(throwError(() => new Error('boom')));
    let failed = 0;
    component.jobStartFailed.subscribe(() => failed++);
    component.onStartJob();
    expect(failed).toBe(1);
    expect(toast.genericToast).toHaveBeenCalledWith('Unable to start', 'The job could not be started.', 'error');
  });

  it('Stop: legacy question + BR-13 caution, then POST stopjob, a refresh, and jobStopped emitted', () => {
    create({ active: true });
    api.status.calls.reset();
    dialogValue = 'yes';
    let stopped = 0;
    component.jobStopped.subscribe(() => stopped++);
    component.onStop({ JobType: 'WEEKLYUPDATE', JobID: 'J1' });
    expect(dialogs[0]).toContain('Are you sure you want to stop WEEKLYUPDATE?');
    expect(dialogs[0]).toContain('The job stops while compiling data');
    expect(api.stopJob).toHaveBeenCalledWith('J1');
    expect(api.status).toHaveBeenCalledTimes(1);
    expect(stopped).toBe(1);
  });

  it('Stop failure emits jobStopFailed and toasts the error (audit log must post on failure too)', () => {
    create({ active: true });
    dialogValue = 'yes';
    api.stopJob.and.returnValue(throwError(() => new Error('boom')));
    let failed = 0;
    component.jobStopFailed.subscribe(() => failed++);
    component.onStop({ JobType: 'WEEKLYUPDATE', JobID: 'J1' });
    expect(failed).toBe(1);
    expect(toast.genericToast).toHaveBeenCalledWith('Unable to stop', 'The job could not be stopped.', 'error');
  });

  it('read-only: no Start Job, no Stop, Update Status still works (D-22)', () => {
    create({ readOnly: true });
    component.onStartJob();
    component.onStop({ JobType: 'X', JobID: 'J1' });
    expect(api.startJob).not.toHaveBeenCalled();
    expect(api.stopJob).not.toHaveBeenCalled();
    component.onFooterSave(false);
    expect(api.status).toHaveBeenCalledTimes(1);
  });
});
