import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ProcessorsTabComponent } from './processors-tab.component';
import { ProcStatusProcessor } from 'projects/cm-midas-api';

describe('ProcessorsTabComponent', () => {
  let component: ProcessorsTabComponent;
  let fixture: ComponentFixture<ProcessorsTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProcessorsTabComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ProcessorsTabComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize processors as empty array', () => {
      expect(component.processors).toEqual([]);
    });

    it('should have emptyPlaceholder set', () => {
      expect(component['emptyPlaceholder']).toBe('—');
    });

    it('should initialize sortField as empty string', () => {
      expect(component['sortField']()).toBe('');
    });

    it('should initialize sortOrder as 1 (ascending)', () => {
      expect(component['sortOrder']()).toBe(1);
    });
  });

  describe('@Input processors', () => {
    it('should accept processors array', () => {
      // @Input() assignment
      const mockProcessors: ProcStatusProcessor[] = [
        { Name: 'CACHE1', Status: 'Running' },
        { Name: 'CACHE2', Status: 'Stopped' },
      ];

      component.processors = mockProcessors;
      fixture.detectChanges();

      expect(component.processors).toEqual(mockProcessors);
      expect(component.processors.length).toBe(2);
    });

    it('should handle empty processors array', () => {
      component.processors = [];
      fixture.detectChanges();

      expect(component.processors).toEqual([]);
    });
  });

  describe('onSort', () => {
    it('should update sortField signal when header clicked', () => {
      // Test onSort updating sortField
      const event = { field: 'Name', order: 1 };

      component['onSort'](event);

      expect(component['sortField']()).toBe('Name');
    });

    it('should update sortOrder signal when header clicked', () => {
      const event = { field: 'Status', order: -1 };

      component['onSort'](event);

      expect(component['sortOrder']()).toBe(-1);
    });

    it('should update both signals together', () => {
      const event = { field: 'Backlog', order: 1 };

      component['onSort'](event);

      expect(component['sortField']()).toBe('Backlog');
      expect(component['sortOrder']()).toBe(1);
    });

    it('should handle sort order toggle (ascending to descending)', () => {
      component['onSort']({ field: 'Name', order: 1 });
      expect(component['sortOrder']()).toBe(1);

      component['onSort']({ field: 'Name', order: -1 });
      expect(component['sortOrder']()).toBe(-1);
    });
  });

  describe('cellText', () => {
    it('should return value when non-empty string', () => {
      // Test happy path
      expect(component['cellText']('Some Value')).toBe('Some Value');
    });

    it('should return placeholder when value is null', () => {
      expect(component['cellText'](null)).toBe('—');
    });

    it('should return placeholder when value is undefined', () => {
      expect(component['cellText'](undefined)).toBe('—');
    });

    it('should return placeholder when value is empty string', () => {
      expect(component['cellText']('')).toBe('—');
    });

    it('should return placeholder when value is whitespace only', () => {
      expect(component['cellText']('   ')).toBe('—');
    });

    it('should return value when it contains whitespace but also text', () => {
      expect(component['cellText']('  text  ')).toBe('  text  ');
    });

    it('should handle complex server-formatted string', () => {
      const complexValue = '4765 - 9/16/2026 2:33 PM';
      expect(component['cellText'](complexValue)).toBe(complexValue);
    });
  });

  describe('statusClass', () => {
    it('should return psm-status-running for RUNNING status', () => {
      // Test RUNNING case
      expect(component['statusClass']('RUNNING')).toBe('psm-status-running');
    });

    it('should return psm-status-running for case-insensitive RUNNING', () => {
      expect(component['statusClass']('Running')).toBe('psm-status-running');
      expect(component['statusClass']('running')).toBe('psm-status-running');
      expect(component['statusClass']('RuNnInG')).toBe('psm-status-running');
    });

    it('should return psm-status-stopped for STOPPED status', () => {
      expect(component['statusClass']('STOPPED')).toBe('psm-status-stopped');
    });

    it('should return psm-status-stopped for case-insensitive STOPPED', () => {
      expect(component['statusClass']('Stopped')).toBe('psm-status-stopped');
      expect(component['statusClass']('stopped')).toBe('psm-status-stopped');
      expect(component['statusClass']('StOpPeD')).toBe('psm-status-stopped');
    });

    it('should return psm-status-other for other status values', () => {
      expect(component['statusClass']('IDLE')).toBe('psm-status-other');
      expect(component['statusClass']('UNKNOWN')).toBe('psm-status-other');
      expect(component['statusClass']('PAUSED')).toBe('psm-status-other');
    });

    it('should return psm-status-other for null status', () => {
      expect(component['statusClass'](null)).toBe('psm-status-other');
    });

    it('should return psm-status-other for undefined status', () => {
      expect(component['statusClass'](undefined)).toBe('psm-status-other');
    });

    it('should return psm-status-other for empty string status', () => {
      expect(component['statusClass']('')).toBe('psm-status-other');
    });

    it('should return psm-status-other for whitespace-only status', () => {
      expect(component['statusClass']('   ')).toBe('psm-status-other');
    });

    it('should handle status with leading/trailing whitespace', () => {
      expect(component['statusClass']('  RUNNING  ')).toBe('psm-status-running');
      expect(component['statusClass']('  STOPPED  ')).toBe('psm-status-stopped');
    });
  });

  describe('trackByName', () => {
    it('should return Name when row has Name', () => {
      // Test trackBy function
      const row: ProcStatusProcessor = { Name: 'CACHE1', Status: 'Running' };
      expect(component['trackByName'](1, row)).toBe('CACHE1');
    });

    it('should return string index when row Name is null', () => {
      const row: ProcStatusProcessor = { Name: null as any, Status: 'Running' };
      expect(component['trackByName'](5, row)).toBe('5');
    });

    it('should return string index when row Name is undefined', () => {
      const row: ProcStatusProcessor = { Name: undefined, Status: 'Running' };
      expect(component['trackByName'](3, row)).toBe('3');
    });

    it('should return string index when row is null', () => {
      expect(component['trackByName'](2, null as any)).toBe('2');
    });

    it('should handle index 0', () => {
      // Test 0 index case (falsy but valid)
      const row: ProcStatusProcessor = { Name: undefined, Status: 'Running' };
      expect(component['trackByName'](0, row)).toBe('0');
    });
  });
});
