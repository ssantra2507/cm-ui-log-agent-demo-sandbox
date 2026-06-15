import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RdeEncounterComponentComponent } from './rde-encounter-component.component';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { CmCoreModule } from 'src/cm-core/public_api';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { PatLUResults } from 'projects/cm-midas-api';
import { PatientLUResults } from 'src/cm-model/patient';
import { fieldMarkupText, isIOSDevice } from 'src/cm-core/classes/utilities';

describe('RdeEncounterComponentComponent', () => {
  let component: RdeEncounterComponentComponent;
  let fixture: ComponentFixture<RdeEncounterComponentComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        RouterTestingModule,
        CmCoreModule,
        FormsModule,
        ReactiveFormsModule,
        NgIdleKeepaliveModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [RdeEncounterComponentComponent],
      providers: [],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(RdeEncounterComponentComponent);
    component = fixture.componentInstance;
  });

  // ========================================
  // INITIAL STATE
  // ========================================

  describe('Initial State', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize EncounterColumnHeaders with correct values', () => {
      expect(component.EncounterColumnHeaders).toEqual([
        'Patient Name',
        'Birth Date',
        'Enc. Type',
        'Enc. Start Date',
        'Dis. Date',
        'Location',
      ]);
    });

    it('should have exactly 6 column headers', () => {
      expect(component.EncounterColumnHeaders.length).toBe(6);
    });

    it('should initialize encounterList as undefined', () => {
      expect(component.encounterList).toBeUndefined();
    });

    it('should initialize selectedEncounter as null', () => {
      expect(component.selectedEncounter).toBeNull();
    });

    it('should initialize loading as true', () => {
      expect(component.loading).toBe(true);
    });

    it('should reference fieldMarkupText function from utilities', () => {
      expect(component.fieldMarkupText).toBe(fieldMarkupText);
      expect(typeof component.fieldMarkupText).toBe('function');
    });

    it('should reference isIOSDevice function from utilities', () => {
      expect(component.isIOSDevice).toBe(isIOSDevice);
      expect(typeof component.isIOSDevice).toBe('function');
    });

    it('should have fieldMarkupText function callable', () => {
      expect(() => component.fieldMarkupText('test')).not.toThrow();
    });

    it('should have isIOSDevice function callable', () => {
      expect(() => component.isIOSDevice()).not.toThrow();
    });
  });

  // ========================================
  // @INPUT PROPERTIES
  // ========================================

  describe('@Input Properties', () => {
    it('should accept patientResults input', () => {
      const mockPatientResults: PatLUResults = {
        Patients: [],
        ExistingDataOnly: false,
      };
      component.patientResults = mockPatientResults;
      expect(component.patientResults).toBe(mockPatientResults);
    });

    it('should allow patientResults to be undefined', () => {
      component.patientResults = undefined;
      expect(component.patientResults).toBeUndefined();
    });

    it('should allow patientResults to be null', () => {
      component.patientResults = null;
      expect(component.patientResults).toBeNull();
    });

    it('should accept patientResults with complex nested structure', () => {
      const mockPatientResults: PatLUResults = {
        Patients: [
          {
            Name: 'Doe, John',
            PatOID: 123,
            EncOID: 456,
            BirthDate: '01/01/1980',
            EncounterTypeName: 'Inpatient',
          } as any,
        ],
        ExistingDataOnly: true,
      };
      component.patientResults = mockPatientResults;
      expect(component.patientResults.Patients.length).toBe(1);
      expect(component.patientResults.ExistingDataOnly).toBe(true);
    });
  });

  // ========================================
  // LIFECYCLE HOOKS
  // ========================================

  describe('Lifecycle Hooks', () => {
    it('should call ngOnInit without errors', () => {
      expect(() => component.ngOnInit()).not.toThrow();
    });

    it('should not modify any properties in ngOnInit', () => {
      const initialLoading = component.loading;
      const initialSelectedEncounter = component.selectedEncounter;

      component.ngOnInit();

      expect(component.loading).toBe(initialLoading);
      expect(component.selectedEncounter).toBe(initialSelectedEncounter);
    });

    it('should not modify encounterList in ngOnInit', () => {
      const initialEncounterList = component.encounterList;

      component.ngOnInit();

      expect(component.encounterList).toBe(initialEncounterList);
    });
  });

  // ========================================
  // PUBLIC METHODS - filterPatientResults
  // ========================================

  describe('filterPatientResults()', () => {
    describe('Happy Path - Valid searchResults', () => {
      it('should populate encounterList when searchResults has Patients array', () => {
        const mockPatients: any[] = [
          {
            Name: 'Doe, John',
            BirthDate: '01/01/1980',
            EncounterTypeName: 'Inpatient',
            StartDate: '04/01/2026',
            DischargeDate: '04/05/2026',
            LocationName: 'General Ward',
            OID: 123,
          },
          {
            Name: 'Smith, Jane',
            BirthDate: '05/15/1975',
            EncounterTypeName: 'Outpatient',
            StartDate: '04/02/2026',
            DischargeDate: '',
            LocationName: 'Clinic A',
            OID: 789,
          },
        ];

        const searchResults: PatLUResults = {
          Patients: mockPatients,
        };

        component.filterPatientResults(searchResults);

        expect(component.encounterList).toEqual(mockPatients);
        expect(component.encounterList.length).toBe(2);
      });

      it('should set loading to false after processing', () => {
        const searchResults: PatLUResults = {
          Patients: [],
        };

        component.loading = true;
        component.filterPatientResults(searchResults);

        expect(component.loading).toBe(false);
      });

      it('should reset selectedEncounter to null', () => {
        const previousSelection: PatientLUResults = {
          Name: 'Previous, Patient',
          PatOID: 999,
          EncOID: 888,
        };
        component.selectedEncounter = previousSelection;

        const searchResults: PatLUResults = {
          Patients: [],
        };

        component.filterPatientResults(searchResults);

        expect(component.selectedEncounter).toBeNull();
      });

      it('should reset encounterList to empty array before processing', () => {
        const oldEncounters: any[] = [
          { Name: 'Old, Patient', OID: 111 },
        ];
        component.encounterList = oldEncounters;

        const searchResults: PatLUResults = {
          Patients: [],
        };

        component.filterPatientResults(searchResults);

        expect(component.encounterList).toEqual([]);
      });

      it('should handle searchResults with empty Patients array', () => {
        const searchResults: PatLUResults = {
          Patients: [],
        };

        component.filterPatientResults(searchResults);

        expect(component.encounterList).toEqual([]);
        expect(component.encounterList.length).toBe(0);
      });

      it('should handle searchResults with large Patients array', () => {
        const mockPatients: any[] = Array.from({ length: 100 }, (_, i) => ({
          Name: `Patient ${i}`,
          OID: i,
        }));

        const searchResults: PatLUResults = {
          Patients: mockPatients,
        };

        component.filterPatientResults(searchResults);

        expect(component.encounterList.length).toBe(100);
        expect(component.encounterList).toEqual(mockPatients);
      });

      it('should handle searchResults with single patient', () => {
        const searchResults: PatLUResults = {
          Patients: [{ Name: 'Single, Patient', OID: 1 }],
        };

        component.filterPatientResults(searchResults);

        expect(component.encounterList.length).toBe(1);
        expect(component.encounterList[0].Name).toBe('Single, Patient');
      });

      it('should preserve all properties of patient objects', () => {
        const mockPatient = {
          Name: 'Doe, John',
          PatOID: 123,
          EncOID: 456,
          BirthDate: '01/01/1980',
          EncounterTypeName: 'Inpatient',
          StartDate: '04/01/2026',
          DischargeDate: '04/05/2026',
          LocationName: 'General Ward',
          customProperty: 'custom value',
        };

        const searchResults: PatLUResults = {
          Patients: [mockPatient],
        };

        component.filterPatientResults(searchResults);

        expect(component.encounterList[0]).toEqual(mockPatient);
        expect((component.encounterList[0] as any).customProperty).toBe('custom value');
      });
    });

    describe('Edge Cases - Null/Undefined/Falsy searchResults', () => {
      it('should set encounterList to empty array when searchResults is null', () => {
        component.encounterList = [{ Name: 'Existing', OID: 1 }];

        component.filterPatientResults(null);

        expect(component.encounterList).toEqual([]);
        expect(component.loading).toBe(false);
      });

      it('should set encounterList to empty array when searchResults is undefined', () => {
        component.encounterList = [{ Name: 'Existing', OID: 1 }];

        component.filterPatientResults(undefined);

        expect(component.encounterList).toEqual([]);
        expect(component.loading).toBe(false);
      });

      it('should reset selectedEncounter even when searchResults is null', () => {
        component.selectedEncounter = {
          Name: 'Previous, Selection',
          OID: 555,
        };

        component.filterPatientResults(null);

        expect(component.selectedEncounter).toBeNull();
      });

      it('should reset selectedEncounter even when searchResults is undefined', () => {
        component.selectedEncounter = {
          Name: 'Previous, Selection',
          OID: 555,
        };

        component.filterPatientResults(undefined);

        expect(component.selectedEncounter).toBeNull();
      });

      it('should handle searchResults with undefined Patients property', () => {
        const searchResults: PatLUResults = {
          ExistingDataOnly: true,
          // Patients property is undefined
        };

        component.filterPatientResults(searchResults);

        // When Patients is undefined, the if(searchResults) is true,
        // but searchResults.Patients is undefined, so encounterList gets undefined
        expect(component.encounterList).toBeUndefined();
        expect(component.loading).toBe(false);
      });

      it('should handle searchResults as empty object', () => {
        const searchResults: PatLUResults = {} as PatLUResults;

        component.filterPatientResults(searchResults);

        expect(component.encounterList).toBeUndefined();
        expect(component.loading).toBe(false);
      });

      it('should handle searchResults with null Patients property', () => {
        const searchResults: PatLUResults = {
          Patients: null,
        };

        component.filterPatientResults(searchResults);

        expect(component.encounterList).toBeNull();
        expect(component.loading).toBe(false);
      });

      it('should set encounterList to empty array when searchResults is 0', () => {
        component.encounterList = [{ Name: 'Existing', OID: 1 }];

        component.filterPatientResults(0 as any);

        expect(component.encounterList).toEqual([]);
        expect(component.loading).toBe(false);
      });

      it('should set encounterList to empty array when searchResults is empty string', () => {
        component.encounterList = [{ Name: 'Existing', OID: 1 }];

        component.filterPatientResults('' as any);

        expect(component.encounterList).toEqual([]);
        expect(component.loading).toBe(false);
      });

      it('should set encounterList to empty array when searchResults is false', () => {
        component.encounterList = [{ Name: 'Existing', OID: 1 }];

        component.filterPatientResults(false as any);

        expect(component.encounterList).toEqual([]);
        expect(component.loading).toBe(false);
      });
    });

    describe('Edge Cases - Blocked/Private Data', () => {
      it('should handle encounters with <Blocked> values', () => {
        const mockPatients: any[] = [
          {
            Name: '<Blocked>',
            BirthDate: '<Blocked>',
            EncounterTypeName: '<Blocked>',
            StartDate: '<Blocked>',
            DischargeDate: '<Blocked>',
            LocationName: '<Blocked>',
            OID: 123,
          },
        ];

        const searchResults: PatLUResults = {
          Patients: mockPatients,
        };

        component.filterPatientResults(searchResults);

        expect(component.encounterList).toEqual(mockPatients);
        expect(component.encounterList[0].Name).toBe('<Blocked>');
      });

      it('should handle encounters with mixed blocked and normal values', () => {
        const mockPatients: any[] = [
          {
            Name: 'Public, Patient',
            BirthDate: '<Blocked>',
            EncounterTypeName: 'Inpatient',
            StartDate: '<Blocked>',
            DischargeDate: '04/05/2026',
            LocationName: 'General Ward',
            OID: 789,
          },
        ];

        const searchResults: PatLUResults = {
          Patients: mockPatients,
        };

        component.filterPatientResults(searchResults);

        expect(component.encounterList.length).toBe(1);
        expect(component.encounterList[0].Name).toBe('Public, Patient');
        expect(component.encounterList[0].BirthDate).toBe('<Blocked>');
      });

      it('should handle all encounters being blocked', () => {
        const mockPatients: any[] = [
          { Name: '<Blocked>', OID: 1 },
          { Name: '<Blocked>', OID: 2 },
          { Name: '<Blocked>', OID: 3 },
        ];

        const searchResults: PatLUResults = {
          Patients: mockPatients,
        };

        component.filterPatientResults(searchResults);

        expect(component.encounterList.length).toBe(3);
        expect(component.encounterList.every(p => p.Name === '<Blocked>')).toBe(true);
      });

      it('should handle encounters with empty string values', () => {
        const mockPatients: any[] = [
          {
            Name: 'Patient, Name',
            BirthDate: '',
            EncounterTypeName: '',
            StartDate: '04/01/2026',
            DischargeDate: '',
            LocationName: '',
            OID: 123,
          },
        ];

        const searchResults: PatLUResults = {
          Patients: mockPatients,
        };

        component.filterPatientResults(searchResults);

        expect((component.encounterList[0] as any).BirthDate).toBe('');
        expect((component.encounterList[0] as any).DischargeDate).toBe('');
      });
    });

    describe('State Transitions', () => {
      it('should transition from loading=true to loading=false', () => {
        component.loading = true;

        component.filterPatientResults({ Patients: [] });

        expect(component.loading).toBe(false);
      });

      it('should keep loading=false if already false', () => {
        component.loading = false;

        component.filterPatientResults({ Patients: [] });

        expect(component.loading).toBe(false);
      });

      it('should clear previous encounterList and populate with new data', () => {
        const oldPatients: any[] = [
          { Name: 'Old Patient 1', OID: 1 },
          { Name: 'Old Patient 2', OID: 2 },
        ];
        component.encounterList = oldPatients;

        const newPatients: any[] = [
          { Name: 'New Patient 1', OID: 100 },
        ];
        const searchResults: PatLUResults = {
          Patients: newPatients,
        };

        component.filterPatientResults(searchResults);

        expect(component.encounterList).toEqual(newPatients);
        expect(component.encounterList.length).toBe(1);
        expect(component.encounterList[0].OID).toBe(100);
      });

      it('should handle consecutive calls with different data', () => {
        // First call
        component.filterPatientResults({ Patients: [{ Name: 'First', OID: 1 }] });
        expect(component.encounterList.length).toBe(1);

        // Second call
        component.filterPatientResults({ Patients: [{ Name: 'Second', OID: 2 }, { Name: 'Third', OID: 3 }] });
        expect(component.encounterList.length).toBe(2);
        expect(component.encounterList[0].OID).toBe(2);
      });

      it('should handle consecutive calls alternating between valid and null data', () => {
        // First call with data
        component.filterPatientResults({ Patients: [{ Name: 'Patient', OID: 1 }] });
        expect(component.encounterList.length).toBe(1);

        // Second call with null
        component.filterPatientResults(null);
        expect(component.encounterList).toEqual([]);

        // Third call with data again
        component.filterPatientResults({ Patients: [{ Name: 'New Patient', OID: 2 }] });
        expect(component.encounterList.length).toBe(1);
        expect(component.encounterList[0].OID).toBe(2);
      });

      it('should clear selectedEncounter on every call regardless of previous state', () => {
        // Set initial selection
        component.selectedEncounter = { Name: 'Selected', OID: 1 };

        // Call multiple times
        component.filterPatientResults({ Patients: [{ Name: 'Patient 1', OID: 10 }] });
        expect(component.selectedEncounter).toBeNull();

        component.selectedEncounter = { Name: 'Selected Again', OID: 2 };
        component.filterPatientResults({ Patients: [{ Name: 'Patient 2', OID: 20 }] });
        expect(component.selectedEncounter).toBeNull();
      });

      it('should maintain order of patients array from searchResults', () => {
        const orderedPatients = [
          { Name: 'Zebra, Patient', OID: 3 },
          { Name: 'Apple, Patient', OID: 1 },
          { Name: 'Middle, Patient', OID: 2 },
        ];

        component.filterPatientResults({ Patients: orderedPatients });

        expect(component.encounterList[0].Name).toBe('Zebra, Patient');
        expect(component.encounterList[1].Name).toBe('Apple, Patient');
        expect(component.encounterList[2].Name).toBe('Middle, Patient');
      });
    });

    describe('Data Immutability', () => {
      it('should not modify the original searchResults object', () => {
        const originalPatients = [{ Name: 'Patient', OID: 1 }];
        const searchResults: PatLUResults = {
          Patients: originalPatients,
        };

        component.filterPatientResults(searchResults);

        // Original should remain unchanged
        expect(searchResults.Patients).toBe(originalPatients);
        expect(searchResults.Patients.length).toBe(1);
      });

      it('should reference the same Patients array (not clone)', () => {
        const patientsArray = [{ Name: 'Patient', OID: 1 }];
        const searchResults: PatLUResults = {
          Patients: patientsArray,
        };

        component.filterPatientResults(searchResults);

        // Should be the same reference
        expect(component.encounterList).toBe(patientsArray);
      });

      it('should not modify EncounterColumnHeaders during filterPatientResults', () => {
        const originalHeaders = [...component.EncounterColumnHeaders];

        component.filterPatientResults({ Patients: [] });

        expect(component.EncounterColumnHeaders).toEqual(originalHeaders);
      });
    });

    describe('Multiple Invocations', () => {
      it('should handle rapid consecutive calls', () => {
        for (let i = 0; i < 10; i++) {
          component.filterPatientResults({
            Patients: [{ Name: `Patient ${i}`, OID: i }],
          });
        }

        expect(component.encounterList.length).toBe(1);
        expect(component.encounterList[0].Name).toBe('Patient 9');
        expect(component.loading).toBe(false);
      });

      it('should reset state correctly after each call', () => {
        // First call
        component.filterPatientResults({ Patients: [{ Name: 'First', OID: 1 }] });
        component.selectedEncounter = component.encounterList[0];
        expect(component.selectedEncounter).toBeTruthy();

        // Second call should reset selectedEncounter
        component.filterPatientResults({ Patients: [{ Name: 'Second', OID: 2 }] });
        expect(component.selectedEncounter).toBeNull();

        // Third call with null
        component.filterPatientResults(null);
        expect(component.encounterList).toEqual([]);
        expect(component.selectedEncounter).toBeNull();
      });
    });
  });

  // ========================================
  // UTILITY FUNCTIONS
  // ========================================

  describe('Utility Functions', () => {
    describe('fieldMarkupText', () => {
      it('should have fieldMarkupText function defined', () => {
        expect(component.fieldMarkupText).toBeDefined();
      });

      it('should call fieldMarkupText and return result', () => {
        const result = component.fieldMarkupText('test value');
        expect(result).toBeDefined();
      });

      it('should handle null input in fieldMarkupText', () => {
        expect(() => component.fieldMarkupText(null)).not.toThrow();
      });

      it('should handle undefined input in fieldMarkupText', () => {
        expect(() => component.fieldMarkupText(undefined)).not.toThrow();
      });

      it('should handle empty string in fieldMarkupText', () => {
        const result = component.fieldMarkupText('');
        expect(result).toBeDefined();
      });
    });

    describe('isIOSDevice', () => {
      it('should have isIOSDevice function defined', () => {
        expect(component.isIOSDevice).toBeDefined();
      });

      it('should call isIOSDevice and return boolean result', () => {
        const result = component.isIOSDevice();
        expect(typeof result).toBe('boolean');
      });

      it('should return consistent result on multiple calls', () => {
        const firstCall = component.isIOSDevice();
        const secondCall = component.isIOSDevice();
        expect(firstCall).toBe(secondCall);
      });
    });
  });

  // ========================================
  // TEMPLATE RENDERING
  // ========================================

  describe('Template Rendering', () => {
    it('should render without errors when encounterList is undefined', () => {
      component.encounterList = undefined;
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    it('should render without errors when encounterList is empty array', () => {
      component.encounterList = [];
      component.loading = false;
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    it('should render without errors when encounterList has data', () => {
      component.encounterList = [
        { Name: 'Doe, John', OID: 1 },
      ];
      component.loading = false;
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    it('should render without errors when loading is true', () => {
      component.loading = true;
      component.encounterList = [];
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    it('should bind loading property to template', () => {
      component.loading = true;
      expect(component.loading).toBe(true);

      component.loading = false;
      expect(component.loading).toBe(false);
    });

    it('should bind selectedEncounter property to template', () => {
      component.selectedEncounter = null;
      expect(component.selectedEncounter).toBeNull();

      component.selectedEncounter = { Name: 'Selected', OID: 1 };
      expect(component.selectedEncounter).toBeTruthy();
    });
  });

  // ========================================
  // INTEGRATION - Combined Scenarios
  // ========================================

  describe('Integration Scenarios', () => {
    it('should handle full workflow: initialize -> load data -> clear -> reload', () => {
      // Initial state
      expect(component.loading).toBe(true);
      expect(component.selectedEncounter).toBeNull();

      // Load first dataset
      const firstData: PatLUResults = {
        Patients: [
          { Name: 'Patient 1', OID: 1 },
          { Name: 'Patient 2', OID: 2 },
        ],
      };
      component.filterPatientResults(firstData);
      expect(component.encounterList.length).toBe(2);
      expect(component.loading).toBe(false);

      // Simulate user selection
      component.selectedEncounter = component.encounterList[0];
      expect(component.selectedEncounter.Name).toBe('Patient 1');

      // Clear data
      component.filterPatientResults(null);
      expect(component.encounterList).toEqual([]);
      expect(component.selectedEncounter).toBeNull();

      // Reload with new data
      const secondData: PatLUResults = {
        Patients: [{ Name: 'New Patient', OID: 99 }],
      };
      component.filterPatientResults(secondData);
      expect(component.encounterList.length).toBe(1);
      expect(component.encounterList[0].OID).toBe(99);
      expect(component.selectedEncounter).toBeNull();
    });

    it('should handle patientResults input and filterPatientResults together', () => {
      const mockPatientResults: PatLUResults = {
        Patients: [
          { Name: 'Input Patient', OID: 777 },
        ],
      };

      // Set via @Input
      component.patientResults = mockPatientResults;
      expect(component.patientResults).toBe(mockPatientResults);

      // Process via method
      component.filterPatientResults(mockPatientResults);
      expect(component.encounterList).toEqual(mockPatientResults.Patients);
    });

    it('should handle full user interaction workflow', () => {
      // Start with loading state
      component.loading = true;
      expect(component.loading).toBe(true);

      // Load data
      component.filterPatientResults({
        Patients: [
          { Name: 'Patient A', OID: 1 },
          { Name: 'Patient B', OID: 2 },
        ],
      });

      expect(component.loading).toBe(false);
      expect(component.encounterList.length).toBe(2);

      // User selects an encounter
      component.selectedEncounter = component.encounterList[1];
      expect(component.selectedEncounter.Name).toBe('Patient B');

      // New search clears selection
      component.filterPatientResults({
        Patients: [{ Name: 'New Search', OID: 99 }],
      });

      expect(component.selectedEncounter).toBeNull();
      expect(component.encounterList.length).toBe(1);
    });

    it('should maintain data integrity through multiple operations', () => {
      // Initial load
      component.filterPatientResults({
        Patients: [{ Name: 'Original', OID: 1, customField: 'value1' } as any],
      });

      const firstEncounterRef = component.encounterList[0];
      expect((firstEncounterRef as any).customField).toBe('value1');

      // Second load
      component.filterPatientResults({
        Patients: [{ Name: 'Updated', OID: 2, customField: 'value2' } as any],
      });

      // Verify old reference is not affected
      expect((firstEncounterRef as any).customField).toBe('value1');
      expect((component.encounterList[0] as any).customField).toBe('value2');
    });
  });

  // ========================================
  // COMPONENT PROPERTIES IMMUTABILITY
  // ========================================

  describe('Component Properties Immutability', () => {
    it('should not allow EncounterColumnHeaders to be modified accidentally', () => {
      const originalLength = component.EncounterColumnHeaders.length;
      const originalFirstColumn = component.EncounterColumnHeaders[0];

      // Attempt operations
      component.filterPatientResults({ Patients: [] });
      component.filterPatientResults(null);
      component.selectedEncounter = { Name: 'Test', OID: 1 };

      expect(component.EncounterColumnHeaders.length).toBe(originalLength);
      expect(component.EncounterColumnHeaders[0]).toBe(originalFirstColumn);
    });

    it('should maintain utility function references', () => {
      const originalFieldMarkupText = component.fieldMarkupText;
      const originalIsIOSDevice = component.isIOSDevice;

      component.filterPatientResults({ Patients: [] });

      expect(component.fieldMarkupText).toBe(originalFieldMarkupText);
      expect(component.isIOSDevice).toBe(originalIsIOSDevice);
    });
  });

  // ========================================
  // BOUNDARY CONDITIONS
  // ========================================

  describe('Boundary Conditions', () => {
    it('should handle very large dataset (1000 patients)', () => {
      const largeDataset = Array.from({ length: 1000 }, (_, i) => ({
        Name: `Patient ${i}`,
        OID: i,
        BirthDate: '01/01/1980',
      }));

      component.filterPatientResults({ Patients: largeDataset });

      expect(component.encounterList.length).toBe(1000);
      expect(component.loading).toBe(false);
    });

    it('should handle patient with all possible properties', () => {
      const completePatient = {
        Name: 'Complete, Patient',
        PatOID: 123,
        EncOID: 456,
        BirthDate: '01/01/1980',
        EncounterTypeName: 'Inpatient',
        StartDate: '04/01/2026',
        DischargeDate: '04/05/2026',
        LocationName: 'General Ward',
        OID: 789,
        Gender: 'M',
        SSN: '123-45-6789',
        MRN: 'MRN12345',
        customField1: 'value1',
        customField2: 'value2',
      };

      component.filterPatientResults({ Patients: [completePatient] });

      expect(component.encounterList[0]).toEqual(completePatient);
    });

    it('should handle patient with minimal properties', () => {
      const minimalPatient = { OID: 1 };

      component.filterPatientResults({ Patients: [minimalPatient] });

      expect(component.encounterList[0]).toEqual(minimalPatient);
      expect(component.encounterList[0].OID).toBe(1);
    });

    it('should handle mixed data types in patient objects', () => {
      const mixedPatient = {
        Name: 'Patient, Name',
        OID: 123,
        BirthDate: '01/01/1980',
        numericField: 42,
        booleanField: true,
        nullField: null,
        undefinedField: undefined,
      };

      component.filterPatientResults({ Patients: [mixedPatient as any] });

      expect((component.encounterList[0] as any).numericField).toBe(42);
      expect((component.encounterList[0] as any).booleanField).toBe(true);
      expect((component.encounterList[0] as any).nullField).toBeNull();
    });
  });
});
