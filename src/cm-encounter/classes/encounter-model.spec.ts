import { EncounterModel } from './encounter-model';
import { Encounter } from 'src/cm-model/encounter';

describe('EncounterModel', () => {
  let model: EncounterModel;

  beforeEach(() => {
    model = new EncounterModel();
  });

  describe('INITIAL STATE', () => {
    it('should create an instance with all array properties initialized as empty arrays', () => {
      expect(model).toBeTruthy();
      expect(model.AccommodationHistory).toEqual([]);
      expect(model.APC).toEqual([]);
      expect(model.Complaints).toEqual([]);
      expect(model.Consultants).toEqual([]);
      expect(model.CostCenters).toEqual([]);
      expect(model.Diagnoses).toEqual([]);
      expect(model.DiagnosticOrders).toEqual([]);
      expect(model.EncounterIDNumbers).toEqual([]);
      expect(model.LocationHistory).toEqual([]);
      expect(model.Procedures).toEqual([]);
      expect(model.Providers).toEqual([]);
      expect(model.TypeHistory).toEqual([]);
      expect(model.Files).toEqual([]);
    });

    it('should have DiagnosisPrincipal, DRG and ExtScreen undefined by default', () => {
      expect(model.DiagnosisPrincipal).toBeUndefined();
      expect(model.DRG).toBeUndefined();
      expect(model.ExtScreen).toBeUndefined();
    });
  });

  describe('setEncounter', () => {
    it('should populate all properties from a fully populated Encounter object', () => {
      const encounter = {
        AccommodationHistory: [{ id: 1 }],
        APC: [{ id: 2 }],
        Complaints: [{ id: 3 }],
        Consultants: [{ id: 4 }],
        CostCenters: [{ id: 5 }],
        Diagnoses: [{ id: 6 }],
        DiagnosticOrders: [{ id: 7 }],
        EncounterIDNumbers: [{ id: 8 }],
        LocationHistory: [{ id: 9 }],
        Procedures: [{ id: 10 }],
        Providers: [{ id: 11 }],
        TypeHistory: [{ id: 12 }],
        Files: [{ id: 13 }],
        ExtScreen: { formId: 'ext1' },
      } as any as Encounter;

      model.setEncounter(encounter);

      expect(model.AccommodationHistory).toEqual([{ id: 1 }] as any);
      expect(model.APC).toEqual([{ id: 2 }] as any);
      expect(model.Complaints).toEqual([{ id: 3 }] as any);
      expect(model.Consultants).toEqual([{ id: 4 }] as any);
      expect(model.CostCenters).toEqual([{ id: 5 }] as any);
      expect(model.Diagnoses).toEqual([{ id: 6 }] as any);
      expect(model.DiagnosticOrders).toEqual([{ id: 7 }] as any);
      expect(model.EncounterIDNumbers).toEqual([{ id: 8 }] as any);
      expect(model.LocationHistory).toEqual([{ id: 9 }] as any);
      expect(model.Procedures).toEqual([{ id: 10 }] as any);
      expect(model.Providers).toEqual([{ id: 11 }] as any);
      expect(model.TypeHistory).toEqual([{ id: 12 }] as any);
      expect(model.Files).toEqual([{ id: 13 }] as any);
      expect(model.ExtScreen).toEqual({ formId: 'ext1' } as any);
    });

    it('should default all array properties to empty arrays when Encounter has null/undefined values', () => {
      const encounter = {
        AccommodationHistory: null,
        APC: undefined,
        Complaints: null,
        Consultants: undefined,
        CostCenters: null,
        Diagnoses: undefined,
        DiagnosticOrders: null,
        EncounterIDNumbers: undefined,
        LocationHistory: null,
        Procedures: undefined,
        Providers: null,
        TypeHistory: undefined,
        Files: null,
        ExtScreen: undefined,
      } as any as Encounter;

      model.setEncounter(encounter);

      expect(model.AccommodationHistory).toEqual([]);
      expect(model.APC).toEqual([]);
      expect(model.Complaints).toEqual([]);
      expect(model.Consultants).toEqual([]);
      expect(model.CostCenters).toEqual([]);
      expect(model.Diagnoses).toEqual([]);
      expect(model.DiagnosticOrders).toEqual([]);
      expect(model.EncounterIDNumbers).toEqual([]);
      expect(model.LocationHistory).toEqual([]);
      expect(model.Procedures).toEqual([]);
      expect(model.Providers).toEqual([]);
      expect(model.TypeHistory).toEqual([]);
      expect(model.Files).toEqual([]);
      expect(model.ExtScreen).toBeUndefined();
    });
  });
});
