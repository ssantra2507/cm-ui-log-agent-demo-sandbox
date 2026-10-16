import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { of } from 'rxjs';
import { FocusDefnType, FocusLookupByIDAllTypesResult, FocusStdRptType, PatDemographics } from 'projects/cm-midas-api';
import { FocusService } from 'src/cm-services/core/focus.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { FOCUS_FIELD_ID, FocusOptionsInput, FocusReportOptionsService } from './focus-report-options.service';

describe('FocusReportOptionsService', () => {
  let service: FocusReportOptionsService;
  let focusServiceSpy: jasmine.SpyObj<FocusService>;
  let patientServiceSpy: jasmine.SpyObj<PatientService>;

  const input: FocusOptionsInput = {
    userOid: 7,
    focusType: FocusDefnType.Encounter,
    reportType: FocusStdRptType.Summary,
    focusDefn: {
      Criteria: [
        {
          Criteria: 'Wound Type',
          CriteriaCode: 'CT1',
          LocationToStore: 'UF(1)',
          PatientExplorerDisplayField: true,
          ResponseValidation: { OID: 1, Name: 'YES/NO', Code: '' },
        },
        {
          Criteria: 'deact - Old Term',
          CriteriaCode: 'CT2',
          LocationToStore: 'UF(2)',
          PatientExplorerDisplayField: true,
          ResponseValidation: { OID: 1, Name: 'TEXT', Code: '' },
        },
      ],
    },
  };

  beforeEach(() => {
    focusServiceSpy = jasmine.createSpyObj('FocusService', ['findFocusID']);
    patientServiceSpy = jasmine.createSpyObj('PatientService', ['getPatDemo']);
    TestBed.configureTestingModule({
      providers: [
        { provide: FocusService, useValue: focusServiceSpy },
        { provide: PatientService, useValue: patientServiceSpy },
      ],
    });
    service = TestBed.inject(FocusReportOptionsService);
  });

  it('builds the Encounter x Summary panel, skipping deactivated criteria', () => {
    const set = service.buildFields(input);
    const labels = set.fields.map((f) => f.label);
    expect(labels).toContain('Focus:');
    // Facility is Encounter-only, but shows for every report type — see the dedicated test below.
    expect(labels).toContain('Facility:');
    expect(labels).toContain('Encounter Types to Include (I,O,E,S,P):');
    expect(labels).toContain('Wound Type');
    expect(labels).not.toContain('deact - Old Term');
    // No Focus ID grid for Summary — only Entry reports get it.
    expect(labels).not.toContain('Focus ID:');
    expect(set.sumByLocToStore['Wound Type']).toBe('UF(1)');
  });

  it('shows Facility for Encounter across Summary/Detail/Entry, but never for Patient or Process', () => {
    for (const reportType of [FocusStdRptType.Summary, FocusStdRptType.Detail, FocusStdRptType.Entry]) {
      const set = service.buildFields({ ...input, focusType: FocusDefnType.Encounter, reportType });
      expect(set.fields.map((f) => f.label)).toContain('Facility:');
    }
    for (const focusType of [FocusDefnType.Patient, FocusDefnType.Process]) {
      for (const reportType of [FocusStdRptType.Summary, FocusStdRptType.Detail, FocusStdRptType.Entry]) {
        const set = service.buildFields({ ...input, focusType, reportType });
        expect(set.fields.map((f) => f.label)).not.toContain('Facility:');
      }
    }
  });

  it('pre-fills Facility from the user\'s primary facility and reads it back into the payload', () => {
    const encounterInput: FocusOptionsInput = {
      ...input,
      focusType: FocusDefnType.Encounter,
      primaryFacility: { OID: 42, Name: 'MAIN CAMPUS', Code: '' },
    };
    const set = service.buildFields(encounterInput);
    expect(set.multiDefaults['f_' + FOCUS_FIELD_ID.facility]).toEqual([
      { Name: { OID: 42, Name: 'MAIN CAMPUS', Code: '' }, NameName: 'MAIN CAMPUS' },
    ]);

    const form = new FormGroup<Record<string, FormControl>>({});
    form.addControl('f_' + FOCUS_FIELD_ID.focus, new FormControl({ OID: 99, Name: 'WOUNDS', Code: 'W' }));
    form.addControl('f_' + FOCUS_FIELD_ID.rptType, new FormControl({ label: 'Summary', value: 'Summary' }));
    form.addControl(
      'f_' + FOCUS_FIELD_ID.facility,
      new FormControl([{ Name: { OID: 42, Name: 'MAIN CAMPUS', Code: '' }, NameName: 'MAIN CAMPUS' }])
    );
    form.addControl('f_' + FOCUS_FIELD_ID.startDate, new FormControl(new Date(2026, 0, 2)));
    form.addControl('f_' + FOCUS_FIELD_ID.endDate, new FormControl(new Date(2026, 0, 31)));

    const payload = service.buildPayload(form, set, encounterInput);
    expect(payload.Facilities).toEqual([{ OID: 42, Name: 'MAIN CAMPUS', Code: '' }]);
  });

  it('adds Selected By + Encounter ID + Focus ID for Encounter/Entry only', () => {
    const entrySet = service.buildFields({ ...input, focusType: FocusDefnType.Encounter, reportType: FocusStdRptType.Entry });
    const entryLabels = entrySet.fields.map((f) => f.label);
    expect(entryLabels).toContain('Selected By:');
    expect(entryLabels).toContain('Encounter ID:');
    expect(entryLabels).toContain('Focus ID:');
    expect(entryLabels).not.toContain('Patient:');
    // Legacy defaults "Selected By" to the first real option, not blank — a blank default let
    // compile through with neither Encounter ID nor Focus ID ever required.
    expect(entrySet.fields.find((f) => f.label === 'Selected By:')?.defaultValue).toBe('Encounter');

    const summarySet = service.buildFields({ ...input, focusType: FocusDefnType.Encounter, reportType: FocusStdRptType.Summary });
    const summaryLabels = summarySet.fields.map((f) => f.label);
    expect(summaryLabels).not.toContain('Selected By:');
    expect(summaryLabels).not.toContain('Encounter ID:');
    expect(summaryLabels).not.toContain('Focus ID:');
  });

  it('adds Selected By + Patient + Focus ID for Patient/Entry only', () => {
    const entrySet = service.buildFields({ ...input, focusType: FocusDefnType.Patient, reportType: FocusStdRptType.Entry });
    const entryLabels = entrySet.fields.map((f) => f.label);
    expect(entryLabels).toContain('Selected By:');
    expect(entryLabels).toContain('Patient:');
    expect(entryLabels).toContain('Focus ID:');
    expect(entryLabels).not.toContain('Encounter ID:');
    expect(entrySet.fields.find((f) => f.label === 'Selected By:')?.defaultValue).toBe('Patient');
  });

  it('adds only an always-visible Focus ID for Process/Entry — no Selected By toggle', () => {
    const entrySet = service.buildFields({ ...input, focusType: FocusDefnType.Process, reportType: FocusStdRptType.Entry });
    const entryLabels = entrySet.fields.map((f) => f.label);
    expect(entryLabels).toContain('Focus ID:');
    expect(entryLabels).not.toContain('Selected By:');
    expect(entryLabels).not.toContain('Patient:');
    expect(entryLabels).not.toContain('Encounter ID:');
  });

  it('requires Focus ID for Process/Entry — legacy blocks compile without it', () => {
    const entrySet = service.buildFields({ ...input, focusType: FocusDefnType.Process, reportType: FocusStdRptType.Entry });
    const focusIdField = entrySet.fields.find((f) => f.label === 'Focus ID:');
    expect(focusIdField?.mandatory).toBeTrue();

    const form = new FormGroup<Record<string, FormControl>>({});
    form.addControl('f_' + FOCUS_FIELD_ID.focus, new FormControl({ OID: 99, Name: 'WOUNDS', Code: 'W' }));
    form.addControl('f_' + FOCUS_FIELD_ID.rptType, new FormControl({ label: 'Entry', value: 'Entry' }));
    form.addControl('f_' + FOCUS_FIELD_ID.focusIds, new FormControl([]));
    form.addControl('f_' + FOCUS_FIELD_ID.startDate, new FormControl(new Date(2026, 0, 2)));
    form.addControl('f_' + FOCUS_FIELD_ID.endDate, new FormControl(new Date(2026, 0, 31)));
    expect(service.firstMissingMandatory(form, entrySet)).toBe('Focus ID:');

    form.get('f_' + FOCUS_FIELD_ID.focusIds)?.setValue([{ Name: { OID: 5, Name: '26-531', Code: '' }, NameName: '26-531' }]);
    expect(service.firstMissingMandatory(form, entrySet)).toBeNull();
  });

  it('requires only whichever of Encounter ID / Focus ID "Selected By" currently points at', () => {
    const entrySet = service.buildFields({ ...input, focusType: FocusDefnType.Encounter, reportType: FocusStdRptType.Entry });
    const baseForm = (): FormGroup<Record<string, FormControl>> => {
      const form = new FormGroup<Record<string, FormControl>>({});
      form.addControl('f_' + FOCUS_FIELD_ID.focus, new FormControl({ OID: 99, Name: 'WOUNDS', Code: 'W' }));
      form.addControl('f_' + FOCUS_FIELD_ID.rptType, new FormControl({ label: 'Entry', value: 'Entry' }));
      // Encounter also requires Facility (see buildFields) — filled here so this test stays
      // isolated to the Encounter ID / Focus ID "Selected By" behavior under test.
      form.addControl(
        'f_' + FOCUS_FIELD_ID.facility,
        new FormControl([{ Name: { OID: 42, Name: 'MAIN CAMPUS', Code: '' }, NameName: 'MAIN CAMPUS' }])
      );
      form.addControl('f_' + FOCUS_FIELD_ID.startDate, new FormControl(new Date(2026, 0, 2)));
      form.addControl('f_' + FOCUS_FIELD_ID.endDate, new FormControl(new Date(2026, 0, 31)));
      return form;
    };

    // Selected By = Encounter, Encounter ID left blank — blocked; Focus ID's own blankness
    // (it's hidden in this state) must not be what gets reported.
    const encounterForm = baseForm();
    encounterForm.addControl('f_' + FOCUS_FIELD_ID.selectedBy, new FormControl({ label: 'Encounter', value: 'Encounter' }));
    encounterForm.addControl('f_' + FOCUS_FIELD_ID.encounterIds, new FormControl([]));
    encounterForm.addControl('f_' + FOCUS_FIELD_ID.focusIds, new FormControl([]));
    expect(service.firstMissingMandatory(encounterForm, entrySet)).toBe('Encounter ID:');
    encounterForm
      .get('f_' + FOCUS_FIELD_ID.encounterIds)
      ?.setValue([{ Name: { OID: 7, Name: 'enc', Code: '' }, NameName: 'enc' }]);
    expect(service.firstMissingMandatory(encounterForm, entrySet)).toBeNull();

    // Selected By = Focus ID, Focus ID left blank — blocked; Encounter ID's blankness must not
    // be what gets reported, and the TextMultiple { value } row shape must be read correctly.
    const focusIdForm = baseForm();
    focusIdForm.addControl('f_' + FOCUS_FIELD_ID.selectedBy, new FormControl({ label: 'Focus ID', value: 'FocusID' }));
    focusIdForm.addControl('f_' + FOCUS_FIELD_ID.encounterIds, new FormControl([]));
    focusIdForm.addControl('f_' + FOCUS_FIELD_ID.focusIds, new FormControl([]));
    expect(service.firstMissingMandatory(focusIdForm, entrySet)).toBe('Focus ID:');
    focusIdForm.get('f_' + FOCUS_FIELD_ID.focusIds)?.setValue([{ value: '26-531' }]);
    expect(service.firstMissingMandatory(focusIdForm, entrySet)).toBeNull();
  });

  it('shows Encounter Types to Include only for Encounter Summary/Detail — never Entry, never Patient/Process', () => {
    for (const reportType of [FocusStdRptType.Summary, FocusStdRptType.Detail]) {
      const set = service.buildFields({ ...input, focusType: FocusDefnType.Encounter, reportType });
      expect(set.fields.map((f) => f.label)).toContain('Encounter Types to Include (I,O,E,S,P):');
    }
    const encounterEntrySet = service.buildFields({ ...input, focusType: FocusDefnType.Encounter, reportType: FocusStdRptType.Entry });
    expect(encounterEntrySet.fields.map((f) => f.label)).not.toContain('Encounter Types to Include (I,O,E,S,P):');

    for (const focusType of [FocusDefnType.Patient, FocusDefnType.Process]) {
      for (const reportType of [FocusStdRptType.Summary, FocusStdRptType.Detail, FocusStdRptType.Entry]) {
        const set = service.buildFields({ ...input, focusType, reportType });
        expect(set.fields.map((f) => f.label)).not.toContain('Encounter Types to Include (I,O,E,S,P):');
      }
    }
  });

  it('includes deactivated criteria when the flag is set', () => {
    const set = service.buildFields({ ...input, includeDeact: true });
    expect(set.fields.map((f) => f.label)).toContain('deact - Old Term');
  });

  describe('Blank Responses / Print Patient Name / Include MRN (legacy parity)', () => {
    const field = (focusType: FocusDefnType, reportType: FocusStdRptType, fieldId: string) =>
      service.buildFields({ ...input, focusType, reportType }).fields.find((f) => f.fieldId === fieldId);

    it('never shows them on Summary panels', () => {
      for (const focusType of [FocusDefnType.Encounter, FocusDefnType.Patient, FocusDefnType.Process]) {
        for (const id of [FOCUS_FIELD_ID.blankResp, FOCUS_FIELD_ID.printPatName, FOCUS_FIELD_ID.inclMRN]) {
          expect(field(focusType, FocusStdRptType.Summary, id)).toBeUndefined();
        }
      }
    });

    it('shows all three on Encounter/Patient Detail and Entry — name/MRN checked, blank responses not', () => {
      for (const focusType of [FocusDefnType.Encounter, FocusDefnType.Patient]) {
        for (const reportType of [FocusStdRptType.Detail, FocusStdRptType.Entry]) {
          expect(field(focusType, reportType, FOCUS_FIELD_ID.blankResp)?.defaultValue).toBe('');
          expect(field(focusType, reportType, FOCUS_FIELD_ID.printPatName)?.defaultValue).toBe('Y');
          expect(field(focusType, reportType, FOCUS_FIELD_ID.inclMRN)?.defaultValue).toBe('Y');
        }
      }
    });

    it('shows only Blank Responses on Process Detail and Entry', () => {
      for (const reportType of [FocusStdRptType.Detail, FocusStdRptType.Entry]) {
        expect(field(FocusDefnType.Process, reportType, FOCUS_FIELD_ID.blankResp)).toBeDefined();
        expect(field(FocusDefnType.Process, reportType, FOCUS_FIELD_ID.printPatName)).toBeUndefined();
        expect(field(FocusDefnType.Process, reportType, FOCUS_FIELD_ID.inclMRN)).toBeUndefined();
      }
    });

    it('keeps a previous answer across a rebuild', () => {
      const set = service.buildFields({
        ...input,
        reportType: FocusStdRptType.Detail,
        includeBlankFields: true,
        printPatientName: false,
        printMRN: false,
      });
      const byId = (id: string) => set.fields.find((f) => f.fieldId === id)?.defaultValue;
      expect(byId(FOCUS_FIELD_ID.blankResp)).toBe('Y');
      expect(byId(FOCUS_FIELD_ID.printPatName)).toBe('');
      expect(byId(FOCUS_FIELD_ID.inclMRN)).toBe('');
    });

    it('reads the checkboxes into the payload and snapshot', () => {
      const detailInput: FocusOptionsInput = { ...input, reportType: FocusStdRptType.Detail };
      const set = service.buildFields(detailInput);
      const form = new FormGroup<Record<string, FormControl>>({});
      form.addControl('f_' + FOCUS_FIELD_ID.blankResp, new FormControl(true));
      form.addControl('f_' + FOCUS_FIELD_ID.printPatName, new FormControl(true));
      form.addControl('f_' + FOCUS_FIELD_ID.inclMRN, new FormControl(false));

      const payload = service.buildPayload(form, set, detailInput);
      expect(payload.IncludeBlankFields).toBeTrue();
      expect(payload.PrintPatientName).toBeTrue();
      expect(payload.PrintMRN).toBeFalse();

      const snap = service.snapshot(form);
      expect(snap.includeBlankFields).toBeTrue();
      expect(snap.printPatientName).toBeTrue();
      expect(snap.printMRN).toBeFalse();
    });

    it('sends false and snapshots undefined when the panel has no such controls', () => {
      const set = service.buildFields(input);
      const form = new FormGroup<Record<string, FormControl>>({});
      const payload = service.buildPayload(form, set, input);
      expect(payload.IncludeBlankFields).toBeFalse();
      expect(payload.PrintPatientName).toBeFalse();
      expect(payload.PrintMRN).toBeFalse();

      const snap = service.snapshot(form);
      expect(snap.includeBlankFields).toBeUndefined();
      expect(snap.printPatientName).toBeUndefined();
      expect(snap.printMRN).toBeUndefined();
    });
  });

  it('builds the FocusStdRpt payload from the answered form', () => {
    const set = service.buildFields(input);
    const form = new FormGroup<Record<string, FormControl>>({});
    form.addControl('f_' + FOCUS_FIELD_ID.focus, new FormControl({ OID: '99', Name: 'WOUNDS', Code: 'W' }));
    form.addControl('f_' + FOCUS_FIELD_ID.rptType, new FormControl({ label: 'Summary', value: 'Summary' }));
    form.addControl(
      'f_' + FOCUS_FIELD_ID.facility,
      new FormControl([{ Name: { OID: 42, Name: 'MAIN CAMPUS', Code: '' }, NameName: 'MAIN CAMPUS' }])
    );
    form.addControl('f_' + FOCUS_FIELD_ID.startDate, new FormControl(new Date(2026, 0, 2)));
    form.addControl('f_' + FOCUS_FIELD_ID.endDate, new FormControl(new Date(2026, 0, 31)));
    form.addControl('f_' + FOCUS_FIELD_ID.encTypes, new FormControl('I,O'));
    form.addControl('f_' + FOCUS_FIELD_ID.completedOnly, new FormControl(true));
    form.addControl('f_' + FOCUS_FIELD_ID.sumBy1, new FormControl('Wound Type'));

    expect(service.firstMissingMandatory(form, set)).toBeNull();

    const payload = service.buildPayload(form, set, input);
    expect(payload.CrystalReportName).toBe('FocusEncSummary.rpt');
    expect(payload.Focus.OID).toBe(99);
    expect(payload.Facilities).toEqual([{ OID: 42, Name: 'MAIN CAMPUS', Code: '' }]);
    expect(payload.FocusStartDate).toBe('01/02/2026');
    expect(payload.FocusEndDate).toBe('01/31/2026');
    expect(payload.EncounterTypes).toBe('I,O');
    expect(payload.CompletedOnly).toBeTrue();
    expect(payload.PrimaryLocToStore).toBe('UF(1)');
    // User fields keep the legacy shape: FieldID 0, Tag = LocationToStore.
    expect(payload.UserFields[0].FieldID).toBe(0);
    expect(payload.UserFields[0].Tag).toBe('UF(1)');
  });

  it('reports the first blank mandatory field', () => {
    const set = service.buildFields(input);
    const form = new FormGroup<Record<string, FormControl>>({});
    form.addControl('f_' + FOCUS_FIELD_ID.focus, new FormControl(null));
    expect(service.firstMissingMandatory(form, set)).toBe('Focus:');
  });

  it('reads non-empty Focus ID grid rows, trimmed', () => {
    const form = new FormGroup<Record<string, FormControl>>({});
    form.addControl(
      'f_' + FOCUS_FIELD_ID.focusIds,
      new FormControl([{ value: ' 26-531 ' }, { value: '' }, { value: '26-532' }])
    );
    expect(service.readFocusIds(form)).toEqual(['26-531', '26-532']);
  });

  it('reads the raw id back out of an already display-enriched row', () => {
    const form = new FormGroup<Record<string, FormControl>>({});
    form.addControl(
      'f_' + FOCUS_FIELD_ID.focusIds,
      new FormControl([{ value: '9/26/2024 Dinesh,Valandas (26-123)' }, { value: '26-531' }])
    );
    expect(service.readFocusIds(form)).toEqual(['26-123', '26-531']);
  });

  describe('extractFocusId', () => {
    it('returns the bare value unchanged when it has no trailing parens', () => {
      expect(service.extractFocusId('26-531')).toBe('26-531');
      expect(service.extractFocusId('  26-531  ')).toBe('26-531');
    });

    it('pulls the id out of the trailing "(<FocusID>)" an enriched label ends with', () => {
      expect(service.extractFocusId('9/26/2024 Dinesh,Valandas (26-123)')).toBe('26-123');
      expect(service.extractFocusId('123456 Doe,John (26-531)')).toBe('26-531');
    });

    it('handles empty/undefined input without throwing', () => {
      expect(service.extractFocusId('')).toBe('');
      expect(service.extractFocusId(undefined as unknown as string)).toBe('');
    });
  });

  describe('focusIdNotFoundMessage', () => {
    it('names the specific Focus when one is selected', () => {
      expect(service.focusIdNotFoundMessage('26-999', 'TAT - BUG 115689 - PROCESS FOCUS', FocusDefnType.Encounter)).toBe(
        'Focus ID - 26-999 does not exist in TAT - BUG 115689 - PROCESS FOCUS focus.'
      );
    });

    it('falls back to the encounter/patient-level generic message when no Focus is selected', () => {
      expect(service.focusIdNotFoundMessage('26-999', undefined, FocusDefnType.Encounter)).toBe(
        'Focus ID - 26-999 does not match any encounter level focus.'
      );
      expect(service.focusIdNotFoundMessage('26-999', undefined, FocusDefnType.Patient)).toBe(
        'Focus ID - 26-999 does not match any patient level focus.'
      );
    });
  });

  describe('focusIdFacilityWarningMessage', () => {
    it('reproduces legacy\'s Facility-not-chosen confirmation text verbatim', () => {
      expect(service.focusIdFacilityWarningMessage('26-123', 'JAK Facility Two')).toBe(
        'Facility (JAK Facility Two) for encounter in focus data referenced by Focus ID - 26-123 is not a chosen facility.' +
          '<br>Focus data for these encounters will not appear on report.<br><br>Continue?'
      );
    });
  });

  describe('processFocusIdNotFoundMessage', () => {
    it('reproduces legacy\'s Process-specific "does not exist in <FocusName> process." text verbatim', () => {
      expect(service.processFocusIdNotFoundMessage('26-999', 'TAT - BUG 115689 - PROCESS FOCUS')).toBe(
        'Focus ID - 26-999 does not exist in TAT - BUG 115689 - PROCESS FOCUS process.'
      );
    });

    it('is a distinct string from focusIdNotFoundMessage ("process." vs "focus.")', () => {
      const process = service.processFocusIdNotFoundMessage('26-999', 'FALLS');
      const encounter = service.focusIdNotFoundMessage('26-999', 'FALLS', FocusDefnType.Encounter);
      expect(process).not.toBe(encounter);
      expect(process.endsWith('process.')).toBeTrue();
      expect(encounter.endsWith('focus.')).toBeTrue();
    });
  });

  describe('validateFocusIdsWithDemographics', () => {
    it('returns found: false, with no demographics call, for an id that does not resolve', (done) => {
      focusServiceSpy.findFocusID.and.returnValue(of({} as FocusLookupByIDAllTypesResult));

      service.validateFocusIdsWithDemographics(['26-999'], FocusDefnType.Encounter).subscribe((results) => {
        expect(results).toEqual([{ id: '26-999', found: false }]);
        expect(patientServiceSpy.getPatDemo).not.toHaveBeenCalled();
        done();
      });
    });

    it('resolves demographics and composes the Encounter label ("<Date> <Name> (<FocusID>)")', (done) => {
      focusServiceSpy.findFocusID.and.returnValue(
        of({ FocusOID: 5, PatientOID: 501, EncounterOID: 42, FocusID: '26-123' } as FocusLookupByIDAllTypesResult)
      );
      patientServiceSpy.getPatDemo.and.returnValue(
        of({ Info: { Name: 'Dinesh,Valandas', EncStartDate: '9/26/2024' } } as PatDemographics)
      );

      service.validateFocusIdsWithDemographics(['26-123'], FocusDefnType.Encounter).subscribe((results) => {
        expect(patientServiceSpy.getPatDemo).toHaveBeenCalledWith(501, 42);
        expect(results[0].id).toBe('26-123');
        expect(results[0].found).toBeTrue();
        expect(results[0].displayLabel).toBe('9/26/2024 Dinesh,Valandas (26-123)');
        expect(results[0].facilityWarning).toBeUndefined();
        done();
      });
    });

    it('composes the Patient label ("<PatientID2> <Name> (<FocusID>)") instead, for Patient focus type', (done) => {
      focusServiceSpy.findFocusID.and.returnValue(
        of({ FocusOID: 5, PatientOID: 501, EncounterOID: 0, FocusID: '19-661' } as FocusLookupByIDAllTypesResult)
      );
      patientServiceSpy.getPatDemo.and.returnValue(
        of({ Info: { Name: 'Taylor,Tim', PatientID2: 'MRN-100' } } as PatDemographics)
      );

      service.validateFocusIdsWithDemographics(['19-661'], FocusDefnType.Patient).subscribe((results) => {
        expect(results[0].displayLabel).toBe('MRN-100 Taylor,Tim (19-661)');
        done();
      });
    });

    it('flags facilityWarning for Encounter when the resolved facility is not chosen', (done) => {
      focusServiceSpy.findFocusID.and.returnValue(
        of({ FocusOID: 5, PatientOID: 501, EncounterOID: 42, FocusID: '26-123' } as FocusLookupByIDAllTypesResult)
      );
      patientServiceSpy.getPatDemo.and.returnValue(
        of({
          Info: { Name: 'Dinesh,Valandas', EncStartDate: '9/26/2024', EncFacility: { OID: 9, Name: 'JAK Facility Two', Code: '' } },
        } as PatDemographics)
      );

      service.validateFocusIdsWithDemographics(['26-123'], FocusDefnType.Encounter, [1, 2]).subscribe((results) => {
        expect(results[0].facilityWarning).toEqual({ facilityName: 'JAK Facility Two' });
        done();
      });
    });

    it('does not flag facilityWarning when the resolved facility is in the chosen list', (done) => {
      focusServiceSpy.findFocusID.and.returnValue(
        of({ FocusOID: 5, PatientOID: 501, EncounterOID: 42, FocusID: '26-123' } as FocusLookupByIDAllTypesResult)
      );
      patientServiceSpy.getPatDemo.and.returnValue(
        of({
          Info: { Name: 'Dinesh,Valandas', EncStartDate: '9/26/2024', EncFacility: { OID: 9, Name: 'JAK Facility Two', Code: '' } },
        } as PatDemographics)
      );

      service.validateFocusIdsWithDemographics(['26-123'], FocusDefnType.Encounter, [9]).subscribe((results) => {
        expect(results[0].facilityWarning).toBeUndefined();
        done();
      });
    });

    it('never flags facilityWarning for Patient, even with an unchosen facility on the demographics', (done) => {
      focusServiceSpy.findFocusID.and.returnValue(
        of({ FocusOID: 5, PatientOID: 501, EncounterOID: 42, FocusID: '19-661' } as FocusLookupByIDAllTypesResult)
      );
      patientServiceSpy.getPatDemo.and.returnValue(
        of({
          Info: { Name: 'Taylor,Tim', PatientID2: 'MRN-100', EncFacility: { OID: 9, Name: 'JAK Facility Two', Code: '' } },
        } as PatDemographics)
      );

      service.validateFocusIdsWithDemographics(['19-661'], FocusDefnType.Patient, [1, 2]).subscribe((results) => {
        expect(results[0].facilityWarning).toBeUndefined();
        done();
      });
    });

    it('resolves found: true with no displayLabel when the resolved subject has no PatientOID', (done) => {
      focusServiceSpy.findFocusID.and.returnValue(
        of({ FocusOID: 5, PatientOID: 0, FocusID: '26-123' } as FocusLookupByIDAllTypesResult)
      );

      service.validateFocusIdsWithDemographics(['26-123'], FocusDefnType.Encounter).subscribe((results) => {
        expect(results).toEqual([{ id: '26-123', found: true }]);
        expect(patientServiceSpy.getPatDemo).not.toHaveBeenCalled();
        done();
      });
    });

    it('returns an empty array without calling the API when given no ids', (done) => {
      service.validateFocusIdsWithDemographics([], FocusDefnType.Encounter).subscribe((results) => {
        expect(results).toEqual([]);
        expect(focusServiceSpy.findFocusID).not.toHaveBeenCalled();
        done();
      });
    });
  });

  it('resolves Focus IDs to OIDs and reports ones that are not found', (done) => {
    const found: FocusLookupByIDAllTypesResult = { FocusOID: 5, EncounterOID: 42, FocusID: '26-531' };
    focusServiceSpy.findFocusID.and.callFake((id: string) =>
      of(id === '26-531' ? found : ({} as FocusLookupByIDAllTypesResult))
    );

    service.resolveFocusIds(['26-531', '26-999']).subscribe(({ resolved, notFound }) => {
      expect(resolved.Encounters).toEqual([42]);
      expect(notFound).toEqual(['26-999']);
      done();
    });
  });

  describe('Focus ID must belong to the selected Focus', () => {
    it('isInSelectedFocus: matches the selected focus, rejects another focus and unresolved results', () => {
      expect(service.isInSelectedFocus({ FocusOID: 4022 }, 4022)).toBeTrue();
      expect(service.isInSelectedFocus({ FocusOID: 930 }, 4022)).toBeFalse();
      expect(service.isInSelectedFocus({}, 4022)).toBeFalse();
      expect(service.isInSelectedFocus(null, 4022)).toBeFalse();
      // No selected focus: any resolved FocusOID counts
      expect(service.isInSelectedFocus({ FocusOID: 930 }, undefined)).toBeTrue();
    });

    it('resolveFocusIds reports an id from a different focus as not found', (done) => {
      focusServiceSpy.findFocusID.and.callFake((id: string) =>
        of(
          id === '26-124'
            ? ({ FocusOID: 4022, PatientOID: 501, FocusID: '26-124' } as FocusLookupByIDAllTypesResult)
            : ({ FocusOID: 930, PatientOID: 502, EncounterOID: 43, FocusID: '26-125' } as FocusLookupByIDAllTypesResult)
        )
      );

      service.resolveFocusIds(['26-124', '26-125'], FocusDefnType.Patient, 4022).subscribe(({ resolved, notFound }) => {
        expect(resolved.Patients).toEqual([501]);
        expect(resolved.Encounters).toBeUndefined();
        expect(notFound).toEqual(['26-125']);
        done();
      });
    });

    it('validateFocusIdsWithDemographics returns found: false, with no demographics call, for an id from a different focus', (done) => {
      focusServiceSpy.findFocusID.and.returnValue(
        of({ FocusOID: 930, PatientOID: 502, EncounterOID: 43, FocusID: '26-125' } as FocusLookupByIDAllTypesResult)
      );

      service.validateFocusIdsWithDemographics(['26-125'], FocusDefnType.Patient, [], 4022).subscribe((results) => {
        expect(results).toEqual([{ id: '26-125', found: false }]);
        expect(patientServiceSpy.getPatDemo).not.toHaveBeenCalled();
        done();
      });
    });
  });

  describe('Focus ID lookup sends the selected sub-report FocusType', () => {
    it('resolveFocusIds passes focusType to findFocusID and reports an unresolved id as not found', (done) => {
      focusServiceSpy.findFocusID.and.callFake((id: string) =>
        of(
          id === '26-124'
            ? ({ FocusOID: 5, PatientOID: 501, FocusID: '26-124' } as FocusLookupByIDAllTypesResult)
            : ({} as FocusLookupByIDAllTypesResult)
        )
      );

      service.resolveFocusIds(['26-124', '26-125'], FocusDefnType.Patient).subscribe(({ resolved, notFound }) => {
        expect(focusServiceSpy.findFocusID).toHaveBeenCalledWith('26-124', true, true, FocusDefnType.Patient);
        expect(focusServiceSpy.findFocusID).toHaveBeenCalledWith('26-125', true, true, FocusDefnType.Patient);
        expect(resolved.Patients).toEqual([501]);
        expect(notFound).toEqual(['26-125']);
        done();
      });
    });

    it('resolveFocusIds sends no FocusType when none is given', (done) => {
      focusServiceSpy.findFocusID.and.returnValue(of({ FocusOID: 7, EncounterOID: 43 } as FocusLookupByIDAllTypesResult));

      service.resolveFocusIds(['26-125']).subscribe(() => {
        expect(focusServiceSpy.findFocusID).toHaveBeenCalledWith('26-125', true, true, undefined);
        done();
      });
    });

    it('validateFocusIdsWithDemographics passes focusType to findFocusID', (done) => {
      focusServiceSpy.findFocusID.and.returnValue(of({} as FocusLookupByIDAllTypesResult));

      service.validateFocusIdsWithDemographics(['26-125'], FocusDefnType.Patient).subscribe((results) => {
        expect(focusServiceSpy.findFocusID).toHaveBeenCalledWith('26-125', true, true, FocusDefnType.Patient);
        expect(results).toEqual([{ id: '26-125', found: false }]);
        expect(patientServiceSpy.getPatDemo).not.toHaveBeenCalled();
        done();
      });
    });
  });

  it('reads the Selected By answer', () => {
    const form = new FormGroup<Record<string, FormControl>>({});
    form.addControl('f_' + FOCUS_FIELD_ID.selectedBy, new FormControl({ label: 'Patient', value: 'Patient' }));
    expect(service.readSelectedBy(form)).toBe('Patient');
  });

  // Regression: toggling "Include Deactivated Terms" (or picking a Focus, or changing Report
  // Type) rebuilds the whole panel via buildFields() — snapshot() must carry Selected By and the
  // Encounter ID / Patient / Focus ID answers into that rebuild, or they silently reset.
  describe('preserving Selected By / Encounter ID / Focus ID across a rebuild', () => {
    it('snapshot() captures Selected By, Encounter ID rows, and Focus ID rows from the form', () => {
      const form = new FormGroup<Record<string, FormControl>>({});
      form.addControl('f_' + FOCUS_FIELD_ID.selectedBy, new FormControl({ label: 'Encounter', value: 'Encounter' }));
      form.addControl(
        'f_' + FOCUS_FIELD_ID.encounterIds,
        new FormControl([{ Name: { OID: 777, Name: 'ENC-777', Code: '' }, NameName: 'ENC-777' }])
      );
      form.addControl('f_' + FOCUS_FIELD_ID.focusIds, new FormControl([{ value: '26-531' }]));

      const snap = service.snapshot(form);
      expect(snap.selectedBy).toBe('Encounter');
      expect(snap.encounterIds).toEqual([{ Name: { OID: 777, Name: 'ENC-777', Code: '' }, NameName: 'ENC-777' }]);
      expect(snap.focusIdRows).toEqual([{ value: '26-531' }]);
    });

    it('snapshot() captures Patient rows from the form', () => {
      const form = new FormGroup<Record<string, FormControl>>({});
      form.addControl('f_' + FOCUS_FIELD_ID.selectedBy, new FormControl({ label: 'Patient', value: 'Patient' }));
      form.addControl(
        'f_' + FOCUS_FIELD_ID.patients,
        new FormControl([{ Name: { OID: 501, Name: 'DOE, JOHN', Code: '' }, NameName: 'DOE, JOHN' }])
      );

      const snap = service.snapshot(form);
      expect(snap.selectedBy).toBe('Patient');
      expect(snap.patients).toEqual([{ Name: { OID: 501, Name: 'DOE, JOHN', Code: '' }, NameName: 'DOE, JOHN' }]);
    });

    it('buildFields() feeds a preserved Selected By = "FocusID" and Focus ID rows back as defaults for Encounter/Entry', () => {
      const entryInput: FocusOptionsInput = {
        ...input,
        focusType: FocusDefnType.Encounter,
        reportType: FocusStdRptType.Entry,
        selectedBy: 'FocusID',
        focusIdRows: [{ value: '26-531' }],
      };
      const set = service.buildFields(entryInput);
      expect(set.fields.find((f) => f.label === 'Selected By:')?.defaultValue).toBe('FocusID');
      expect(set.fields.find((f) => f.label === 'Focus ID:')?.defaultRows).toEqual([{ value: '26-531' }]);
      // Encounter ID wasn't answered — stays empty, not force-reset to some other default.
      expect(set.fields.find((f) => f.label === 'Encounter ID:')?.defaultRows).toEqual([]);
    });

    it('buildFields() feeds preserved Encounter ID rows back as defaults for Encounter/Entry', () => {
      const entryInput: FocusOptionsInput = {
        ...input,
        focusType: FocusDefnType.Encounter,
        reportType: FocusStdRptType.Entry,
        selectedBy: 'Encounter',
        encounterIds: [{ Name: { OID: 777, Name: 'ENC-777', Code: '' }, NameName: 'ENC-777' }],
      };
      const set = service.buildFields(entryInput);
      expect(set.fields.find((f) => f.label === 'Selected By:')?.defaultValue).toBe('Encounter');
      expect(set.fields.find((f) => f.label === 'Encounter ID:')?.defaultRows).toEqual([
        { Name: { OID: 777, Name: 'ENC-777', Code: '' }, NameName: 'ENC-777' },
      ]);
    });

    it('buildFields() feeds preserved Patient rows back as defaults for Patient/Entry', () => {
      const entryInput: FocusOptionsInput = {
        ...input,
        focusType: FocusDefnType.Patient,
        reportType: FocusStdRptType.Entry,
        selectedBy: 'Patient',
        patients: [{ Name: { OID: 501, Name: 'DOE, JOHN', Code: '' }, NameName: 'DOE, JOHN' }],
      };
      const set = service.buildFields(entryInput);
      expect(set.fields.find((f) => f.label === 'Selected By:')?.defaultValue).toBe('Patient');
      expect(set.fields.find((f) => f.label === 'Patient:')?.defaultRows).toEqual([
        { Name: { OID: 501, Name: 'DOE, JOHN', Code: '' }, NameName: 'DOE, JOHN' },
      ]);
    });

    it('buildFields() feeds preserved Focus ID rows back as defaults for Process/Entry', () => {
      const entryInput: FocusOptionsInput = {
        ...input,
        focusType: FocusDefnType.Process,
        reportType: FocusStdRptType.Entry,
        focusIdRows: [{ Name: { OID: 5, Name: '26-531', Code: '' }, NameName: '26-531' }],
      };
      const set = service.buildFields(entryInput);
      expect(set.fields.find((f) => f.label === 'Focus ID:')?.defaultRows).toEqual([
        { Name: { OID: 5, Name: '26-531', Code: '' }, NameName: '26-531' },
      ]);
    });

    it('without a preserved Selected By, buildFields() still falls back to the legacy default', () => {
      const entrySet = service.buildFields({ ...input, focusType: FocusDefnType.Encounter, reportType: FocusStdRptType.Entry });
      expect(entrySet.fields.find((f) => f.label === 'Selected By:')?.defaultValue).toBe('Encounter');
    });
  });

  it('merges directly-picked patients into the FocusStdRpt payload', () => {
    const entryInput: FocusOptionsInput = { ...input, focusType: FocusDefnType.Patient, reportType: FocusStdRptType.Entry, focusDefn: null };
    const set = service.buildFields(entryInput);
    const form = new FormGroup<Record<string, FormControl>>({});
    form.addControl('f_' + FOCUS_FIELD_ID.focus, new FormControl({ OID: '99', Name: 'WOUNDS', Code: 'W' }));
    form.addControl('f_' + FOCUS_FIELD_ID.rptType, new FormControl({ label: 'Entry', value: 'Entry' }));
    form.addControl('f_' + FOCUS_FIELD_ID.selectedBy, new FormControl({ label: 'Patient', value: 'Patient' }));
    form.addControl(
      'f_' + FOCUS_FIELD_ID.patients,
      new FormControl([{ Name: { OID: 501, Name: 'DOE, JOHN' } }])
    );
    form.addControl('f_' + FOCUS_FIELD_ID.startDate, new FormControl(new Date(2026, 0, 2)));
    form.addControl('f_' + FOCUS_FIELD_ID.endDate, new FormControl(new Date(2026, 0, 31)));
    form.addControl('f_' + FOCUS_FIELD_ID.encTypes, new FormControl('I,O'));

    const payload = service.buildPayload(form, set, entryInput);
    expect(payload.Patients).toEqual([501]);
  });

  it('merges directly-picked encounters into the FocusStdRpt payload', () => {
    const entryInput: FocusOptionsInput = { ...input, focusType: FocusDefnType.Encounter, reportType: FocusStdRptType.Entry, focusDefn: null };
    const set = service.buildFields(entryInput);
    const form = new FormGroup<Record<string, FormControl>>({});
    form.addControl('f_' + FOCUS_FIELD_ID.focus, new FormControl({ OID: '99', Name: 'WOUNDS', Code: 'W' }));
    form.addControl('f_' + FOCUS_FIELD_ID.rptType, new FormControl({ label: 'Entry', value: 'Entry' }));
    form.addControl('f_' + FOCUS_FIELD_ID.selectedBy, new FormControl({ label: 'Encounter', value: 'Encounter' }));
    form.addControl(
      'f_' + FOCUS_FIELD_ID.encounterIds,
      new FormControl([{ Name: { OID: 777, Name: 'ENC-777' } }])
    );
    form.addControl('f_' + FOCUS_FIELD_ID.startDate, new FormControl(new Date(2026, 0, 2)));
    form.addControl('f_' + FOCUS_FIELD_ID.endDate, new FormControl(new Date(2026, 0, 31)));
    form.addControl('f_' + FOCUS_FIELD_ID.encTypes, new FormControl('I,O'));

    const payload = service.buildPayload(form, set, entryInput);
    expect(payload.Encounters).toEqual([777]);
  });

});
