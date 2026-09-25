import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { of } from 'rxjs';
import { FocusDefnType, FocusLookupByIDAllTypesResult, FocusStdRptType } from 'projects/cm-midas-api';
import { FocusService } from 'src/cm-services/core/focus.service';
import { FOCUS_FIELD_ID, FocusOptionsInput, FocusReportOptionsService } from './focus-report-options.service';

describe('FocusReportOptionsService', () => {
  let service: FocusReportOptionsService;
  let focusServiceSpy: jasmine.SpyObj<FocusService>;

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
    TestBed.configureTestingModule({ providers: [{ provide: FocusService, useValue: focusServiceSpy }] });
    service = TestBed.inject(FocusReportOptionsService);
  });

  it('builds the Encounter x Summary panel, skipping deactivated criteria', () => {
    const set = service.buildFields(input);
    const labels = set.fields.map((f) => f.label);
    expect(labels).toContain('Focus:');
    expect(labels).toContain('Encounter Types to Include (I,O,E,S,P):');
    expect(labels).toContain('Wound Type');
    expect(labels).not.toContain('deact - Old Term');
    // No Facility field — legacy FocusRptOptions.vb never restricts this report by facility.
    expect(labels).not.toContain('Facility:');
    // No Focus ID grid for Summary — only Entry reports get it.
    expect(labels).not.toContain('Focus ID:');
    expect(set.sumByLocToStore['Wound Type']).toBe('UF(1)');
  });

  it('adds Selected By + Encounter ID + Focus ID for Encounter/Entry only', () => {
    const entrySet = service.buildFields({ ...input, focusType: FocusDefnType.Encounter, reportType: FocusStdRptType.Entry });
    const entryLabels = entrySet.fields.map((f) => f.label);
    expect(entryLabels).toContain('Selected By:');
    expect(entryLabels).toContain('Encounter ID:');
    expect(entryLabels).toContain('Focus ID:');
    expect(entryLabels).not.toContain('Patient:');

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
  });

  it('adds only an always-visible Focus ID for Process/Entry — no Selected By toggle', () => {
    const entrySet = service.buildFields({ ...input, focusType: FocusDefnType.Process, reportType: FocusStdRptType.Entry });
    const entryLabels = entrySet.fields.map((f) => f.label);
    expect(entryLabels).toContain('Focus ID:');
    expect(entryLabels).not.toContain('Selected By:');
    expect(entryLabels).not.toContain('Patient:');
    expect(entryLabels).not.toContain('Encounter ID:');
  });

  it('includes deactivated criteria when the flag is set', () => {
    const set = service.buildFields({ ...input, includeDeact: true });
    expect(set.fields.map((f) => f.label)).toContain('deact - Old Term');
  });

  it('builds the FocusStdRpt payload from the answered form', () => {
    const set = service.buildFields(input);
    const form = new FormGroup<Record<string, FormControl>>({});
    form.addControl('f_' + FOCUS_FIELD_ID.focus, new FormControl({ OID: '99', Name: 'WOUNDS', Code: 'W' }));
    form.addControl('f_' + FOCUS_FIELD_ID.rptType, new FormControl({ label: 'Summary', value: 'Summary' }));
    form.addControl('f_' + FOCUS_FIELD_ID.startDate, new FormControl(new Date(2026, 0, 2)));
    form.addControl('f_' + FOCUS_FIELD_ID.endDate, new FormControl(new Date(2026, 0, 31)));
    form.addControl('f_' + FOCUS_FIELD_ID.encTypes, new FormControl('I,O'));
    form.addControl('f_' + FOCUS_FIELD_ID.completedOnly, new FormControl(true));
    form.addControl('f_' + FOCUS_FIELD_ID.sumBy1, new FormControl('Wound Type'));

    expect(service.firstMissingMandatory(form, set)).toBeNull();

    const payload = service.buildPayload(form, set, input);
    expect(payload.CrystalReportName).toBe('FocusEncSummary.rpt');
    expect(payload.Focus.OID).toBe(99);
    // Legacy never restricts this report by facility.
    expect(payload.Facilities.length).toBe(0);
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

  it('reads the Selected By answer', () => {
    const form = new FormGroup<Record<string, FormControl>>({});
    form.addControl('f_' + FOCUS_FIELD_ID.selectedBy, new FormControl({ label: 'Patient', value: 'Patient' }));
    expect(service.readSelectedBy(form)).toBe('Patient');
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
