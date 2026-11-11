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
import { RuleIndicatorProcessingApiService } from 'src/cm-services/system-management/rule-indicator-processing-api.service';
import { RuleIndicatorProcessingService } from 'src/cm-services/system-management/rule-indicator-processing.service';
import { PROCESS_GRIDS } from '../../models/rule-indicator-processing.constants';
import { emptyProcessState, ProcessState, RipGroup } from '../../models/rule-indicator-processing-tab';
import { IndicatorDetailsModalComponent } from '../../shared/indicator-details-modal/indicator-details-modal.component';
import { RuleDetailsModalComponent } from '../../shared/rule-details-modal/rule-details-modal.component';
import { buildTermRow } from '../../shared/term-grid/term-row-form';
import { ProcessTabComponent } from './process-tab.component';

describe('ProcessTabComponent (T8)', () => {
  let fixture: ComponentFixture<ProcessTabComponent>;
  let component: ProcessTabComponent;
  let api: jasmine.SpyObj<RuleIndicatorProcessingApiService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let toast: jasmine.SpyObj<ToastNotificationService>;
  let emitted: ProcessState[];
  let dialogValue: string | null;
  let dialogs: { title: string; message: string }[];
  let lookupResult: { OID: string | number; Code: string; Name: string }[];
  let dictionaryService: jasmine.SpyObj<DictionaryService>;

  const term = (oid: number) => ({ OID: oid, Code: `C${oid}`, Name: `Term ${oid}` });

  beforeEach(() => {
    api = jasmine.createSpyObj('RuleIndicatorProcessingApiService', [
      'lookupSet',
      'loadRules',
      'process',
      'checkReferenceDate',
      'checkSystemIndicator',
      'ruleDetail',
    ]);
    api.process.and.returnValue(of(''));
    api.checkReferenceDate.and.returnValue(of(''));
    api.checkSystemIndicator.and.returnValue(of(false));
    api.loadRules.and.returnValue(of({}));

    dialogValue = 'process';
    dialogs = [];
    lookupResult = [];
    modalService = jasmine.createSpyObj('BsModalService', ['show', 'getModalsCount'], { onHidden: of(undefined), onHide: of(undefined) });
    modalService.show.and.callFake(((component: unknown, options: { initialState?: Record<string, unknown> }) => {
      if (component === MessageComponent) {
        dialogs.push({ title: `${options?.initialState?.title}`, message: `${options?.initialState?.message}` });
        return { content: { formsaved: dialogValue !== null, value: dialogValue }, onHidden: of(undefined) };
      }
      if (component === DictlookupSelectValueComponent) {
        return { content: { isClosedByXButton: false, selectedData: lookupResult }, onHidden: of(undefined) };
      }
      return { content: {}, onHidden: of(undefined) };
    }) as never);
    toast = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
    dictionaryService = jasmine.createSpyObj('DictionaryService', ['getDictionary']);
    dictionaryService.getDictionary.and.returnValue(of({ Title: '', Results: [], ColumnHeaders: [], PageCount: 1 }));

    TestBed.configureTestingModule({
      imports: [ProcessTabComponent],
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
    TestBed.overrideComponent(ProcessTabComponent, { set: { template: '', imports: [] } });
  });

  const create = (
    opts: { restored?: ProcessState | null; groups?: RipGroup[]; readOnly?: RipGroup[]; launch?: ProcessState['selectedOption'] } = {}
  ) => {
    fixture = TestBed.createComponent(ProcessTabComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('restoredState', opts.restored ?? null);
    fixture.componentRef.setInput('visibleGroups', opts.groups ?? ['WorklistRules', 'Indicators']);
    fixture.componentRef.setInput('readOnlyGroups', opts.readOnly ?? []);
    fixture.componentRef.setInput('launchOption', opts.launch ?? 'Worklists');
    emitted = [];
    component.stateChange.subscribe((s) => emitted.push(s));
    fixture.detectChanges();
    return component;
  };

  const lastState = () => emitted[emitted.length - 1];

  describe('tab ↔ shell contract', () => {
    it('applies restoredState once and emits exactly one stateChange on init', () => {
      const restored = emptyProcessState('Focus');
      restored.rowsByOption.Focus = [{ term: term(2), start: '02/01/2026', end: '02/28/2026', monthsBack: '' }];
      create({ restored });
      expect(emitted.length).toBe(1);
      expect(lastState().selectedOption).toBe('Focus');
      expect(lastState().rowsByOption.Focus.length).toBe(1);
    });

    it('shows the Required error immediately on restore for a row whose term was blanked before leaving (Home and back, no prior Process attempt needed)', () => {
      const restored = emptyProcessState('Worklists');
      restored.rowsByOption.Worklists = [{ term: { OID: 0, Code: '', Name: '' }, start: '11/05/2026', end: '11/01/2026', monthsBack: '' }];
      create({ restored });
      const row = component.gridArray('Worklists', 0).at(0);
      expect(row.controls.term.touched).toBeTrue();
      expect(row.controls.term.dirty).toBeTrue();
    });

    it('leaves a validly-termed restored row pristine (no spurious touch)', () => {
      const restored = emptyProcessState('Worklists');
      restored.rowsByOption.Worklists = [{ term: term(1), start: '11/05/2026', end: '11/30/2026', monthsBack: '' }];
      create({ restored });
      const row = component.gridArray('Worklists', 0).at(0);
      expect(row.controls.term.touched).toBeFalse();
      expect(row.controls.term.dirty).toBeFalse();
    });

    it('coerces tampered values (Indicator-based forced NOW, unknown option falls back to the launch option)', () => {
      const tampered = { ...emptyProcessState(), selectedOption: 'Bogus', runModeByOption: { IndicatorBased: 'LATER' } } as unknown as ProcessState;
      create({ restored: tampered, launch: 'PatientTracking' });
      expect(lastState().selectedOption).toBe('PatientTracking');
      expect(lastState().runModeByOption.IndicatorBased).toBe('NOW');
    });

    it('emits nothing on destroy', () => {
      create();
      const count = emitted.length;
      fixture.destroy();
      expect(emitted.length).toBe(count);
    });
  });

  describe('rail and run mode', () => {
    it('shows only WORKLIST RULES for STPW and only INDICATORS for STP', () => {
      create({ groups: ['WorklistRules'] });
      expect(component.railGroups().map((g) => g.caption)).toEqual(['WORKLIST RULES']);
      expect(component.railGroups()[0].options.map((o) => o.label)).toEqual([
        'Worklists',
        'Focus Entries',
        'Patient Tracking',
        'Indicator-based Rules',
      ]);
      create({ groups: ['Indicators'], launch: 'IndicatorSummaries' });
      expect(component.railGroups().map((g) => g.caption)).toEqual(['INDICATORS']);
      expect(component.selectedOption()).toBe('IndicatorSummaries');
    });

    it('falls back to a visible option when the launch option is not visible', () => {
      create({ groups: ['Indicators'], launch: 'Worklists' });
      expect(component.selectedOption()).toBe('IndicatorSummaries');
    });

    it('defaults to Tonight (T0.1) and keeps Indicator-based on Now', () => {
      create();
      expect(component.runMode()).toBe('LATER');
      component.selectOption('IndicatorBased');
      expect(component.runMode()).toBe('NOW');
      component.onRunModeChange('LATER');
      expect(component.runMode()).toBe('NOW');
    });
  });

  describe('+ Add (multi-select lookup, per-term checks)', () => {
    it('rejects a worklist rule whose reference-date check returns a message and adds the rest', () => {
      create();
      lookupResult = [{ ...term(1), OID: '1' }, term(2)];
      api.checkReferenceDate.and.callFake((oid: number) => of(oid === 1 ? 'Rule has no reference date.' : ''));
      component.onAdd(0);
      const rows = component.gridArray('Worklists', 0).getRawValue();
      expect(rows.map((r) => r.term.OID)).toEqual([2]);
      expect(dialogs.some((d) => d.message.includes('Rule has no reference date.'))).toBeTrue();
    });

    it('keeps a profile with system indicators and warns with the legacy text', () => {
      create({ launch: 'IndicatorSummaries' });
      lookupResult = [term(5)];
      api.checkSystemIndicator.and.returnValue(of(true));
      component.onAdd(1);
      expect(component.gridArray('IndicatorSummaries', 1).length).toBe(1);
      expect(dialogs.some((d) => d.message.includes('contains System distributed indicators'))).toBeTrue();
      expect(api.checkReferenceDate).not.toHaveBeenCalled();
    });

    it('warns (BR-10) when an added indicator is already queued for Run Tonight, and keeps the row', () => {
      create({ launch: 'IndicatorSummaries' });
      api.loadRules.and.returnValue(of({ Indicators: [{ Indicator: { OID: 4 }, StartDate: '01/2026', EndDate: '02/2026' }] }));
      lookupResult = [term(4)];
      component.onAdd(0);
      expect(component.gridArray('IndicatorSummaries', 0).length).toBe(1);
      expect(dialogs.some((d) => d.message.includes('is already queued to run tonight for all records'))).toBeTrue();
    });

    it('copies Start/End from the row above (legacy row copy)', () => {
      create();
      const array = component.gridArray('Worklists', 0);
      array.push(buildTermRow(TestBed.inject(CMValidators), 'date', { term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      lookupResult = [term(2)];
      component.onAdd(0);
      expect(array.at(1).getRawValue()).toEqual(jasmine.objectContaining({ start: '09/01/2026', end: '09/30/2026' }));
    });

    it('rejects duplicates already in the grid (D-33)', () => {
      create();
      lookupResult = [term(1)];
      component.onAdd(0);
      // Complete the row first — an incomplete row would (correctly) block the second Add (CF-021).
      component.gridArray('Worklists', 0).at(0).patchValue({ start: '09/01/2026', end: '09/30/2026' });
      component.onAdd(0);
      expect(component.gridArray('Worklists', 0).length).toBe(1);
      expect(dialogs.some((d) => d.message.includes('already in the list'))).toBeTrue();
    });

    it('still opens the lookup while a row is invalid (CF-021), without showing inline errors (user feedback — clicking Add should not reveal errors)', () => {
      create();
      component.gridArray('Worklists', 0).push(buildTermRow(TestBed.inject(CMValidators), 'date', { term: term(1), start: '', end: '', monthsBack: '' }));
      lookupResult = [];
      component.onAdd(0);
      expect(modalService.show).toHaveBeenCalledWith(DictlookupSelectValueComponent, jasmine.anything());
      expect(dialogs.length).toBe(0);
      const row = component.gridArray('Worklists', 0).at(0);
      expect(row.controls.start.touched).toBeFalse();
      expect(row.controls.start.dirty).toBeFalse();
      expect(row.controls.start.hasError('required')).toBeTrue();
    });
  });

  describe('Process (gate → confirm → POST)', () => {
    const fillWorklistsAndFocus = () => {
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      component.gridArray('Focus', 0).push(buildTermRow(cv, 'date', { term: term(2), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
    };

    it('posts every option of the section with rows, names them in the confirm, clears all of them (user feedback)', () => {
      create();
      fillWorklistsAndFocus();
      let succeeded = 0;
      component.processSucceeded.subscribe(() => succeeded++);
      expect(dialogs[0]).toBeUndefined();
      component.onProcess();
      expect(dialogs[0].title).toBe('Confirm Worklist Rules Process');
      // AB#1787294: each option's own Run mode is named — both default to Tonight here.
      expect(dialogs[0].message).toBe('Submit the entries from Worklists (Tonight), Focus Entries (Tonight) for processing?');
      expect(api.process).toHaveBeenCalledTimes(1);
      const body = api.process.calls.mostRecent().args[0];
      expect(body.FunctionCode).toBe(MidasFunctions.STPW);
      expect(body.Processing.Worklists.length).toBe(1);
      expect(body.Processing.Focus.length).toBe(1);
      expect(toast.genericToast).toHaveBeenCalledWith('Process Success!', 'The process request has been submitted.', 'success');
      expect(component.gridArray('Worklists', 0).length).toBe(0);
      expect(component.gridArray('Focus', 0).length).toBe(0);
      expect(succeeded).toBe(1);
    });

    // AB#1787294 (Issue 1): a mixed batch shows each option's own Run mode — restoring the prior fix's
    // "name every option" guarantee while resolving the ambiguity that made it drop Run mode entirely
    // (a single claimed mode could misattribute one option's choice to another).
    it("shows each option's own Run mode in the confirm message, not one mode for the whole batch", () => {
      create();
      fillWorklistsAndFocus();
      component.onRunModeChange('NOW'); // Worklists is the selected option by default
      component.onProcess();
      expect(dialogs[0].message).toBe('Submit the entries from Worklists (Now), Focus Entries (Tonight) for processing?');
    });

    // AB#1787294 (Issue 2): legacy's ClearProcDependentGrids() resets the Tag (Now/Tonight) back to
    // "LATER" on every successful Process; discardSection() must do the same for runModes.
    it('resets the Run mode back to Tonight after a successful Process', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      component.onRunModeChange('NOW');
      expect(component.runMode()).toBe('NOW');
      component.onProcess();
      expect(component.runMode()).toBe('LATER');
    });

    it('only names and sends the options that actually hold rows, not the whole section', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Focus', 0).push(buildTermRow(cv, 'date', { term: term(2), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      component.selectOption('Focus', true);
      component.onProcess();
      expect(dialogs[0].message).toBe('Submit the entries from Focus Entries (Tonight) for processing?');
      const body = api.process.calls.mostRecent().args[0];
      expect(body.Processing.Worklists).toEqual([]);
      expect(body.Processing.Focus.length).toBe(1);
    });

    it('titles the dialog "Confirm Indicator Process" for the INDICATORS section (user feedback)', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.selectOption('IndicatorSummaries', true);
      component.gridArray('IndicatorSummaries', 0).push(buildTermRow(cv, 'month', { term: term(4), start: '01/2026', end: '02/2026', monthsBack: '' }));
      component.onProcess();
      expect(dialogs[0].title).toBe('Confirm Indicator Process');
    });

    it('sends nothing when the confirm is cancelled (CF-008)', () => {
      create();
      fillWorklistsAndFocus();
      dialogValue = null;
      component.onProcess();
      expect(api.process).not.toHaveBeenCalled();
      expect(component.gridArray('Worklists', 0).length).toBe(1);
    });

    it('shows an info popup naming the option when Process is clicked with no rows anywhere in the section', () => {
      create();
      component.onProcess();
      expect(api.process).not.toHaveBeenCalled();
      expect(dialogs.some((d) => d.message === 'Add Worklists to the grid before continuing.')).toBeTrue();
    });

    it('toasts "Cannot Save Form" (not a modal) for a non-mandatory failure, e.g. a start-after-end row', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '09/30/2026', end: '09/01/2026', monthsBack: '' }));
      component.onProcess();
      expect(api.process).not.toHaveBeenCalled();
      expect(toast.genericToast).toHaveBeenCalledWith('Cannot Save Form', 'One or more problems found', 'error');
      const endControl = component.gridArray('Worklists', 0).at(0).controls.end;
      expect(endControl.touched).toBeTrue();
    });

    it('marks a missing Start Month required inline, with no popup, and sends nothing', () => {
      create();
      component.selectOption('IndicatorBased');
      component.gridArray('IndicatorBased', 0).push(buildTermRow(TestBed.inject(CMValidators), 'month', { term: term(9), start: '', end: '03/2026', monthsBack: '' }));
      component.onProcess();
      expect(api.process).not.toHaveBeenCalled();
      expect(dialogs.length).toBe(0);
      const startControl = component.gridArray('IndicatorBased', 0).at(0).controls.start;
      expect(startControl.touched).toBeTrue();
      expect(startControl.hasError('required')).toBeTrue();
    });

    it('marks every incomplete row required inline, not just the first (user feedback)', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '', end: '', monthsBack: '' }));
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(2), start: '', end: '', monthsBack: '' }));
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(3), start: '', end: '', monthsBack: '' }));
      component.onProcess();
      expect(api.process).not.toHaveBeenCalled();
      expect(dialogs.length).toBe(0);
      for (const row of component.gridArray('Worklists', 0).controls) {
        expect(row.controls.start.touched).toBeTrue();
        expect(row.controls.start.hasError('required')).toBeTrue();
        expect(row.controls.end.touched).toBeTrue();
        expect(row.controls.end.hasError('required')).toBeTrue();
      }
    });

    it('refuses an option switch away from an incomplete row (BeforeSelectionChanged)', () => {
      create();
      component.gridArray('Worklists', 0).push(buildTermRow(TestBed.inject(CMValidators), 'date', { term: term(1), start: '', end: '', monthsBack: '' }));
      expect(component.selectOption('Focus')).toBeFalse();
      expect(component.selectedOption()).toBe('Worklists');
      // A sibling-code switch from the shell is never gated.
      component.focusOption('Focus');
      expect(component.selectedOption()).toBe('Focus');
    });
  });

  describe('cross-section switch (D-63, user feedback)', () => {
    it('switches straight through when the section being left is empty', () => {
      create();
      expect(component.selectOption('IndicatorSummaries')).toBeTrue();
      expect(component.selectedOption()).toBe('IndicatorSummaries');
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('jumps to and surfaces the first invalid option of the section, with no popup, instead of the dialog', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      component.gridArray('Focus', 0).push(buildTermRow(cv, 'date', { term: term(2), start: '', end: '', monthsBack: '' }));
      expect(component.selectOption('IndicatorSummaries')).toBeFalse();
      expect(component.selectedOption()).toBe('Focus');
      expect(dialogs.length).toBe(0);
      const row = component.gridArray('Focus', 0).at(0);
      expect(row.controls.start.touched).toBeTrue();
      expect(row.controls.start.hasError('required')).toBeTrue();
    });

    it('shows Cancel / Discard changes / Process when the section is clean, and Cancel leaves it untouched', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      dialogValue = 'cancel';
      expect(component.selectOption('IndicatorSummaries')).toBeFalse();
      expect(component.selectedOption()).toBe('Worklists');
      expect(component.gridArray('Worklists', 0).length).toBe(1);
      expect(api.process).not.toHaveBeenCalled();
      expect(dialogs.length).toBe(1);
      expect(dialogs[0].message).toContain('Worklists');
      const options = modalService.show.calls.mostRecent().args[1] as { initialState?: { responseButtons?: unknown[] } };
      expect(options.initialState?.responseButtons?.length).toBe(3);
    });

    it('Discard changes clears every option of the section and switches', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      component.gridArray('Focus', 0).push(buildTermRow(cv, 'date', { term: term(2), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      dialogValue = 'discard';
      expect(component.selectOption('IndicatorSummaries')).toBeFalse();
      expect(component.selectedOption()).toBe('IndicatorSummaries');
      expect(component.gridArray('Worklists', 0).length).toBe(0);
      expect(component.gridArray('Focus', 0).length).toBe(0);
      expect(api.process).not.toHaveBeenCalled();
    });

    it('Process sends every non-empty option of the section in one call, clears them, and switches', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      component.gridArray('Focus', 0).push(buildTermRow(cv, 'date', { term: term(2), start: '03/01/2026', end: '03/31/2026', monthsBack: '' }));
      let succeeded = 0;
      component.processSucceeded.subscribe(() => succeeded++);
      dialogValue = 'process';
      expect(component.selectOption('IndicatorSummaries')).toBeFalse();
      expect(api.process).toHaveBeenCalledTimes(1);
      const body = api.process.calls.mostRecent().args[0];
      expect(body.FunctionCode).toBe(MidasFunctions.STPW);
      expect(body.Processing.Worklists.length).toBe(1);
      expect(body.Processing.Focus.length).toBe(1);
      expect(component.gridArray('Worklists', 0).length).toBe(0);
      expect(component.gridArray('Focus', 0).length).toBe(0);
      expect(component.selectedOption()).toBe('IndicatorSummaries');
      expect(toast.genericToast).toHaveBeenCalledWith('Process Success!', 'The process request has been submitted.', 'success');
      expect(succeeded).toBe(1);
    });
  });

  describe('confirmLeaveSection (shared leave gate, user feedback)', () => {
    // The public entry point the shell now calls for the page footer's Cancel and for switching to a
    // different top-level tab, in addition to the cross-section rail switch above — same gate, caller
    // supplies what "leave" means.

    it('runs onLeave immediately and returns true when the section is clean', () => {
      create();
      const onLeave = jasmine.createSpy('onLeave');
      expect(component.confirmLeaveSection(onLeave)).toBeTrue();
      expect(onLeave).toHaveBeenCalledTimes(1);
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('Cancel leaves everything untouched and never runs onLeave', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      const onLeave = jasmine.createSpy('onLeave');
      dialogValue = 'cancel';
      expect(component.confirmLeaveSection(onLeave)).toBeFalse();
      expect(onLeave).not.toHaveBeenCalled();
      expect(api.process).not.toHaveBeenCalled();
      expect(component.gridArray('Worklists', 0).length).toBe(1);
    });

    it('Process sends every option of the section with rows, then runs onLeave on success', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      component.gridArray('Focus', 0).push(buildTermRow(cv, 'date', { term: term(2), start: '03/01/2026', end: '03/31/2026', monthsBack: '' }));
      const onLeave = jasmine.createSpy('onLeave');
      dialogValue = 'process';
      expect(component.confirmLeaveSection(onLeave)).toBeFalse();
      expect(dialogs[0].message).toContain('Worklists, Focus Entries');
      const body = api.process.calls.mostRecent().args[0];
      expect(body.Processing.Worklists.length).toBe(1);
      expect(body.Processing.Focus.length).toBe(1);
      expect(component.gridArray('Worklists', 0).length).toBe(0);
      expect(component.gridArray('Focus', 0).length).toBe(0);
      expect(onLeave).toHaveBeenCalledTimes(1);
    });

    it('Discard Changes clears every option of the section, then runs onLeave', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      const onLeave = jasmine.createSpy('onLeave');
      dialogValue = 'discard';
      expect(component.confirmLeaveSection(onLeave)).toBeFalse();
      expect(component.gridArray('Worklists', 0).length).toBe(0);
      expect(api.process).not.toHaveBeenCalled();
      expect(onLeave).toHaveBeenCalledTimes(1);
    });
  });

  describe('read-only (T0.14)', () => {
    it('does not open the lookup, remove rows or process', () => {
      create({ readOnly: ['WorklistRules'] });
      expect(component.isReadOnly()).toBeTrue();
      component.onAdd(0);
      component.onProcess();
      expect(modalService.show).not.toHaveBeenCalled();
      expect(api.process).not.toHaveBeenCalled();
    });

    it('creates restored rows disabled (CF-014)', () => {
      const restored = emptyProcessState('Worklists');
      restored.rowsByOption.Worklists = [{ term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }];
      create({ restored, readOnly: ['WorklistRules'] });
      expect(component.gridArray('Worklists', 0).at(0).disabled).toBeTrue();
    });

    it('ignores onRemove while read-only', () => {
      const restored = emptyProcessState('Worklists');
      restored.rowsByOption.Worklists = [{ term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }];
      create({ restored, readOnly: ['WorklistRules'] });
      component.onRemove(0, 0);
      expect(component.gridArray('Worklists', 0).length).toBe(1);
    });

    it('ignores onRunModeChange while read-only', () => {
      create({ readOnly: ['WorklistRules'] });
      component.onRunModeChange('NOW');
      expect(component.runMode()).toBe('LATER');
    });
  });

  describe('dictDataFor', () => {
    it('fetches the current option/grid-index LOOKUP_SPECS dictionary via the service', (done) => {
      create();
      dictionaryService.getDictionary.and.returnValue(of({ Title: '', Results: [term(1)], ColumnHeaders: [], PageCount: 1 }));
      component.dictDataFor(0).subscribe((result) => {
        expect(dictionaryService.getDictionary).toHaveBeenCalledWith('WorklistRules', jasmine.objectContaining({ PageSize: 5000 }), false);
        expect((result.Results as { Results: unknown }).Results).toEqual([term(1)]);
        done();
      });
    });

    it('re-keys the fetch by the selected option', (done) => {
      create();
      component.selectOption('Focus');
      component.dictDataFor(0).subscribe(() => {
        expect(dictionaryService.getDictionary).toHaveBeenCalledWith('FocusRules', jasmine.anything(), false);
        done();
      });
    });
  });

  describe('dictionaryFor', () => {
    it('resolves the current option/grid-index LOOKUP_SPECS entry to a DictionaryEnum-keyed binding', () => {
      create();
      expect(component.dictionaryFor(0)).toEqual({ dictionaryKey: 'WorklistRules' });
    });

    it('re-keys the binding by the selected option, carrying the filter through', () => {
      create();
      component.selectOption('IndicatorSummaries');
      expect(component.dictionaryFor(0)).toEqual({ dictionaryKey: 'SmarTrackRules', filter: 'SmarTrackProcessingIndicator' });
      expect(component.dictionaryFor(1)).toEqual({ dictionaryKey: 'IndicatorProfiles' });
    });
  });

  describe('onRemove', () => {
    it('removes the row at the given index of the current option', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(2), start: '10/01/2026', end: '10/31/2026', monthsBack: '' }));
      component.onRemove(0, 0);
      expect(component.gridArray('Worklists', 0).length).toBe(1);
      expect(component.gridArray('Worklists', 0).at(0).controls.term.value).toEqual(term(2));
    });
  });

  describe('onDetails (view details)', () => {
    it('opens the rule-details modal for a rule-kind grid', () => {
      create();
      component.onDetails(PROCESS_GRIDS.Worklists[0], term(1));
      expect(modalService.show).toHaveBeenCalledWith(RuleDetailsModalComponent, jasmine.anything());
    });

    it('opens the indicator-details modal for an indicator-kind grid', () => {
      create();
      component.onDetails(PROCESS_GRIDS.IndicatorSummaries[0], term(4));
      expect(modalService.show).toHaveBeenCalledWith(IndicatorDetailsModalComponent, jasmine.anything());
    });

    it('opens nothing for a grid with no details (Profiles, D-19)', () => {
      create();
      component.onDetails(PROCESS_GRIDS.IndicatorSummaries[1], term(5));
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

  describe('hasDrafts', () => {
    it('is false with every grid empty, true once any option holds a row', () => {
      create();
      expect(component.hasDrafts()).toBeFalse();
      component.gridArray('Worklists', 0).push(buildTermRow(TestBed.inject(CMValidators), 'date', { term: term(1), start: '', end: '', monthsBack: '' }));
      expect(component.hasDrafts()).toBeTrue();
    });
  });

  describe('discardDrafts (Unsaved-Changes Discard Changes)', () => {
    it('clears every option of both groups, with no API call, and emits the cleared state', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      component.selectOption('IndicatorSummaries', true);
      component.gridArray('IndicatorSummaries', 0).push(buildTermRow(cv, 'month', { term: term(4), start: '01/2026', end: '02/2026', monthsBack: '' }));
      component.gridArray('IndicatorSummaries', 1).push(buildTermRow(cv, 'month', { term: term(5), start: '01/2026', end: '02/2026', monthsBack: '' }));
      component.discardDrafts();
      expect(component.gridArray('Worklists', 0).length).toBe(0);
      expect(component.gridArray('IndicatorSummaries', 0).length).toBe(0);
      expect(component.gridArray('IndicatorSummaries', 1).length).toBe(0);
      expect(api.process).not.toHaveBeenCalled();
      expect(lastState().rowsByOption.Worklists).toEqual([]);
      expect(lastState().indicatorRows).toEqual([]);
      expect(lastState().profileRows).toEqual([]);
    });
  });

  describe('submitPending (Unsaved-Changes Save Changes helper)', () => {
    it('calls onProcess directly when the on-screen option already holds rows', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      component.submitPending();
      expect(dialogs[0]?.title).toBe('Confirm Worklist Rules Process');
    });

    it('switches to the first option with rows, then processes, when the on-screen option is empty', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Focus', 0).push(buildTermRow(cv, 'date', { term: term(2), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      component.submitPending();
      expect(component.selectedOption()).toBe('Focus');
      expect(dialogs[0]?.message).toBe('Submit the entries from Focus Entries (Tonight) for processing?');
    });

    it('does nothing when no option anywhere holds rows', () => {
      create();
      component.submitPending();
      expect(api.process).not.toHaveBeenCalled();
      expect(dialogs.length).toBe(0);
    });
  });

  describe('result message popup (onProcess shows it, submitDirect suppresses it)', () => {
    it('onProcess shows the server message as an info popup after a successful Process', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      api.process.and.returnValue(of('3 rules were queued.'));
      component.onProcess();
      expect(dialogs.some((d) => d.message === '3 rules were queued.')).toBeTrue();
    });

    it('submitDirect suppresses the server-message popup even when the server returns one', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      api.process.and.returnValue(of('3 rules were queued.'));
      component.submitDirect();
      expect(dialogs.some((d) => d.message === '3 rules were queued.')).toBeFalse();
      expect(toast.genericToast).toHaveBeenCalledWith('Process Success!', 'The process request has been submitted.', 'success');
    });
  });

  describe('submitDirect (shell Unsaved-Changes "Save Changes")', () => {
    it('emits settled with no API call when read-only', () => {
      create({ readOnly: ['WorklistRules'] });
      let settled = 0;
      component.settled.subscribe(() => settled++);
      component.submitDirect();
      expect(settled).toBe(1);
      expect(api.process).not.toHaveBeenCalled();
    });

    it('emits settled with no API call when the active section holds no rows', () => {
      create();
      let settled = 0;
      component.settled.subscribe(() => settled++);
      component.submitDirect();
      expect(settled).toBe(1);
      expect(api.process).not.toHaveBeenCalled();
    });

    it('surfaces the first invalid option inline, flags the warning icon, and emits settled with no API call', () => {
      create();
      component.gridArray('Worklists', 0).push(buildTermRow(TestBed.inject(CMValidators), 'date', { term: term(1), start: '', end: '', monthsBack: '' }));
      let settled = 0;
      component.settled.subscribe(() => settled++);
      component.submitDirect();
      expect(settled).toBe(1);
      expect(api.process).not.toHaveBeenCalled();
      expect(component.hasValidationError()).toBeTrue();
      expect(dialogs.length).toBe(0);
    });

    it('posts the section, clears it, toasts success and emits settled, with no confirm dialog', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      let settled = 0;
      component.settled.subscribe(() => settled++);
      component.submitDirect();
      expect(dialogs.length).toBe(0);
      expect(api.process).toHaveBeenCalledTimes(1);
      expect(component.gridArray('Worklists', 0).length).toBe(0);
      expect(toast.genericToast).toHaveBeenCalledWith('Process Success!', 'The process request has been submitted.', 'success');
      expect(settled).toBe(1);
    });
  });

  describe('API failure (processFailed, toast)', () => {
    it('onProcess toasts Unable to process and emits processFailed, keeping the rows', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      api.process.and.returnValue(throwError(() => new Error('boom')));
      let failed: RipGroup | null = null;
      component.processFailed.subscribe((g) => (failed = g));
      component.onProcess();
      expect(toast.genericToast).toHaveBeenCalledWith('Unable to process', 'The process request could not be submitted.', 'error');
      expect(failed).toBe('WorklistRules');
      expect(component.gridArray('Worklists', 0).length).toBe(1);
    });

    it('submitDirect toasts Unable to process, emits processFailed and still settles', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      api.process.and.returnValue(throwError(() => new Error('boom')));
      let settled = 0;
      component.settled.subscribe(() => settled++);
      component.submitDirect();
      expect(toast.genericToast).toHaveBeenCalledWith('Unable to process', 'The process request could not be submitted.', 'error');
      expect(settled).toBe(1);
    });

    it("confirmLeaveSection's own Process choice toasts Unable to process and emits processFailed, never running onLeave", () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '09/01/2026', end: '09/30/2026', monthsBack: '' }));
      api.process.and.returnValue(throwError(() => new Error('boom')));
      let failed: RipGroup | null = null;
      component.processFailed.subscribe((g) => (failed = g));
      dialogValue = 'process';
      const onLeave = jasmine.createSpy('onLeave');
      expect(component.confirmLeaveSection(onLeave)).toBeFalse();
      expect(toast.genericToast).toHaveBeenCalledWith('Unable to process', 'The process request could not be submitted.', 'error');
      expect(failed).toBe('WorklistRules');
      expect(onLeave).not.toHaveBeenCalled();
    });
  });

  describe('tab warning icon gating (errorsRevealed, user feedback: two rounds)', () => {
    it('stays false while a row is merely typed into and left invalid, with no Process attempt', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '', end: '', monthsBack: '' }));
      component.gridArray('Worklists', 0).at(0).controls.start.setValue('09/01/2026');
      expect(component.hasValidationError()).toBeFalse();
    });

    it('stays false after a same-group rail switch gate surfaces the same inline error (Worklists ↔ Focus Entries)', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '', end: '', monthsBack: '' }));
      expect(component.selectOption('Focus')).toBeFalse();
      expect(component.gridArray('Worklists', 0).at(0).controls.start.hasError('required')).toBeTrue();
      expect(component.hasValidationError()).toBeFalse();
    });

    it('stays false after a cross-group confirmLeaveSection gate surfaces the same inline error (WORKLIST RULES ↔ INDICATORS)', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '', end: '', monthsBack: '' }));
      expect(component.selectOption('IndicatorSummaries')).toBeFalse();
      expect(component.hasValidationError()).toBeFalse();
    });

    it('becomes true once Process is actually clicked against an invalid row', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '', end: '', monthsBack: '' }));
      component.onProcess();
      expect(component.hasValidationError()).toBeTrue();
    });

    it('becomes true once submitDirect (Unsaved-Changes Save Changes) hits the same invalid row', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '', end: '', monthsBack: '' }));
      component.submitDirect();
      expect(component.hasValidationError()).toBeTrue();
    });

    it('becomes true once the shell reveals errors on Cancel, even with no prior Process attempt', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '', end: '', monthsBack: '' }));
      expect(component.hasValidationError()).toBeFalse();
      component.revealErrors();
      expect(component.hasValidationError()).toBeTrue();
    });

    it('drops back to false once the offending row is fixed, even though errorsRevealed stays set', () => {
      create();
      const cv = TestBed.inject(CMValidators);
      component.gridArray('Worklists', 0).push(buildTermRow(cv, 'date', { term: term(1), start: '', end: '', monthsBack: '' }));
      component.onProcess();
      expect(component.hasValidationError()).toBeTrue();
      component.gridArray('Worklists', 0).at(0).patchValue({ start: '09/01/2026', end: '09/30/2026' });
      expect(component.hasValidationError()).toBeFalse();
    });
  });
});
