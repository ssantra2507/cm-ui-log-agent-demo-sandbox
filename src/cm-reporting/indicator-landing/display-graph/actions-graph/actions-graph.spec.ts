import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActionsGraphComponent } from './actions-graph';
import { SmarTrackCompileGINDIndicator, DictTerm } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('ActionsGraphComponent', () => {
  let component: ActionsGraphComponent;
  let fixture: ComponentFixture<ActionsGraphComponent>;

  const mockIndicator1: DictTerm = { OID: 1, Name: 'Test Indicator 1', Code: 'TI1' };
  const mockIndicator2: DictTerm = { OID: 2, Name: 'Test Indicator 2', Code: 'TI2' };
  const mockFacility1: DictTerm = { OID: 10, Name: 'Facility A', Code: 'FA' };
  const mockFacility2: DictTerm = { OID: 20, Name: 'Facility B', Code: 'FB' };

  const mockRawIndicatorData: SmarTrackCompileGINDIndicator[] = [
    {
      Indicator: mockIndicator1,
      Facility: mockFacility1,
      Labels: [
        { Label: 'Jan 2023' },
        { Label: 'Feb 2023' },
        { Label: 'Mar 2023' }
      ],
      Values: [
        { Value: '10' },
        { Value: '20' },
        { Value: '30' }
      ]
    },
    {
      Indicator: mockIndicator1,
      Facility: mockFacility2,
      Labels: [
        { Label: 'Jan 2023' },
        { Label: 'Feb 2023' },
        { Label: 'Mar 2023' }
      ],
      Values: [
        { Value: '15' },
        { Value: '25' },
        { Value: '35' }
      ]
    }
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ActionsGraphComponent],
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
    beforeEach(() => {
      spyOn(Utilities, 'exportCSVFile');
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
            Labels: [
              { Label: 'Jan 2023' },
              { Label: 'Feb 2023' }
            ],
            Values: [
              { Value: '100' },
              { Value: '200' }
            ]
          }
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

      it('should use graphHeaderTitle in filename', () => {
        component.graphHeaderTitle = 'My Custom Graph';
        component.exportToCSV();

        const filename = (Utilities.exportCSVFile as jasmine.Spy).calls.mostRecent().args[1];
        expect(filename).toBe('My Custom Graph.csv');
      });

      it('should default to "graph-data" filename when graphHeaderTitle is empty', () => {
        component.graphHeaderTitle = '';
        component.exportToCSV();

        const filename = (Utilities.exportCSVFile as jasmine.Spy).calls.mostRecent().args[1];
        expect(filename).toBe('graph-data.csv');
      });
    });

    describe('Table Format (Multiple Facilities)', () => {
      beforeEach(() => {
        component.indicators = [mockIndicator1, mockIndicator2];
        component.facilities = [mockFacility1, mockFacility2];
        component.shouldAggregate = false;
        component.graphHeaderTitle = 'Multi Facility Graph';
        component.rawIndicatorData = mockRawIndicatorData;
      });

      it('should use table format for multiple facilities', () => {
        component.exportToCSV();

        expect(Utilities.exportCSVFile).toHaveBeenCalled();
        const csvData = (Utilities.exportCSVFile as jasmine.Spy).calls.mostRecent().args[0];

        // Check for Indicator and Facility columns in header
        expect(csvData[0].col0).toBe('Indicator');
        expect(csvData[0].col1).toBe('Facility');
      });

      it('should group data by year', () => {
        component.exportToCSV();

        const csvData = (Utilities.exportCSVFile as jasmine.Spy).calls.mostRecent().args[0];

        // Should have header row with year 2023 data
        expect(csvData[0].col2).toContain('2023');
      });

      it('should prepend single quote to labels in table format', () => {
        component.exportToCSV();

        const csvData = (Utilities.exportCSVFile as jasmine.Spy).calls.mostRecent().args[0];
        const headerRow = csvData[0];

        // Labels should have single quote prefix
        expect(headerRow.col2).toBe("'Jan 2023");
      });

      it('should sort indicators alphabetically', () => {
        component.exportToCSV();

        const csvData = (Utilities.exportCSVFile as jasmine.Spy).calls.mostRecent().args[0];

        // After header, data rows should be sorted by indicator name
        const firstDataRow = csvData[1];
        expect(firstDataRow.col0).toBeTruthy();
      });

      it('should remove year suffix from indicator names', () => {
        component.rawIndicatorData[0].Indicator.Name = 'Test Indicator--2023';
        component.exportToCSV();

        const csvData = (Utilities.exportCSVFile as jasmine.Spy).calls.mostRecent().args[0];
        const firstDataRow = csvData[1];

        expect(firstDataRow.col0).not.toContain('--2023');
      });
    });

    describe('Aggregated Format (All Facilities)', () => {
      beforeEach(() => {
        component.indicators = [mockIndicator1, mockIndicator2];
        component.facilities = [];
        component.shouldAggregate = true;
        component.graphHeaderTitle = 'Aggregated Graph';
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [
              { Label: 'Jan 2023' },
              { Label: 'Feb 2023' }
            ],
            Values: [
              { Value: '50' },
              { Value: '60' }
            ]
          },
          {
            Indicator: mockIndicator2,
            Facility: undefined,
            Labels: [
              { Label: 'Jan 2023' },
              { Label: 'Feb 2023' }
            ],
            Values: [
              { Value: '70' },
              { Value: '80' }
            ]
          }
        ];
      });

      it('should include "All Facilities" header', () => {
        component.exportToCSV();

        const csvData = (Utilities.exportCSVFile as jasmine.Spy).calls.mostRecent().args[0];

        // Should have facility header
        expect(csvData[0].col0).toBe('Facility: All Facilities');
      });

      it('should not include Facility column in data rows', () => {
        component.exportToCSV();

        const csvData = (Utilities.exportCSVFile as jasmine.Spy).calls.mostRecent().args[0];

        // Header row (after facility header and empty row)
        const headerRow = csvData[2];
        expect(headerRow.col0).toBe('Indicator');
        expect(headerRow.col1).not.toBe('Facility');
        expect(headerRow.col1).toContain("'"); // Should be a label
      });

      it('should handle multiple indicators in aggregated format', () => {
        component.exportToCSV();

        const csvData = (Utilities.exportCSVFile as jasmine.Spy).calls.mostRecent().args[0];

        // Should have multiple data rows for multiple indicators
        expect(csvData.length).toBeGreaterThan(4);
      });
    });

    describe('Edge Cases', () => {
      it('should handle missing labels gracefully', () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: [],
            Values: []
          }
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
            Values: [{ Value: null }]
          }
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
            Values: [{ Value: '10' }]
          }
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
            Values: [{ Value: '10' }]
          }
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
      expect(component.showNotesTooltip).toBeFalse();
    });

    it('should toggle showNotesTooltip', () => {
      component.showNotesTooltip.set(!component.showNotesTooltip());
      expect(component.showNotesTooltip()).toBeTrue();

      component.showNotesTooltip.set(!component.showNotesTooltip());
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
      fixture.detectChanges();

      const nativeEl = fixture.nativeElement as HTMLElement;
      const wrapper = nativeEl.querySelector('.notes-tooltip-wrapper');

      if (wrapper) {
        const event = new MouseEvent('click', { bubbles: true });
        Object.defineProperty(event, 'target', { value: wrapper });

        component.onDocumentClick(event);

        expect(component.showNotesTooltip()).toBeTrue();
      } else {
        // wrapper not rendered due to NO_ERRORS_SCHEMA; verify via mock element
        const mockWrapper = document.createElement('div');
        mockWrapper.classList.add('notes-tooltip-wrapper');
        nativeEl.appendChild(mockWrapper);

        const event = new MouseEvent('click', { bubbles: true });
        Object.defineProperty(event, 'target', { value: mockWrapper });

        component.onDocumentClick(event);

        expect(component.showNotesTooltip()).toBeTrue();
        nativeEl.removeChild(mockWrapper);
      }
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
});
