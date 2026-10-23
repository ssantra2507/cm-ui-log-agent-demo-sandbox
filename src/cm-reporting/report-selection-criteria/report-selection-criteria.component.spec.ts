import { TestBed, ComponentFixture } from '@angular/core/testing';
import { BehaviorSubject, Subject, of } from 'rxjs';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FormlyFieldConfig } from '@ngx-formly/core';
import { ReporTrackReportParameter } from 'projects/cm-midas-api';
import { CoreService } from 'src/cm-services/core/core.service';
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
        { provide: CoreService, useValue: { getFunctionDefn: jasmine.createSpy('getFunctionDefn').and.returnValue(of(null)) } },
      ],
    });

    fixture = TestBed.createComponent(ReportSelectionCriteriaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('openEpisodeLookup', () => {
    it('uses the live documentFunction() signal value over initialSnapshot()', () => {
      component.documentFunction.set('CMDL');
      fixture.componentRef.setInput('initialSnapshot', {
        documentFunction: 'GRPT',
      } as SelectionCriteriaSnapshot);
      fixture.detectChanges();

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
  });

  describe('applySnapshot', () => {
    it('sets documentFunction and recordSelection signals synchronously', () => {
      (
        component as unknown as { applySnapshot: (s: SelectionCriteriaSnapshot) => void }
      ).applySnapshot({
        documentFunction: 'GRPT',
        recordSelection: true,
      });

      expect(component.documentFunction()).toBe('GRPT');
      expect(component.recordSelection()).toBe(true);
    });

    it('restores selected episodes from the snapshot', () => {
      (
        component as unknown as { applySnapshot: (s: SelectionCriteriaSnapshot) => void }
      ).applySnapshot({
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
          rangeConfig: { fieldGroup: [{ key: '7_start', type: 'cm-formly-date' }, { key: '7_end', type: 'cm-formly-date' }] },
        },
      }) as FormlyFieldConfig;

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
      expect(component.isIndicatorField({ key: 'x', data: { fieldType: 'DateField' } } as FormlyFieldConfig)).toBeFalse();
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
      expect(component.indicatorRangeError(field)).toBe('The End month must be after the Start month.');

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

    it('validates and posts a group item indicator from that item\'s own state', () => {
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
});
