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
  });
});
