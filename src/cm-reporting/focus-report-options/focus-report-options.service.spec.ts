import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { FocusDefnType, FocusStdRptType } from 'projects/cm-midas-api';
import { FOCUS_FIELD_ID, FocusOptionsInput, FocusReportOptionsService } from './focus-report-options.service';

describe('FocusReportOptionsService', () => {
  let service: FocusReportOptionsService;

  const input: FocusOptionsInput = {
    userOid: 7,
    focusType: FocusDefnType.Encounter,
    reportType: FocusStdRptType.Summary,
    primaryFacility: { OID: 12, Name: 'MAIN', Code: 'M' },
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
    TestBed.configureTestingModule({});
    service = TestBed.inject(FocusReportOptionsService);
  });

  it('builds the Encounter x Summary panel, skipping deactivated criteria', () => {
    const set = service.buildFields(input);
    const labels = set.fields.map((f) => f.label);
    expect(labels).toContain('Focus:');
    expect(labels).toContain('Encounter Types to Include (I,O,E,S,P):');
    expect(labels).toContain('Wound Type');
    expect(labels).not.toContain('deact - Old Term');
    // Summarize By offers the CT criterion and defaults the facility grid to the primary facility.
    expect(set.sumByLocToStore['Wound Type']).toBe('UF(1)');
    expect(set.multiDefaults['f_' + FOCUS_FIELD_ID.facility].length).toBe(1);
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
    form.addControl('f_' + FOCUS_FIELD_ID.facility, new FormControl([{ Name: { OID: 12, Name: 'MAIN' } }]));
    form.addControl('f_' + FOCUS_FIELD_ID.startDate, new FormControl(new Date(2026, 0, 2)));
    form.addControl('f_' + FOCUS_FIELD_ID.endDate, new FormControl(new Date(2026, 0, 31)));
    form.addControl('f_' + FOCUS_FIELD_ID.encTypes, new FormControl('I,O'));
    form.addControl('f_' + FOCUS_FIELD_ID.completedOnly, new FormControl(true));
    form.addControl('f_' + FOCUS_FIELD_ID.sumBy1, new FormControl('Wound Type'));

    expect(service.firstMissingMandatory(form, set)).toBeNull();

    const payload = service.buildPayload(form, set, input);
    expect(payload.CrystalReportName).toBe('FocusEncSummary.rpt');
    expect(payload.Focus.OID).toBe(99);
    expect(payload.Facilities.length).toBe(1);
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
});
