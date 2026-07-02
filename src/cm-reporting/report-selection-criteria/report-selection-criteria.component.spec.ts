import { TestBed, ComponentFixture } from '@angular/core/testing';
import { BehaviorSubject, Subject, of } from 'rxjs';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ReporTrackReportParameter } from 'projects/cm-midas-api';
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
});
