import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RdeEmployeeComponentComponent, EmployeeLUResult } from './rde-employee-component.component';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { CmCoreModule } from 'src/cm-core/public_api';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { RDEEmpLUResults } from 'projects/cm-midas-api';
import { fieldMarkupText, isIOSDevice } from 'src/cm-core/classes/utilities';

describe('RdeEmployeeComponentComponent', () => {
  let component: RdeEmployeeComponentComponent;
  let fixture: ComponentFixture<RdeEmployeeComponentComponent>;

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
      declarations: [RdeEmployeeComponentComponent],
      providers: [],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(RdeEmployeeComponentComponent);
    component = fixture.componentInstance;
  });

  // ========================================
  // INITIAL STATE
  // ========================================

  describe('Initial State', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize EmployeeColumnHeaders with correct values', () => {
      expect(component.EmployeeColumnHeaders).toEqual([
        'Employee Name',
        'Employee Number',
        'Department',
        'Job Title',
      ]);
    });

    it('should have exactly 4 column headers', () => {
      expect(component.EmployeeColumnHeaders.length).toBe(4);
    });

    it('should initialize employeeList as empty array', () => {
      expect(component.employeeList).toEqual([]);
    });

    it('should initialize selectedEmployee as null', () => {
      expect(component.selectedEmployee).toBeNull();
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
    it('should accept employeeResults input', () => {
      const mockEmployeeResults: RDEEmpLUResults = {
        Employees: [],
      };
      component.employeeResults = mockEmployeeResults;
      expect(component.employeeResults).toBe(mockEmployeeResults);
    });

    it('should allow employeeResults to be undefined', () => {
      component.employeeResults = undefined;
      expect(component.employeeResults).toBeUndefined();
    });

    it('should allow employeeResults to be null', () => {
      component.employeeResults = null;
      expect(component.employeeResults).toBeNull();
    });

    it('should accept employeeResults with complex nested structure', () => {
      const mockEmployeeResults: RDEEmpLUResults = {
        Employees: [
          {
            EmpOID: 123,
            EmployeeNumber: 'EMP001',
            Name: 'Doe, John',
            Department: 'IT',
            JobTitle: 'Developer',
          } as any,
        ],
      };
      component.employeeResults = mockEmployeeResults;
      expect(component.employeeResults.Employees.length).toBe(1);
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
      const initialSelectedEmployee = component.selectedEmployee;

      component.ngOnInit();

      expect(component.loading).toBe(initialLoading);
      expect(component.selectedEmployee).toBe(initialSelectedEmployee);
    });

    it('should not modify employeeList in ngOnInit', () => {
      const initialEmployeeList = component.employeeList;

      component.ngOnInit();

      expect(component.employeeList).toBe(initialEmployeeList);
    });
  });

  // ========================================
  // PUBLIC METHODS - filterEmployeeResults
  // ========================================

  describe('filterEmployeeResults()', () => {
    describe('Happy Path - Valid searchResults', () => {
      it('should populate employeeList when searchResults has Employees array', () => {
        const mockSearchResults: RDEEmpLUResults = {
          Employees: [
            {
              EmpOID: 123,
              EmployeeNumber: 'EMP001',
              Name: 'Doe, John',
              Department: 'IT',
              JobTitle: 'Developer',
            } as any,
            {
              EmpOID: 456,
              EmployeeNumber: 'EMP002',
              Name: 'Smith, Jane',
              Department: 'HR',
              JobTitle: 'Manager',
            } as any,
          ],
        };

        component.filterEmployeeResults(mockSearchResults);

        expect(component.employeeList.length).toBe(2);
        expect(component.employeeList[0].OID).toBe(123);
        expect(component.employeeList[0].Code).toBe('EMP001');
        expect(component.employeeList[0].Name).toBe('Doe, John');
        expect(component.employeeList[0].Department).toBe('IT');
        expect(component.employeeList[0].JobTitle).toBe('Developer');
      });

      it('should set loading to false after processing', () => {
        const searchResults: RDEEmpLUResults = {
          Employees: [],
        };

        component.loading = true;
        component.filterEmployeeResults(searchResults);

        expect(component.loading).toBe(false);
      });

      it('should reset selectedEmployee to null', () => {
        const previousSelection: EmployeeLUResult = {
          OID: 999,
          Code: 'EMP999',
          Name: 'Previous, Employee',
        };
        component.selectedEmployee = previousSelection;

        const searchResults: RDEEmpLUResults = {
          Employees: [],
        };

        component.filterEmployeeResults(searchResults);

        expect(component.selectedEmployee).toBeNull();
      });

      it('should reset employeeList to empty array before processing', () => {
        const oldEmployees: EmployeeLUResult[] = [
          { OID: 111, Code: 'OLD001', Name: 'Old, Employee' },
        ];
        component.employeeList = oldEmployees;

        const searchResults: RDEEmpLUResults = {
          Employees: [],
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList).toEqual([]);
      });

      it('should handle searchResults with empty Employees array', () => {
        const searchResults: RDEEmpLUResults = {
          Employees: [],
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList).toEqual([]);
        expect(component.employeeList.length).toBe(0);
      });

      it('should handle searchResults with large Employees array', () => {
        const mockEmployees: any[] = Array.from({ length: 100 }, (_, i) => ({
          EmpOID: i,
          EmployeeNumber: `EMP${i.toString().padStart(3, '0')}`,
          Name: `Employee ${i}`,
          Department: 'Department',
          JobTitle: 'Title',
        }));

        const searchResults: RDEEmpLUResults = {
          Employees: mockEmployees,
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList.length).toBe(100);
        expect(component.employeeList[0].OID).toBe(0);
        expect(component.employeeList[99].Code).toBe('EMP099');
      });

      it('should handle searchResults with single employee', () => {
        const searchResults: RDEEmpLUResults = {
          Employees: [
            {
              EmpOID: 1,
              EmployeeNumber: 'SINGLE',
              Name: 'Single, Employee',
            } as any,
          ],
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList.length).toBe(1);
        expect(component.employeeList[0].Name).toBe('Single, Employee');
      });

      it('should map EmpOID to OID correctly', () => {
        const searchResults: RDEEmpLUResults = {
          Employees: [
            {
              EmpOID: 12345,
              EmployeeNumber: 'EMP001',
              Name: 'Test, Employee',
            } as any,
          ],
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList[0].OID).toBe(12345);
      });

      it('should map EmployeeNumber to Code correctly', () => {
        const searchResults: RDEEmpLUResults = {
          Employees: [
            {
              EmpOID: 1,
              EmployeeNumber: 'TESTCODE123',
              Name: 'Test, Employee',
            } as any,
          ],
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList[0].Code).toBe('TESTCODE123');
      });

      it('should preserve Department and JobTitle fields', () => {
        const searchResults: RDEEmpLUResults = {
          Employees: [
            {
              EmpOID: 1,
              EmployeeNumber: 'EMP001',
              Name: 'Test, Employee',
              Department: 'Engineering',
              JobTitle: 'Senior Developer',
            } as any,
          ],
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList[0].Department).toBe('Engineering');
        expect(component.employeeList[0].JobTitle).toBe('Senior Developer');
      });
    });

    describe('Edge Cases - Null/Undefined/Falsy searchResults', () => {
      it('should set employeeList to empty array when searchResults is null', () => {
        component.employeeList = [{ OID: 1, Code: 'EMP001', Name: 'Existing' }];

        component.filterEmployeeResults(null);

        expect(component.employeeList).toEqual([]);
        expect(component.loading).toBe(false);
      });

      it('should set employeeList to empty array when searchResults is undefined', () => {
        component.employeeList = [{ OID: 1, Code: 'EMP001', Name: 'Existing' }];

        component.filterEmployeeResults(undefined);

        expect(component.employeeList).toEqual([]);
        expect(component.loading).toBe(false);
      });

      it('should reset selectedEmployee even when searchResults is null', () => {
        component.selectedEmployee = {
          OID: 555,
          Code: 'EMP555',
          Name: 'Previous, Selection',
        };

        component.filterEmployeeResults(null);

        expect(component.selectedEmployee).toBeNull();
      });

      it('should reset selectedEmployee even when searchResults is undefined', () => {
        component.selectedEmployee = {
          OID: 555,
          Code: 'EMP555',
          Name: 'Previous, Selection',
        };

        component.filterEmployeeResults(undefined);

        expect(component.selectedEmployee).toBeNull();
      });

      it('should handle searchResults with undefined Employees property', () => {
        const searchResults: RDEEmpLUResults = {} as RDEEmpLUResults;

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList).toEqual([]);
        expect(component.loading).toBe(false);
      });

      it('should handle searchResults as empty object', () => {
        const searchResults: RDEEmpLUResults = {} as RDEEmpLUResults;

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList).toEqual([]);
        expect(component.loading).toBe(false);
      });

      it('should handle searchResults with null Employees property', () => {
        const searchResults: RDEEmpLUResults = {
          Employees: null,
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList).toEqual([]);
        expect(component.loading).toBe(false);
      });
    });

    describe('Edge Cases - Missing/Incomplete Employee Data', () => {
      it('should handle employee with missing EmpOID (defaults to 0)', () => {
        const searchResults: RDEEmpLUResults = {
          Employees: [
            {
              EmployeeNumber: 'EMP001',
              Name: 'Test, Employee',
            } as any,
          ],
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList[0].OID).toBe(0);
      });

      it('should handle employee with missing EmployeeNumber (defaults to empty string)', () => {
        const searchResults: RDEEmpLUResults = {
          Employees: [
            {
              EmpOID: 123,
              Name: 'Test, Employee',
            } as any,
          ],
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList[0].Code).toBe('');
      });

      it('should handle employee with missing Name (defaults to empty string)', () => {
        const searchResults: RDEEmpLUResults = {
          Employees: [
            {
              EmpOID: 123,
              EmployeeNumber: 'EMP001',
            } as any,
          ],
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList[0].Name).toBe('');
      });

      it('should handle employee with missing Department (defaults to empty string)', () => {
        const searchResults: RDEEmpLUResults = {
          Employees: [
            {
              EmpOID: 123,
              EmployeeNumber: 'EMP001',
              Name: 'Test, Employee',
            } as any,
          ],
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList[0].Department).toBe('');
      });

      it('should handle employee with missing JobTitle (defaults to empty string)', () => {
        const searchResults: RDEEmpLUResults = {
          Employees: [
            {
              EmpOID: 123,
              EmployeeNumber: 'EMP001',
              Name: 'Test, Employee',
            } as any,
          ],
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList[0].JobTitle).toBe('');
      });

      it('should handle employee with null values', () => {
        const searchResults: RDEEmpLUResults = {
          Employees: [
            {
              EmpOID: null,
              EmployeeNumber: null,
              Name: null,
              Department: null,
              JobTitle: null,
            } as any,
          ],
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList[0].OID).toBe(0);
        expect(component.employeeList[0].Code).toBe('');
        expect(component.employeeList[0].Name).toBe('');
        expect(component.employeeList[0].Department).toBe('');
        expect(component.employeeList[0].JobTitle).toBe('');
      });

      it('should handle employee with undefined values', () => {
        const searchResults: RDEEmpLUResults = {
          Employees: [
            {
              EmpOID: undefined,
              EmployeeNumber: undefined,
              Name: undefined,
              Department: undefined,
              JobTitle: undefined,
            } as any,
          ],
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList[0].OID).toBe(0);
        expect(component.employeeList[0].Code).toBe('');
        expect(component.employeeList[0].Name).toBe('');
        expect(component.employeeList[0].Department).toBe('');
        expect(component.employeeList[0].JobTitle).toBe('');
      });

      it('should handle completely empty employee object', () => {
        const searchResults: RDEEmpLUResults = {
          Employees: [{}] as any,
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList.length).toBe(1);
        expect(component.employeeList[0].OID).toBe(0);
        expect(component.employeeList[0].Code).toBe('');
        expect(component.employeeList[0].Name).toBe('');
        expect(component.employeeList[0].Department).toBe('');
        expect(component.employeeList[0].JobTitle).toBe('');
      });
    });

    describe('Edge Cases - Blocked/Private Data', () => {
      it('should handle employees with <Blocked> values', () => {
        const searchResults: RDEEmpLUResults = {
          Employees: [
            {
              EmpOID: 123,
              EmployeeNumber: '<Blocked>',
              Name: '<Blocked>',
              Department: '<Blocked>',
              JobTitle: '<Blocked>',
            } as any,
          ],
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList[0].Code).toBe('<Blocked>');
        expect(component.employeeList[0].Name).toBe('<Blocked>');
        expect(component.employeeList[0].Department).toBe('<Blocked>');
        expect(component.employeeList[0].JobTitle).toBe('<Blocked>');
      });

      it('should handle employees with mixed blocked and normal values', () => {
        const searchResults: RDEEmpLUResults = {
          Employees: [
            {
              EmpOID: 789,
              EmployeeNumber: 'EMP001',
              Name: '<Blocked>',
              Department: 'IT',
              JobTitle: '<Blocked>',
            } as any,
          ],
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList[0].Code).toBe('EMP001');
        expect(component.employeeList[0].Name).toBe('<Blocked>');
        expect(component.employeeList[0].Department).toBe('IT');
        expect(component.employeeList[0].JobTitle).toBe('<Blocked>');
      });

      it('should handle all employees being blocked', () => {
        const searchResults: RDEEmpLUResults = {
          Employees: [
            { EmpOID: 1, EmployeeNumber: '<Blocked>', Name: '<Blocked>' } as any,
            { EmpOID: 2, EmployeeNumber: '<Blocked>', Name: '<Blocked>' } as any,
            { EmpOID: 3, EmployeeNumber: '<Blocked>', Name: '<Blocked>' } as any,
          ],
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList.length).toBe(3);
        expect(component.employeeList.every((emp) => emp.Name === '<Blocked>')).toBe(true);
      });

      it('should handle employees with empty string values', () => {
        const searchResults: RDEEmpLUResults = {
          Employees: [
            {
              EmpOID: 123,
              EmployeeNumber: '',
              Name: 'Employee, Name',
              Department: '',
              JobTitle: '',
            } as any,
          ],
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList[0].Code).toBe('');
        expect(component.employeeList[0].Department).toBe('');
        expect(component.employeeList[0].JobTitle).toBe('');
      });
    });

    describe('State Transitions', () => {
      it('should transition from loading=true to loading=false', () => {
        component.loading = true;

        component.filterEmployeeResults({ Employees: [] });

        expect(component.loading).toBe(false);
      });

      it('should keep loading=false if already false', () => {
        component.loading = false;

        component.filterEmployeeResults({ Employees: [] });

        expect(component.loading).toBe(false);
      });

      it('should clear previous employeeList and populate with new data', () => {
        const oldEmployees: EmployeeLUResult[] = [
          { OID: 1, Code: 'OLD001', Name: 'Old Employee 1' },
          { OID: 2, Code: 'OLD002', Name: 'Old Employee 2' },
        ];
        component.employeeList = oldEmployees;

        const searchResults: RDEEmpLUResults = {
          Employees: [
            {
              EmpOID: 100,
              EmployeeNumber: 'NEW001',
              Name: 'New Employee 1',
            } as any,
          ],
        };

        component.filterEmployeeResults(searchResults);

        expect(component.employeeList.length).toBe(1);
        expect(component.employeeList[0].OID).toBe(100);
        expect(component.employeeList[0].Code).toBe('NEW001');
      });

      it('should handle consecutive calls with different data', () => {
        // First call
        component.filterEmployeeResults({
          Employees: [
            { EmpOID: 1, EmployeeNumber: 'FIRST', Name: 'First' } as any,
          ],
        });
        expect(component.employeeList.length).toBe(1);

        // Second call
        component.filterEmployeeResults({
          Employees: [
            { EmpOID: 2, EmployeeNumber: 'SECOND', Name: 'Second' } as any,
            { EmpOID: 3, EmployeeNumber: 'THIRD', Name: 'Third' } as any,
          ],
        });
        expect(component.employeeList.length).toBe(2);
        expect(component.employeeList[0].OID).toBe(2);
      });

      it('should handle consecutive calls alternating between valid and null data', () => {
        // First call with data
        component.filterEmployeeResults({
          Employees: [
            { EmpOID: 1, EmployeeNumber: 'EMP001', Name: 'Employee' } as any,
          ],
        });
        expect(component.employeeList.length).toBe(1);

        // Second call with null
        component.filterEmployeeResults(null);
        expect(component.employeeList).toEqual([]);

        // Third call with data again
        component.filterEmployeeResults({
          Employees: [
            { EmpOID: 2, EmployeeNumber: 'EMP002', Name: 'New Employee' } as any,
          ],
        });
        expect(component.employeeList.length).toBe(1);
        expect(component.employeeList[0].OID).toBe(2);
      });

      it('should clear selectedEmployee on every call regardless of previous state', () => {
        // Set initial selection
        component.selectedEmployee = { OID: 1, Code: 'EMP001', Name: 'Selected' };

        // Call multiple times
        component.filterEmployeeResults({
          Employees: [
            { EmpOID: 10, EmployeeNumber: 'EMP010', Name: 'Employee 1' } as any,
          ],
        });
        expect(component.selectedEmployee).toBeNull();

        component.selectedEmployee = { OID: 2, Code: 'EMP002', Name: 'Selected Again' };
        component.filterEmployeeResults({
          Employees: [
            { EmpOID: 20, EmployeeNumber: 'EMP020', Name: 'Employee 2' } as any,
          ],
        });
        expect(component.selectedEmployee).toBeNull();
      });

      it('should maintain order of employees array from searchResults', () => {
        const orderedEmployees = [
          { EmpOID: 3, EmployeeNumber: 'Z001', Name: 'Zebra, Employee' } as any,
          { EmpOID: 1, EmployeeNumber: 'A001', Name: 'Apple, Employee' } as any,
          { EmpOID: 2, EmployeeNumber: 'M001', Name: 'Middle, Employee' } as any,
        ];

        component.filterEmployeeResults({ Employees: orderedEmployees });

        expect(component.employeeList[0].Name).toBe('Zebra, Employee');
        expect(component.employeeList[1].Name).toBe('Apple, Employee');
        expect(component.employeeList[2].Name).toBe('Middle, Employee');
      });
    });

    describe('Data Transformation', () => {
      it('should create new EmployeeLUResult objects (not reference originals)', () => {
        const originalEmployee = {
          EmpOID: 123,
          EmployeeNumber: 'EMP001',
          Name: 'Test, Employee',
          Department: 'IT',
          JobTitle: 'Developer',
        };

        const searchResults: RDEEmpLUResults = {
          Employees: [originalEmployee as any],
        };

        component.filterEmployeeResults(searchResults);

        // Should be different object (transformed)
        expect(component.employeeList[0]).not.toBe(originalEmployee as any);
        // But should have mapped properties
        expect(component.employeeList[0].OID).toBe(originalEmployee.EmpOID);
        expect(component.employeeList[0].Code).toBe(originalEmployee.EmployeeNumber);
      });

      it('should not modify the original searchResults object', () => {
        const originalEmployees = [
          {
            EmpOID: 1,
            EmployeeNumber: 'EMP001',
            Name: 'Employee',
          } as any,
        ];
        const searchResults: RDEEmpLUResults = {
          Employees: originalEmployees,
        };

        component.filterEmployeeResults(searchResults);

        // Original should remain unchanged
        expect(searchResults.Employees).toBe(originalEmployees);
        expect(searchResults.Employees.length).toBe(1);
        expect(searchResults.Employees[0].EmpOID).toBe(1);
      });

      it('should not modify EmployeeColumnHeaders during filterEmployeeResults', () => {
        const originalHeaders = [...component.EmployeeColumnHeaders];

        component.filterEmployeeResults({ Employees: [] });

        expect(component.EmployeeColumnHeaders).toEqual(originalHeaders);
      });
    });

    describe('Multiple Invocations', () => {
      it('should handle rapid consecutive calls', () => {
        for (let i = 0; i < 10; i++) {
          component.filterEmployeeResults({
            Employees: [
              {
                EmpOID: i,
                EmployeeNumber: `EMP${i}`,
                Name: `Employee ${i}`,
              } as any,
            ],
          });
        }

        expect(component.employeeList.length).toBe(1);
        expect(component.employeeList[0].Name).toBe('Employee 9');
        expect(component.loading).toBe(false);
      });

      it('should reset state correctly after each call', () => {
        // First call
        component.filterEmployeeResults({
          Employees: [
            { EmpOID: 1, EmployeeNumber: 'FIRST', Name: 'First' } as any,
          ],
        });
        component.selectedEmployee = component.employeeList[0];
        expect(component.selectedEmployee).toBeTruthy();

        // Second call should reset selectedEmployee
        component.filterEmployeeResults({
          Employees: [
            { EmpOID: 2, EmployeeNumber: 'SECOND', Name: 'Second' } as any,
          ],
        });
        expect(component.selectedEmployee).toBeNull();

        // Third call with null
        component.filterEmployeeResults(null);
        expect(component.employeeList).toEqual([]);
        expect(component.selectedEmployee).toBeNull();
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
    it('should render without errors when employeeList is empty array', () => {
      component.employeeList = [];
      component.loading = false;
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    it('should render without errors when employeeList has data', () => {
      component.employeeList = [
        { OID: 1, Code: 'EMP001', Name: 'Doe, John' },
      ];
      component.loading = false;
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    it('should render without errors when loading is true', () => {
      component.loading = true;
      component.employeeList = [];
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    it('should bind loading property to template', () => {
      component.loading = true;
      expect(component.loading).toBe(true);

      component.loading = false;
      expect(component.loading).toBe(false);
    });

    it('should bind selectedEmployee property to template', () => {
      component.selectedEmployee = null;
      expect(component.selectedEmployee).toBeNull();

      component.selectedEmployee = { OID: 1, Code: 'EMP001', Name: 'Selected' };
      expect(component.selectedEmployee).toBeTruthy();
    });
  });

  // ========================================
  // INTEGRATION - Combined Scenarios
  // ========================================

  describe('Integration Scenarios', () => {
    it('should handle full workflow: initialize -> load data -> clear -> reload', () => {
      // Initial state
      expect(component.loading).toBe(true);
      expect(component.selectedEmployee).toBeNull();

      // Load first dataset
      const firstData: RDEEmpLUResults = {
        Employees: [
          { EmpOID: 1, EmployeeNumber: 'EMP001', Name: 'Employee 1' } as any,
          { EmpOID: 2, EmployeeNumber: 'EMP002', Name: 'Employee 2' } as any,
        ],
      };
      component.filterEmployeeResults(firstData);
      expect(component.employeeList.length).toBe(2);
      expect(component.loading).toBe(false);

      // Simulate user selection
      component.selectedEmployee = component.employeeList[0];
      expect(component.selectedEmployee.Name).toBe('Employee 1');

      // Clear data
      component.filterEmployeeResults(null);
      expect(component.employeeList).toEqual([]);
      expect(component.selectedEmployee).toBeNull();

      // Reload with new data
      const secondData: RDEEmpLUResults = {
        Employees: [
          { EmpOID: 99, EmployeeNumber: 'NEW001', Name: 'New Employee' } as any,
        ],
      };
      component.filterEmployeeResults(secondData);
      expect(component.employeeList.length).toBe(1);
      expect(component.employeeList[0].OID).toBe(99);
      expect(component.selectedEmployee).toBeNull();
    });

    it('should handle employeeResults input and filterEmployeeResults together', () => {
      const mockEmployeeResults: RDEEmpLUResults = {
        Employees: [
          { EmpOID: 777, EmployeeNumber: 'INPUT001', Name: 'Input Employee' } as any,
        ],
      };

      // Set via @Input
      component.employeeResults = mockEmployeeResults;
      expect(component.employeeResults).toBe(mockEmployeeResults);

      // Process via method
      component.filterEmployeeResults(mockEmployeeResults);
      expect(component.employeeList.length).toBe(1);
      expect(component.employeeList[0].OID).toBe(777);
    });

    it('should handle full user interaction workflow', () => {
      // Start with loading state
      component.loading = true;
      expect(component.loading).toBe(true);

      // Load data
      component.filterEmployeeResults({
        Employees: [
          { EmpOID: 1, EmployeeNumber: 'A001', Name: 'Employee A' } as any,
          { EmpOID: 2, EmployeeNumber: 'B001', Name: 'Employee B' } as any,
        ],
      });

      expect(component.loading).toBe(false);
      expect(component.employeeList.length).toBe(2);

      // User selects an employee
      component.selectedEmployee = component.employeeList[1];
      expect(component.selectedEmployee.Name).toBe('Employee B');

      // New search clears selection
      component.filterEmployeeResults({
        Employees: [
          { EmpOID: 99, EmployeeNumber: 'NEW001', Name: 'New Search' } as any,
        ],
      });

      expect(component.selectedEmployee).toBeNull();
      expect(component.employeeList.length).toBe(1);
    });

    it('should maintain data integrity through multiple operations', () => {
      // Initial load
      component.filterEmployeeResults({
        Employees: [
          {
            EmpOID: 1,
            EmployeeNumber: 'ORIG001',
            Name: 'Original',
            Department: 'Dept1',
          } as any,
        ],
      });

      const firstEmployeeRef = component.employeeList[0];
      expect(firstEmployeeRef.Department).toBe('Dept1');

      // Second load
      component.filterEmployeeResults({
        Employees: [
          {
            EmpOID: 2,
            EmployeeNumber: 'UPD001',
            Name: 'Updated',
            Department: 'Dept2',
          } as any,
        ],
      });

      // Verify old reference is not affected
      expect(firstEmployeeRef.Department).toBe('Dept1');
      expect(component.employeeList[0].Department).toBe('Dept2');
    });
  });

  // ========================================
  // COMPONENT PROPERTIES IMMUTABILITY
  // ========================================

  describe('Component Properties Immutability', () => {
    it('should not allow EmployeeColumnHeaders to be modified accidentally', () => {
      const originalLength = component.EmployeeColumnHeaders.length;
      const originalFirstColumn = component.EmployeeColumnHeaders[0];

      // Attempt operations
      component.filterEmployeeResults({ Employees: [] });
      component.filterEmployeeResults(null);
      component.selectedEmployee = { OID: 1, Code: 'TEST', Name: 'Test' };

      expect(component.EmployeeColumnHeaders.length).toBe(originalLength);
      expect(component.EmployeeColumnHeaders[0]).toBe(originalFirstColumn);
    });

    it('should maintain utility function references', () => {
      const originalFieldMarkupText = component.fieldMarkupText;
      const originalIsIOSDevice = component.isIOSDevice;

      component.filterEmployeeResults({ Employees: [] });

      expect(component.fieldMarkupText).toBe(originalFieldMarkupText);
      expect(component.isIOSDevice).toBe(originalIsIOSDevice);
    });
  });

  // ========================================
  // BOUNDARY CONDITIONS
  // ========================================

  describe('Boundary Conditions', () => {
    it('should handle very large dataset (1000 employees)', () => {
      const largeDataset = Array.from({ length: 1000 }, (_, i) => ({
        EmpOID: i,
        EmployeeNumber: `EMP${i.toString().padStart(4, '0')}`,
        Name: `Employee ${i}`,
        Department: 'Department',
        JobTitle: 'Job Title',
      }));

      component.filterEmployeeResults({ Employees: largeDataset as any });

      expect(component.employeeList.length).toBe(1000);
      expect(component.loading).toBe(false);
    });

    it('should handle employee with all possible properties', () => {
      const completeEmployee = {
        EmpOID: 123,
        EmployeeNumber: 'EMP123',
        Name: 'Complete, Employee',
        Department: 'Engineering',
        JobTitle: 'Senior Developer',
        customField1: 'value1',
        customField2: 'value2',
      };

      component.filterEmployeeResults({ Employees: [completeEmployee as any] });

      expect(component.employeeList[0].OID).toBe(123);
      expect(component.employeeList[0].Code).toBe('EMP123');
      expect(component.employeeList[0].Name).toBe('Complete, Employee');
      expect(component.employeeList[0].Department).toBe('Engineering');
      expect(component.employeeList[0].JobTitle).toBe('Senior Developer');
    });

    it('should handle employee with minimal properties', () => {
      const minimalEmployee = { EmpOID: 1 };

      component.filterEmployeeResults({ Employees: [minimalEmployee as any] });

      expect(component.employeeList[0].OID).toBe(1);
      expect(component.employeeList[0].Code).toBe('');
      expect(component.employeeList[0].Name).toBe('');
    });

    it('should handle mixed data types in employee objects', () => {
      const mixedEmployee = {
        EmpOID: 123,
        EmployeeNumber: 'EMP123',
        Name: 'Employee, Name',
        Department: 'Department',
        JobTitle: 'Title',
        numericField: 42,
        booleanField: true,
        nullField: null,
        undefinedField: undefined,
      };

      component.filterEmployeeResults({ Employees: [mixedEmployee as any] });

      expect(component.employeeList[0].OID).toBe(123);
      expect(component.employeeList[0].Code).toBe('EMP123');
    });

    it('should handle special characters in employee names', () => {
      const specialCharsEmployee = {
        EmpOID: 1,
        EmployeeNumber: "O'Brien-123",
        Name: "O'Brien, Seán José",
        Department: 'IT & Engineering',
        JobTitle: 'Developer/Analyst',
      };

      component.filterEmployeeResults({ Employees: [specialCharsEmployee as any] });

      expect(component.employeeList[0].Code).toBe("O'Brien-123");
      expect(component.employeeList[0].Name).toBe("O'Brien, Seán José");
      expect(component.employeeList[0].Department).toBe('IT & Engineering');
    });

    it('should handle very long employee names and departments', () => {
      const longTextEmployee = {
        EmpOID: 1,
        EmployeeNumber: 'EMP001',
        Name: 'A'.repeat(200),
        Department: 'B'.repeat(200),
        JobTitle: 'C'.repeat(200),
      };

      component.filterEmployeeResults({ Employees: [longTextEmployee as any] });

      expect(component.employeeList[0].Name.length).toBe(200);
      expect(component.employeeList[0].Department.length).toBe(200);
      expect(component.employeeList[0].JobTitle.length).toBe(200);
    });
  });
});
