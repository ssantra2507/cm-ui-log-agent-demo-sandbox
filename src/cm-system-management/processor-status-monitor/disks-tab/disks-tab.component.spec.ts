import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { DisksTabComponent } from './disks-tab.component';
import { ProcStatusDrive } from 'projects/cm-midas-api';

describe('DisksTabComponent', () => {
  let component: DisksTabComponent;
  let fixture: ComponentFixture<DisksTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DisksTabComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(DisksTabComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize disks as empty array', () => {
      expect(component.disks).toEqual([]);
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

  describe('@Input disks', () => {
    it('should accept disks array', () => {
      // @Input() assignment
      const mockDisks: ProcStatusDrive[] = [
        { DriveLetter: 'C:', FreeSpace: '100 GB' },
        { DriveLetter: 'D:', FreeSpace: '250 GB' },
      ];

      component.disks = mockDisks;
      fixture.detectChanges();

      expect(component.disks).toEqual(mockDisks);
      expect(component.disks.length).toBe(2);
    });

    it('should handle empty disks array', () => {
      component.disks = [];
      fixture.detectChanges();

      expect(component.disks).toEqual([]);
    });
  });

  describe('onSort', () => {
    it('should update sortField signal when header clicked', () => {
      // Test onSort updating sortField
      const event = { field: 'DriveLetter', order: 1 };

      component['onSort'](event);

      expect(component['sortField']()).toBe('DriveLetter');
    });

    it('should update sortOrder signal when header clicked', () => {
      const event = { field: 'FreeSpace', order: -1 };

      component['onSort'](event);

      expect(component['sortOrder']()).toBe(-1);
    });

    it('should update both signals together', () => {
      const event = { field: 'DriveLetter', order: 1 };

      component['onSort'](event);

      expect(component['sortField']()).toBe('DriveLetter');
      expect(component['sortOrder']()).toBe(1);
    });

    it('should handle sort order toggle (ascending to descending)', () => {
      component['onSort']({ field: 'FreeSpace', order: 1 });
      expect(component['sortOrder']()).toBe(1);

      component['onSort']({ field: 'FreeSpace', order: -1 });
      expect(component['sortOrder']()).toBe(-1);
    });
  });

  describe('cellText', () => {
    it('should return value when non-empty string', () => {
      // Test happy path
      expect(component['cellText']('100 GB')).toBe('100 GB');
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
      expect(component['cellText']('  250 MB  ')).toBe('  250 MB  ');
    });

    it('should handle server-formatted free space string', () => {
      const formattedValue = '1,234.56 GB';
      expect(component['cellText'](formattedValue)).toBe(formattedValue);
    });
  });

  describe('trackByDrive', () => {
    it('should return DriveLetter when row has DriveLetter', () => {
      // Test trackBy function
      const row: ProcStatusDrive = { DriveLetter: 'C:', FreeSpace: '100 GB' };
      expect(component['trackByDrive'](1, row)).toBe('C:');
    });

    it('should return string index when row DriveLetter is null', () => {
      const row: ProcStatusDrive = { DriveLetter: null as any, FreeSpace: '50 GB' };
      expect(component['trackByDrive'](5, row)).toBe('5');
    });

    it('should return string index when row DriveLetter is undefined', () => {
      const row: ProcStatusDrive = { DriveLetter: undefined, FreeSpace: '200 GB' };
      expect(component['trackByDrive'](3, row)).toBe('3');
    });

    it('should return string index when row is null', () => {
      expect(component['trackByDrive'](2, null as any)).toBe('2');
    });

    it('should handle index 0', () => {
      // Test 0 index case (falsy but valid)
      const row: ProcStatusDrive = { DriveLetter: undefined, FreeSpace: '10 GB' };
      expect(component['trackByDrive'](0, row)).toBe('0');
    });
  });
});
