import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { DatabasesTabComponent } from './databases-tab.component';
import { ProcStatusDatabase } from 'projects/cm-midas-api';

describe('DatabasesTabComponent', () => {
  let component: DatabasesTabComponent;
  let fixture: ComponentFixture<DatabasesTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DatabasesTabComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(DatabasesTabComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize databases as empty array', () => {
      expect(component.databases).toEqual([]);
    });

    it('should have emptyPlaceholder set', () => {
      expect(component['emptyPlaceholder']).toBe('—');
    });

    it('should initialize currentSortColumn as 1', () => {
      expect(component['currentSortColumn']).toBe(1);
    });

    it('should initialize currentSortOrder as 0 (ascending)', () => {
      expect(component['currentSortOrder']).toBe(0);
    });

    it('should have 10 columns defined', () => {
      expect(component['columns'].length).toBe(10);
    });

    it('should have columns with correct structure', () => {
      const firstColumn = component['columns'][0];
      expect(firstColumn.index).toBe(1);
      expect(firstColumn.label).toBe('Database');
      expect(firstColumn.field).toBe('Name');
    });
  });

  describe('@Input databases', () => {
    it('should accept databases array', () => {
      // @Input() assignment
      const mockDatabases: ProcStatusDatabase[] = [
        { Name: 'MIDASDB', CurrentSize: '1024 MB', Status: 'Read/Write' },
        { Name: 'TEMPDB', CurrentSize: '256 MB', Status: 'Read/Write' },
      ];

      component.databases = mockDatabases;
      fixture.detectChanges();

      expect(component.databases).toEqual(mockDatabases);
      expect(component.databases.length).toBe(2);
    });

    it('should handle empty databases array', () => {
      component.databases = [];
      fixture.detectChanges();

      expect(component.databases).toEqual([]);
    });
  });

  describe('@Output sortChanged', () => {
    it('should emit sortChanged when column header clicked', (done) => {
      // @Output() emission test
      component.sortChanged.subscribe((event) => {
        expect(event.column).toBe(2);
        expect(event.order).toBe(0);
        done();
      });

      component['onColumnClick'](2);
    });

    it('should emit toggled order when clicking same column', (done) => {
      // When clicking the same column, order toggles
      component['currentSortColumn'] = 5;
      component['currentSortOrder'] = 1;

      component.sortChanged.subscribe((event) => {
        expect(event.column).toBe(5);
        expect(event.order).toBe(0); // toggled from 1 to 0
        done();
      });

      component['onColumnClick'](5);
    });
  });

  describe('onColumnClick', () => {
    it('should toggle order when clicking same column (0 to 1)', () => {
      // Test toggle ascending to descending
      component['currentSortColumn'] = 3;
      component['currentSortOrder'] = 0;

      component['onColumnClick'](3);

      expect(component['currentSortOrder']).toBe(1);
      expect(component['currentSortColumn']).toBe(3);
    });

    it('should toggle order when clicking same column (1 to 0)', () => {
      // Test toggle descending to ascending
      component['currentSortColumn'] = 3;
      component['currentSortOrder'] = 1;

      component['onColumnClick'](3);

      expect(component['currentSortOrder']).toBe(0);
      expect(component['currentSortColumn']).toBe(3);
    });

    it('should reset to ascending when clicking different column', () => {
      // Test switching columns
      component['currentSortColumn'] = 2;
      component['currentSortOrder'] = 1;

      component['onColumnClick'](5);

      expect(component['currentSortColumn']).toBe(5);
      expect(component['currentSortOrder']).toBe(0);
    });

    it('should switch from column 1 to column 10', () => {
      component['currentSortColumn'] = 1;
      component['currentSortOrder'] = 0;

      component['onColumnClick'](10);

      expect(component['currentSortColumn']).toBe(10);
      expect(component['currentSortOrder']).toBe(0);
    });

    it('should emit sortChanged event with correct parameters', () => {
      spyOn(component.sortChanged, 'emit');

      component['onColumnClick'](4);

      expect(component.sortChanged.emit).toHaveBeenCalledWith({ column: 4, order: 0 });
    });
  });

  describe('cellText', () => {
    it('should return value when non-empty string', () => {
      // Test happy path
      expect(component['cellText']('1024 MB')).toBe('1024 MB');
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
      expect(component['cellText']('  Read/Write  ')).toBe('  Read/Write  ');
    });

    it('should handle server-formatted size string', () => {
      const formattedValue = '1,234.56 MB';
      expect(component['cellText'](formattedValue)).toBe(formattedValue);
    });
  });

  describe('trackByName', () => {
    it('should return Name when row has Name', () => {
      // Test trackBy function
      const row: ProcStatusDatabase = { Name: 'MIDASDB', Status: 'Read/Write' };
      expect(component['trackByName'](1, row)).toBe('MIDASDB');
    });

    it('should return string index when row Name is null', () => {
      const row: ProcStatusDatabase = { Name: null as any, Status: 'Read/Write' };
      expect(component['trackByName'](5, row)).toBe('5');
    });

    it('should return string index when row Name is undefined', () => {
      const row: ProcStatusDatabase = { Name: undefined, Status: 'Read/Write' };
      expect(component['trackByName'](3, row)).toBe('3');
    });

    it('should return string index when row is null', () => {
      expect(component['trackByName'](2, null as any)).toBe('2');
    });

    it('should handle index 0', () => {
      // Test 0 index case (falsy but valid)
      const row: ProcStatusDatabase = { Name: undefined, Status: 'Read/Write' };
      expect(component['trackByName'](0, row)).toBe('0');
    });
  });

  describe('columns array', () => {
    it('should have Database as first column', () => {
      const col = component['columns'][0];
      expect(col.index).toBe(1);
      expect(col.label).toBe('Database');
      expect(col.field).toBe('Name');
    });

    it('should have Directory as last column', () => {
      const col = component['columns'][9];
      expect(col.index).toBe(10);
      expect(col.label).toBe('Directory');
      expect(col.field).toBe('Directory');
    });

    it('should have all column indices in sequence', () => {
      for (let i = 0; i < component['columns'].length; i++) {
        expect(component['columns'][i].index).toBe(i + 1);
      }
    });
  });
});
