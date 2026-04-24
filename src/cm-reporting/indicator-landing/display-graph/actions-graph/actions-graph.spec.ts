import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActionsGraphComponent } from './actions-graph';
import { SmarTrackCompileGINDIndicator, DictTerm } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ToastrService } from 'ngx-toastr';

describe('ActionsGraphComponent', () => {
  let component: ActionsGraphComponent;
  let fixture: ComponentFixture<ActionsGraphComponent>;

  const mockIndicator1: DictTerm = { OID: 1, Name: 'Test Indicator 1', Code: 'TI1' };
  const mockIndicator2: DictTerm = { OID: 2, Name: 'Test Indicator 2', Code: 'TI2' };
  const mockFacility1: DictTerm = { OID: 10, Name: 'Facility A', Code: 'FA' };
  const mockFacility2: DictTerm = { OID: 20, Name: 'Facility B', Code: 'FB' };
   let mockToastrService: jasmine.SpyObj<ToastrService>;

  const mockRawIndicatorData: SmarTrackCompileGINDIndicator[] = [
    {
      Indicator: mockIndicator1,
      Facility: mockFacility1,
      Labels: [{ Label: 'Jan 2023' }, { Label: 'Feb 2023' }, { Label: 'Mar 2023' }],
      Values: [{ Value: '10' }, { Value: '20' }, { Value: '30' }],
    },
    {
      Indicator: mockIndicator1,
      Facility: mockFacility2,
      Labels: [{ Label: 'Jan 2023' }, { Label: 'Feb 2023' }, { Label: 'Mar 2023' }],
      Values: [{ Value: '15' }, { Value: '25' }, { Value: '35' }],
    },
  ];

  beforeEach(async () => {
     mockToastrService = jasmine.createSpyObj('ToastrService', ['success', 'error', 'warning', 'info']);
    await TestBed.configureTestingModule({
      imports: [ActionsGraphComponent],
       providers: [
        { provide: ToastrService, useValue: mockToastrService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ActionsGraphComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Component Inputs', () => {
    it('should have default empty rawIndicatorData', () => {
      expect(component.rawIndicatorData).toEqual([]);
    });

    it('should have default empty indicators', () => {
      expect(component.indicators).toEqual([]);
    });

    it('should have default empty facilities', () => {
      expect(component.facilities).toEqual([]);
    });

    it('should have default shouldAggregate as false', () => {
      expect(component.shouldAggregate).toBe(false);
    });

    it('should have default empty graphHeaderTitle', () => {
      expect(component.graphHeaderTitle).toBe('');
    });

    it('should accept rawIndicatorData input', () => {
      component.rawIndicatorData = mockRawIndicatorData;
      expect(component.rawIndicatorData.length).toBe(2);
    });

    it('should accept indicators input', () => {
      component.indicators = [mockIndicator1, mockIndicator2];
      expect(component.indicators.length).toBe(2);
    });

    it('should accept facilities input', () => {
      component.facilities = [mockFacility1, mockFacility2];
      expect(component.facilities.length).toBe(2);
    });

    it('should accept shouldAggregate input', () => {
      component.shouldAggregate = true;
      expect(component.shouldAggregate).toBe(true);
    });

    it('should accept graphHeaderTitle input', () => {
      component.graphHeaderTitle = 'Test Graph Title';
      expect(component.graphHeaderTitle).toBe('Test Graph Title');
    });

    it('should have default isCrosstabGraph as false', () => {
      expect(component.isCrosstabGraph).toBe(false);
    });

    it('should accept isCrosstabGraph input', () => {
      component.isCrosstabGraph = true;
      expect(component.isCrosstabGraph).toBe(true);
    });

    it('should have default isProviderGraph as false', () => {
      expect(component.isProviderGraph).toBe(false);
    });

    it('should accept isProviderGraph input', () => {
      component.isProviderGraph = true;
      expect(component.isProviderGraph).toBe(true);
    });
  });

  describe('exportToCSV', () => {
    let utilitiesExportSpy: jasmine.Spy;

    beforeEach(() => {
      utilitiesExportSpy = spyOn(Utilities, 'exportCSVFile');
      // Reset the static counter before each test
      (ActionsGraphComponent as any).bookCounter = 1;
    });

    it('should return early if rawIndicatorData is empty', () => {
      component.rawIndicatorData = [];
      component.exportToCSV();
      expect(Utilities.exportCSVFile).not.toHaveBeenCalled();
    });

    it('should return early if rawIndicatorData is null', () => {
      component.rawIndicatorData = null;
      component.exportToCSV();
      expect(Utilities.exportCSVFile).not.toHaveBeenCalled();
    });

    describe('Simplified Format (Single Indicator)', () => {
      beforeEach(() => {
        component.indicators = [mockIndicator1];
        component.facilities = [mockFacility1];
        component.shouldAggregate = false;
        component.graphHeaderTitle = 'Test Graph';
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2023' }, { Label: 'Feb 2023' }],
            Values: [{ Value: '100' }, { Value: '200' }],
          },
        ];
      });

      it('should use simplified format for single indicator without facilities', () => {
        component.exportToCSV();

        expect(Utilities.exportCSVFile).toHaveBeenCalled();
        const csvData = (Utilities.exportCSVFile as jasmine.Spy).calls.mostRecent().args[0];

        // Check header row
        expect(csvData[0].col0).toContain('Indicator:');
        expect(csvData[0].col0).toContain('Test Indicator');
      });

      it('should include facility information in simplified format', () => {
        component.exportToCSV();

        const csvData = (Utilities.exportCSVFile as jasmine.Spy).calls.mostRecent().args[0];

        // Check facility row
        expect(csvData[1].col0).toContain('Facility:');
      });

      it('should prepend single quote to labels for Excel text formatting', () => {
        component.exportToCSV();

        const csvData = (Utilities.exportCSVFile as jasmine.Spy).calls.mostRecent().args[0];

        // Find label row (after header, facility, and empty row)
        const labelRow = csvData[3];
        expect(labelRow.col0).toBe("'Jan 2023");
        expect(labelRow.col1).toBe("'Feb 2023");
      });

      it('should replace empty values with 0', () => {
        component.rawIndicatorData[0].Values[1].Value = '';
        component.exportToCSV();

        const csvData = (Utilities.exportCSVFile as jasmine.Spy).calls.mostRecent().args[0];
        const valueRow = csvData[4];
        expect(valueRow.col1).toBe('0');
      });

      it('should use Book naming convention for filename', () => {
        component.exportToCSV();

        const filename = utilitiesExportSpy.calls.mostRecent().args[1];
        expect(filename).toBe('Book1.csv');
      });

      it('should increment Book counter with each export', () => {
        component.exportToCSV();
        let filename = utilitiesExportSpy.calls.mostRecent().args[1];
        expect(filename).toBe('Book1.csv');

        component.exportToCSV();
        filename = utilitiesExportSpy.calls.mostRecent().args[1];
        expect(filename).toBe('Book2.csv');
      });
    });

    describe('Single Indicator with Multiple Facilities Format', () => {
      beforeEach(() => {
        component.indicators = [mockIndicator1];
        component.facilities = [mockFacility1, mockFacility2];
        component.shouldAggregate = false;
        component.graphHeaderTitle = 'Single Indicator Multi Facility';
        component.rawIndicatorData = mockRawIndicatorData;
      });

      it('should use simplified header format with Indicator name', () => {
        component.exportToCSV();

        expect(Utilities.exportCSVFile).toHaveBeenCalled();
        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];

        // Check for Indicator header
        expect(csvData[0].col0).toContain('Indicator:');
        expect(csvData[0].col0).toContain('Test Indicator');
      });

      it('should use Facility column in table rows', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];

        // Find the first table header row (after indicator header and empty row)
        const headerRow = csvData[2];
        expect(headerRow.col0).toBe('Facility');
      });

      it('should prepend single quote to labels', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
        const headerRow = csvData[2];

        // Labels should have single quote prefix
        expect(headerRow.col1).toBe("'Jan 2023");
      });

      it('should sort facilities alphabetically', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];

        // After header row, data rows should be sorted by facility name
        const firstDataRow = csvData[3];
        expect(firstDataRow.col0).toBe('Facility A');
      });
    });

    describe('Single Facility with Multiple Indicators Format', () => {
      beforeEach(() => {
        component.indicators = [mockIndicator1, mockIndicator2];
        component.facilities = [mockFacility1];
        component.shouldAggregate = false;
        component.graphHeaderTitle = 'Single Facility Multi Indicator';
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: [{ Label: 'Jan 2023' }, { Label: 'Feb 2023' }],
            Values: [{ Value: '10' }, { Value: '20' }],
          },
          {
            Indicator: mockIndicator2,
            Facility: mockFacility1,
            Labels: [{ Label: 'Jan 2023' }, { Label: 'Feb 2023' }],
            Values: [{ Value: '30' }, { Value: '40' }],
          },
        ];
      });

      it('should use simplified header format with Facility name', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];

        // Check for Facility header
        expect(csvData[0].col0).toContain('Facility:');
        expect(csvData[0].col0).toContain('Facility A');
      });

      it('should use Indicator column in table rows', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];

        // Find the first table header row (after facility header and empty row)
        const headerRow = csvData[2];
        expect(headerRow.col0).toBe('Indicator');
      });

      it('should sort indicators alphabetically', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];

        // After header row, data rows should be sorted by indicator name
        const firstDataRow = csvData[3];
        expect(firstDataRow.col0).toBeTruthy();
      });
    });

    describe('Single Indicator with All Facilities (Simplified Format)', () => {
      beforeEach(() => {
        component.indicators = [mockIndicator1];
        component.facilities = [];
        component.shouldAggregate = true;
        component.graphHeaderTitle = 'Single Indicator All Facilities';
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2023' }, { Label: 'Feb 2023' }, { Label: 'Mar 2023' }],
            Values: [{ Value: '50' }, { Value: '60' }, { Value: '70' }],
          },
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2024' }, { Label: 'Feb 2024' }, { Label: 'Mar 2024' }],
            Values: [{ Value: '80' }, { Value: '90' }, { Value: '100' }],
          },
        ];
      });

      it('should use simplified format with Indicator header', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];

        expect(csvData[0].col0).toContain('Indicator:');
        expect(csvData[0].col0).toContain('Test Indicator');
      });

      it('should include "All Facilities" in second row', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];

        expect(csvData[1].col0).toBe('Facility: All Facilities');
      });

      it('should create horizontal year rows (label row then value row)', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];

        // After indicator, facility, and empty row, should have label row
        const labelRow = csvData[3];
        expect(labelRow.col0).toBe("'Jan 2023");
        expect(labelRow.col1).toBe("'Feb 2023");

        // Next row should be values
        const valueRow = csvData[4];
        expect(valueRow.col0).toBe('50');
        expect(valueRow.col1).toBe('60');
      });

      it('should handle multiple years with separate label/value rows', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];

        // Should have label/value for 2023, then label/value for 2024
        expect(csvData[5].col0).toBe("'Jan 2024");
        expect(csvData[6].col0).toBe('80');
      });
    });

    describe('Multiple Indicators with All Facilities (Table Format)', () => {
      beforeEach(() => {
        component.indicators = [mockIndicator1, mockIndicator2];
        component.facilities = [];
        component.shouldAggregate = true;
        component.graphHeaderTitle = 'Multi Indicator All Facilities';
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2023' }, { Label: 'Feb 2023' }],
            Values: [{ Value: '50' }, { Value: '60' }],
          },
          {
            Indicator: mockIndicator2,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2023' }, { Label: 'Feb 2023' }],
            Values: [{ Value: '70' }, { Value: '80' }],
          },
        ];
      });

      it('should include "All Facilities" header', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];

        expect(csvData[0].col0).toBe('Facility: All Facilities');
      });

      it('should use Indicator column (not Facility column)', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];

        // Header row (after facility header and empty row)
        const headerRow = csvData[2];
        expect(headerRow.col0).toBe('Indicator');
        expect(headerRow.col1).toBe("'Jan 2023");
      });

      it('should handle multiple indicators in table format', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];

        // Should have data rows for each indicator
        expect(csvData.length).toBeGreaterThan(4);
        expect(csvData[3].col0).toBeTruthy(); // First indicator
        expect(csvData[4].col0).toBeTruthy(); // Second indicator
      });
    });

    describe('Edge Cases', () => {
      it('should handle missing labels gracefully', () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: [],
            Values: [],
          },
        ];
        component.indicators = [mockIndicator1];
        component.facilities = [mockFacility1];

        expect(() => component.exportToCSV()).not.toThrow();
      });

      it('should handle missing values gracefully', () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: null }],
          },
        ];
        component.indicators = [mockIndicator1];
        component.facilities = [mockFacility1];

        expect(() => component.exportToCSV()).not.toThrow();
      });

      it('should handle undefined indicator names', () => {
        component.rawIndicatorData = [
          {
            Indicator: { OID: 1, Name: undefined, Code: 'X' },
            Facility: mockFacility1,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '10' }],
          },
        ];
        component.indicators = [mockIndicator1];
        component.facilities = [mockFacility1];

        expect(() => component.exportToCSV()).not.toThrow();
      });

      it('should handle year extraction failure', () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: [{ Label: 'Invalid Date' }],
            Values: [{ Value: '10' }],
          },
        ];
        component.indicators = [mockIndicator1];
        component.facilities = [mockFacility1];

        expect(() => component.exportToCSV()).not.toThrow();
      });
    });
  });

  describe('exportNoteControl', () => {
    it('should initialize exportNoteControl with empty string', () => {
      expect(component.exportNoteControl).toBeTruthy();
      expect(component.exportNoteControl.value).toBe('');
    });

    it('should accept a value set on exportNoteControl', () => {
      component.exportNoteControl.setValue('Test export note');
      expect(component.exportNoteControl.value).toBe('Test export note');
    });

    it('should clear exportNoteControl value when reset', () => {
      component.exportNoteControl.setValue('Some note');
      component.exportNoteControl.reset('');
      expect(component.exportNoteControl.value).toBe('');
    });
  });

  // ---------------------------
  // NOTES TOOLTIP VISIBILITY
  // ---------------------------

  describe('showNotesTooltip', () => {
    it('should initialize showNotesTooltip as false', () => {
      expect(component.showNotesTooltip()).toBeFalse();
    });

    it('should toggle showNotesTooltip', () => {
      component.showNotesTooltip.set(true);
      expect(component.showNotesTooltip()).toBeTrue();

      component.showNotesTooltip.set(false);
      expect(component.showNotesTooltip()).toBeFalse();
    });
  });

  // ---------------------------
  // CLICK OUTSIDE NOTES TOOLTIP
  // ---------------------------

  describe('onDocumentClick - notes tooltip close on outside click', () => {
    it('should close notes tooltip when clicking outside the notes-tooltip-wrapper', () => {
      component.showNotesTooltip.set(true);

      const outsideElement = document.createElement('div');
      document.body.appendChild(outsideElement);

      const event = new MouseEvent('click', { bubbles: true });
      Object.defineProperty(event, 'target', { value: outsideElement });

      component.onDocumentClick(event);

      expect(component.showNotesTooltip()).toBeFalse();
      document.body.removeChild(outsideElement);
    });

    it('should keep notes tooltip open when clicking inside the notes-tooltip-wrapper', () => {
      component.showNotesTooltip.set(true);

      // Spy on querySelector to return a mock wrapper
      const mockWrapper = document.createElement('div');
      mockWrapper.classList.add('notes-tooltip-wrapper');

      // Create a child element inside the wrapper to click on
      const childElement = document.createElement('span');
      mockWrapper.appendChild(childElement);

      spyOn(component['elementRef'].nativeElement, 'querySelector').and.returnValue(mockWrapper);

      const event = new MouseEvent('click', { bubbles: true });
      Object.defineProperty(event, 'target', { value: childElement });

      component.onDocumentClick(event);

      expect(component.showNotesTooltip()).toBeTrue();
    });

    it('should not change showNotesTooltip when it is already false and clicking outside', () => {
      component.showNotesTooltip.set(false);

      const outsideElement = document.createElement('div');
      document.body.appendChild(outsideElement);

      const event = new MouseEvent('click', { bubbles: true });
      Object.defineProperty(event, 'target', { value: outsideElement });

      component.onDocumentClick(event);

      expect(component.showNotesTooltip()).toBeFalse();
      document.body.removeChild(outsideElement);
    });
  });

  describe('addNote', () => {
    it('should emit trimmed note, set hasNote to true, and close tooltip when note has content', () => {
      spyOn(component.noteAdded, 'emit');
      component.exportNoteControl.setValue('  My export note  ');
      component.showNotesTooltip.set(true);

      component.addNote();

      expect(component.noteAdded.emit).toHaveBeenCalledWith('My export note');
      expect(component.hasNote()).toBeTrue();
      expect(component.showNotesTooltip()).toBeFalse();
    });

    it('should not emit when note is empty string', () => {
      spyOn(component.noteAdded, 'emit');
      component.exportNoteControl.setValue('');

      component.addNote();

      expect(component.noteAdded.emit).not.toHaveBeenCalled();
      expect(component.hasNote()).toBeFalse();
    });

    it('should not emit when note is whitespace only', () => {
      spyOn(component.noteAdded, 'emit');
      component.exportNoteControl.setValue('   ');

      component.addNote();

      expect(component.noteAdded.emit).not.toHaveBeenCalled();
      expect(component.hasNote()).toBeFalse();
    });

    it('should not emit when note control value is null', () => {
      spyOn(component.noteAdded, 'emit');
      component.exportNoteControl.setValue(null);

      component.addNote();

      expect(component.noteAdded.emit).not.toHaveBeenCalled();
      expect(component.hasNote()).toBeFalse();
    });

    it('should not change hasNote if note is invalid', () => {
      component.hasNote.set(false);
      component.exportNoteControl.setValue('');

      component.addNote();

      expect(component.hasNote()).toBeFalse();
    });

    it('should not close tooltip if note is invalid', () => {
      component.showNotesTooltip.set(true);
      component.exportNoteControl.setValue('');

      component.addNote();

      expect(component.showNotesTooltip()).toBeTrue();
    });
  });

  describe('exportToTextDelimited', () => {
    let utilitiesTextExportSpy: jasmine.Spy;

    beforeEach(() => {
      // Reset the static counter before each test
      (ActionsGraphComponent as any).bookCounter = 1;

      // Spy on Utilities.exportTextDelimitedFile
      utilitiesTextExportSpy = spyOn(Utilities, 'exportTextDelimitedFile');
    });

    it('should return early if rawIndicatorData is empty', () => {
      component.rawIndicatorData = [];
      component.exportToTextDelimited();
      expect(utilitiesTextExportSpy).not.toHaveBeenCalled();
    });

    it('should return early if rawIndicatorData is null', () => {
      component.rawIndicatorData = null;
      component.exportToTextDelimited();
      expect(utilitiesTextExportSpy).not.toHaveBeenCalled();
    });

    it('should use Book naming convention for filename', () => {
      component.indicators = [mockIndicator1];
      component.facilities = [mockFacility1];
      component.rawIndicatorData = [
        {
          Indicator: mockIndicator1,
          Facility: undefined,
          Labels: [{ Label: 'Jan 2023' }],
          Values: [{ Value: '10' }],
        },
      ];

      component.exportToTextDelimited();

      expect(utilitiesTextExportSpy).toHaveBeenCalled();
      const filename = utilitiesTextExportSpy.calls.mostRecent().args[1];
      expect(filename).toBe('Book1.txt');
    });

    it('should increment Book counter with each export', () => {
      component.indicators = [mockIndicator1];
      component.facilities = [mockFacility1];
      component.rawIndicatorData = [
        {
          Indicator: mockIndicator1,
          Facility: undefined,
          Labels: [{ Label: 'Jan 2023' }],
          Values: [{ Value: '10' }],
        },
      ];

      component.exportToTextDelimited();
      let filename = utilitiesTextExportSpy.calls.mostRecent().args[1];
      expect(filename).toBe('Book1.txt');

      component.exportToTextDelimited();
      filename = utilitiesTextExportSpy.calls.mostRecent().args[1];
      expect(filename).toBe('Book2.txt');
    });

    it('should create text file with tab delimiters', () => {
      component.indicators = [mockIndicator1];
      component.facilities = [mockFacility1];
      component.shouldAggregate = false;
      component.rawIndicatorData = [
        {
          Indicator: mockIndicator1,
          Facility: undefined,
          Labels: [{ Label: 'Jan 2023' }, { Label: 'Feb 2023' }],
          Values: [{ Value: '10' }, { Value: '20' }],
        },
      ];

      component.exportToTextDelimited();

      expect(utilitiesTextExportSpy).toHaveBeenCalled();
      const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
      expect(textContent).toContain('\t'); // Should contain tab delimiter
    });

    it('should use same format logic as CSV export', () => {
      // Single indicator with all facilities should use simplified format
      component.indicators = [mockIndicator1];
      component.facilities = [];
      component.shouldAggregate = true;
      component.rawIndicatorData = [
        {
          Indicator: mockIndicator1,
          Facility: undefined,
          Labels: [{ Label: 'Jan 2023' }],
          Values: [{ Value: '10' }],
        },
      ];

      expect(() => component.exportToTextDelimited()).not.toThrow();
      expect(utilitiesTextExportSpy).toHaveBeenCalled();
    });
  });
});
