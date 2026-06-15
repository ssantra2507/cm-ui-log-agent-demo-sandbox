import { TestBed } from '@angular/core/testing';

import { CmCaseManagementService } from './cm-case-management.service';
import { UntypedFormArray, UntypedFormControl, UntypedFormGroup } from '@angular/forms';

describe('CmCaseManagementService', () => {
  let service: CmCaseManagementService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(CmCaseManagementService);
  });

  // ---------------------------
  // CREATION & INITIAL STATE
  // ---------------------------

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should initialize expandedRowIndex to 0', () => {
    expect(service.expandedRowIndex).toBe(0);
  });

  it('should initialize switchPayerboolean to false', () => {
    expect(service.switchPayerboolean).toBeFalse();
  });

  it('should initialize expandStatus with ID -1 and Status false', () => {
    expect(service.expandStatus).toEqual({ ID: -1, Status: false });
  });

  it('should initialize customGridState with all grid types', () => {
    expect(service.customGridState.DepartmentAttribution).toBeDefined();
    expect(service.customGridState.NonAttributedCauses).toBeDefined();
    expect(service.customGridState.PhysicianAttribution).toBeDefined();
    expect(service.customGridState.Appeals).toBeDefined();
    expect(service.customGridState.Entry).toBeDefined();
    expect(service.customGridState.ShippingInformation).toBeDefined();
    expect(service.customGridState.Causes).toBeDefined();
  });

  // ---------------------------
  // ADD NEW ROW
  // ---------------------------

  it('should emit data via setNewRow and receive via getNewRow', (done) => {
    const testData = { controlName: 'test', index: 1 };
    service.getNewRow().subscribe((data) => {
      expect(data).toEqual(testData);
      done();
    });
    service.setNewRow(testData);
  });

  it('should emit string via setNewRow', (done) => {
    service.getNewRow().subscribe((data) => {
      expect(data).toBe('test');
      done();
    });
    service.setNewRow('test');
  });

  // ---------------------------
  // GRID SELECTION
  // ---------------------------

  it('should emit grid selection via updateGridSelection', (done) => {
    service.gridSelection$.subscribe((data) => {
      expect(data.event).toBe(2 as any);
      expect(data.gridname).toBe('Appeals');
      done();
    });
    service.updateGridSelection(2, 'Appeals');
  });

  it('should emit grid selection with different grid name', (done) => {
    service.gridSelection$.subscribe((data) => {
      expect(data.event).toBe(0 as any);
      expect(data.gridname).toBe('Causes');
      done();
    });
    service.updateGridSelection(0, 'Causes');
  });

  // ---------------------------
  // DUPLICATE ROW
  // ---------------------------

  it('should emit duplicate row data via setNewDuplicateRow and receive via getNewDuplicateRow', (done) => {
    service.getNewDuplicateRow().subscribe((data: any) => {
      expect(data.controlName).toBe('CertHistory');
      expect(data.index).toBe(3);
      expect(data.grid).toBe('certGrid');
      done();
    });
    service.setNewDuplicateRow('CertHistory', 3, 'certGrid');
  });

  it('should emit duplicate row data without grid parameter', (done) => {
    service.getNewDuplicateRow().subscribe((data: any) => {
      expect(data.controlName).toBe('Appeals');
      expect(data.index).toBe(0);
      expect(data.grid).toBeUndefined();
      done();
    });
    service.setNewDuplicateRow('Appeals', 0);
  });

  // ---------------------------
  // DELETE ROW
  // ---------------------------

  it('should emit delete row data via setDeleteRow and receive via getDeleteRow', (done) => {
    service.getDeleteRow().subscribe((data: any) => {
      expect(data.controlName).toBe('ShippingInfo');
      expect(data.rowID).toBe(5);
      done();
    });
    service.setDeleteRow('ShippingInfo', 5);
  });

  it('should emit delete row data without rowID', (done) => {
    service.getDeleteRow().subscribe((data: any) => {
      expect(data.controlName).toBe('Appeals');
      expect(data.rowID).toBeUndefined();
      done();
    });
    service.setDeleteRow('Appeals');
  });

  // ---------------------------
  // ENTRY ROW
  // ---------------------------

  it('should emit entry row value via setEntryRow', (done) => {
    service.addEntrySubscription.subscribe((data) => {
      expect(data).toBe(2);
      done();
    });
    service.setEntryRow(2);
  });

  // ---------------------------
  // TAB SWITCHED
  // ---------------------------

  it('should emit tab switched data via setIsTabSwitched and receive via getIsTabSwitched', (done) => {
    service.getIsTabSwitched().subscribe((data) => {
      expect(data).toBe('General');
      done();
    });
    service.setIsTabSwitched('General');
  });

  it('should emit numeric tab data', (done) => {
    service.getIsTabSwitched().subscribe((data) => {
      expect(data).toBe(1);
      done();
    });
    service.setIsTabSwitched(1);
  });

  // ---------------------------
  // calculateTotalDays
  // ---------------------------

  it('should calculate total days from form array', () => {
    const formArray = new UntypedFormArray([
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl(1) }),
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl(2) }),
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl(3) }),
    ]);
    const result = service.calculateTotalDays(formArray, 'DepartmentDays');
    expect(result).toBe(6);
  });

  it('should return 0 for empty form array', () => {
    const formArray = new UntypedFormArray([]);
    const result = service.calculateTotalDays(formArray, 'DepartmentDays');
    expect(result).toBe(0);
  });

  it('should return 0 for null form', () => {
    const result = service.calculateTotalDays(null, 'DepartmentDays');
    expect(result).toBe(0);
  });

  it('should return 0 for undefined form', () => {
    const result = service.calculateTotalDays(undefined, 'DepartmentDays');
    expect(result).toBe(0);
  });

  it('should skip null/empty control values in calculation', () => {
    const formArray = new UntypedFormArray([
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl(5) }),
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl(null) }),
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl('') }),
      new UntypedFormGroup({ DepartmentDays: new UntypedFormControl(10) }),
    ]);
    const result = service.calculateTotalDays(formArray, 'DepartmentDays');
    expect(result).toBe(15);
  });

  it('should handle string numeric values in calculation', () => {
    const formArray = new UntypedFormArray([
      new UntypedFormGroup({ CertDays: new UntypedFormControl('3') }),
      new UntypedFormGroup({ CertDays: new UntypedFormControl('7') }),
    ]);
    const result = service.calculateTotalDays(formArray, 'CertDays');
    expect(result).toBe(10);
  });

  it('should handle missing form control in group', () => {
    const formArray = new UntypedFormArray([
      new UntypedFormGroup({ OtherField: new UntypedFormControl(5) }),
    ]);
    const result = service.calculateTotalDays(formArray, 'DepartmentDays');
    expect(result).toBe(0);
  });

  it('should handle single item form array', () => {
    const formArray = new UntypedFormArray([
      new UntypedFormGroup({ Days: new UntypedFormControl(42) }),
    ]);
    const result = service.calculateTotalDays(formArray, 'Days');
    expect(result).toBe(42);
  });

  // ---------------------------
  // getAttachmentHeader
  // ---------------------------

  it('should return -- when all fields are empty', () => {
    const rowData = new Map<string, any>();
    rowData.set('TypeOfDaysAD', { value: { Name: '' } });
    rowData.set('DateOfADDaysBegin', { value: '' });
    rowData.set('DateOfADDaysEnd', { value: '' });
    const result = service.getAttachmentHeader(rowData);
    expect(result).toBe('--');
  });

  it('should return -- when rowData has no entries', () => {
    const rowData = new Map<string, any>();
    const result = service.getAttachmentHeader(rowData);
    expect(result).toBe('--');
  });

  it('should return type only when only TypeOfDaysAD is set', () => {
    const rowData = new Map<string, any>();
    rowData.set('TypeOfDaysAD', { value: { Name: 'Avoidable' } });
    rowData.set('DateOfADDaysBegin', { value: '' });
    rowData.set('DateOfADDaysEnd', { value: '' });
    const result = service.getAttachmentHeader(rowData);
    expect(result).toBe('Avoidable');
  });

  it('should return type with begin date', () => {
    const rowData = new Map<string, any>();
    rowData.set('TypeOfDaysAD', { value: { Name: 'Denied' } });
    rowData.set('DateOfADDaysBegin', { value: '01/01/2025' });
    rowData.set('DateOfADDaysEnd', { value: '' });
    const result = service.getAttachmentHeader(rowData);
    expect(result).toBe('Denied | 01/01/2025 - ');
  });

  it('should return type with end date', () => {
    const rowData = new Map<string, any>();
    rowData.set('TypeOfDaysAD', { value: { Name: 'Denied' } });
    rowData.set('DateOfADDaysBegin', { value: '' });
    rowData.set('DateOfADDaysEnd', { value: '01/31/2025' });
    const result = service.getAttachmentHeader(rowData);
    expect(result).toBe('Denied |  - 01/31/2025');
  });

  it('should return type with both dates', () => {
    const rowData = new Map<string, any>();
    rowData.set('TypeOfDaysAD', { value: { Name: 'Avoidable' } });
    rowData.set('DateOfADDaysBegin', { value: '01/01/2025' });
    rowData.set('DateOfADDaysEnd', { value: '01/31/2025' });
    const result = service.getAttachmentHeader(rowData);
    expect(result).toBe('Avoidable | 01/01/2025 - 01/31/2025');
  });

  it('should return dates only when no type is set', () => {
    const rowData = new Map<string, any>();
    rowData.set('TypeOfDaysAD', { value: { Name: '' } });
    rowData.set('DateOfADDaysBegin', { value: '01/01/2025' });
    rowData.set('DateOfADDaysEnd', { value: '01/31/2025' });
    const result = service.getAttachmentHeader(rowData);
    expect(result).toBe('01/01/2025 - 01/31/2025');
  });

  it('should handle date values with Name property (object dates)', () => {
    const rowData = new Map<string, any>();
    rowData.set('TypeOfDaysAD', { value: { Name: 'Avoidable' } });
    rowData.set('DateOfADDaysBegin', { value: { Name: '02/15/2025' } });
    rowData.set('DateOfADDaysEnd', { value: { Name: '03/15/2025' } });
    const result = service.getAttachmentHeader(rowData);
    expect(result).toBe('Avoidable | 02/15/2025 - 03/15/2025');
  });

  it('should handle begin date only without type', () => {
    const rowData = new Map<string, any>();
    rowData.set('TypeOfDaysAD', { value: { Name: '' } });
    rowData.set('DateOfADDaysBegin', { value: '03/01/2025' });
    rowData.set('DateOfADDaysEnd', { value: '' });
    const result = service.getAttachmentHeader(rowData);
    expect(result).toBe('03/01/2025 - ');
  });

  it('should handle end date only without type', () => {
    const rowData = new Map<string, any>();
    rowData.set('TypeOfDaysAD', { value: { Name: '' } });
    rowData.set('DateOfADDaysBegin', { value: '' });
    rowData.set('DateOfADDaysEnd', { value: '03/31/2025' });
    const result = service.getAttachmentHeader(rowData);
    expect(result).toBe(' - 03/31/2025');
  });

  it('should handle null rowData gracefully', () => {
    const result = service.getAttachmentHeader(null);
    expect(result).toBe('--');
  });

  it('should handle undefined rowData gracefully', () => {
    const result = service.getAttachmentHeader(undefined);
    expect(result).toBe('--');
  });
});
