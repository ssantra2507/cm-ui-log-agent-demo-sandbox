import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';
import { of } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { CoreService } from 'src/cm-services/core/core.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  RuleIndicatorProcessingApiService,
  SmarTrackProcessing,
} from 'src/cm-services/system-management/rule-indicator-processing-api.service';
import { RuleIndicatorProcessingService } from 'src/cm-services/system-management/rule-indicator-processing.service';
import { emptyJobQueueState, JobQueueState } from '../../models/rule-indicator-processing-tab';
import { buildTermRow } from '../../shared/term-grid/term-row-form';
import { JobQueueTabComponent } from './job-queue-tab.component';

describe('JobQueueTabComponent (T9)', () => {
  let fixture: ComponentFixture<JobQueueTabComponent>;
  let component: JobQueueTabComponent;
  let api: jasmine.SpyObj<RuleIndicatorProcessingApiService>;
  let toast: jasmine.SpyObj<ToastNotificationService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let emitted: JobQueueState[];
  let dialogs: string[];
  let dialogValue: string | null;
  let queue: SmarTrackProcessing;

  const server = (): SmarTrackProcessing => ({
    Worklists: [
      { Worklist: { OID: 2, Name: 'B' }, StartDate: '01/05/2026', EndDate: '01/31/2026' },
      { Worklist: { OID: 1, Name: 'A' }, StartDate: '02/01/2026', EndDate: '02/28/2026' },
    ],
    Focus: [{ Focus: { OID: 3, Name: 'F' }, StartDate: '03/01/2026', EndDate: '03/31/2026' }],
    PatTrack: [],
    Indicators: [{ Indicator: { OID: 4, Name: 'I' }, StartDate: '01/2026', EndDate: '03/2026' }],
    Profiles: [],
    ScheduledDailyIndicators: [{ Indicator: { OID: 6, Name: 'D' }, MonthsBack: 0 }],
    ScheduledDailyProfiles: [],
    ScheduledWeeklyIndicators: [],
    ScheduledWeeklyProfiles: [],
    IndTrack: [{ IndTrack: { OID: 10 }, StartDate: '01/2025', EndDate: '02/2025' }],
  });

  beforeEach(() => {
    queue = server();
    api = jasmine.createSpyObj('RuleIndicatorProcessingApiService', ['loadRules', 'process', 'checkReferenceDate', 'checkSystemIndicator']);
    api.loadRules.and.callFake(() => of(queue));
    api.process.and.returnValue(of(''));
    dialogs = [];
    dialogValue = 'ok';
    modalService = jasmine.createSpyObj('BsModalService', ['show', 'getModalsCount'], { onHidden: of(undefined) });
    modalService.show.and.callFake(((component: unknown, options: { initialState?: Record<string, unknown> }) => {
      if (component === MessageComponent) {
        dialogs.push(`${options?.initialState?.message}`);
      }
      return { content: { formsaved: dialogValue !== null, value: dialogValue }, onHidden: of(undefined) };
    }) as never);
    toast = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);

    TestBed.configureTestingModule({
      imports: [JobQueueTabComponent],
      providers: [
        CMValidators,
        RuleIndicatorProcessingService,
        { provide: RuleIndicatorProcessingApiService, useValue: api },
        { provide: CoreService, useValue: jasmine.createSpyObj('CoreService', ['getSiteParameter']) },
        { provide: BsModalService, useValue: modalService },
        { provide: ToastNotificationService, useValue: toast },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    });
    TestBed.overrideComponent(JobQueueTabComponent, { set: { template: '', imports: [] } });
  });

  const create = (opts: { restored?: JobQueueState | null; active?: boolean } = {}) => {
    fixture = TestBed.createComponent(JobQueueTabComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('restoredState', opts.restored ?? null);
    fixture.componentRef.setInput('visibleGroups', ['WorklistRules', 'Indicators']);
    fixture.componentRef.setInput('readOnlyGroups', []);
    fixture.componentRef.setInput('active', opts.active ?? false);
    emitted = [];
    component.stateChange.subscribe((s) => emitted.push(s));
    fixture.detectChanges();
    return component;
  };

  const activate = (active: boolean, stale = false) => {
    fixture.componentRef.setInput('active', active);
    fixture.componentRef.setInput('queueStale', stale);
    fixture.detectChanges();
  };

  const names = (option: Parameters<JobQueueTabComponent['gridArray']>[0], index = 0) =>
    component.gridArray(option, index).getRawValue().map((r) => r.term.Name);

  it('emits exactly one stateChange on init and nothing on destroy', () => {
    create();
    expect(emitted.length).toBe(1);
    fixture.destroy();
    expect(emitted.length).toBe(1);
  });

  it('loads the queue lazily on the first activation only', () => {
    create();
    expect(api.loadRules).not.toHaveBeenCalled();
    activate(true);
    expect(api.loadRules).toHaveBeenCalledTimes(1);
    activate(false);
    activate(true);
    expect(api.loadRules).toHaveBeenCalledTimes(1);
  });

  it('re-reads the queue on the next activation after a Process marked it stale (BR-11)', () => {
    create({ active: true });
    expect(api.loadRules).toHaveBeenCalledTimes(1);
    activate(false, true);
    activate(true, true);
    expect(api.loadRules).toHaveBeenCalledTimes(2);
  });

  it('shows a Tonight-processed Focus entry after the stale re-read (user feedback)', () => {
    create({ active: true });
    expect(names('Focus')).toEqual(['F']);
    // Process queued a new Focus entry for tonight while this tab sat inactive.
    queue = { ...server(), Focus: [...server().Focus, { Focus: { OID: 20, Name: 'Overnight' }, StartDate: '06/01/2026', EndDate: '06/30/2026' }] };
    activate(false, true);
    activate(true, true);
    expect(names('Focus')).toEqual(['F', 'Overnight']);
  });

  it('renders each list in server order, unsorted (BR-2)', () => {
    create({ active: true });
    expect(names('Worklists')).toEqual(['B', 'A']);
  });

  it('overlays restored drafts on the edited option only; the rest show the re-fetched queue', () => {
    const restored = emptyJobQueueState('Focus');
    restored.editedOptions = ['Focus'];
    restored.draftsByOption.Focus = {
      primary: [{ term: { OID: 30, Code: 'X', Name: 'Draft' }, start: '04/01/2026', end: '04/30/2026', monthsBack: '' }],
      secondary: [],
    };
    create({ restored, active: true });
    expect(api.loadRules).toHaveBeenCalledTimes(1);
    expect(names('Focus')).toEqual(['Draft']);
    expect(names('Worklists')).toEqual(['B', 'A']);
  });

  it('marks an option edited on a user change and re-fetches before merging on Modify', () => {
    create({ active: true });
    component.selectOption('Focus');
    component.gridArray('Focus', 0).at(0).patchValue({ end: '03/30/2026' });
    expect(component.editedOptions()).toEqual(['Focus']);

    // Another session changed the worklist queue meanwhile — the fresh copy must win.
    queue = { ...server(), Worklists: [{ Worklist: { OID: 99, Name: 'Z' }, StartDate: '05/01/2026', EndDate: '05/31/2026' }] };
    let succeeded = 0;
    component.modifySucceeded.subscribe(() => succeeded++);
    dialogValue = 'modify';
    component.onModify();

    expect(api.loadRules).toHaveBeenCalledTimes(3); // first activation, re-fetch before Modify, refresh after
    const body = api.process.calls.mostRecent().args[0];
    expect(body.FunctionCode).toBe(MidasFunctions.STPW);
    expect(body.Processing.ProcessModify).toBe('MODIFY');
    expect(body.Processing.Worklists).toEqual(queue.Worklists);
    expect(body.Processing.Focus[0].EndDate).toBe('03/30/2026');
    expect(body.Processing.Indicators).toEqual(queue.Indicators);
    expect(body.Processing.IndTrack).toEqual(queue.IndTrack);
    expect(body.Processing.WorklistRunFlag).toBe('LATER');
    expect(body.Processing.IndProfRunFlag).toBe('LATER');
    expect(toast.genericToast).toHaveBeenCalledWith('Modify Success!', 'The job queue has been modified.', 'success');
    expect(component.editedOptions()).toEqual([]);
    expect(succeeded).toBe(1);
  });

  it('accepts Months Back 0 and blocks a missing Months Back inline, with no popup', () => {
    create({ active: true });
    component.selectOption('ScheduleWeekly');
    const cv = TestBed.inject(CMValidators);
    component.gridArray('ScheduleWeekly', 1).push(buildTermRow(cv, 'monthsBack', { term: { OID: 7, Code: 'P', Name: 'P' }, start: '', end: '', monthsBack: '' }));
    component.onModify();
    expect(api.process).not.toHaveBeenCalled();
    expect(dialogs.length).toBe(0);
    const monthsBackControl = component.gridArray('ScheduleWeekly', 1).at(0).controls.monthsBack;
    expect(monthsBackControl.touched).toBeTrue();
    expect(monthsBackControl.hasError('required')).toBeTrue();

    component.gridArray('ScheduleWeekly', 1).at(0).patchValue({ monthsBack: '0' });
    dialogValue = 'modify';
    component.onModify();
    expect(api.process).toHaveBeenCalledTimes(1);
    expect(api.process.calls.mostRecent().args[0].Processing.ScheduledWeeklyProfiles[0].MonthsBack).toBe(0);
    expect(api.process.calls.mostRecent().args[0].FunctionCode).toBe(MidasFunctions.STP);
  });

  it('does nothing on Modify with no edits, and shows an info popup instead of silently no-opping', () => {
    create({ active: true });
    component.onModify();
    expect(api.process).not.toHaveBeenCalled();
    expect(dialogs.some((d) => d.includes('Edit an entry in the grid before modifying.'))).toBeTrue();
  });

  it('toasts "Cannot Save Form" (not a modal) for a non-mandatory failure, e.g. an invalid Months Back', () => {
    create({ active: true });
    component.selectOption('ScheduleWeekly');
    component.gridArray('ScheduleWeekly', 1).push(buildTermRow(TestBed.inject(CMValidators), 'monthsBack', { term: { OID: 7, Code: 'P', Name: 'P' }, start: '', end: '', monthsBack: '-1' }));
    component.onModify();
    expect(api.process).not.toHaveBeenCalled();
    expect(toast.genericToast).toHaveBeenCalledWith('Cannot Save Form', 'One or more problems found', 'error');
    const monthsBackControl = component.gridArray('ScheduleWeekly', 1).at(0).controls.monthsBack;
    expect(monthsBackControl.touched).toBeTrue();
  });

  describe('Confirm Modify (user feedback — mirrors the Process tab)', () => {
    it('names the edited WORKLIST RULES option, titled "Confirm Worklist Rules Modify", and Cancel sends nothing', () => {
      create({ active: true });
      component.selectOption('Focus');
      component.gridArray('Focus', 0).at(0).patchValue({ end: '03/30/2026' });
      dialogValue = 'cancel';
      component.onModify();
      expect(dialogs[0]).toBe('Submit the entries from Focus Entries for modifying?');
      const options = modalService.show.calls.mostRecent().args[1] as { initialState?: { title?: string } };
      expect(options.initialState?.title).toBe('Confirm Worklist Rules Modify');
      expect(api.process).not.toHaveBeenCalled();
      expect(component.editedOptions()).toEqual(['Focus']);
    });

    it('titles the dialog "Confirm Indicator Modify" for an INDICATORS option', () => {
      create({ active: true });
      component.selectOption('RunTonight');
      const cv = TestBed.inject(CMValidators);
      component.gridArray('RunTonight', 0).push(buildTermRow(cv, 'month', { term: { OID: 8, Code: 'I', Name: 'I' }, start: '03/2026', end: '04/2026', monthsBack: '' }));
      dialogValue = 'modify';
      component.onModify();
      const options = modalService.show.calls.mostRecent().args[1] as { initialState?: { title?: string } };
      expect(options.initialState?.title).toBe('Confirm Indicator Modify');
      expect(api.process).toHaveBeenCalledTimes(1);
    });
  });

  describe('cross-section switch (D-63, user feedback)', () => {
    it('switches straight through when the section being left has no edited option', () => {
      create({ active: true });
      expect(component.selectOption('RunTonight')).toBeTrue();
      expect(component.selectedOption()).toBe('RunTonight');
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('jumps to and surfaces the first invalid edited option of the section, with no popup, instead of the dialog', () => {
      create({ active: true });
      component.selectOption('Focus');
      component.gridArray('Focus', 0).at(0).patchValue({ end: '' });
      expect(component.editedOptions()).toEqual(['Focus']);
      expect(component.selectOption('RunTonight')).toBeFalse();
      expect(component.selectedOption()).toBe('Focus');
      expect(dialogs.length).toBe(0);
      const row = component.gridArray('Focus', 0).at(0);
      expect(row.controls.end.touched).toBeTrue();
      expect(row.controls.end.hasError('required')).toBeTrue();
    });

    it('shows Cancel / Discard changes / Modify when every edited option of the section is clean, and Cancel leaves it untouched', () => {
      create({ active: true });
      component.selectOption('Focus');
      component.gridArray('Focus', 0).at(0).patchValue({ end: '04/15/2026' });
      expect(component.editedOptions()).toEqual(['Focus']);
      dialogValue = 'cancel';
      expect(component.selectOption('RunTonight')).toBeFalse();
      expect(component.selectedOption()).toBe('Focus');
      expect(component.editedOptions()).toEqual(['Focus']);
      expect(api.process).not.toHaveBeenCalled();
      expect(dialogs.length).toBe(1);
      expect(dialogs[0]).toContain('Focus Entries');
      const options = modalService.show.calls.mostRecent().args[1] as { initialState?: { responseButtons?: unknown[] } };
      expect(options.initialState?.responseButtons?.length).toBe(3);
    });

    it('Discard changes reverts every edited option of the section back to the queue, and switches', () => {
      create({ active: true });
      component.selectOption('Focus');
      component.gridArray('Focus', 0).at(0).patchValue({ end: '04/15/2026' });
      expect(component.editedOptions()).toEqual(['Focus']);
      dialogValue = 'discard';
      expect(component.selectOption('RunTonight')).toBeFalse();
      expect(component.selectedOption()).toBe('RunTonight');
      expect(component.editedOptions()).toEqual([]);
      expect(names('Focus', 0)).toEqual(['F']);
      expect(component.gridArray('Focus', 0).at(0).controls.end.value).toBe('03/31/2026');
      expect(api.process).not.toHaveBeenCalled();
    });

    it('Modify sends every edited option of the section in one call, clears them, and switches', () => {
      create({ active: true });
      component.selectOption('Focus');
      component.gridArray('Focus', 0).at(0).patchValue({ end: '04/15/2026' });
      expect(component.editedOptions()).toEqual(['Focus']);
      let succeeded = 0;
      component.modifySucceeded.subscribe(() => succeeded++);
      dialogValue = 'modify';
      expect(component.selectOption('RunTonight')).toBeFalse();
      expect(api.process).toHaveBeenCalledTimes(1);
      const body = api.process.calls.mostRecent().args[0];
      expect(body.FunctionCode).toBe(MidasFunctions.STPW);
      expect(body.Processing.Focus[0].EndDate).toBe('04/15/2026');
      expect(component.editedOptions()).toEqual([]);
      expect(component.selectedOption()).toBe('RunTonight');
      expect(toast.genericToast).toHaveBeenCalledWith('Modify Success!', 'The job queue has been modified.', 'success');
      expect(succeeded).toBe(1);
    });
  });

  it('drops a restored edit on a view-only group (T0.14)', () => {
    const restored = emptyJobQueueState('RunTonight');
    restored.editedOptions = ['RunTonight'];
    restored.draftsByOption.RunTonight = { primary: [], secondary: [] };
    fixture = TestBed.createComponent(JobQueueTabComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('restoredState', restored);
    fixture.componentRef.setInput('visibleGroups', ['WorklistRules', 'Indicators']);
    fixture.componentRef.setInput('readOnlyGroups', ['Indicators']);
    fixture.detectChanges();
    expect(component.editedOptions()).toEqual([]);
  });
});
