import { TestBed, ComponentFixture } from '@angular/core/testing';
import { FormControl, ValidatorFn } from '@angular/forms';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FormlyFieldConfig } from '@ngx-formly/core';
import { ToastrService } from 'ngx-toastr';
import { ReporTrackReportParameter } from 'projects/cm-midas-api';
import { CoreService } from 'src/cm-services/core/core.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ParameterProcessorService } from 'src/cm-services/reporting/parameter-processor.service';
import {
  ReportSelectionCriteriaComponent,
  SelectionCriteriaEpisode,
  SelectionCriteriaSnapshot,
} from './report-selection-criteria.component';

describe('ReportSelectionCriteriaComponent', () => {
  let fixture: ComponentFixture<ReportSelectionCriteriaComponent>;
  let component: ReportSelectionCriteriaComponent;

  let mockPatientService: {
    patientLookupDetails: BehaviorSubject<unknown>;
    clearPatient: jasmine.Spy;
  };
  let mockParamProcessor: {
    processParameters: jasmine.Spy;
    isMultiTextParam: jasmine.Spy;
    isIndicatorParam: jasmine.Spy;
  };
  let mockModalService: {
    show: jasmine.Spy;
    onHide: Subject<unknown>;
    onHidden: Subject<unknown>;
  };

  const makeEpisode = (oid: number): SelectionCriteriaEpisode => ({
    patientName: `Patient ${oid}`,
    patientOID: oid,
    encounterOID: oid * 10,
    episodeOID: oid * 100,
  });

  beforeEach(() => {
    mockPatientService = {
      patientLookupDetails: new BehaviorSubject<unknown>(null),
      clearPatient: jasmine.createSpy('clearPatient'),
    };
    mockParamProcessor = {
      processParameters: jasmine.createSpy('processParameters').and.returnValue(of([])),
      isMultiTextParam: jasmine.createSpy('isMultiTextParam').and.returnValue(false),
      isIndicatorParam: jasmine
        .createSpy('isIndicatorParam')
        .and.callFake((p: ReporTrackReportParameter) => p?.ParameterType === 'Indicator'),
    };
    mockModalService = {
      show: jasmine.createSpy('show'),
      onHide: new Subject<unknown>(),
      onHidden: new Subject<unknown>(),
    };
    mockModalService.show.and.returnValue({
      content: {},
      onHide: mockModalService.onHide,
      onHidden: mockModalService.onHidden,
    });

    TestBed.configureTestingModule({
      imports: [ReportSelectionCriteriaComponent],
      providers: [
        { provide: PatientService, useValue: mockPatientService },
        { provide: ParameterProcessorService, useValue: mockParamProcessor },
        { provide: BsModalService, useValue: mockModalService },
        {
          provide: CoreService,
          useValue: { getFunctionDefn: jasmine.createSpy('getFunctionDefn').and.returnValue(of(null)) },
        },
        { provide: DictionaryService, useValue: jasmine.createSpyObj('DictionaryService', ['getDictionary']) },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['success', 'error', 'warning']) },
      ],
    });
    // CmCoreModule's ModalModule.forRoot() (cm-core.module.ts:185) shadows the root mock; provide it on the component.
    TestBed.overrideComponent(ReportSelectionCriteriaComponent, {
      add: { providers: [{ provide: BsModalService, useValue: mockModalService }] },
    });

    fixture = TestBed.createComponent(ReportSelectionCriteriaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('required marker', () => {
    it('puts the asterisk before the episode label (app convention, as `.required::before`)', () => {
      fixture.componentRef.setInput('reportType', 'ReporTrack Document');
      fixture.componentRef.setInput('functionList', [{ key: 'CMDL', text: 'CCM Episode Entry' }]);
      fixture.detectChanges();
      const label: HTMLElement | null = fixture.nativeElement.querySelector('label.form-label');
      expect(label?.firstElementChild?.classList.contains('required-marker')).toBeTrue();
      expect(label?.textContent?.trim().startsWith('*')).toBeTrue();
    });
  });

  describe('openEpisodeLookup', () => {
    it('uses the live documentFunction() signal value over initialSnapshot()', () => {
      fixture.componentRef.setInput('initialSnapshot', {
        documentFunction: 'GRPT',
      } as SelectionCriteriaSnapshot);
      fixture.detectChanges();
      component.documentFunction.set('CMDL');

      component.openEpisodeLookup();

      expect(mockModalService.show).toHaveBeenCalled();
      const modalOptions = mockModalService.show.calls.mostRecent().args[1];
      expect(modalOptions.initialState.cmFunction.FunctionCode).toBe('CMDL');
    });

    it('adds the episode once the lookup value arrives, even after onHidden has already fired', () => {
      // Regression: for episode-level functions PatientlookupComponent chains a SECOND
      // (Episode Selection) modal and only emits the value when THAT modal closes. The first
      // modal's onHidden must not be allowed to kill the value subscription (previous bug).
      component.openEpisodeLookup();
      mockModalService.onHidden.next(null);
      mockPatientService.patientLookupDetails.next({
        OID: 100,
        Name: 'Smith, John',
        SelectedEncounter: { OID: 200, StartDate: '2026-01-01' },
        SelectedEpisodeOID: 500,
      });

      expect(component.selectedEpisodes().length).toBe(1);
      expect(component.selectedEpisodes()[0].patientOID).toBe(100);
    });

    it('does not add a duplicate episode', () => {
      component.openEpisodeLookup();
      mockPatientService.patientLookupDetails.next({
        OID: 100,
        Name: 'Smith, John',
        SelectedEncounter: { OID: 200 },
        SelectedEpisodeOID: 500,
      });

      component.openEpisodeLookup();
      mockPatientService.patientLookupDetails.next({
        OID: 100,
        Name: 'Smith, John',
        SelectedEncounter: { OID: 200 },
        SelectedEpisodeOID: 500,
      });

      expect(component.selectedEpisodes().length).toBe(1);
    });

    it('does not open a second modal while a lookup is already active', () => {
      component.openEpisodeLookup();
      mockModalService.show.calls.reset();

      component.openEpisodeLookup();

      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('resets the lookup guard when the modal is cancelled without a value, allowing reopen', () => {
      component.openEpisodeLookup();
      mockModalService.onHidden.next(null);
      mockModalService.show.calls.reset();

      component.openEpisodeLookup();

      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('looks up HCM Concurrent Review (URE) by encounter from the EE definition, with no episode picker', () => {
      const getFunctionDefn = TestBed.inject(CoreService).getFunctionDefn as jasmine.Spy;
      getFunctionDefn.and.returnValue(of({ Level: 'Encounter', AllowSelectEpisode: false }));
      component.documentFunction.set('URE');

      component.openEpisodeLookup();

      expect(getFunctionDefn).toHaveBeenCalledWith('EE');
      const cmFunction = mockModalService.show.calls.mostRecent().args[1].initialState.cmFunction;
      expect(cmFunction.FunctionCode).toBe('URE');
      expect(cmFunction.ClickAction).toBe('reportEncounterLookup');
    });

    it('opens the episode picker when the function definition allows selecting episodes', () => {
      const getFunctionDefn = TestBed.inject(CoreService).getFunctionDefn as jasmine.Spy;
      getFunctionDefn.and.returnValue(of({ Level: 'Encounter', AllowSelectEpisode: true }));
      component.documentFunction.set('QAE');

      component.openEpisodeLookup();

      expect(getFunctionDefn).toHaveBeenCalledWith('QAE');
      expect(mockModalService.show.calls.mostRecent().args[1].initialState.cmFunction.ClickAction).toBe(
        'reportEpisodeLookup'
      );
    });

    it('uses patient form level when the function definition is Patient level', () => {
      const getFunctionDefn = TestBed.inject(CoreService).getFunctionDefn as jasmine.Spy;
      getFunctionDefn.and.returnValue(of({ Level: 'Patient', AllowSelectEpisode: false }));
      component.documentFunction.set('REG');

      component.openEpisodeLookup();

      const cmFunction = mockModalService.show.calls.mostRecent().args[1].initialState.cmFunction;
      expect(cmFunction.LookupOptions.FormLevel).toBe('Patient');
      expect(cmFunction.ClickAction).toBe('reportEncounterLookup');
    });
  });

  describe('openGroupEpisodeLookup', () => {
    it('does not open the modal when a lookup field is already active', () => {
      (component as unknown as { lookupFieldActive: string | null }).lookupFieldActive = '__episode__';

      component.openGroupEpisodeLookup();

      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('opens the modal when no lookup field is active', () => {
      (component as unknown as { lookupFieldActive: string | null }).lookupFieldActive = null;

      component.openGroupEpisodeLookup();

      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('adds the group episode once the lookup value arrives, even after onHidden has already fired', () => {
      component.openGroupEpisodeLookup();
      mockModalService.onHidden.next(null);
      mockPatientService.patientLookupDetails.next({
        OID: 100,
        Name: 'Smith, John',
        SelectedEncounter: { OID: 200, StartDate: '2026-01-01' },
        SelectedEpisodeOID: 500,
      });

      expect(component.groupSelectedEpisodes().length).toBe(1);
      expect(component.groupSelectedEpisodes()[0].patientOID).toBe(100);
    });

    it('does not add a duplicate group episode', () => {
      component.openGroupEpisodeLookup();
      mockPatientService.patientLookupDetails.next({
        OID: 100,
        Name: 'Smith, John',
        SelectedEncounter: { OID: 200 },
        SelectedEpisodeOID: 500,
      });

      (component as unknown as { lookupFieldActive: string | null }).lookupFieldActive = null;
      component.openGroupEpisodeLookup();
      mockPatientService.patientLookupDetails.next({
        OID: 100,
        Name: 'Smith, John',
        SelectedEncounter: { OID: 200 },
        SelectedEpisodeOID: 500,
      });

      expect(component.groupSelectedEpisodes().length).toBe(1);
    });

    it('resets the lookup guard when the modal is cancelled without a value, allowing reopen', () => {
      component.openGroupEpisodeLookup();
      mockModalService.onHidden.next(null);
      mockModalService.show.calls.reset();

      component.openGroupEpisodeLookup();

      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('looks up a URE group by encounter from the EE definition, with no episode picker', () => {
      const getFunctionDefn = TestBed.inject(CoreService).getFunctionDefn as jasmine.Spy;
      getFunctionDefn.and.returnValue(of({ Level: 'Encounter', AllowSelectEpisode: false }));
      component.groupFunctionCode.set('URE');

      component.openGroupEpisodeLookup();

      expect(getFunctionDefn).toHaveBeenCalledWith('EE');
      expect(mockModalService.show.calls.mostRecent().args[1].initialState.cmFunction.ClickAction).toBe(
        'reportEncounterLookup'
      );
    });
  });

  describe('applySnapshot', () => {
    it('sets documentFunction and recordSelection signals synchronously', () => {
      (component as unknown as { applySnapshot: (s: SelectionCriteriaSnapshot) => void }).applySnapshot({
        documentFunction: 'GRPT',
        recordSelection: true,
      });

      expect(component.documentFunction()).toBe('GRPT');
      expect(component.recordSelection()).toBe(true);
    });

    it('restores selected episodes from the snapshot', () => {
      (component as unknown as { applySnapshot: (s: SelectionCriteriaSnapshot) => void }).applySnapshot({
        selectedEpisodes: [makeEpisode(1), makeEpisode(2)],
      });

      expect(component.selectedEpisodes().length).toBe(2);
    });
  });

  describe('validityChanged output', () => {
    it('emits a boolean when validity-affecting state changes', () => {
      const emitted: boolean[] = [];
      component.validityChanged.subscribe((v: boolean) => emitted.push(v));

      component.onRecordSelectionChange(true);

      expect(emitted.length).toBeGreaterThan(0);
      expect(typeof emitted[emitted.length - 1]).toBe('boolean');
    });
  });

  describe('buildPayload', () => {
    it('returns a payload with selectedEpisodes populated', () => {
      const params: ReporTrackReportParameter[] = [{ OID: 1, DisplayName: 'Param 1', PromptForValues: true }];
      fixture.componentRef.setInput('parameters', params);
      fixture.detectChanges();

      component.selectedEpisodes.set([makeEpisode(1), makeEpisode(2)]);

      const payload = component.buildPayload();

      expect(payload.selectedEpisodes?.length).toBe(2);
      expect(Array.isArray(payload.parameters)).toBe(true);
    });

    it('populates ChosenPatients for a lookup-type model value', () => {
      const params: ReporTrackReportParameter[] = [{ OID: 5, DisplayName: 'Lookup Param', PromptForValues: true }];
      const internal = component as unknown as {
        currentParameters: ReporTrackReportParameter[];
        selectionCriteriaModel: Record<string, unknown>;
      };
      internal.currentParameters = params;
      internal.selectionCriteriaModel = {
        '5': { id: 99, displayName: 'John Doe', encounterOID: 42 },
      };

      const payload = component.buildPayload();
      const built = payload.parameters[0];

      expect(built.ChosenPatients?.[0].PatientOID).toBe(99);
      expect(built.ChosenPatients?.[0].EncounterOID).toBe(42);
    });
  });

  describe('isValid', () => {
    it('returns false when a document report requires episodes but none are selected', () => {
      fixture.componentRef.setInput('reportType', 'ReporTrack Document');
      fixture.componentRef.setInput('functionList', [{ value: 'CMDL', label: 'CMDL' }]);
      fixture.detectChanges();

      component.recordSelection.set(false);
      component.selectedEpisodes.set([]);

      expect(component.isValid()).toBe(false);
    });

    it('returns true when record selection is used in place of episodes', () => {
      fixture.componentRef.setInput('reportType', 'ReporTrack Document');
      fixture.componentRef.setInput('functionList', [{ value: 'CMDL', label: 'CMDL' }]);
      fixture.detectChanges();

      component.recordSelection.set(true);

      expect(component.isValid()).toBe(true);
    });
  });

  describe('removeEpisode', () => {
    it('removes the entry at the given index', () => {
      component.selectedEpisodes.set([makeEpisode(1), makeEpisode(2), makeEpisode(3)]);

      component.removeEpisode(1);

      const remaining = component.selectedEpisodes();
      expect(remaining.length).toBe(2);
      expect(remaining.some((e) => e.patientOID === 2)).toBe(false);
      expect(remaining.map((e) => e.patientOID)).toEqual([1, 3]);
    });
  });

  describe('onDocumentFunctionChange', () => {
    it('is a no-op when the value equals the current documentFunction', () => {
      component.documentFunction.set('CMDL');
      const episodes = [makeEpisode(1)];
      component.selectedEpisodes.set(episodes);

      component.onDocumentFunctionChange('CMDL');

      expect(component.documentFunction()).toBe('CMDL');
      expect(component.selectedEpisodes()).toBe(episodes);
    });

    it('clears selected episodes when the value changes', () => {
      component.documentFunction.set('CMDL');
      component.selectedEpisodes.set([makeEpisode(1)]);

      component.onDocumentFunctionChange('GRPT');

      expect(component.documentFunction()).toBe('GRPT');
      expect(component.selectedEpisodes().length).toBe(0);
    });
  });

  // Bug 1784721 — an "Ask at runtime" Indicator prompts Start/End month + facilities, as legacy Report Data Transfer.
  describe('indicator prompt', () => {
    type Internal = {
      currentParameters: ReporTrackReportParameter[];
      selectionCriteriaModel: Record<string, unknown>;
    };
    const indicatorParam: ReporTrackReportParameter = {
      OID: 7,
      DisplayName: 'Ind. - 23456',
      ParameterType: 'Indicator',
      Operator: 'Between',
      PromptForValues: true,
      IndAllFacilities: false,
      IndicatorFacilities: [],
    };
    const indicatorField = (): FormlyFieldConfig =>
      ({
        key: '7',
        type: 'cm-formly-dictionary',
        props: { label: 'Facilities', multiple: true, mandatory: true, indicatorParam: true, disabled: false },
        data: {
          fieldType: 'IndicatorFacilities',
          indicatorName: '23456',
          rangeConfig: {
            fieldGroup: [
              { key: '7_start', type: 'cm-formly-date' },
              { key: '7_end', type: 'cm-formly-date' },
            ],
          },
        },
      } as FormlyFieldConfig);

    /** Puts the component in the single-report state with one prompted indicator, without rendering it. */
    const arrange = (model: Record<string, unknown>, field = indicatorField()): FormlyFieldConfig => {
      const internal = component as unknown as Internal;
      internal.currentParameters = [indicatorParam];
      internal.selectionCriteriaModel = { ...model };
      component.showSelectionCriteria.set(true);
      component.selectionCriteriaFields.set([field]);
      return field;
    };

    it('recognises the indicator field and exposes its range config and name', () => {
      const field = indicatorField();
      expect(component.isIndicatorField(field)).toBeTrue();
      expect(
        component.isIndicatorField({ key: 'x', data: { fieldType: 'DateField' } } as FormlyFieldConfig)
      ).toBeFalse();
      expect(component.getIndicatorRangeConfig(field)?.fieldGroup?.length).toBe(2);
      expect(component.getIndicatorName(field)).toBe('23456');
    });

    it('requires both months, a valid order, and a facility or All facilities', () => {
      const field = arrange({});
      expect(component.indicatorRangeError(field)).toBe('Start month is required');
      expect(component.isValid()).toBeFalse();

      (component as unknown as Internal).selectionCriteriaModel = { '7_start': '10/2026' };
      expect(component.indicatorRangeError(field)).toBe('End month is required');

      (component as unknown as Internal).selectionCriteriaModel = { '7_start': '10/2026', '7_end': '09/2026' };
      expect(component.indicatorRangeError(field)).toBe('End month cannot be earlier than Start month.');

      (component as unknown as Internal).selectionCriteriaModel = { '7_start': '10/2026', '7_end': 'abc' };
      expect(component.indicatorRangeError(field)).toBe('Invalid date');

      (component as unknown as Internal).selectionCriteriaModel = { '7_start': '09/2026', '7_end': '10/2026' };
      expect(component.indicatorRangeError(field)).toBe('');
      expect(component.indicatorFacilityError(field)).toBe(
        'You must select at least one Facility or All Facilities to continue.'
      );
      expect(component.isValid()).toBeFalse();

      component.multiDictEntries['7'] = [{ OID: 5, Name: 'Main', Code: 'M' }];
      expect(component.indicatorFacilityError(field)).toBe('');
      expect(component.isValid()).toBeTrue();
    });

    it('accepts All facilities in place of a facility list', () => {
      const field = arrange({ '7_start': '10/2026', '7_end': '10/2026' });
      component.allFacilitiesMap = { '7': true };
      expect(component.indicatorFacilityError(field)).toBe('');
      expect(component.isValid()).toBeTrue();
    });

    // A reversed range is wrong the moment it is entered, so it must not wait for the compile
    // attempt the way the "is required" half does — as the Indicators landing page behaves.
    it('reports a reversed month range before any compile attempt, but not emptiness', () => {
      const field = arrange({ '7_start': '10/2026', '7_end': '09/2026' });
      expect(component.compileAttempted()).toBeFalse();
      expect(component.indicatorRangeOrderError(field)).toBe('End month cannot be earlier than Start month.');
      expect(component.indicatorRangeRequiredError(field)).toBe('');
    });

    it('holds the month "is required" messages for the compile attempt', () => {
      const field = arrange({ '7_start': '10/2026' });
      expect(component.indicatorRangeRequiredError(field)).toBe('End month is required');
      expect(component.indicatorRangeOrderError(field)).toBe('');
    });

    // Each month field renders its own syntax message, so the pair-level message stays silent.
    it('leaves an individually invalid month to its own field', () => {
      const field = arrange({ '7_start': '10/2026', '7_end': '09/5000' });
      expect(component.indicatorRangeOrderError(field)).toBe('');
      expect(component.indicatorRangeError(field)).toBe('Invalid date');
    });

    it('posts legacy M/yyyy months and the picked facilities, never the facilities as values', () => {
      arrange({ '7_start': '01/2026', '7_end': '10/2026' });
      component.multiDictEntries['7'] = [
        { OID: 5, Name: 'Main', Code: 'M' },
        { OID: 0, Name: '', Code: '' },
      ];

      const built = component.buildPayload().parameters[0];

      expect(built.PredicateValues).toEqual([
        { OID: 0, Name: '1/2026' },
        { OID: 0, Name: '10/2026' },
      ]);
      expect(built.IndAllFacilities).toBeFalse();
      expect(built.IndicatorFacilities).toEqual([{ OID: 5, Name: 'Main', Code: 'M' }]);
      expect(built.ParameterType).toBe('Indicator');
    });

    it('posts IndAllFacilities with no facility list when All facilities is checked', () => {
      arrange({ '7_start': '10/2026', '7_end': '10/2026' });
      component.allFacilitiesMap = { '7': true };
      component.multiDictEntries['7'] = [{ OID: 5, Name: 'Main', Code: 'M' }];

      const built = component.buildPayload().parameters[0];

      expect(built.IndAllFacilities).toBeTrue();
      expect(built.IndicatorFacilities).toEqual([]);
    });

    it('toggleAllFacilities clears and locks the facility list, and unlocks it again', () => {
      const field = arrange({ '7_start': '10/2026', '7_end': '10/2026' });
      component.multiDictEntries['7'] = [{ OID: 5, Name: 'Main', Code: 'M' }];

      component.toggleAllFacilities('7', true, field);
      expect(component.allFacilitiesMap['7']).toBeTrue();
      expect(component.multiDictEntries['7']).toEqual([]);
      expect(field.props?.disabled).toBeTrue();

      component.toggleAllFacilities('7', false, field);
      expect(component.allFacilitiesMap['7']).toBeFalse();
      expect(field.props?.disabled).toBeFalse();
    });

    it('round-trips allFacilitiesMap through the snapshot', () => {
      component.allFacilitiesMap = { '7': true };
      const snap = component.buildSnapshot();
      expect(snap.allFacilitiesMap).toEqual({ '7': true });

      component.allFacilitiesMap = {};
      (component as unknown as { applySnapshot(s: SelectionCriteriaSnapshot): void }).applySnapshot(snap);
      expect(component.allFacilitiesMap).toEqual({ '7': true });
    });

    it("validates and posts a group item indicator from that item's own state", () => {
      const field = indicatorField();
      fixture.componentRef.setInput('reportType', 'ReporTrack Group');
      component.groupItems.set([
        {
          reportOID: 1,
          reportName: 'R1',
          currentParameters: [indicatorParam],
          predefinedSelectionCriteria: [],
          selectionCriteriaFields: [field],
          selectionCriteriaModel: { '7_start': '02/2026', '7_end': '03/2026' },
          multiTextEntries: {},
          multiDictEntries: {},
          allFacilitiesMap: {},
          resolvedDictionaryKeys: new Set<string>(),
          showSelectionCriteria: true,
        },
      ]);
      expect(component.isValid()).toBeFalse();

      component.toggleGroupItemAllFacilities(component.groupItems()[0], '7', true, field);
      expect(component.isValid()).toBeTrue();

      const built = component.buildPayload().groupItems?.[0].parameters[0];
      expect(built?.PredicateValues).toEqual([
        { OID: 0, Name: '2/2026' },
        { OID: 0, Name: '3/2026' },
      ]);
      expect(built?.IndAllFacilities).toBeTrue();
    });
  });

  describe('coverage helpers', () => {
    type GroupItem = ReturnType<ReportSelectionCriteriaComponent['groupItems']>[number];

    const groupItem = (overrides: Partial<GroupItem> = {}): GroupItem => ({
      reportOID: 1,
      reportName: 'Report 1',
      currentParameters: [],
      predefinedSelectionCriteria: [],
      selectionCriteriaFields: [],
      selectionCriteriaModel: {},
      multiTextEntries: {},
      multiDictEntries: {},
      allFacilitiesMap: {},
      resolvedDictionaryKeys: new Set<string>(),
      showSelectionCriteria: true,
      ...overrides,
    });

    const withControl = (key: string, value: unknown): void => {
      component.criteriaForm.addControl(key, new FormControl(value));
    };

    // criteriaForm is an untyped FormGroup({}), so get() is typed never; cast for setValue.
    const ctrl = (key: string): FormControl<unknown> =>
      component.criteriaForm.get(key) as unknown as FormControl<unknown>;

    const setPrivate = (name: string, value: unknown): void => {
      (component as unknown as Record<string, unknown>)[name] = value;
    };

    describe('buildSnapshot', () => {
      it('returns copies of the current state', () => {
        component.documentFunction.set('RE');
        component.recordSelection.set(true);
        component.selectedEpisodes.set([makeEpisode(1)]);
        component.selectionCriteriaModel = { a: 1 };
        component.multiTextEntries = { t: ['x'] };
        component.multiDictEntries = { d: [{ OID: 5, Name: 'Five', Code: '' }] };
        component.allFacilitiesMap = { f: true };
        component.groupItems.set([groupItem({ multiTextEntries: { gt: ['y'] } })]);

        const snap = component.buildSnapshot();

        expect(snap.documentFunction).toBe('RE');
        expect(snap.recordSelection).toBeTrue();
        expect(snap.selectedEpisodes).toEqual([makeEpisode(1)]);
        expect(snap.selectedEpisodes?.[0]).not.toBe(component.selectedEpisodes()[0]);
        expect(snap.multiTextEntries).toEqual({ t: ['x'] });
        expect(snap.multiTextEntries?.['t']).not.toBe(component.multiTextEntries['t']);
        expect(snap.multiDictEntries?.['d'][0]).not.toBe(component.multiDictEntries['d'][0]);
        expect(snap.allFacilitiesMap).toEqual({ f: true });
        expect(snap.groupItems?.[0].reportOID).toBe(1);
        expect(snap.groupItems?.[0].multiTextEntries).toEqual({ gt: ['y'] });
      });
    });

    describe('buildPayload (group report)', () => {
      it('returns the group items, episodes, function and record selection', () => {
        fixture.componentRef.setInput('reportType', 'ReporTrack Group');
        component.groupItems.set([groupItem()]);
        component.groupSelectedEpisodes.set([makeEpisode(2)]);
        component.groupFunctionCode.set('RE');
        component.groupRecordSelection.set(true);

        const payload = component.buildPayload();

        expect(payload.parameters).toEqual([]);
        expect(payload.groupItems?.length).toBe(1);
        expect(payload.groupItems?.[0].reportOID).toBe(1);
        expect(payload.selectedEpisodes).toEqual([makeEpisode(2)]);
        expect(payload.documentFunction).toBe('RE');
        expect(payload.recordSelection).toBeTrue();
      });
    });

    describe('isValid (group report)', () => {
      beforeEach(() => fixture.componentRef.setInput('reportType', 'ReporTrack Group'));

      it('requires an episode when the group has a function and record selection is off', () => {
        component.groupHasFunction.set(true);
        expect(component.isValid()).toBeFalse();

        component.groupSelectedEpisodes.set([makeEpisode(1)]);
        expect(component.isValid()).toBeTrue();
      });

      it('passes with record selection and no episodes', () => {
        component.groupHasFunction.set(true);
        component.groupRecordSelection.set(true);
        expect(component.isValid()).toBeTrue();
      });
    });

    describe('isValid (required criteria)', () => {
      it('fails when a mandatory dictionary has no entries, and passes once one is added', () => {
        const field = { key: 'd1', type: 'cm-formly-dictionary', props: { mandatory: true } } as FormlyFieldConfig;
        component.showSelectionCriteria.set(true);
        component.selectionCriteriaFields.set([field]);
        expect(component.isValid()).toBeFalse();

        component.multiDictEntries = { d1: [{ OID: 1, Name: 'One', Code: '' }] };
        expect(component.isValid()).toBeTrue();
      });

      // Bug 1808574: an EqualTo/NotEqualTo facility holds its single pick on the control, not in multiDictEntries.
      it('passes when a mandatory single-value dictionary has a picked term, and fails once cleared', () => {
        const control = new FormControl<unknown>({ OID: 7, Name: 'Gladden Hospital', Code: '' });
        const field = {
          key: 'd1',
          type: 'cm-formly-dictionary',
          props: { mandatory: true },
          formControl: control,
        } as FormlyFieldConfig;
        component.showSelectionCriteria.set(true);
        component.selectionCriteriaFields.set([field]);
        expect(component.isValid()).toBeTrue();

        control.setValue({ OID: 0, Name: '', Code: '' });
        expect(component.isValid()).toBeFalse();
      });

      it('fails when a required single date is empty', () => {
        component.showSelectionCriteria.set(true);
        setPrivate('currentParameters', [{ OID: 9, DataType: 'Date', Operator: 'EqualTo' }]);
        expect(component.isValid()).toBeFalse();

        withControl('9', '01/01/2026');
        expect(component.isValid()).toBeTrue();
      });

      it('fails when either end of a Between date is empty', () => {
        component.showSelectionCriteria.set(true);
        setPrivate('currentParameters', [{ OID: 8, DataType: 'Date', Operator: 'Between' }]);
        withControl('8_start', '01/01/2026');
        expect(component.isValid()).toBeFalse();

        withControl('8_end', '01/31/2026');
        expect(component.isValid()).toBeTrue();
      });

      it('ignores criteria while they are hidden', () => {
        component.showSelectionCriteria.set(false);
        setPrivate('currentParameters', [{ OID: 9, DataType: 'Date', Operator: 'EqualTo' }]);
        expect(component.isValid()).toBeTrue();
      });
    });

    describe('visibility', () => {
      it('criteriaFieldsVisible follows showSelectionCriteria, the report type and record selection', () => {
        expect(component.criteriaFieldsVisible()).toBeFalse();

        component.showSelectionCriteria.set(true);
        expect(component.criteriaFieldsVisible()).toBeTrue();

        fixture.componentRef.setInput('reportType', 'ReporTrack Document');
        expect(component.criteriaFieldsVisible()).toBeTrue();

        fixture.componentRef.setInput('functionList', [{ key: 'RE', text: 'Risk' }]);
        expect(component.criteriaFieldsVisible()).toBeFalse();

        component.recordSelection.set(true);
        expect(component.criteriaFieldsVisible()).toBeTrue();
      });

      it('showFunctionAndEpisodeBlock only for a function-linked document without record selection', () => {
        expect(component.showFunctionAndEpisodeBlock()).toBeFalse();

        fixture.componentRef.setInput('reportType', 'ReporTrack Document');
        fixture.componentRef.setInput('functionList', [{ key: 'RE', text: 'Risk' }]);
        expect(component.showFunctionAndEpisodeBlock()).toBeTrue();

        component.recordSelection.set(true);
        expect(component.showFunctionAndEpisodeBlock()).toBeFalse();
      });

      it('groupCriteriaVisible when record selection is on or the group has no function', () => {
        expect(component.groupCriteriaVisible()).toBeTrue();

        component.groupHasFunction.set(true);
        expect(component.groupCriteriaVisible()).toBeFalse();

        component.groupRecordSelection.set(true);
        expect(component.groupCriteriaVisible()).toBeTrue();
      });
    });

    describe('record selection and group episodes', () => {
      it('onRecordSelectionChange sets the flag and emits validity', () => {
        const emitted: boolean[] = [];
        component.validityChanged.subscribe((v) => emitted.push(v));

        component.onRecordSelectionChange(true);

        expect(component.recordSelection()).toBeTrue();
        expect(emitted.length).toBe(1);
      });

      it('removeGroupEpisode removes the entry at the index', () => {
        component.groupSelectedEpisodes.set([makeEpisode(1), makeEpisode(2)]);
        component.removeGroupEpisode(0);
        expect(component.groupSelectedEpisodes()).toEqual([makeEpisode(2)]);
      });

      it('onGroupRecordSelectionChange sets the flag and refreshes the visible items', () => {
        component.groupItems.set([groupItem(), groupItem({ reportOID: 2, showSelectionCriteria: false })]);

        component.onGroupRecordSelectionChange(true);

        expect(component.groupRecordSelection()).toBeTrue();
        expect(component.visibleGroupItems().map((g) => g.reportOID)).toEqual([1]);
      });
    });

    describe('field type checks', () => {
      const typed = (fieldType: string) => ({ key: 'k', data: { fieldType } } as unknown as FormlyFieldConfig);

      it('recognises the data.fieldType flavours', () => {
        expect(component.isMultiTextField(typed('MultiText'))).toBeTrue();
        expect(component.isMultiDateField(typed('MultiDate'))).toBeTrue();
        expect(component.isMultiNumericField(typed('MultiNumeric'))).toBeTrue();
        expect(component.isNoInputField(typed('NoInput'))).toBeTrue();
        expect(component.isLookupField(typed('LookupField'))).toBeTrue();
        expect(component.isIndicatorField(typed('IndicatorFacilities'))).toBeTrue();
        expect(component.isMultiTextField(typed('Other'))).toBeFalse();
        expect(component.isLookupField({ key: 'k' })).toBeFalse();
      });

      it('recognises dictionary, date and date-range fields by type', () => {
        expect(component.isDictionaryField({ type: 'cm-formly-dictionary' })).toBeTrue();
        expect(component.isDictionaryField({ type: 'input' })).toBeFalse();
        expect(component.isDateField({ type: 'cm-formly-date' })).toBeTrue();
        expect(component.isDateField({ type: 'input' })).toBeFalse();
        expect(component.isDateRangeField({ fieldGroup: [{ type: 'cm-formly-date' }] })).toBeTrue();
        expect(component.isDateRangeField({ fieldGroup: [{ type: 'input' }] })).toBeFalse();
        expect(component.isDateRangeField({})).toBeFalse();
      });
    });

    describe('multi-value entries', () => {
      it('addMultiTextEntry trims, skips blanks and duplicates, and clears the input', () => {
        withControl('t', '  abc  ');
        component.addMultiTextEntry('t');
        expect(component.multiTextEntries['t']).toEqual(['abc']);
        expect(component.criteriaForm.get('t')?.value).toBe('');
        expect(component.selectionCriteriaModel['t']).toEqual(['abc']);

        ctrl('t').setValue('abc');
        component.addMultiTextEntry('t');
        ctrl('t').setValue('   ');
        component.addMultiTextEntry('t');
        expect(component.multiTextEntries['t']).toEqual(['abc']);

        component.removeMultiTextEntry('t', 0);
        expect(component.multiTextEntries['t']).toEqual([]);
        expect(component.selectionCriteriaModel['t']).toEqual([]);
      });

      it('addMultiDateEntry stores strings and Dates, skipping duplicates', () => {
        withControl('d', '01/01/2026');
        component.addMultiDateEntry('d');
        expect(component.multiTextEntries['d']).toEqual(['01/01/2026']);
        expect(component.criteriaForm.get('d')?.value).toBeNull();

        const date = new Date(Date.UTC(2026, 0, 2));
        ctrl('d').setValue(date);
        component.addMultiDateEntry('d');
        ctrl('d').setValue('01/01/2026');
        component.addMultiDateEntry('d');
        expect(component.multiTextEntries['d']).toEqual(['01/01/2026', date.toISOString()]);

        ctrl('d').setValue(null);
        component.addMultiDateEntry('d');
        expect(component.multiTextEntries['d'].length).toBe(2);

        component.removeMultiDateEntry('d', 1);
        expect(component.multiTextEntries['d']).toEqual(['01/01/2026']);
      });

      it('addMultiDateEntry rejects an invalid date and shows the error until the value changes', () => {
        withControl('d', '10/01/1700');
        component.addMultiDateEntry('d');
        expect(component.multiTextEntries['d']).toBeUndefined();
        expect(component.criteriaForm.get('d')?.value).toBe('10/01/1700');
        expect(component.dateEntryError('d')).toBe('Invalid date');

        ctrl('d').setValue('02/30/2021');
        expect(component.dateEntryError('d')).toBe('');
        component.addMultiDateEntry('d');
        expect(component.dateEntryError('d')).toBe('Invalid date');

        // AB#1804925: yearTooLow/yearTooHigh-specific messages were removed from dateEntryError() —
        // a year too high now falls through to the same generic "Invalid date".
        ctrl('d').setValue('01/01/2700');
        component.addMultiDateEntry('d');
        expect(component.dateEntryError('d')).toBe('Invalid date');

        ctrl('d').setValue('01/01/2026');
        component.addMultiDateEntry('d');
        expect(component.multiTextEntries['d']).toEqual(['01/01/2026']);
        expect(component.dateEntryError('d')).toBe('');
      });

      it('dateEntryError is empty for an unknown or untouched control', () => {
        expect(component.dateEntryError('missing')).toBe('');
        withControl('d', '10/01/1700');
        expect(component.dateEntryError('d')).toBe('');
      });

      it('addMultiNumericEntry keeps zero, skips empty values and duplicates', () => {
        withControl('n', 0);
        component.addMultiNumericEntry('n');
        expect(component.multiTextEntries['n']).toEqual(['0']);

        ctrl('n').setValue('');
        component.addMultiNumericEntry('n');
        ctrl('n').setValue(0);
        component.addMultiNumericEntry('n');
        ctrl('n').setValue(12);
        component.addMultiNumericEntry('n');
        expect(component.multiTextEntries['n']).toEqual(['0', '12']);

        component.removeMultiNumericEntry('n', 0);
        expect(component.multiTextEntries['n']).toEqual(['12']);
      });

      it('addDictEntryFromField adds a picked term once and resets the control', () => {
        const control = new FormControl<unknown>({ OID: 3, Name: 'Three', Code: '' });
        const field = { key: 'dict', formControl: control } as unknown as FormlyFieldConfig;

        component.addDictEntryFromField(field);
        control.setValue({ OID: 3, Name: 'Three', Code: '' });
        component.addDictEntryFromField(field);
        control.setValue({ OID: 0, Name: '', Code: '' });
        component.addDictEntryFromField(field);

        expect(component.multiDictEntries['dict']).toEqual([{ OID: 3, Name: 'Three', Code: '' }]);
        expect(component.selectionCriteriaModel['dict']).toEqual([{ OID: 3, Name: 'Three', Code: '' }]);

        component.removeDictEntry('dict', 0);
        expect(component.multiDictEntries['dict']).toEqual([]);
      });
    });

    describe('group-item multi-value entries', () => {
      beforeEach(() => component.groupItems.set([groupItem(), groupItem({ reportOID: 2 })]));

      const item = (oid = 1) => component.groupItems().find((g) => g.reportOID === oid) as GroupItem;

      it('adds and removes text entries on the matching item only', () => {
        withControl('group_1_t', ' a ');
        component.addGroupItemMultiTextEntry(item(), 't');
        withControl('group_1_t2', '');
        component.addGroupItemMultiTextEntry(item(), 't2');
        ctrl('group_1_t').setValue('a');
        component.addGroupItemMultiTextEntry(item(), 't');

        expect(item().multiTextEntries['t']).toEqual(['a']);
        expect(item().selectionCriteriaModel['t']).toEqual(['a']);
        expect(item(2).multiTextEntries['t']).toBeUndefined();

        component.removeGroupItemMultiTextEntry(item(), 't', 0);
        expect(item().multiTextEntries['t']).toEqual([]);
      });

      it('adds and removes date entries', () => {
        withControl('group_1_d', '02/01/2026');
        component.addGroupItemMultiDateEntry(item(), 'd');
        ctrl('group_1_d').setValue('02/01/2026');
        component.addGroupItemMultiDateEntry(item(), 'd');
        const date = new Date(Date.UTC(2026, 1, 2));
        ctrl('group_1_d').setValue(date);
        component.addGroupItemMultiDateEntry(item(), 'd');
        ctrl('group_1_d').setValue(null);
        component.addGroupItemMultiDateEntry(item(), 'd');

        expect(item().multiTextEntries['d']).toEqual(['02/01/2026', date.toISOString()]);

        component.removeGroupItemMultiDateEntry(item(), 'd', 0);
        expect(item().multiTextEntries['d']).toEqual([date.toISOString()]);
      });

      it('rejects an invalid group date entry', () => {
        withControl('group_1_d', '10/01/1700');
        component.addGroupItemMultiDateEntry(item(), 'd');

        expect(item().multiTextEntries['d']).toBeUndefined();
        expect(component.dateEntryError('group_1_d')).toBe('Invalid date');
      });

      it('adds and removes numeric entries', () => {
        withControl('group_1_n', 5);
        component.addGroupItemMultiNumericEntry(item(), 'n');
        ctrl('group_1_n').setValue(5);
        component.addGroupItemMultiNumericEntry(item(), 'n');
        ctrl('group_1_n').setValue('');
        component.addGroupItemMultiNumericEntry(item(), 'n');

        expect(item().multiTextEntries['n']).toEqual(['5']);

        component.removeGroupItemMultiNumericEntry(item(), 'n', 0);
        expect(item().multiTextEntries['n']).toEqual([]);
      });

      it('adds a dictionary term once and removes it', () => {
        const control = new FormControl<unknown>({ OID: 4, Name: 'Four', Code: '' });
        const field = { key: 'gd', formControl: control } as unknown as FormlyFieldConfig;

        component.addGroupItemDictEntry(item(), field);
        control.setValue({ OID: 4, Name: 'Four', Code: '' });
        component.addGroupItemDictEntry(item(), field);
        control.setValue(null);
        component.addGroupItemDictEntry(item(), field);

        expect(item().multiDictEntries['gd']).toEqual([{ OID: 4, Name: 'Four', Code: '' }]);
        expect(control.value).toBeNull();

        component.removeGroupItemDictEntry(item(), 'gd', 0);
        expect(item().multiDictEntries['gd']).toEqual([]);
      });

      it('ignores a dictionary term for an item that is not in the list', () => {
        const control = new FormControl<unknown>({ OID: 4, Name: 'Four', Code: '' });
        component.addGroupItemDictEntry(groupItem({ reportOID: 99 }), {
          key: 'gd',
          formControl: control,
        } as unknown as FormlyFieldConfig);
        expect(component.groupItems().every((g) => !g.multiDictEntries['gd'])).toBeTrue();
      });
    });

    describe('lookup fields', () => {
      it('getLookupDisplayValue reads displayName, else the value as text', () => {
        component.selectionCriteriaModel = { a: { displayName: 'Smith' }, b: 42, c: null };
        expect(component.getLookupDisplayValue('a')).toBe('Smith');
        expect(component.getLookupDisplayValue('b')).toBe('42');
        expect(component.getLookupDisplayValue('c')).toBe('');
      });

      it('getGroupItemLookupDisplayValue reads displayName only', () => {
        const g = groupItem({ selectionCriteriaModel: { a: { displayName: 'Jones' }, b: 'raw' } });
        expect(component.getGroupItemLookupDisplayValue(g, 'a')).toBe('Jones');
        expect(component.getGroupItemLookupDisplayValue(g, 'b')).toBe('');
        expect(component.getGroupItemLookupDisplayValue(g, 'missing')).toBe('');
      });

      it('clearLookupField clears the model and the control', () => {
        withControl('lk', { OID: 1 });
        component.selectionCriteriaModel = { lk: { displayName: 'X' } };

        component.clearLookupField('lk');

        expect(component.selectionCriteriaModel['lk']).toBeNull();
        expect(component.criteriaForm.get('lk')?.value).toBeNull();
      });

      it('openSelectionCriteriaLookup ignores fields that are not Patient or Encounter lookups', () => {
        component.openSelectionCriteriaLookup({
          key: 'lk',
          data: { lookupType: 'Other' },
        } as unknown as FormlyFieldConfig);
        component.openSelectionCriteriaLookup({ key: 'lk' } as FormlyFieldConfig);
        expect(mockModalService.show).not.toHaveBeenCalled();
      });

      it('openSelectionCriteriaLookup stores the chosen patient on the field', () => {
        withControl('lk', null);

        component.openSelectionCriteriaLookup({
          key: 'lk',
          data: { lookupType: 'Patient' },
        } as unknown as FormlyFieldConfig);
        mockPatientService.patientLookupDetails.next({ OID: 7, Name: 'Doe, Jane' });

        expect(mockModalService.show.calls.mostRecent().args[1].initialState.cmFunction.LookupOptions.FormLevel).toBe(
          'Patient'
        );
        expect(component.selectionCriteriaModel['lk']).toEqual({ id: 7, displayName: 'Doe, Jane', encounterOID: 0 });
        expect(component.criteriaForm.get('lk')?.value).toEqual({ OID: 7, Name: 'Doe, Jane', Code: '' });
      });

      it('openSelectionCriteriaLookup keeps the encounter for an Encounter lookup', () => {
        withControl('enc', null);

        component.openSelectionCriteriaLookup({
          key: 'enc',
          data: { lookupType: 'Encounter' },
        } as unknown as FormlyFieldConfig);
        mockPatientService.patientLookupDetails.next({ OID: 7, Name: 'Doe, Jane', SelectedEncounter: { OID: 70 } });

        expect(component.selectionCriteriaModel['enc']).toEqual({ id: 7, displayName: 'Doe, Jane', encounterOID: 70 });
      });

      it('openSelectionCriteriaLookup does not open a second lookup while one is active', () => {
        component.openSelectionCriteriaLookup({
          key: 'lk',
          data: { lookupType: 'Patient' },
        } as unknown as FormlyFieldConfig);
        mockModalService.show.calls.reset();

        component.openSelectionCriteriaLookup({
          key: 'lk2',
          data: { lookupType: 'Patient' },
        } as unknown as FormlyFieldConfig);

        expect(mockModalService.show).not.toHaveBeenCalled();
      });
    });

    describe('dictionary and indicator helpers', () => {
      it('isDictFieldEmpty is false for non-mandatory fields and checks the given entries', () => {
        expect(component.isDictFieldEmpty({ key: 'd' })).toBeFalse();

        const mandatory = { key: 'd', props: { mandatory: true } } as FormlyFieldConfig;
        expect(component.isDictFieldEmpty(mandatory)).toBeTrue();
        expect(component.isDictFieldEmpty(mandatory, { d: [{ OID: 1, Name: 'One', Code: '' }] })).toBeFalse();
        expect(component.isDictFieldEmpty(mandatory, { d: [] })).toBeTrue();
      });

      it('isDictFieldEmpty treats a single picked term on the control as filled (Bug 1808574)', () => {
        const control = new FormControl<unknown>({ OID: 7, Name: 'Gladden Hospital', Code: '' });
        const single = { key: 'd', props: { mandatory: true }, formControl: control } as FormlyFieldConfig;
        expect(component.isDictFieldEmpty(single)).toBeFalse();

        control.setValue(null);
        expect(component.isDictFieldEmpty(single)).toBeTrue();
        control.setValue({ OID: 0, Name: '', Code: '' });
        expect(component.isDictFieldEmpty(single)).toBeTrue();
      });

      it('isDictFieldEmpty ignores a stale control term on an InList/NotInList (multiple) field', () => {
        const control = new FormControl<unknown>({ OID: 7, Name: 'Gladden Hospital', Code: '' });
        const multi = { key: 'd', props: { mandatory: true, multiple: true }, formControl: control } as FormlyFieldConfig;
        expect(component.isDictFieldEmpty(multi)).toBeTrue();

        component.multiDictEntries = { d: [{ OID: 7, Name: 'Gladden Hospital', Code: '' }] };
        expect(component.isDictFieldEmpty(multi)).toBeFalse();
      });

      it('isDictFieldEmpty keeps the entries-only check when a group item passes its entries', () => {
        const control = new FormControl<unknown>({ OID: 7, Name: 'Gladden Hospital', Code: '' });
        const single = { key: 'd', props: { mandatory: true }, formControl: control } as FormlyFieldConfig;
        expect(component.isDictFieldEmpty(single, {})).toBeTrue();
      });

      it('getIndicatorName prefers data.indicatorName, else the label', () => {
        expect(component.getIndicatorName({ data: { indicatorName: 'Falls' } } as unknown as FormlyFieldConfig)).toBe(
          'Falls'
        );
        expect(component.getIndicatorName({ props: { label: 'Label' } })).toBe('Label');
        expect(component.getIndicatorName({})).toBe('');
      });

      it('indicatorRangeError reports each month problem', () => {
        const field = { key: 'ind', data: { rangeConfig: { key: 'ind_range' } } } as unknown as FormlyFieldConfig;

        expect(component.indicatorRangeError({ key: 'x' })).toBe('');
        expect(component.indicatorRangeError(field, {})).toBe('Start month is required');
        expect(component.indicatorRangeError(field, { ind_start: '01/2026' })).toBe('End month is required');
        expect(component.indicatorRangeError(field, { ind_start: 'abc', ind_end: '01/2026' })).toBe('Invalid date');
        expect(component.indicatorRangeError(field, { ind_start: '03/2026', ind_end: '01/2026' })).toBe(
          'End month cannot be earlier than Start month.'
        );
        expect(component.indicatorRangeError(field, { ind_start: '01/2026', ind_end: '03/2026' })).toBe('');
      });

      it('indicatorRangeError rejects months outside 1800-2699, as the design-time indicator criterion', () => {
        const field = { key: 'ind', data: { rangeConfig: { key: 'ind_range' } } } as unknown as FormlyFieldConfig;

        expect(component.indicatorRangeError(field, { ind_start: '01/1700', ind_end: '01/2026' })).toBe('Invalid date');
        expect(component.indicatorRangeError(field, { ind_start: '01/2026', ind_end: '01/2800' })).toBe('Invalid date');
        expect(component.indicatorRangeError(field, { ind_start: '01/1800', ind_end: '12/2699' })).toBe('');
      });

      it('indicatorRangeError reads the form, then the model, without an explicit model', () => {
        const field = { key: 'ind', data: { rangeConfig: { key: 'ind_range' } } } as unknown as FormlyFieldConfig;
        withControl('ind_start', '01/2026');
        component.selectionCriteriaModel = { ind_end: '02/2026' };
        expect(component.indicatorRangeError(field)).toBe('');
      });

      it('indicatorFacilityError passes with All facilities or a picked facility', () => {
        const field = { key: 'ind' } as FormlyFieldConfig;
        expect(component.indicatorFacilityError(field)).toBe(
          'You must select at least one Facility or All Facilities to continue.'
        );
        expect(component.indicatorFacilityError(field, { ind: true })).toBe('');
        expect(component.indicatorFacilityError(field, {}, { ind: [{ OID: 1, Name: 'F', Code: '' }] })).toBe('');
      });

      it('toggleAllFacilities unchecked keeps the picked facilities', () => {
        component.multiDictEntries = { ind: [{ OID: 1, Name: 'F', Code: '' }] };
        const field = { key: 'ind', props: { disabled: true } } as FormlyFieldConfig;

        component.toggleAllFacilities('ind', false, field);

        expect(component.allFacilitiesMap['ind']).toBeFalse();
        expect(field.props?.disabled).toBeFalse();
        expect(component.multiDictEntries['ind'].length).toBe(1);
      });
    });

    describe('date helpers', () => {
      it('getDateFieldLabel strips the operator suffix from a date or date-range label', () => {
        expect(component.getDateFieldLabel({ type: 'cm-formly-date', props: { label: 'Admit Date is Between' } })).toBe(
          'Admit Date'
        );
        expect(
          component.getDateFieldLabel({ fieldGroup: [{ template: '<span>Discharge Date is GreaterThan</span>' }] })
        ).toBe('Discharge Date');
        expect(component.getDateFieldLabel({ fieldGroup: [{ type: 'input' }] })).toBe('');
        expect(component.getDateFieldLabel({ type: 'input' })).toBe('');
      });

      it('isDateFieldEmpty checks a single date from the form, else the model', () => {
        const field = { key: 'dt', type: 'cm-formly-date' } as FormlyFieldConfig;
        expect(component.isDateFieldEmpty(field)).toBeTrue();

        withControl('dt', '01/01/2026');
        expect(component.isDateFieldEmpty(field)).toBeFalse();
        expect(component.isDateFieldEmpty(field, { dt: '' })).toBeTrue();
      });

      it('isDateFieldEmpty is true when either date of a range is empty', () => {
        const field = {
          fieldGroup: [
            { key: 'r_start', type: 'cm-formly-date' },
            { key: 'r_end', type: 'cm-formly-date' },
          ],
        } as FormlyFieldConfig;
        expect(component.isDateFieldEmpty(field, { r_start: '01/01/2026' })).toBeTrue();
        expect(component.isDateFieldEmpty(field, { r_start: '01/01/2026', r_end: '01/31/2026' })).toBeFalse();
        expect(component.isDateFieldEmpty({ type: 'input' })).toBeFalse();
      });

      // AB#1804925: hasDateSyntaxError/dateSyntaxMessage no longer special-case a year < 1800 — both
      // just report the plain `dateSyntax` failure (border + generic "Invalid date" text), same as any
      // other malformed date.
      it('hasDateSyntaxError/dateSyntaxMessage are false/empty with no value', () => {
        const field = { key: 'dt', type: 'cm-formly-date' } as FormlyFieldConfig;
        expect(component.hasDateSyntaxError(field)).toBeFalse();
        expect(component.dateSyntaxMessage(field)).toBe('');
      });

      it('hasDateSyntaxError/dateSyntaxMessage report a year < 1800 as the plain dateSyntax failure', () => {
        const field = { key: 'dt', type: 'cm-formly-date' } as FormlyFieldConfig;
        withControl('dt', '10/01/1700');
        expect(component.hasDateSyntaxError(field)).toBeTrue();
        expect(component.dateSyntaxMessage(field)).toBe('Invalid date');
      });

      it('hasDateSyntaxError/dateSyntaxMessage are false/empty for a valid date', () => {
        const field = { key: 'dt', type: 'cm-formly-date' } as FormlyFieldConfig;
        withControl('dt', '01/01/2026');
        expect(component.hasDateSyntaxError(field)).toBeFalse();
        expect(component.dateSyntaxMessage(field)).toBe('');
      });

      it('hasDateSyntaxError/dateSyntaxMessage read the model when there is no live form control', () => {
        const field = { key: 'dt2', type: 'cm-formly-date' } as FormlyFieldConfig;
        expect(component.hasDateSyntaxError(field, { dt2: '10/01/1700' })).toBeTrue();
        expect(component.dateSyntaxMessage(field, { dt2: '10/01/1700' })).toBe('Invalid date');
      });

      // AB#1804925: the private indicatorMonthSyntax validator no longer distinguishes yearTooHigh
      // from yearTooLow — it reports only the generic `dateSyntax` key for any month-syntax failure.
      it('indicatorMonthSyntax reports a bare dateSyntax error for any invalid month, including out-of-range years', () => {
        const indicatorMonthSyntax = (component as unknown as { indicatorMonthSyntax: ValidatorFn }).indicatorMonthSyntax;
        expect(indicatorMonthSyntax(new FormControl('01/1700'))).toEqual({ dateSyntax: true });
        expect(indicatorMonthSyntax(new FormControl('01/2800'))).toEqual({ dateSyntax: true });
        expect(indicatorMonthSyntax(new FormControl('13/2026'))).toEqual({ dateSyntax: true });
        expect(indicatorMonthSyntax(new FormControl('01/2026'))).toBeNull();
      });
    });
  });

  describe('parameter loading and payload', () => {
    type GroupItem = ReturnType<ReportSelectionCriteriaComponent['groupItems']>[number];

    // Private loaders are called directly: no detectChanges, so formly never renders the fake field types.
    const call = (name: string, ...args: unknown[]): unknown =>
      (component as unknown as Record<string, (...a: unknown[]) => unknown>)[name](...args);

    const setPrivate = (name: string, value: unknown): void => {
      (component as unknown as Record<string, unknown>)[name] = value;
    };

    const ctrl = (key: string): FormControl<unknown> =>
      component.criteriaForm.get(key) as unknown as FormControl<unknown>;

    const param = (overrides: Partial<ReporTrackReportParameter>): ReporTrackReportParameter =>
      ({ OID: 1, DisplayName: 'P1', PromptForValues: true, ...overrides } as ReporTrackReportParameter);

    const item = (oid = 1): GroupItem => component.groupItems().find((g) => g.reportOID === oid) as GroupItem;

    describe('loadFromParameters', () => {
      it('processes only the prompted parameters and keeps the valued fixed ones as predefined', () => {
        const prompted = param({ OID: 1 });
        const fixed = param({ OID: 2, PromptForValues: false, PredicateValues: [{ OID: 0, Name: 'x' }] });
        const blank = param({ OID: 3, PromptForValues: false, PredicateValues: [] });
        mockParamProcessor.processParameters.and.returnValue(
          of([{ key: '1', type: 'input', props: { required: true } }] as FormlyFieldConfig[])
        );

        call('loadFromParameters', [prompted, fixed, blank]);

        expect(mockParamProcessor.processParameters).toHaveBeenCalledWith([prompted]);
        expect(component.showSelectionCriteria()).toBeTrue();
        expect(component.selectionCriteriaFields().length).toBe(1);
        expect(component.criteriaForm.get('1')?.hasError('required')).toBeTrue();
        expect(component.buildPayload().predefined).toEqual([fixed]);
      });

      it('skips processing when nothing is prompted', () => {
        mockParamProcessor.processParameters.calls.reset();

        call('loadFromParameters', [param({ PromptForValues: false, PredicateValues: [{ OID: 0, Name: 'x' }] })]);

        expect(mockParamProcessor.processParameters).not.toHaveBeenCalled();
        expect(component.showSelectionCriteria()).toBeFalse();
        expect(component.buildPayload().predefined.length).toBe(1);
      });

      it('clears everything for an empty parameter list', () => {
        component.showSelectionCriteria.set(true);
        component.multiTextEntries = { a: ['x'] };

        call('loadFromParameters', []);

        expect(component.showSelectionCriteria()).toBeFalse();
        expect(component.multiTextEntries).toEqual({});
      });

      it('adds controls for field-group children and indicator ranges', () => {
        mockParamProcessor.processParameters.and.returnValue(
          of([
            { fieldGroup: [{ key: '5_start' }, { key: '5_end' }] },
            { key: '6', data: { rangeConfig: { fieldGroup: [{ key: '6_start' }, { key: '6_end' }] } } },
          ] as unknown as FormlyFieldConfig[])
        );

        call('loadFromParameters', [param({ OID: 5 }), param({ OID: 6 })]);

        ['5_start', '5_end', '6', '6_start', '6_end'].forEach((key) =>
          expect(component.criteriaForm.contains(key)).withContext(key).toBeTrue()
        );
      });

      it('adds a picked term from a multiple dictionary through its onInit hook', () => {
        const dictField = { key: '1', type: 'cm-formly-dictionary', props: { multiple: true } } as FormlyFieldConfig;
        mockParamProcessor.processParameters.and.returnValue(of([dictField]));

        call('loadFromParameters', [param({ OID: 1 })]);
        const control = new FormControl<unknown>(null);
        const live = { key: '1', formControl: control } as unknown as FormlyFieldConfig;
        dictField.hooks?.onInit?.(live);
        control.setValue({ OID: 4, Name: 'Four', Code: '' });

        expect(component.multiDictEntries['1']).toEqual([{ OID: 4, Name: 'Four', Code: '' }]);
      });

      it('restores the snapshot model and All facilities onto the loaded controls', () => {
        fixture.componentRef.setInput('initialSnapshot', {
          selectionCriteriaModel: { '1': 'restored' },
          allFacilitiesMap: { '1': true },
        } as SelectionCriteriaSnapshot);
        const indicator = {
          key: '1',
          props: {},
          data: { fieldType: 'IndicatorFacilities' },
        } as unknown as FormlyFieldConfig;
        mockParamProcessor.processParameters.and.returnValue(of([indicator]));

        call('loadFromParameters', [param({ OID: 1 })]);

        expect(ctrl('1').value).toBe('restored');
        expect(component.allFacilitiesMap).toEqual({ '1': true });
        expect(indicator.props?.disabled).toBeTrue();
      });

      it('clears the criteria when processing fails', () => {
        spyOn(console, 'error');
        mockParamProcessor.processParameters.and.returnValue(throwError(() => new Error('boom')));

        call('loadFromParameters', [param({ OID: 1 })]);

        expect(console.error).toHaveBeenCalled();
        expect(component.showSelectionCriteria()).toBeFalse();
      });
    });

    describe('date validators (tab-out syntax check)', () => {
      const live = (field: FormlyFieldConfig, value: unknown): FormControl<unknown> => {
        const control = new FormControl<unknown>(value);
        field.hooks?.onInit?.({ ...field, formControl: control } as FormlyFieldConfig);
        return control;
      };

      const dateGroup = (): FormlyFieldConfig[] =>
        [
          { key: '7', type: 'cm-formly-date' },
          { fieldGroup: [{ key: '8_start', type: 'cm-formly-date' }, { key: '8_end', type: 'cm-formly-date' }] },
          { key: '9', type: 'cm-formly-date', data: { isMoment: true } },
          { key: '10', type: 'input' },
        ] as unknown as FormlyFieldConfig[];

      it('attaches the date syntax validator to date fields (Moment included), including range children', () => {
        const fields = dateGroup();
        mockParamProcessor.processParameters.and.returnValue(of(fields));

        call('loadFromParameters', [param({ OID: 7 })]);

        expect(live(fields[0], '##').hasError('dateSyntax')).toBeTrue();
        expect(live(fields[0], '01/15/2026').valid).toBeTrue();
        expect(live(fields[0], '').valid).toBeTrue();
        expect(live(fields[1].fieldGroup![0], '##').hasError('dateSyntax')).toBeTrue();
        expect(live(fields[1].fieldGroup![1], '##').hasError('dateSyntax')).toBeTrue();
        expect(live(fields[2], '10/01/1700').hasError('dateSyntax')).toBeTrue();
        expect(live(fields[2], '').valid).toBeTrue();
        expect(fields[3].hooks?.onInit).toBeUndefined();
      });

      it('declares the validator on the field config once, so formly re-installs it on every control registration', () => {
        const field = { key: '7', type: 'cm-formly-date' } as FormlyFieldConfig;
        mockParamProcessor.processParameters.and.returnValue(of([field]));

        call('loadFromParameters', [param({ OID: 7 })]);
        call('attachDateValidators', [[field]]);

        const validation = field.validators?.validation as ((c: FormControl) => unknown)[];
        expect(validation.length).toBe(1);
        expect(validation[0](new FormControl('01/01/1700'))).toEqual({ dateSyntax: true });
        expect(validation[0](new FormControl('01/15/2026'))).toBeNull();
      });

      it('does not stack the validator when onInit runs again on the same control', () => {
        const field = { key: '7', type: 'cm-formly-date' } as FormlyFieldConfig;
        mockParamProcessor.processParameters.and.returnValue(of([field]));
        call('loadFromParameters', [param({ OID: 7 })]);
        const control = new FormControl<unknown>('');
        const addValidators = spyOn(control, 'addValidators').and.callThrough();

        field.hooks?.onInit?.({ ...field, formControl: control } as FormlyFieldConfig);
        field.hooks?.onInit?.({ ...field, formControl: control } as FormlyFieldConfig);

        expect(addValidators).toHaveBeenCalledTimes(1);
      });

      it('isValid (Crystal questions) fails while a date field holds an invalid value', () => {
        const control = new FormControl<unknown>('##');
        control.setErrors({ dateSyntax: true });
        // Swap the input signal so the questions effect does not reload the fields.
        (component as unknown as { questions: () => unknown[] }).questions = () => [{ Question: 'Date' }];
        component.selectionCriteriaFields.set([{ key: 'q1', type: 'cm-formly-date', formControl: control } as FormlyFieldConfig]);
        component.selectionCriteriaModel = { q1: '##' };
        expect(component.isValid()).toBeFalse();

        control.setValue('01/15/2026');
        control.setErrors(null);
        component.selectionCriteriaModel = { q1: '01/15/2026' };
        expect(component.isValid()).toBeTrue();
      });

      it('keeps an onInit hook the field already had', () => {
        const existing = jasmine.createSpy('onInit');
        const field = { key: '7', type: 'cm-formly-date', hooks: { onInit: existing } } as unknown as FormlyFieldConfig;
        mockParamProcessor.processParameters.and.returnValue(of([field]));

        call('loadFromParameters', [param({ OID: 7 })]);
        live(field, '01/15/2026');

        expect(existing).toHaveBeenCalledTimes(1);
      });

      it('re-emits validity when a date value changes', () => {
        const field = { key: '7', type: 'cm-formly-date' } as FormlyFieldConfig;
        mockParamProcessor.processParameters.and.returnValue(of([field]));
        call('loadFromParameters', [param({ OID: 7 })]);
        const control = live(field, '');
        const emitted: boolean[] = [];
        component.validityChanged.subscribe((v: boolean) => emitted.push(v));

        control.setValue('##');

        expect(emitted.length).toBeGreaterThan(0);
      });

      it('attaches the validator to group-report date fields too', () => {
        const fields = dateGroup();
        mockParamProcessor.processParameters.and.returnValue(of(fields));

        call('loadGroupDefinitions', [{ reportOID: 1, reportName: 'One', parameters: [param({ OID: 7 })] }]);

        expect(live(fields[0], '##').hasError('dateSyntax')).toBeTrue();
        expect(live(fields[2], '##').hasError('dateSyntax')).toBeTrue();
      });

      it('isValid fails while a shown date field holds an invalid value, and passes once it is blank', () => {
        const control = new FormControl<unknown>('##');
        control.setErrors({ dateSyntax: true });
        component.showSelectionCriteria.set(true);
        component.selectionCriteriaFields.set([{ key: '7', type: 'cm-formly-date', formControl: control } as FormlyFieldConfig]);
        expect(component.isValid()).toBeFalse();

        control.setValue('');
        control.setErrors(null);
        expect(component.isValid()).toBeTrue();
      });

      // The validator's low-year branch never lands on the live control, so this value looks valid
      // to the control while still being wrong — isValid must not let Schedule settings through.
      it('isValid fails for a low-year date even though its live control reports valid', () => {
        const control = new FormControl<unknown>('11/16/1100');
        component.showSelectionCriteria.set(true);
        component.selectionCriteriaFields.set([{ key: '7', type: 'cm-formly-date', formControl: control } as FormlyFieldConfig]);
        expect(control.valid).toBeTrue();
        expect(component.isValid()).toBeFalse();

        control.setValue('11/16/2026');
        expect(component.isValid()).toBeTrue();
      });

      it('isValid fails while a Moment date holds an invalid value, and passes once it is blank (Moment stays optional)', () => {
        const control = new FormControl<unknown>('10/01/1700');
        control.setErrors({ dateSyntax: true });
        component.showSelectionCriteria.set(true);
        component.selectionCriteriaFields.set([
          { key: '9', type: 'cm-formly-date', data: { isMoment: true }, formControl: control } as unknown as FormlyFieldConfig,
        ]);
        expect(component.isValid()).toBeFalse();

        control.setValue('');
        control.setErrors(null);
        expect(component.isValid()).toBeTrue();
      });

      it('isValid (group) fails while a group item date field holds an invalid value', () => {
        const control = new FormControl<unknown>('##');
        control.setErrors({ dateSyntax: true });
        fixture.componentRef.setInput('reportType', 'ReporTrack Group');
        component.groupItems.set([
          {
            reportOID: 1,
            reportName: 'R1',
            currentParameters: [],
            predefinedSelectionCriteria: [],
            selectionCriteriaFields: [{ key: '7', type: 'cm-formly-date', formControl: control } as FormlyFieldConfig],
            // Group dates are required (isDateFieldEmpty reads the model), so the model must hold a value.
            selectionCriteriaModel: { '7': '##' },
            multiTextEntries: {},
            multiDictEntries: {},
            allFacilitiesMap: {},
            resolvedDictionaryKeys: new Set<string>(),
            showSelectionCriteria: true,
          },
        ]);
        expect(component.isValid()).toBeFalse();

        control.setValue('01/15/2026');
        control.setErrors(null);
        expect(component.isValid()).toBeTrue();
      });
    });

    describe('loadGroupDefinitions', () => {
      const defs = [
        { reportOID: 1, reportName: 'One', functionCode: 'RE', parameters: [param({ OID: 11 })] },
        {
          reportOID: 2,
          reportName: 'Two',
          parameters: [param({ OID: 21, PromptForValues: false, PredicateValues: [{ OID: 0, Name: 'v' }] })],
        },
      ];

      it('builds a runtime per report, takes the first function and processes prompted items only', () => {
        mockParamProcessor.processParameters.and.returnValue(of([{ key: '11', type: 'input' }] as FormlyFieldConfig[]));

        call('loadGroupDefinitions', defs);

        expect(component.groupFunctionCode()).toBe('RE');
        expect(component.groupHasFunction()).toBeTrue();
        expect(component.groupItems().length).toBe(2);
        expect(mockParamProcessor.processParameters).toHaveBeenCalledTimes(1);
        expect(item(1).showSelectionCriteria).toBeTrue();
        expect(item(2).showSelectionCriteria).toBeFalse();
        expect(item(2).predefinedSelectionCriteria.length).toBe(1);
        expect(component.criteriaForm.contains('group_1_11')).toBeTrue();
        expect(component.visibleGroupItems().map((g) => g.reportOID)).toEqual([1]);
      });

      it('has no function when the first report has none', () => {
        call('loadGroupDefinitions', [{ reportOID: 3, reportName: 'Three', parameters: [] }]);

        expect(component.groupFunctionCode()).toBe('');
        expect(component.groupHasFunction()).toBeFalse();
      });

      it('applies the matching group item snapshot to the item and its controls', () => {
        fixture.componentRef.setInput('initialSnapshot', {
          groupItems: [
            {
              reportOID: 1,
              selectionCriteriaModel: { '11': 'snap' },
              multiTextEntries: { '11': ['a'] },
              multiDictEntries: { '11': [{ OID: 1, Name: 'D', Code: '' }] },
              allFacilitiesMap: { '11': true },
            },
          ],
        } as SelectionCriteriaSnapshot);
        mockParamProcessor.processParameters.and.returnValue(of([{ key: '11', type: 'input' }] as FormlyFieldConfig[]));

        call('loadGroupDefinitions', defs);

        expect(item(1).selectionCriteriaModel).toEqual({ '11': 'snap' });
        expect(item(1).multiTextEntries).toEqual({ '11': ['a'] });
        expect(item(1).multiDictEntries['11'].length).toBe(1);
        expect(item(1).allFacilitiesMap).toEqual({ '11': true });
        expect(ctrl('group_1_11').value).toBe('snap');
      });

      it('adds a picked term to the group item through the multiple dictionary hook', () => {
        const dictField = { key: '11', type: 'cm-formly-dictionary', props: { multiple: true } } as FormlyFieldConfig;
        mockParamProcessor.processParameters.and.returnValue(of([dictField]));

        call('loadGroupDefinitions', defs);
        const control = new FormControl<unknown>(null);
        dictField.hooks?.onInit?.({ key: '11', formControl: control } as unknown as FormlyFieldConfig);
        control.setValue({ OID: 9, Name: 'Nine', Code: '' });

        expect(item(1).multiDictEntries['11']).toEqual([{ OID: 9, Name: 'Nine', Code: '' }]);
      });

      it('logs and keeps the item hidden when processing fails', () => {
        spyOn(console, 'error');
        mockParamProcessor.processParameters.and.returnValue(throwError(() => new Error('boom')));

        call('loadGroupDefinitions', defs);

        expect(console.error).toHaveBeenCalled();
        expect(item(1).showSelectionCriteria).toBeFalse();
      });
    });

    describe('applySnapshot', () => {
      it('restores the group state, entries and existing control values', () => {
        component.criteriaForm.addControl('k', new FormControl(null));

        call('applySnapshot', {
          selectionCriteriaModel: { k: 'v' },
          multiTextEntries: { t: ['a'] },
          multiDictEntries: { d: [{ OID: 1, Name: 'D', Code: '' }] },
          allFacilitiesMap: { f: true },
          groupRecordSelection: true,
          groupFunctionCode: 'RE',
          groupSelectedEpisodes: [makeEpisode(3)],
        } as SelectionCriteriaSnapshot);

        expect(ctrl('k').value).toBe('v');
        expect(component.multiTextEntries).toEqual({ t: ['a'] });
        expect(component.multiDictEntries['d'].length).toBe(1);
        expect(component.allFacilitiesMap).toEqual({ f: true });
        expect(component.groupRecordSelection()).toBeTrue();
        expect(component.groupFunctionCode()).toBe('RE');
        expect(component.groupSelectedEpisodes()).toEqual([makeEpisode(3)]);
      });
    });

    describe('openGroupItemSelectionCriteriaLookup', () => {
      beforeEach(() => {
        component.groupItems.set([
          {
            reportOID: 1,
            reportName: 'One',
            currentParameters: [],
            predefinedSelectionCriteria: [],
            selectionCriteriaFields: [],
            selectionCriteriaModel: {},
            multiTextEntries: {},
            multiDictEntries: {},
            allFacilitiesMap: {},
            resolvedDictionaryKeys: new Set<string>(),
            showSelectionCriteria: true,
          },
        ]);
        component.criteriaForm.addControl('group_1_lk', new FormControl(null));
      });

      const lookupField = (lookupType?: string) =>
        ({ key: 'lk', data: lookupType ? { lookupType } : {} } as unknown as FormlyFieldConfig);

      it('ignores fields that are not Patient or Encounter lookups', () => {
        component.openGroupItemSelectionCriteriaLookup(item(), lookupField('Other'));
        component.openGroupItemSelectionCriteriaLookup(item(), lookupField());
        expect(mockModalService.show).not.toHaveBeenCalled();
      });

      it('stores the chosen patient on the group item and its control', () => {
        component.openGroupItemSelectionCriteriaLookup(item(), lookupField('Patient'));
        mockPatientService.patientLookupDetails.next({ OID: 7, Name: 'Doe, Jane' });

        expect(item().selectionCriteriaModel['lk']).toEqual({ id: 7, displayName: 'Doe, Jane', encounterOID: 0 });
        expect(ctrl('group_1_lk').value).toEqual({ OID: 7, Name: 'Doe, Jane', Code: '' });
      });

      it('keeps the encounter for an Encounter lookup', () => {
        component.openGroupItemSelectionCriteriaLookup(item(), lookupField('Encounter'));
        mockPatientService.patientLookupDetails.next({ OID: 7, Name: 'Doe, Jane', SelectedEncounter: { OID: 70 } });

        expect(item().selectionCriteriaModel['lk']).toEqual({ id: 7, displayName: 'Doe, Jane', encounterOID: 70 });
      });

      it('does not open a second lookup while one is active, and frees the guard on hide', () => {
        component.openGroupItemSelectionCriteriaLookup(item(), lookupField('Patient'));
        mockModalService.show.calls.reset();

        component.openGroupItemSelectionCriteriaLookup(item(), lookupField('Patient'));
        expect(mockModalService.show).not.toHaveBeenCalled();

        mockModalService.onHide.next(null);
        component.openGroupItemSelectionCriteriaLookup(item(), lookupField('Patient'));
        expect(mockModalService.show).toHaveBeenCalled();
      });
    });

    describe('isValid (group item criteria)', () => {
      const runtime = (overrides: Partial<GroupItem>): GroupItem => ({
        reportOID: 1,
        reportName: 'One',
        currentParameters: [],
        predefinedSelectionCriteria: [],
        selectionCriteriaFields: [],
        selectionCriteriaModel: {},
        multiTextEntries: {},
        multiDictEntries: {},
        allFacilitiesMap: {},
        resolvedDictionaryKeys: new Set<string>(),
        showSelectionCriteria: true,
        ...overrides,
      });

      beforeEach(() => fixture.componentRef.setInput('reportType', 'ReporTrack Group'));

      it('fails on an empty date and passes once it is filled', () => {
        const field = { key: 'dt', type: 'cm-formly-date' } as FormlyFieldConfig;
        component.groupItems.set([runtime({ selectionCriteriaFields: [field] })]);
        expect(component.isValid()).toBeFalse();

        component.groupItems.set([
          runtime({ selectionCriteriaFields: [field], selectionCriteriaModel: { dt: '01/01/2026' } }),
        ]);
        expect(component.isValid()).toBeTrue();
      });

      it('fails on a mandatory dictionary without entries', () => {
        const field = { key: 'd', type: 'cm-formly-dictionary', props: { mandatory: true } } as FormlyFieldConfig;
        component.groupItems.set([runtime({ selectionCriteriaFields: [field] })]);
        expect(component.isValid()).toBeFalse();

        component.groupItems.set([
          runtime({ selectionCriteriaFields: [field], multiDictEntries: { d: [{ OID: 1, Name: 'D', Code: '' }] } }),
        ]);
        expect(component.isValid()).toBeTrue();
      });

      it('skips hidden items and hidden group criteria', () => {
        const field = { key: 'dt', type: 'cm-formly-date' } as FormlyFieldConfig;
        component.groupItems.set([runtime({ selectionCriteriaFields: [field], showSelectionCriteria: false })]);
        expect(component.isValid()).toBeTrue();

        component.groupItems.set([runtime({ selectionCriteriaFields: [field] })]);
        component.groupHasFunction.set(true);
        component.groupSelectedEpisodes.set([makeEpisode(1)]);
        expect(component.isValid()).toBeTrue();
      });
    });

    describe('buildPayload (parameter values)', () => {
      const build = (params: ReporTrackReportParameter[], model: Record<string, unknown>, dictKeys: string[] = []) => {
        setPrivate('currentParameters', params);
        setPrivate('resolvedDictionaryKeys', new Set(dictKeys));
        component.selectionCriteriaModel = model;
        return component.buildPayload().parameters;
      };

      it('posts dictionary multi entries, else the single dictionary value, and drops an empty one', () => {
        component.multiDictEntries = { '1': [{ OID: 5, Name: 'Five' }] };
        expect(build([param({ OID: 1 })], {}, ['1'])[0].PredicateValues).toEqual([{ OID: 5, Name: 'Five', Code: '' }]);

        component.multiDictEntries = {};
        expect(
          build([param({ OID: 1 })], { '1': { OID: 6, Name: 'Six', Code: 'S' } }, ['1'])[0].PredicateValues
        ).toEqual([{ OID: 6, Name: 'Six', Code: 'S' }]);
        expect(build([param({ OID: 1 })], { '1': [{ Name: 'NoOid' }] }, ['1'])[0].PredicateValues).toEqual([
          { OID: 0, Name: 'NoOid', Code: '' },
        ]);
        expect(build([param({ OID: 1 })], {}, ['1'])).toEqual([]);
      });

      it('posts both ends of a Between range and drops an empty range', () => {
        const between = param({ OID: 2, Operator: 'Between' });
        expect(build([between], { '2_start': '01/01/2026', '2_end': '' })[0].PredicateValues).toEqual([
          { OID: 0, Name: '01/01/2026' },
          { OID: 0, Name: '' },
        ]);
        expect(build([between], {})).toEqual([]);
      });

      it('maps InList selections onto the parameter values', () => {
        const inList = param({
          OID: 3,
          Operator: 'InList',
          PredicateValues: [
            { OID: 10, Name: 'Ten' },
            { OID: 20, Name: 'Twenty' },
          ],
        });
        expect(build([inList], { '3': [20, 30] })[0].PredicateValues).toEqual([
          { OID: 20, Name: 'Twenty' },
          { OID: 30, Name: '' },
        ]);
        expect(build([inList], { '3': 10 })[0].PredicateValues).toEqual([{ OID: 10, Name: 'Ten' }]);
        expect(build([inList], {})).toEqual([]);
      });

      it('posts multi-text entries and drops an empty list', () => {
        mockParamProcessor.isMultiTextParam.and.returnValue(true);
        component.multiTextEntries = { '4': ['a', 'b'] };
        expect(build([param({ OID: 4 })], {})[0].PredicateValues).toEqual([
          { OID: 0, Name: 'a' },
          { OID: 0, Name: 'b' },
        ]);

        component.multiTextEntries = {};
        expect(build([param({ OID: 4 })], {})).toEqual([]);
      });

      it('posts a patient lookup as ChosenPatients and drops one without an id', () => {
        const built = build([param({ OID: 5 })], { '5': { id: 7, displayName: 'Doe', encounterOID: 70 } })[0];
        expect(built.PredicateValues).toEqual([{ OID: 0, Name: 'Doe' }]);
        expect(built.ChosenPatients).toEqual([{ PatientOID: 7, EncounterOID: 70, EpisodeOID: 0 }]);

        expect(build([param({ OID: 5 })], { '5': { id: 0, displayName: '' } })).toEqual([]);
      });

      it('posts a plain value as text, keys by DisplayName without an OID, and drops an empty value', () => {
        expect(build([param({ OID: 6 })], { '6': 42 })[0].PredicateValues).toEqual([{ OID: 0, Name: '42' }]);
        expect(build([param({ OID: undefined, DisplayName: 'Name' })], { Name: 'x' })[0].PredicateValues).toEqual([
          { OID: 0, Name: 'x' },
        ]);
        expect(build([param({ OID: 6 })], {})).toEqual([]);
      });
    });
  });
});
