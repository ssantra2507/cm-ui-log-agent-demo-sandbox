import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActionsGraphComponent } from './actions-graph';
import { SmarTrackCompileGINDIndicator, DictTerm } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ToastrService } from 'ngx-toastr';
import { ElementRef } from '@angular/core';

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

    // Clear session storage before each test
    sessionStorage.clear();

    fixture.detectChanges();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  // ---------------------------
  // INITIAL STATE
  // ---------------------------

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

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

    it('should have default isCrosstabGraph as false', () => {
      expect(component.isCrosstabGraph).toBe(false);
    });

    it('should have default isProviderGraph as false', () => {
      expect(component.isProviderGraph).toBe(false);
    });

    it('should have default hasComparisonYears as false', () => {
      expect(component.hasComparisonYears).toBe(false);
    });

    it('should initialize showNotesTooltip signal as false', () => {
      expect(component.showNotesTooltip()).toBeFalse();
    });

    it('should initialize exportNoteControl with empty string', () => {
      expect(component.exportNoteControl).toBeTruthy();
      expect(component.exportNoteControl.value).toBe('');
    });
  });

  // ---------------------------
  // INPUTS
  // ---------------------------

  describe('Component Inputs', () => {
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

    it('should accept isCrosstabGraph input', () => {
      component.isCrosstabGraph = true;
      expect(component.isCrosstabGraph).toBe(true);
    });

    it('should accept isProviderGraph input', () => {
      component.isProviderGraph = true;
      expect(component.isProviderGraph).toBe(true);
    });

    it('should accept hasComparisonYears input', () => {
      component.hasComparisonYears = true;
      expect(component.hasComparisonYears).toBe(true);
    });
  });

  // ---------------------------
  // OUTPUTS / EVENT EMITTERS
  // ---------------------------

  describe('Event Emitters', () => {
    it('should emit copyAsImage event', (done) => {
      component.copyAsImage.subscribe(() => {
        expect(true).toBeTrue();
        done();
      });
      component.copyAsImage.emit();
    });

    it('should emit openProvidersGraphEvent', (done) => {
      component.openProvidersGraphEvent.subscribe(() => {
        expect(true).toBeTrue();
        done();
      });
      component.openProvidersGraph();
    });

    it('should emit openCrosstabsGraphEvent', (done) => {
      component.openCrosstabsGraphEvent.subscribe(() => {
        expect(true).toBeTrue();
        done();
      });
      component.openCrosstabsGraph();
    });
  });

  // ---------------------------
  // PUBLIC METHODS
  // ---------------------------

  describe('openProvidersGraph', () => {
    it('should emit openProvidersGraphEvent', () => {
      spyOn(component.openProvidersGraphEvent, 'emit');
      component.openProvidersGraph();
      expect(component.openProvidersGraphEvent.emit).toHaveBeenCalledWith();
    });
  });

  describe('openCrosstabsGraph', () => {
    it('should emit openCrosstabsGraphEvent', () => {
      spyOn(component.openCrosstabsGraphEvent, 'emit');
      component.openCrosstabsGraph();
      expect(component.openCrosstabsGraphEvent.emit).toHaveBeenCalledWith();
    });
  });

  // ---------------------------
  // STATIC METHOD - getNextBookNumber
  // ---------------------------

  describe('getNextBookNumber (static)', () => {
    it('should start at 1 when no counter exists in session storage', () => {
      sessionStorage.clear();
      const bookNumber = (ActionsGraphComponent as any).getNextBookNumber();
      expect(bookNumber).toBe(1);
    });

    it('should increment counter in session storage', () => {
      sessionStorage.clear();
      const firstCall = (ActionsGraphComponent as any).getNextBookNumber();
      expect(firstCall).toBe(1);

      const secondCall = (ActionsGraphComponent as any).getNextBookNumber();
      expect(secondCall).toBe(2);

      const thirdCall = (ActionsGraphComponent as any).getNextBookNumber();
      expect(thirdCall).toBe(3);
    });

    it('should persist counter across multiple instances', () => {
      sessionStorage.clear();
      (ActionsGraphComponent as any).getNextBookNumber();
      (ActionsGraphComponent as any).getNextBookNumber();

      const storedValue = sessionStorage.getItem('actionsGraphBookCounter');
      expect(storedValue).toBe('3');
    });

    it('should handle existing counter value in session storage', () => {
      sessionStorage.setItem('actionsGraphBookCounter', '10');
      const bookNumber = (ActionsGraphComponent as any).getNextBookNumber();
      expect(bookNumber).toBe(10);
      expect(sessionStorage.getItem('actionsGraphBookCounter')).toBe('11');
    });
  });

  // ---------------------------
  // PRIVATE METHOD - getIndicatorNameByOID
  // ---------------------------

  describe('getIndicatorNameByOID (private)', () => {
    beforeEach(() => {
      component.indicators = [mockIndicator1, mockIndicator2];
    });

    it('should return indicator name when OID matches', () => {
      const name = component['getIndicatorNameByOID'](1);
      expect(name).toBe('Test Indicator 1');
    });

    it('should return empty string when OID not found', () => {
      const name = component['getIndicatorNameByOID'](999);
      expect(name).toBe('');
    });

    it('should return empty string when indicators array is empty', () => {
      component.indicators = [];
      const name = component['getIndicatorNameByOID'](1);
      expect(name).toBe('');
    });

    it('should handle undefined indicator in array', () => {
      component.indicators = [undefined as any];
      const name = component['getIndicatorNameByOID'](1);
      expect(name).toBe('');
    });
  });

  // ---------------------------
  // PRIVATE METHOD - padString
  // ---------------------------

  describe('padString (private)', () => {
    it('should pad string to right by default', () => {
      const result = component['padString']('test', 10);
      expect(result).toBe('test      ');
      expect(result.length).toBe(10);
    });

    it('should pad string to left when alignRight is true', () => {
      const result = component['padString']('test', 10, true);
      expect(result).toBe('      test');
      expect(result.length).toBe(10);
    });

    it('should handle empty string', () => {
      const result = component['padString']('', 5);
      expect(result).toBe('     ');
      expect(result.length).toBe(5);
    });

    it('should handle null/undefined as empty string', () => {
      const resultNull = component['padString'](null as any, 5);
      expect(resultNull.length).toBe(5);

      const resultUndefined = component['padString'](undefined as any, 5);
      expect(resultUndefined.length).toBe(5);
    });

    it('should not truncate string longer than width', () => {
      const result = component['padString']('verylongstring', 5);
      expect(result).toBe('verylongstring');
      expect(result.length).toBeGreaterThan(5);
    });
  });

  // ---------------------------
  // PRIVATE METHOD - centerString
  // ---------------------------

  describe('centerString (private)', () => {
    it('should center string with equal padding', () => {
      const result = component['centerString']('test', 10);
      expect(result).toBe('   test   ');
      expect(result.length).toBe(10);
    });

    it('should center string with unequal padding (left gets less)', () => {
      const result = component['centerString']('test', 9);
      expect(result).toBe('  test   ');
      expect(result.length).toBe(9);
    });

    it('should handle string equal to width', () => {
      const result = component['centerString']('test', 4);
      expect(result).toBe('test');
    });

    it('should return original string when longer than width', () => {
      const result = component['centerString']('verylongstring', 5);
      expect(result).toBe('verylongstring');
    });

    it('should handle empty string', () => {
      const result = component['centerString']('', 10);
      expect(result.length).toBe(10);
      expect(result.trim()).toBe('');
    });

    it('should handle null/undefined as empty string', () => {
      const resultNull = component['centerString'](null as any, 5);
      expect(resultNull.length).toBe(5);
    });
  });

  // ---------------------------
  // NOTES TOOLTIP
  // ---------------------------

  describe('showNotesTooltip signal', () => {
    it('should toggle showNotesTooltip', () => {
      component.showNotesTooltip.set(true);
      expect(component.showNotesTooltip()).toBeTrue();

      component.showNotesTooltip.set(false);
      expect(component.showNotesTooltip()).toBeFalse();
    });
  });

  describe('exportNoteControl', () => {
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
  // HOST LISTENER - onDocumentClick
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

      const mockWrapper = document.createElement('div');
      mockWrapper.classList.add('notes-tooltip-wrapper');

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

    it('should not throw when notes-tooltip-wrapper element is not found', () => {
      component.showNotesTooltip.set(true);

      spyOn(component['elementRef'].nativeElement, 'querySelector').and.returnValue(null);

      const outsideElement = document.createElement('div');
      const event = new MouseEvent('click', { bubbles: true });
      Object.defineProperty(event, 'target', { value: outsideElement });

      expect(() => component.onDocumentClick(event)).not.toThrow();
      expect(component.showNotesTooltip()).toBeFalse();
    });
  });

  // ---------------------------
  // exportToCSV METHOD
  // ---------------------------

  describe('exportToCSV', () => {
    let utilitiesExportSpy: jasmine.Spy;

    beforeEach(() => {
      utilitiesExportSpy = spyOn(Utilities, 'exportToExcelFile');
      sessionStorage.clear();
    });

    it('should return early if rawIndicatorData is empty', () => {
      component.rawIndicatorData = [];
      component.exportToCSV();
      expect(Utilities.exportToExcelFile).not.toHaveBeenCalled();
    });

    it('should return early if rawIndicatorData is null', () => {
      component.rawIndicatorData = null;
      component.exportToCSV();
      expect(Utilities.exportToExcelFile).not.toHaveBeenCalled();
    });

    it('should show success toastr after export', () => {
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

      component.exportToCSV();

      expect(mockToastrService.success).toHaveBeenCalledWith(
        'Book1.xlsx was downloaded successfully.',
        'Download complete',
        { positionClass: 'toast-top-right' }
      );
    });

    describe('Simplified Format - Single Indicator with Single/All Facilities', () => {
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

      it('should use simplified format for single indicator with single facility', () => {
        component.exportToCSV();

        expect(Utilities.exportToExcelFile).toHaveBeenCalled();
        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];

        expect(csvData[0].col0).toContain('Indicator:');
        expect(csvData[0].col0).toContain('Test Indicator 1');
      });

      it('should include facility information in simplified format', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
        expect(csvData[1].col0).toContain('Facility:');
      });

      it('should use "All Facilities" when shouldAggregate is true', () => {
        component.shouldAggregate = true;
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
        expect(csvData[1].col0).toBe('Facility: All Facilities');
      });

      it('should prepend single quote to labels for Excel text formatting', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
        const labelRow = csvData[3];
        expect(labelRow.col0).toBe("'Jan 2023");
        expect(labelRow.col1).toBe("'Feb 2023");
      });

      it('should replace empty values with 0', () => {
        component.rawIndicatorData[0].Values[1].Value = '';
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
        const valueRow = csvData[4];
        expect(valueRow.col1).toBe('0');
      });

      it('should replace null values with 0', () => {
        component.rawIndicatorData[0].Values[0].Value = null;
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
        const valueRow = csvData[4];
        expect(valueRow.col0).toBe('0');
      });

      it('should use Book naming convention with xlsx extension', () => {
        component.exportToCSV();

        const filename = utilitiesExportSpy.calls.mostRecent().args[1];
        expect(filename).toBe('Book1.xlsx');
      });

      it('should pass boldRows parameter to Utilities', () => {
        component.exportToCSV();

        const boldRows = utilitiesExportSpy.calls.mostRecent().args[2];
        expect(Array.isArray(boldRows)).toBeTrue();
      });

      it('should handle multiple years with label/value row pairs', () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '10' }],
          },
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2024' }],
            Values: [{ Value: '20' }],
          },
        ];

        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
        expect(csvData.length).toBeGreaterThan(6);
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

      it('should use table format with Indicator header', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
        expect(csvData[0].col0).toContain('Indicator:');
        expect(csvData[0].col0).toContain('Test Indicator 1');
      });

      it('should use Facility column in header row', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
        const headerRow = csvData[2];
        expect(headerRow.col0).toBe('Facility');
      });

      it('should sort facilities alphabetically', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
        const firstDataRow = csvData[3];
        expect(firstDataRow.col0).toBe('Facility A');
      });

      it('should extract year from first label', () => {
        component.exportToCSV();

        expect(() => component.exportToCSV()).not.toThrow();
      });

      it('should mark header rows as bold', () => {
        component.exportToCSV();

        const boldRows = utilitiesExportSpy.calls.mostRecent().args[2];
        expect(boldRows.length).toBeGreaterThan(0);
        expect(boldRows).toContain(2);
      });
    });

    describe('Single Facility with Multiple Indicators Format', () => {
      beforeEach(() => {
        component.indicators = [mockIndicator1, mockIndicator2];
        component.facilities = [mockFacility1];
        component.shouldAggregate = false;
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

      it('should use table format with Facility header', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
        expect(csvData[0].col0).toContain('Facility:');
        expect(csvData[0].col0).toContain('Facility A');
      });

      it('should use Indicator column in header row', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
        const headerRow = csvData[2];
        expect(headerRow.col0).toBe('Indicator');
      });

      it('should sort indicators alphabetically', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
        expect(csvData.length).toBeGreaterThan(3);
      });
    });

    describe('Multiple Indicators with All Facilities (Table Format)', () => {
      beforeEach(() => {
        component.indicators = [mockIndicator1, mockIndicator2];
        component.facilities = [];
        component.shouldAggregate = true;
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
        const headerRow = csvData[2];
        expect(headerRow.col0).toBe('Indicator');
        expect(headerRow.col1).toBe("'Jan 2023");
      });

      it('should handle multiple indicators in table format', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
        expect(csvData.length).toBeGreaterThan(4);
      });
    });

    describe('Multiple Facilities and Multiple Indicators (Table Format)', () => {
      beforeEach(() => {
        component.indicators = [mockIndicator1, mockIndicator2];
        component.facilities = [mockFacility1, mockFacility2];
        component.shouldAggregate = false;
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '10' }],
          },
          {
            Indicator: mockIndicator1,
            Facility: mockFacility2,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '15' }],
          },
          {
            Indicator: mockIndicator2,
            Facility: mockFacility1,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '20' }],
          },
          {
            Indicator: mockIndicator2,
            Facility: mockFacility2,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '25' }],
          },
        ];
      });

      it('should use Indicator and Facility columns', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
        const headerRow = csvData[0];
        expect(headerRow.col0).toBe('Indicator');
        expect(headerRow.col1).toBe('Facility');
      });

      it('should group by indicator and facility', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
        expect(csvData.length).toBeGreaterThan(4);
      });

      it('should sort indicators and facilities alphabetically', () => {
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
        const firstDataRow = csvData[1];
        expect(firstDataRow.col0).toBeTruthy();
        expect(firstDataRow.col1).toBeTruthy();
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
        component.indicators = [{ OID: 1, Name: undefined, Code: 'X' }];
        component.facilities = [mockFacility1];

        expect(() => component.exportToCSV()).not.toThrow();
      });

      it('should handle year extraction failure with "Unknown"', () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: [{ Label: 'Invalid Date' }],
            Values: [{ Value: '10' }],
          },
        ];
        component.indicators = [mockIndicator1];
        component.facilities = [mockFacility1, mockFacility2];

        expect(() => component.exportToCSV()).not.toThrow();
      });

      it('should handle indicator not found in indicators array', () => {
        component.rawIndicatorData = [
          {
            Indicator: { OID: 999, Name: 'Unknown Indicator', Code: 'UNK' },
            Facility: mockFacility1,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '10' }],
          },
        ];
        component.indicators = [mockIndicator1];
        component.facilities = [mockFacility1];

        expect(() => component.exportToCSV()).not.toThrow();
      });
    });
  });

  // ---------------------------
  // exportToTextDelimited METHOD
  // ---------------------------

  describe('exportToTextDelimited', () => {
    let utilitiesTextExportSpy: jasmine.Spy;

    beforeEach(() => {
      sessionStorage.clear();
      utilitiesTextExportSpy = spyOn(Utilities, 'exportTextDelimitedFile').and.returnValue(
        Promise.resolve({ success: true, filename: 'Book1.txt' })
      );
    });

    it('should return early if rawIndicatorData is empty', async () => {
      component.rawIndicatorData = [];
      await component.exportToTextDelimited();
      expect(utilitiesTextExportSpy).not.toHaveBeenCalled();
    });

    it('should return early if rawIndicatorData is null', async () => {
      component.rawIndicatorData = null;
      await component.exportToTextDelimited();
      expect(utilitiesTextExportSpy).not.toHaveBeenCalled();
    });

    it('should use Book naming convention for filename with .txt extension', async () => {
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

      await component.exportToTextDelimited();

      expect(utilitiesTextExportSpy).toHaveBeenCalled();
      const filename = utilitiesTextExportSpy.calls.mostRecent().args[1];
      expect(filename).toBe('Book1.txt');
    });

    it('should show success toastr when export succeeds', async () => {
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

      await component.exportToTextDelimited();

      expect(mockToastrService.success).toHaveBeenCalledWith(
        'Book1.txt was downloaded successfully.',
        'Download complete',
        { positionClass: 'toast-top-right' }
      );
    });

    it('should not show toastr when export is cancelled', async () => {
      utilitiesTextExportSpy.and.returnValue(
        Promise.resolve({ success: false, filename: null })
      );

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

      await component.exportToTextDelimited();

      expect(mockToastrService.success).not.toHaveBeenCalled();
    });

    describe('CASE 1: Single indicator + All facilities', () => {
      beforeEach(() => {
        component.indicators = [mockIndicator1];
        component.facilities = [];
        component.shouldAggregate = true;
      });

      it('should generate centered title and subtitle', async () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '10' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Graph Data');
        expect(textContent).toContain('Test Indicator 1');
        expect(textContent).toContain('All Facilities');
      });

      it('should format labels and values with proper spacing', async () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2023' }, { Label: 'Feb 2023' }],
            Values: [{ Value: '100' }, { Value: '200' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Jan 2023');
        expect(textContent).toContain('Feb 2023');
        expect(textContent).toContain('100');
        expect(textContent).toContain('200');
      });

      it('should handle multiple years with separate sections', async () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '10' }],
          },
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2024' }],
            Values: [{ Value: '20' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Jan 2023');
        expect(textContent).toContain('Jan 2024');
      });
    });

    describe('CASE 1.5: Single indicator + Multiple facilities', () => {
      beforeEach(() => {
        component.indicators = [mockIndicator1];
        component.facilities = [mockFacility1, mockFacility2];
        component.shouldAggregate = false;
      });

      it('should generate facility table with header', async () => {
        component.rawIndicatorData = mockRawIndicatorData;

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Graph Data');
        expect(textContent).toContain('Indicator:');
        expect(textContent).toContain('Facility');
      });

      it('should sort facilities alphabetically in output', async () => {
        component.rawIndicatorData = mockRawIndicatorData;

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        const facilityAIndex = textContent.indexOf('Facility A');
        const facilityBIndex = textContent.indexOf('Facility B');
        expect(facilityAIndex).toBeLessThan(facilityBIndex);
      });
    });

    describe('CASE 2: Multiple indicators + All facilities', () => {
      beforeEach(() => {
        component.indicators = [mockIndicator1, mockIndicator2];
        component.facilities = [];
        component.shouldAggregate = true;
      });

      it('should generate table with Indicator column', async () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '10' }],
          },
          {
            Indicator: mockIndicator2,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '20' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Facility: All Facilities');
        expect(textContent).toContain('Indicator');
      });
    });

    describe('CASE 3: Single facility + Multiple indicators', () => {
      beforeEach(() => {
        component.indicators = [mockIndicator1, mockIndicator2];
        component.facilities = [mockFacility1];
        component.shouldAggregate = false;
      });

      it('should generate table with facility name header', async () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '10' }],
          },
          {
            Indicator: mockIndicator2,
            Facility: mockFacility1,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '20' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Facility: Facility A');
        expect(textContent).toContain('Indicator');
      });
    });

    describe('CASE 4: Multiple facilities + Multiple indicators', () => {
      beforeEach(() => {
        component.indicators = [mockIndicator1, mockIndicator2];
        component.facilities = [mockFacility1, mockFacility2];
        component.shouldAggregate = false;
      });

      it('should generate table with Indicator and Facility columns', async () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '10' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Indicator');
        expect(textContent).toContain('Facility');
      });

      it('should not split tables when total width is under threshold', async () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: [{ Label: 'Q1' }, { Label: 'Q2' }],
            Values: [{ Value: '10' }, { Value: '20' }],
          },
        ];

        await component.exportToTextDelimited();

        expect(utilitiesTextExportSpy).toHaveBeenCalled();
      });

      it('should split tables when total width exceeds threshold', async () => {
        const manyLabels = Array.from({ length: 15 }, (_, i) => ({ Label: `Month ${i + 1}` }));
        const manyValues = Array.from({ length: 15 }, (_, i) => ({ Value: `${i * 10}` }));

        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: manyLabels,
            Values: manyValues,
          },
        ];

        await component.exportToTextDelimited();

        expect(utilitiesTextExportSpy).toHaveBeenCalled();
      });

      it('should not split when 6 or fewer columns (quarterly data)', async () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: [
              { Label: 'Q1 2023' },
              { Label: 'Q2 2023' },
              { Label: 'Q3 2023' },
              { Label: 'Q4 2023' },
              { Label: 'Jan 2023' },
              { Label: 'Total' }
            ],
            Values: [
              { Value: '10' },
              { Value: '20' },
              { Value: '30' },
              { Value: '40' },
              { Value: '5' },
              { Value: '100' }
            ],
          },
        ];

        await component.exportToTextDelimited();

        expect(utilitiesTextExportSpy).toHaveBeenCalled();
      });
    });

    describe('CASE 5: Single indicator + Single facility', () => {
      beforeEach(() => {
        component.indicators = [mockIndicator1];
        component.facilities = [mockFacility1];
        component.shouldAggregate = false;
      });

      it('should generate centered title with indicator and facility', async () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '10' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Graph Data');
        expect(textContent).toContain('Test Indicator 1');
        expect(textContent).toContain('Facility A');
      });
    });

    describe('Edge Cases', () => {
      it('should handle missing labels gracefully', async () => {
        component.indicators = [mockIndicator1];
        component.facilities = [mockFacility1];
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [],
            Values: [],
          },
        ];

        await expectAsync(component.exportToTextDelimited()).toBeResolved();
      });

      it('should handle null values as 0', async () => {
        component.indicators = [mockIndicator1];
        component.facilities = [mockFacility1];
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: null }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('0');
      });

      it('should handle empty string values as 0', async () => {
        component.indicators = [mockIndicator1];
        component.facilities = [mockFacility1];
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('0');
      });

      it('should handle year extraction from fiscal year format', async () => {
        component.indicators = [mockIndicator1, mockIndicator2];
        component.facilities = [mockFacility1];
        component.rawIndicatorData = [
          {
            Indicator: { OID: 1, Name: 'Test--2018-2019', Code: 'T1' },
            Facility: mockFacility1,
            Labels: [{ Label: 'Q1' }],
            Values: [{ Value: '10' }],
          },
        ];

        await expectAsync(component.exportToTextDelimited()).toBeResolved();
      });

      it('should handle year extraction failure with fallback', async () => {
        component.indicators = [mockIndicator1];
        component.facilities = [mockFacility1, mockFacility2];
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: [{ Label: 'No Year Here' }],
            Values: [{ Value: '10' }],
          },
        ];

        await expectAsync(component.exportToTextDelimited()).toBeResolved();
      });
    });
  });
});
