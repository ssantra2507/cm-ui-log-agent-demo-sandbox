import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';
import { of, throwError } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { CoreService } from 'src/cm-services/core/core.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  RuleIndicatorProcessingApiService,
  SmarTrackProcessing,
} from 'src/cm-services/system-management/rule-indicator-processing-api.service';
import { RuleIndicatorProcessingService } from 'src/cm-services/system-management/rule-indicator-processing.service';
import { QUEUE_GRIDS } from '../../models/rule-indicator-processing.constants';
import { emptyJobQueueState, JobQueueState } from '../../models/rule-indicator-processing-tab';
import { IndicatorDetailsModalComponent } from '../../shared/indicator-details-modal/indicator-details-modal.component';
import { RuleDetailsModalComponent } from '../../shared/rule-details-modal/rule-details-modal.component';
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
  let lookupResult: { OID: number; Code: string; Name: string }[];
  let lookupClosedByX: boolean;
  let dictionaryService: jasmine.SpyObj<DictionaryService>;

  const term = (oid: number) => ({ OID: oid, Code: `C${oid}`, Name: `Term ${oid}` });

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
    api.checkReferenceDate.and.returnValue(of(''));
    api.checkSystemIndicator.and.returnValue(of(false));
    dialogs = [];
    dialogValue = 'ok';
    lookupResult = [];
    lookupClosedByX = false;
    modalService = jasmine.createSpyObj('BsModalService', ['show', 'getModalsCount'], { onHidden: of(undefined) });
    modalService.show.and.callFake(((component: unknown, options: { initialState?: Record<string, unknown> }) => {
      if (component === MessageComponent) {
        dialogs.push(`${options?.initialState?.message}`);
        return { content: { formsaved: dialogValue !== null, value: dialogValue }, onHidden: of(undefined) };
      }
      if (component === DictlookupSelectValueComponent) {
        return { content: { isClosedByXButton: lookupClosedByX, selectedData: lookupResult }, onHidden: of(undefined) };
      }
      return { content: {}, onHidden: of(undefined) };
    }) as never);
    toast = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
    dictionaryService = jasmine.createSpyObj('DictionaryService', ['getDictionary']);
    dictionaryService.getDictionary.and.returnValue(of({ Title: '', Results: [], ColumnHeaders: [], PageCount: 1 }));

    TestBed.configureTestingModule({
      imports: [JobQueueTabComponent],
      providers: [
        CMValidators,
        RuleIndicatorProcessingService,
        { provide: RuleIndicatorProcessingApiService, useValue: api },
        { provide: CoreService, useValue: jasmine.createSpyObj('CoreService', ['getSiteParameter']) },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: BsModalService, useValue: modalService },
        { provide: ToastNotificationService, useValue: toast },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    });
    TestBed.overrideComponent(JobQueueTabComponent, { set: { template: '', imports: [] } });
  });

  const create = (opts: { restored?: JobQueueState | null; active?: boolean; readOnly?: ('WorklistRules' | 'Indicators')[] } = {}) => {
    fixture = TestBed.createComponent(JobQueueTabComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('restoredState', opts.restored ?? null);
    fixture.componentRef.setInput('visibleGroups', ['WorklistRules', 'Indicators']);
    fixture.componentRef.setInput('readOnlyGroups', opts.readOnly ?? []);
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

  it('shows the Required error immediately on restore for a draft row whose term was blanked before leaving (Home and back, no prior Modify attempt needed)', () => {
    const restored = emptyJobQueueState('Focus');
    restored.editedOptions = ['Focus'];
    restored.draftsByOption.Focus = {
      primary: [{ term: { OID: 0, Code: '', Name: '' }, start: '04/01/2026', end: '04/30/2026', monthsBack: '' }],
      secondary: [],
    };
    create({ restored, active: true });
    const row = component.gridArray('Focus', 0).at(0);
    expect(row.controls.term.touched).toBeTrue();
    expect(row.controls.term.dirty).toBeTrue();
  });

  it('leaves a validly-termed restored draft row pristine (no spurious touch)', () => {
    const restored = emptyJobQueueState('Focus');
    restored.editedOptions = ['Focus'];
    restored.draftsByOption.Focus = {
      primary: [{ term: { OID: 30, Code: 'X', Name: 'Draft' }, start: '04/01/2026', end: '04/30/2026', monthsBack: '' }],
      secondary: [],
    };
    create({ restored, active: true });
    const row = component.gridArray('Focus', 0).at(0);
    expect(row.controls.term.touched).toBeFalse();
    expect(row.controls.term.dirty).toBeFalse();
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

  describe('onAdd (dictionary lookup)', () => {
    it('does not open the lookup while read-only', () => {
      create({ active: true, readOnly: ['WorklistRules'] });
      component.onAdd(0);
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('does not open the lookup before the queue has loaded', () => {
      create({ active: false });
      component.onAdd(0);
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('opens the lookup and appends the picked term once the queue is loaded', () => {
      create({ active: true });
      lookupResult = [term(99)];
      component.onAdd(0);
      expect(names('Worklists')).toContain('Term 99');
    });

    it('passes an empty local dataset for Indicator-based Rules (never queued, user feedback)', () => {
      create({ active: true });
      component.selectOption('IndicatorBased');
      component.onAdd(0);
      const options = modalService.show.calls.mostRecent().args[1] as { initialState?: { localDataSearch?: boolean } };
      expect(options.initialState?.localDataSearch).toBeTrue();
    });

    it('warns (BR-10) when re-adding an indicator still flagged by the last-loaded queue snapshot, with no extra loadRules call', () => {
      create({ active: true });
      component.selectOption('RunTonight');
      component.onRemove(0, 0); // removes the existing 'I' (OID 4) row, marking RunTonight edited
      lookupResult = [{ OID: 4, Code: 'C4', Name: 'I' }];
      const callsBefore = api.loadRules.calls.count();
      component.onAdd(0);
      expect(api.loadRules.calls.count()).toBe(callsBefore);
      expect(dialogs.some((d) => d.includes('is already queued to run tonight for all records'))).toBeTrue();
      expect(names('RunTonight')).toEqual(['I']);
    });
  });

  describe('dictDataFor', () => {
    it('fetches the current option/grid-index LOOKUP_SPECS dictionary via the service', (done) => {
      create({ active: true });
      dictionaryService.getDictionary.and.returnValue(of({ Title: '', Results: [term(9)], ColumnHeaders: [], PageCount: 1 }));
      component.dictDataFor(0).subscribe((result) => {
        expect(dictionaryService.getDictionary).toHaveBeenCalledWith('WorklistRules', jasmine.objectContaining({ PageSize: 5000 }), false);
        expect((result.Results as { Results: unknown }).Results).toEqual([term(9)]);
        done();
      });
    });

    it('passes emptyLookup through for Indicator-based Rules, same as + Add (never calls the server)', () => {
      create({ active: true });
      component.selectOption('IndicatorBased');
      component.dictDataFor(0).subscribe();
      expect(dictionaryService.getDictionary).not.toHaveBeenCalled();
    });
  });

  describe('dictionaryFor', () => {
    it('resolves the current option/grid-index LOOKUP_SPECS entry to a DictionaryEnum-keyed binding', () => {
      create({ active: true });
      expect(component.dictionaryFor(0)).toEqual({ dictionaryKey: 'WorklistRules' });
    });

    it('resolves Indicator-based Rules too (the term cell is reachable even though + Add is not)', () => {
      create({ active: true });
      component.selectOption('IndicatorBased');
      expect(component.dictionaryFor(0)).toEqual({ dictionaryKey: 'MonitorIndicatorRules' });
    });
  });

  describe('onRemove', () => {
    it('does nothing while read-only', () => {
      create({ active: true, readOnly: ['WorklistRules'] });
      component.onRemove(0, 0);
      expect(names('Worklists')).toEqual(['B', 'A']);
    });

    it('removes the row at the given index of the current option', () => {
      create({ active: true });
      component.onRemove(0, 0);
      expect(names('Worklists')).toEqual(['A']);
    });
  });

  describe('onDetails (view details)', () => {
    it('opens the rule-details modal for a rule-kind grid', () => {
      create();
      component.onDetails(QUEUE_GRIDS.Worklists[0], term(1));
      expect(modalService.show).toHaveBeenCalledWith(RuleDetailsModalComponent, jasmine.anything());
    });

    it('opens the indicator-details modal for an indicator-kind grid', () => {
      create();
      component.onDetails(QUEUE_GRIDS.RunTonight[0], term(4));
      expect(modalService.show).toHaveBeenCalledWith(IndicatorDetailsModalComponent, jasmine.anything());
    });

    it('opens nothing for a grid with no details (Profiles, D-19)', () => {
      create();
      component.onDetails(QUEUE_GRIDS.RunTonight[1], term(5));
      expect(modalService.show).not.toHaveBeenCalled();
    });
  });

  it('onCancel emits cancelled', () => {
    create();
    let cancelled = 0;
    component.cancelled.subscribe(() => cancelled++);
    component.onCancel();
    expect(cancelled).toBe(1);
  });

  it("isWorklistOption/isIndicatorOption reflect the selected option's group", () => {
    create({ active: true });
    expect(component.isWorklistOption()).toBeTrue();
    expect(component.isIndicatorOption()).toBeFalse();
    component.selectOption('RunTonight');
    expect(component.isWorklistOption()).toBeFalse();
    expect(component.isIndicatorOption()).toBeTrue();
  });

  it('focusOption repositions without the gate, bypassing an invalid current option', () => {
    create({ active: true });
    component.selectOption('Focus');
    component.gridArray('Focus', 0).at(0).patchValue({ end: '' });
    expect(component.selectOption('RunTonight')).toBeFalse();
    component.focusOption('RunTonight');
    expect(component.selectedOption()).toBe('RunTonight');
  });

  it('submitPending delegates to onModify', () => {
    create({ active: true });
    component.selectOption('Focus');
    component.gridArray('Focus', 0).at(0).patchValue({ end: '04/15/2026' });
    component.submitPending();
    expect(dialogs[0]).toBe('Submit the entries from Focus Entries for modifying?');
  });

  it('onModify shows the server message as an info popup after a successful Modify', () => {
    create({ active: true });
    component.selectOption('Focus');
    component.gridArray('Focus', 0).at(0).patchValue({ end: '04/15/2026' });
    api.process.and.returnValue(of('Some server message.'));
    dialogValue = 'modify';
    component.onModify();
    expect(dialogs.some((d) => d === 'Some server message.')).toBeTrue();
  });

  describe('defaultScheduleHint (BR-8/BR-9)', () => {
    it('is empty until the site parameter is read, then renders the months', () => {
      create();
      expect(component.defaultScheduleHint()).toBe('');
      TestBed.inject(RuleIndicatorProcessingService).monthsToRefreshWeekly.set('3');
      expect(component.defaultScheduleHint()).toContain('prior 3 months');
    });
  });

  describe('revealErrors (shell Cancel gate)', () => {
    it('flags the warning-icon gate and touches only edited options that still hold a row (sticky editedOptions)', () => {
      create({ active: true });
      component.onRemove(0, 1); // removes 'A'
      component.onRemove(0, 0); // removes 'B' — Worklists edited, now empty
      component.selectOption('Focus');
      component.gridArray('Focus', 0).at(0).patchValue({ end: '' }); // Focus edited, invalid
      expect(component.hasValidationError()).toBeFalse();
      component.revealErrors();
      expect(component.hasValidationError()).toBeTrue();
      expect(component.gridArray('Focus', 0).at(0).controls.end.touched).toBeTrue();
    });
  });

  describe('discardDrafts (Unsaved-Changes Discard Changes)', () => {
    it('reverts every edited option back to the last-loaded queue, with no API call, and clears editedOptions', () => {
      create({ active: true });
      component.selectOption('Focus');
      component.gridArray('Focus', 0).at(0).patchValue({ end: '04/15/2026' });
      expect(component.editedOptions()).toEqual(['Focus']);
      component.discardDrafts();
      expect(component.editedOptions()).toEqual([]);
      expect(names('Focus', 0)).toEqual(['F']);
      expect(component.gridArray('Focus', 0).at(0).controls.end.value).toBe('03/31/2026');
      expect(api.process).not.toHaveBeenCalled();
    });
  });

  describe('submitDirect (shell Unsaved-Changes "Save Changes")', () => {
    it('emits settled with no API call when read-only', () => {
      create({ active: true, readOnly: ['WorklistRules'] });
      let settled = 0;
      component.settled.subscribe(() => settled++);
      component.submitDirect();
      expect(settled).toBe(1);
      expect(api.process).not.toHaveBeenCalled();
    });

    it('emits settled with no API call when nothing has been edited', () => {
      create({ active: true });
      let settled = 0;
      component.settled.subscribe(() => settled++);
      component.submitDirect();
      expect(settled).toBe(1);
      expect(api.process).not.toHaveBeenCalled();
    });

    it('surfaces the first invalid edited option inline, flags the warning icon, and emits settled with no API call', () => {
      create({ active: true });
      component.selectOption('Focus');
      component.gridArray('Focus', 0).at(0).patchValue({ end: '' });
      let settled = 0;
      component.settled.subscribe(() => settled++);
      component.submitDirect();
      expect(settled).toBe(1);
      expect(api.process).not.toHaveBeenCalled();
      expect(component.hasValidationError()).toBeTrue();
    });

    it('posts every edited option, suppressing the result popup, toasts success, refreshes the queue and settles', () => {
      create({ active: true });
      component.selectOption('Focus');
      component.gridArray('Focus', 0).at(0).patchValue({ end: '04/15/2026' });
      api.process.and.returnValue(of('Some server message.'));
      let settled = 0;
      component.settled.subscribe(() => settled++);
      const loadsBefore = api.loadRules.calls.count();
      component.submitDirect();
      expect(dialogs.some((d) => d === 'Some server message.')).toBeFalse();
      expect(toast.genericToast).toHaveBeenCalledWith('Modify Success!', 'The job queue has been modified.', 'success');
      expect(component.editedOptions()).toEqual([]);
      expect(api.loadRules.calls.count()).toBeGreaterThan(loadsBefore);
      expect(settled).toBe(1);
    });
  });

  describe('API failure (modifyFailed, toast)', () => {
    it('onModify toasts Unable to modify and emits modifyFailed, keeping the edit', () => {
      create({ active: true });
      component.selectOption('Focus');
      component.gridArray('Focus', 0).at(0).patchValue({ end: '04/15/2026' });
      api.process.and.returnValue(throwError(() => new Error('boom')));
      let failed: string | null = null;
      component.modifyFailed.subscribe((g) => (failed = g));
      dialogValue = 'modify';
      component.onModify();
      expect(toast.genericToast).toHaveBeenCalledWith('Unable to modify', 'The job queue could not be modified.', 'error');
      expect(failed).toBe('WorklistRules');
      expect(component.editedOptions()).toEqual(['Focus']);
    });

    it('submitDirect toasts Unable to modify, emits modifyFailed and still settles', () => {
      create({ active: true });
      component.selectOption('Focus');
      component.gridArray('Focus', 0).at(0).patchValue({ end: '04/15/2026' });
      api.process.and.returnValue(throwError(() => new Error('boom')));
      let settled = 0;
      component.settled.subscribe(() => settled++);
      component.submitDirect();
      expect(toast.genericToast).toHaveBeenCalledWith('Unable to modify', 'The job queue could not be modified.', 'error');
      expect(settled).toBe(1);
    });

    it("confirmLeaveSection's own Modify choice toasts Unable to modify and emits modifyFailed, never running onLeave", () => {
      create({ active: true });
      component.selectOption('Focus');
      component.gridArray('Focus', 0).at(0).patchValue({ end: '04/15/2026' });
      api.process.and.returnValue(throwError(() => new Error('boom')));
      let failed: string | null = null;
      component.modifyFailed.subscribe((g) => (failed = g));
      dialogValue = 'modify';
      const onLeave = jasmine.createSpy('onLeave');
      expect(component.confirmLeaveSection(onLeave)).toBeFalse();
      expect(toast.genericToast).toHaveBeenCalledWith('Unable to modify', 'The job queue could not be modified.', 'error');
      expect(failed).toBe('WorklistRules');
      expect(onLeave).not.toHaveBeenCalled();
    });
  });

  describe('tab warning icon gating (errorsRevealed, user feedback: two rounds)', () => {
    it('stays false while a cell is merely typed into and left invalid, with no Modify attempt', () => {
      create({ active: true });
      component.selectOption('Focus');
      component.gridArray('Focus', 0).at(0).controls.end.setValue('');
      expect(component.hasValidationError()).toBeFalse();
    });

    it('stays false after a same-group rail switch gate surfaces the same inline error (Focus Entries ↔ Patient Tracking)', () => {
      create({ active: true });
      component.selectOption('Focus');
      component.gridArray('Focus', 0).at(0).patchValue({ end: '' });
      expect(component.selectOption('PatientTracking')).toBeFalse();
      expect(component.hasValidationError()).toBeFalse();
    });

    it('stays false after a cross-group confirmLeaveSection gate surfaces the same inline error (WORKLIST RULES ↔ INDICATORS)', () => {
      create({ active: true });
      component.selectOption('Focus');
      component.gridArray('Focus', 0).at(0).patchValue({ end: '' });
      expect(component.selectOption('RunTonight')).toBeFalse();
      expect(component.hasValidationError()).toBeFalse();
    });

    it('becomes true once Modify is actually clicked against the invalid edit', () => {
      create({ active: true });
      component.selectOption('Focus');
      component.gridArray('Focus', 0).at(0).patchValue({ end: '' });
      component.onModify();
      expect(component.hasValidationError()).toBeTrue();
    });

    it('becomes true once submitDirect (Unsaved-Changes Save Changes) hits the same invalid edit', () => {
      create({ active: true });
      component.selectOption('Focus');
      component.gridArray('Focus', 0).at(0).patchValue({ end: '' });
      component.submitDirect();
      expect(component.hasValidationError()).toBeTrue();
    });

    it('becomes true once the shell reveals errors on Cancel, even with no prior Modify attempt', () => {
      create({ active: true });
      component.selectOption('Focus');
      component.gridArray('Focus', 0).at(0).patchValue({ end: '' });
      expect(component.hasValidationError()).toBeFalse();
      component.revealErrors();
      expect(component.hasValidationError()).toBeTrue();
    });

    it('drops back to false once the edit is fixed, even though errorsRevealed stays set', () => {
      create({ active: true });
      component.selectOption('Focus');
      component.gridArray('Focus', 0).at(0).patchValue({ end: '' });
      component.onModify();
      expect(component.hasValidationError()).toBeTrue();
      component.gridArray('Focus', 0).at(0).patchValue({ end: '04/15/2026' });
      expect(component.hasValidationError()).toBeFalse();
    });
  });
});
