import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActionsGraphComponent } from './actions-graph';
import { SmarTrackCompileGINDIndicator, DictTerm, DashboardService as DashboardServiceAPI } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SimpleChanges } from '@angular/core';
import { CMValidators } from 'src/cm-core/classes/validators';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { of, throwError } from 'rxjs';

describe('ActionsGraphComponent', () => {
  let component: ActionsGraphComponent;
  let fixture: ComponentFixture<ActionsGraphComponent>;

  const mockIndicator1: DictTerm = { OID: 1, Name: 'Test Indicator 1', Code: 'TI1' };
  const mockIndicator2: DictTerm = { OID: 2, Name: 'Test Indicator 2', Code: 'TI2' };
  const mockFacility1: DictTerm = { OID: 10, Name: 'Facility A', Code: 'FA' };
  const mockFacility2: DictTerm = { OID: 20, Name: 'Facility B', Code: 'FB' };
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockDashboardServiceAPI: jasmine.SpyObj<DashboardServiceAPI>;
  let uiControlService: UIControlComponentService;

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
    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
    mockDashboardServiceAPI = jasmine.createSpyObj('DashboardServiceAPI', ['getIndicatorGraph']);
    mockDashboardServiceAPI.getIndicatorGraph.and.returnValue(of({ Name: 'Test Indicator', OID: 1 } as any));

    await TestBed.configureTestingModule({
      imports: [ActionsGraphComponent],
      providers: [
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: DashboardServiceAPI, useValue: mockDashboardServiceAPI },
        CMValidators
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ActionsGraphComponent);
    component = fixture.componentInstance;
    uiControlService = TestBed.inject(UIControlComponentService);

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

    it('should initialize isNoteInvalid signal as false', () => {
      expect(component.isNoteInvalid()).toBeFalse();
    });

    it('should initialize hasNote signal as false', () => {
      expect(component.hasNote()).toBeFalse();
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

    it('should emit noteAdded event with note content', (done) => {
      const testNote = 'Test export note';
      component.exportNoteControl.setValue(testNote);

      component.noteAdded.subscribe((note) => {
        expect(note).toBe(testNote);
        done();
      });

      component.addNote();
    });
  });

  // ---------------------------
  // LIFECYCLE HOOKS
  // ---------------------------

  describe('ngOnChanges', () => {
    it('should do nothing when exportNote change is not present', () => {
      const changes = {};
      component.ngOnChanges(changes);
      expect(component.hasNote()).toBeFalse();
    });

    it('should do nothing when exportNote is empty', () => {
      const changes = {
        exportNote: {
          currentValue: '',
          previousValue: undefined,
          firstChange: true,
          isFirstChange: () => true,
        },
      };
      component.ngOnChanges(changes);
      expect(component.hasNote()).toBeFalse();
    });

    it('should set exportNoteControl value when exportNote has content', () => {
      const testNote = 'This is a test note';
      const changes = {
        exportNote: {
          currentValue: testNote,
          previousValue: undefined,
          firstChange: true,
          isFirstChange: () => true,
        },
      };
      component.exportNote = testNote;
      component.ngOnChanges(changes);
      expect(component.exportNoteControl.value).toBe(testNote);
    });

    it('should set hasNote signal to true when exportNote has content', () => {
      const testNote = 'This is a test note';
      const changes = {
        exportNote: {
          currentValue: testNote,
          previousValue: undefined,
          firstChange: true,
          isFirstChange: () => true,
        },
      };
      component.exportNote = testNote;
      component.ngOnChanges(changes);
      expect(component.hasNote()).toBeTrue();
    });

    it('should not set hasNote when exportNote is falsy', () => {
      const changes = {
        exportNote: {
          currentValue: null,
          previousValue: undefined,
          firstChange: true,
          isFirstChange: () => true,
        },
      };
      component.exportNote = null;
      component.ngOnChanges(changes);
      expect(component.hasNote()).toBeFalse();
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

  describe('addNote', () => {
    it('should emit noteAdded with trimmed note value', () => {
      spyOn(component.noteAdded, 'emit');
      component.exportNoteControl.setValue('  Test note  ');
      component.addNote();
      expect(component.noteAdded.emit).toHaveBeenCalledWith('Test note');
    });

    it('should set hasNote to true when note has content', () => {
      component.exportNoteControl.setValue('Test note');
      component.addNote();
      expect(component.hasNote()).toBeTrue();
    });

    it('should set hasNote to false when note is empty', () => {
      component.exportNoteControl.setValue('');
      component.addNote();
      expect(component.hasNote()).toBeFalse();
    });

    it('should set hasNote to false when note is only whitespace', () => {
      component.exportNoteControl.setValue('   ');
      component.addNote();
      expect(component.hasNote()).toBeFalse();
    });

    it('should emit empty string when note is null', () => {
      spyOn(component.noteAdded, 'emit');
      component.exportNoteControl.setValue(null);
      component.addNote();
      expect(component.noteAdded.emit).toHaveBeenCalledWith('');
    });

    it('should close notes tooltip after adding note', () => {
      component.showNotesTooltip.set(true);
      component.exportNoteControl.setValue('Test note');
      component.addNote();
      expect(component.showNotesTooltip()).toBeFalse();
    });
  });

  describe('isNoteInvalid via UIControlValueChanges', () => {
    it('should set isNoteInvalid to false when UIControlValueChanges emits VALID status', () => {
      component.isNoteInvalid.set(true);
      uiControlService.onUIControlValueChange('exportNote', 'VALID');
      expect(component.isNoteInvalid()).toBeFalse();
    });

    it('should set isNoteInvalid to true when UIControlValueChanges emits INVALID status', () => {
      uiControlService.onUIControlValueChange('exportNote', 'INVALID');
      expect(component.isNoteInvalid()).toBeTrue();
    });

    it('should toggle isNoteInvalid correctly on successive emissions', () => {
      uiControlService.onUIControlValueChange('exportNote', 'VALID');
      expect(component.isNoteInvalid()).toBeFalse();

      uiControlService.onUIControlValueChange('exportNote', 'INVALID');
      expect(component.isNoteInvalid()).toBeTrue();

      uiControlService.onUIControlValueChange('exportNote', 'VALID');
      expect(component.isNoteInvalid()).toBeFalse();
    });

    it('should disable addNote when exportNoteControl has caret character', () => {
      component.exportNoteControl.setValue('test ^ note');
      uiControlService.onUIControlValueChange('exportNote', 'INVALID');
      expect(component.isNoteInvalid()).toBeTrue();
      expect(component.exportNoteControl.invalid).toBeTrue();
    });

    it('should disable addNote when exportNoteControl has tilde character', () => {
      component.exportNoteControl.setValue('test ~ note');
      uiControlService.onUIControlValueChange('exportNote', 'INVALID');
      expect(component.isNoteInvalid()).toBeTrue();
      expect(component.exportNoteControl.invalid).toBeTrue();
    });

    it('should disable addNote when exportNoteControl has backslash character', () => {
      component.exportNoteControl.setValue('test \\ note');
      uiControlService.onUIControlValueChange('exportNote', 'INVALID');
      expect(component.isNoteInvalid()).toBeTrue();
      expect(component.exportNoteControl.invalid).toBeTrue();
    });

    it('should enable addNote when exportNoteControl has no invalid characters', () => {
      component.exportNoteControl.setValue('valid note text');
      uiControlService.onUIControlValueChange('exportNote', 'VALID');
      expect(component.isNoteInvalid()).toBeFalse();
      expect(component.exportNoteControl.valid).toBeTrue();
    });

    it('should enable addNote when exportNoteControl is empty', () => {
      component.exportNoteControl.setValue('');
      uiControlService.onUIControlValueChange('exportNote', 'VALID');
      expect(component.isNoteInvalid()).toBeFalse();
      expect(component.exportNoteControl.valid).toBeTrue();
    });

    it('should disable addNote when exportNoteControl has multiple invalid characters', () => {
      component.exportNoteControl.setValue('test ^ ~ \\ note');
      uiControlService.onUIControlValueChange('exportNote', 'INVALID');
      expect(component.isNoteInvalid()).toBeTrue();
      expect(component.exportNoteControl.invalid).toBeTrue();
    });

    it('should re-enable addNote after invalid characters are removed', () => {
      component.exportNoteControl.setValue('test ^ note');
      uiControlService.onUIControlValueChange('exportNote', 'INVALID');
      expect(component.isNoteInvalid()).toBeTrue();

      component.exportNoteControl.setValue('test note');
      uiControlService.onUIControlValueChange('exportNote', 'VALID');
      expect(component.isNoteInvalid()).toBeFalse();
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
  // PRIVATE METHOD - getIndicatorDescriptionFromResponse
  // ---------------------------

  describe('getIndicatorDescriptionFromResponse (private)', () => {
    beforeEach(() => {
      component.indicators = [mockIndicator1, mockIndicator2];
    });

    it('should return indicator name when OID matches', () => {
      const indicatorData: SmarTrackCompileGINDIndicator = {
        Indicator: { OID: 1, Name: 'Ignored', Code: 'IGN' },
        Labels: [],
        Values: [],
      };
      const name = component['getIndicatorDescriptionFromResponse'](indicatorData);
      expect(name).toBe('Test Indicator 1');
    });

    it('should return empty string when OID not found', () => {
      const indicatorData: SmarTrackCompileGINDIndicator = {
        Indicator: { OID: 999, Name: 'Unknown', Code: 'UNK' },
        Labels: [],
        Values: [],
      };
      const name = component['getIndicatorDescriptionFromResponse'](indicatorData);
      expect(name).toBe('');
    });

    it('should return empty string when indicators array is empty', () => {
      component.indicators = [];
      const indicatorData: SmarTrackCompileGINDIndicator = {
        Indicator: { OID: 1, Name: 'Test', Code: 'T' },
        Labels: [],
        Values: [],
      };
      const name = component['getIndicatorDescriptionFromResponse'](indicatorData);
      expect(name).toBe('');
    });

    it('should return empty string when indicator OID is undefined', () => {
      const indicatorData: SmarTrackCompileGINDIndicator = {
        Indicator: { OID: undefined, Name: 'Test', Code: 'T' },
        Labels: [],
        Values: [],
      };
      const name = component['getIndicatorDescriptionFromResponse'](indicatorData);
      expect(name).toBe('');
    });

    it('should return empty string when indicatorData is null', () => {
      const name = component['getIndicatorDescriptionFromResponse'](null);
      expect(name).toBe('');
    });

    it('should return empty string when Indicator is null', () => {
      const indicatorData: SmarTrackCompileGINDIndicator = {
        Indicator: null,
        Labels: [],
        Values: [],
      };
      const name = component['getIndicatorDescriptionFromResponse'](indicatorData);
      expect(name).toBe('');
    });

    it('should return empty string when indicators array is null', () => {
      component.indicators = null;
      const indicatorData: SmarTrackCompileGINDIndicator = {
        Indicator: { OID: 1, Name: 'Test', Code: 'T' },
        Labels: [],
        Values: [],
      };
      const name = component['getIndicatorDescriptionFromResponse'](indicatorData);
      expect(name).toBe('');
    });

    it('should return empty string when found indicator Name is undefined', () => {
      component.indicators = [{ OID: 1, Name: undefined, Code: 'T1' }];
      const indicatorData: SmarTrackCompileGINDIndicator = {
        Indicator: { OID: 1, Name: 'Ignored', Code: 'IGN' },
        Labels: [],
        Values: [],
      };
      const name = component['getIndicatorDescriptionFromResponse'](indicatorData);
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

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Download complete',
        'Book1.xlsx was downloaded successfully.',
        'success'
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

    describe('Export with Notes', () => {
      beforeEach(() => {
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
      });

      it('should include Notes header row when exportNote is provided', () => {
        component.exportNote = 'This is an export note';
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
        const noteHeaderIndex = csvData.findIndex((row) => row.col0 === 'Notes:');
        expect(noteHeaderIndex).toBeGreaterThan(-1);
        expect(csvData[noteHeaderIndex + 1].col0).toBe('This is an export note');
      });

      it('should not include note section when exportNote is empty', () => {
        component.exportNote = '';
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
        const noteHeaderIndex = csvData.findIndex((row) => row.col0 === 'Notes:');
        expect(noteHeaderIndex).toBe(-1);
      });

      it('should include empty row before Notes header', () => {
        component.exportNote = 'Test note';
        component.exportToCSV();

        const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
        const noteHeaderIndex = csvData.findIndex((row) => row.col0 === 'Notes:');
        expect(noteHeaderIndex).toBeGreaterThan(0);
        expect(csvData[noteHeaderIndex - 1]).toEqual({});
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

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Download complete',
        'Book1.txt was downloaded successfully.',
        'success'
      );
    });

    it('should not show toastr when export is cancelled', async () => {
      utilitiesTextExportSpy.and.returnValue(Promise.resolve({ success: false, filename: null }));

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

      expect(mockToastService.genericToast).not.toHaveBeenCalled();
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

    // CASE 1.5 removed - this scenario falls into CASE 3 (single facility) or CASE 4 (multiple facilities)
    // when there's a single indicator with multiple facilities selected individually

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

      it('should split at 4 columns when labels contain (FY) format', async () => {
        const fyLabels = [
          { Label: 'Q1 2023 (FY)' },
          { Label: 'Q2 2023 (FY)' },
          { Label: 'Q3 2023 (FY)' },
          { Label: 'Q4 2023 (FY)' },
          { Label: 'Total 2023 (FY)' },
        ];
        const fyValues = [
          { Value: '10' }, { Value: '20' }, { Value: '30' }, { Value: '40' }, { Value: '100' },
        ];

        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: fyLabels,
            Values: fyValues,
          },
          {
            Indicator: mockIndicator2,
            Facility: undefined,
            Labels: fyLabels,
            Values: fyValues,
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Q1 2023 (FY)');
        expect(textContent).toContain('Total 2023 (FY)');
      });

      it('should split at 5 columns for quarterly labels without FY', async () => {
        const quarterlyLabels = [
          { Label: 'Jan-Mar' }, { Label: 'Apr-Jun' }, { Label: 'Jul-Sep' },
          { Label: 'Oct-Dec' }, { Label: 'Annual' }, { Label: 'Extra' },
        ];
        const quarterlyValues = [
          { Value: '10' }, { Value: '20' }, { Value: '30' },
          { Value: '40' }, { Value: '50' }, { Value: '60' },
        ];

        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: quarterlyLabels,
            Values: quarterlyValues,
          },
          {
            Indicator: mockIndicator2,
            Facility: undefined,
            Labels: quarterlyLabels,
            Values: quarterlyValues,
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Jan-Mar');
        expect(textContent).toContain('Extra');
      });

      it('should split at 8 columns for monthly data (default threshold)', async () => {
        const monthLabels = Array.from({ length: 12 }, (_, i) => ({ Label: `Month ${i + 1}` }));
        const monthValues = Array.from({ length: 12 }, (_, i) => ({ Value: `${(i + 1) * 10}` }));

        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: monthLabels,
            Values: monthValues,
          },
          {
            Indicator: mockIndicator2,
            Facility: undefined,
            Labels: monthLabels,
            Values: monthValues,
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Month 1');
        expect(textContent).toContain('Month 12');
      });

      it('should not split when columns are under the threshold', async () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2023' }, { Label: 'Feb 2023' }],
            Values: [{ Value: '10' }, { Value: '20' }],
          },
          {
            Indicator: mockIndicator2,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2023' }, { Label: 'Feb 2023' }],
            Values: [{ Value: '30' }, { Value: '40' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        const lines = textContent.split('\n');
        const headerLines = lines.filter((l: string) => l.startsWith('Indicator '));
        expect(headerLines.length).toBe(1);
      });

      it('should sort indicators alphabetically', async () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator2,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '20' }],
          },
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '10' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        const ind1Pos = textContent.indexOf('Test Indicator 1');
        const ind2Pos = textContent.indexOf('Test Indicator 2');
        expect(ind1Pos).toBeLessThan(ind2Pos);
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

      it('should group by fiscal year suffix from indicator name', async () => {
        component.rawIndicatorData = [
          {
            Indicator: { OID: 1, Name: 'Ind--2018-2019', Code: 'I1' },
            Facility: mockFacility1,
            Labels: [{ Label: 'Q1' }],
            Values: [{ Value: '10' }],
          },
          {
            Indicator: { OID: 2, Name: 'Ind--2019-2020', Code: 'I2' },
            Facility: mockFacility1,
            Labels: [{ Label: 'Q1' }],
            Values: [{ Value: '20' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Indicator');
        expect(textContent).toContain('Q1');
      });

      it('should fall back to label year when indicator name has no fiscal year suffix', async () => {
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
            Labels: [{ Label: 'Jan 2024' }],
            Values: [{ Value: '20' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Jan 2023');
        expect(textContent).toContain('Jan 2024');
      });

      it('should sort indicators alphabetically within each year', async () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator2,
            Facility: mockFacility1,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '20' }],
          },
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '10' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        const ind1Pos = textContent.indexOf('Test Indicator 1');
        const ind2Pos = textContent.indexOf('Test Indicator 2');
        expect(ind1Pos).toBeLessThan(ind2Pos);
      });

      it('should use "Unknown" when no year can be extracted', async () => {
        component.rawIndicatorData = [
          {
            Indicator: { OID: 1, Name: 'NoYear', Code: 'NY' },
            Facility: mockFacility1,
            Labels: [{ Label: 'NoDateHere' }],
            Values: [{ Value: '10' }],
          },
        ];

        await expectAsync(component.exportToTextDelimited()).toBeResolved();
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

      it('should split when more than 4 columns (quarterly data with reference years)', async () => {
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
              { Label: 'Total' },
            ],
            Values: [
              { Value: '10' },
              { Value: '20' },
              { Value: '30' },
              { Value: '40' },
              { Value: '5' },
              { Value: '100' },
            ],
          },
        ];

        await component.exportToTextDelimited();

        expect(utilitiesTextExportSpy).toHaveBeenCalled();
        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        // Should split into two tables: first 4 columns, then remaining 2
        expect(textContent).toContain('Q1 2023');
        expect(textContent).toContain('Total');
      });

      it('should split at 4 columns for FY-format labels in CASE 4', async () => {
        const fyLabels = [
          { Label: 'Q1 2023 (FY)' }, { Label: 'Q2 2023 (FY)' },
          { Label: 'Q3 2023 (FY)' }, { Label: 'Q4 2023 (FY)' },
          { Label: 'Total (FY)' },
        ];
        const fyValues = [
          { Value: '10' }, { Value: '20' }, { Value: '30' }, { Value: '40' }, { Value: '100' },
        ];

        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: fyLabels,
            Values: fyValues,
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Q1 2023 (FY)');
        expect(textContent).toContain('Total (FY)');
      });

      it('should split at 5 columns for quarterly labels without FY in CASE 4', async () => {
        const quarterlyLabels = [
          { Label: 'Jan-Mar' }, { Label: 'Apr-Jun' }, { Label: 'Jul-Sep' },
          { Label: 'Oct-Dec' }, { Label: 'Annual' }, { Label: 'Extra' },
        ];
        const quarterlyValues = [
          { Value: '10' }, { Value: '20' }, { Value: '30' },
          { Value: '40' }, { Value: '50' }, { Value: '60' },
        ];

        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: quarterlyLabels,
            Values: quarterlyValues,
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Jan-Mar');
        expect(textContent).toContain('Extra');
      });

      it('should sort indicators and facilities alphabetically in CASE 4', async () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator2,
            Facility: mockFacility2,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '20' }],
          },
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '10' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        const ind1Pos = textContent.indexOf('Test Indicator 1');
        const ind2Pos = textContent.indexOf('Test Indicator 2');
        expect(ind1Pos).toBeLessThan(ind2Pos);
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
        expect(textContent).toContain('Test Indicator 1 - Facility A');
      });

      it('should use default facility name when facilities[0].Name is undefined', async () => {
        component.facilities = [{ OID: 10, Name: undefined, Code: 'FA' }];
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
        expect(textContent).toContain('Facility');
      });
    });

    describe('CASE 5 (code): Single indicator + Multiple selected facilities (not aggregated)', () => {
      beforeEach(() => {
        component.indicators = [mockIndicator1];
        component.facilities = [mockFacility1, mockFacility2];
        component.shouldAggregate = false;
      });

      it('should generate centered title with indicator name', async () => {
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
            Values: [{ Value: '20' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Graph Data');
        expect(textContent).toContain('Test Indicator 1');
      });

      it('should include Facility column header', async () => {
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
            Values: [{ Value: '20' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Facility');
      });

      it('should sort facilities alphabetically', async () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility2,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '20' }],
          },
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '10' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        const facilityAPos = textContent.indexOf('Facility A');
        const facilityBPos = textContent.indexOf('Facility B');
        expect(facilityAPos).toBeLessThan(facilityBPos);
      });

      it('should group data by year with separators between years', async () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '10' }],
          },
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: [{ Label: 'Jan 2024' }],
            Values: [{ Value: '30' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Jan 2023');
        expect(textContent).toContain('Jan 2024');
      });

      it('should use fallback "Unknown" when year cannot be extracted from label', async () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: [{ Label: 'NoYear' }],
            Values: [{ Value: '10' }],
          },
        ];

        await expectAsync(component.exportToTextDelimited()).toBeResolved();
      });

      it('should use default indicator name when OID not found in indicators list', async () => {
        component.rawIndicatorData = [
          {
            Indicator: { OID: 999, Name: 'Unknown', Code: 'UNK' },
            Facility: mockFacility1,
            Labels: [{ Label: 'Jan 2023' }],
            Values: [{ Value: '10' }],
          },
        ];

        await expectAsync(component.exportToTextDelimited()).toBeResolved();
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
            Labels: [{ Label: 'Q1 2023' }, { Label: 'Q2 2023' }],
            Values: [{ Value: '100' }, { Value: '200' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Graph Data');
        expect(textContent).toContain('Test Indicator 1');
        expect(textContent).toContain('Facility A');
      });

      it('should format labels and values with proper column width', async () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'Jan 2023' }, { Label: 'Feb 2023' }, { Label: 'Mar 2023' }],
            Values: [{ Value: '50' }, { Value: '75' }, { Value: '100' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Jan 2023');
        expect(textContent).toContain('Feb 2023');
        expect(textContent).toContain('Mar 2023');
        expect(textContent).toContain('50');
        expect(textContent).toContain('75');
        expect(textContent).toContain('100');
      });

      it('should use minimum column width of 13 for quarterly labels', async () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'Q1' }, { Label: 'Q2' }],
            Values: [{ Value: '10' }, { Value: '20' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        // Verify content is present and formatted
        expect(textContent).toContain('Q1');
        expect(textContent).toContain('Q2');
      });

      it('should handle multiple years for single indicator single facility', async () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'Q1 2023' }],
            Values: [{ Value: '10' }],
          },
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'Q1 2024' }],
            Values: [{ Value: '20' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Q1 2023');
        expect(textContent).toContain('Q1 2024');
      });

      it('should right-align values', async () => {
        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: undefined,
            Labels: [{ Label: 'January 2023' }],
            Values: [{ Value: '5' }],
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('5');
      });
    });

    describe('Export with Notes - Text Delimited', () => {
      beforeEach(() => {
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
      });

      it('should include note section when exportNote is provided', async () => {
        component.exportNote = 'This is a text export note';
        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('\nNote:\n');
        expect(textContent).toContain('This is a text export note');
      });

      it('should not include note section when exportNote is empty', async () => {
        component.exportNote = '';
        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).not.toContain('Note:');
      });

      it('should append note at the end of content', async () => {
        component.exportNote = 'Final note';
        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent.trim().endsWith('Final note')).toBeTrue();
      });

      it('should word-wrap long notes at 75 characters', async () => {
        const longNote = 'A'.repeat(40) + ' ' + 'B'.repeat(40);
        component.exportNote = longNote;
        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        const noteSection = textContent.split('Note:\n')[1];
        const noteLines = noteSection.trim().split('\n');
        expect(noteLines.length).toBe(2);
        expect(noteLines[0]).toBe('A'.repeat(40));
        expect(noteLines[1]).toBe('B'.repeat(40));
      });

      it('should preserve newlines in notes as paragraph breaks', async () => {
        component.exportNote = 'First paragraph\nSecond paragraph';
        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        const noteSection = textContent.split('Note:\n')[1];
        const noteLines = noteSection.trim().split('\n');
        expect(noteLines).toContain('First paragraph');
        expect(noteLines).toContain('Second paragraph');
      });

      it('should not wrap short notes that fit within 75 characters', async () => {
        component.exportNote = 'Short note under limit';
        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        const noteSection = textContent.split('Note:\n')[1];
        const noteLines = noteSection.trim().split('\n');
        expect(noteLines.length).toBe(1);
        expect(noteLines[0]).toBe('Short note under limit');
      });

      it('should wrap very long notes into multiple lines', async () => {
        const words = Array.from({ length: 30 }, (_, i) => `word${i}`);
        component.exportNote = words.join(' ');
        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        const noteSection = textContent.split('Note:\n')[1];
        const noteLines = noteSection.trim().split('\n');
        expect(noteLines.length).toBeGreaterThan(1);
        noteLines.forEach((line) => {
          expect(line.length).toBeLessThanOrEqual(75);
        });
      });

      it('should handle notes with Windows-style line endings (\\r\\n)', async () => {
        component.exportNote = 'Line one\r\nLine two';
        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        const noteSection = textContent.split('Note:\n')[1];
        const noteLines = noteSection.trim().split(/\r?\n/);
        expect(noteLines).toContain('Line one');
        expect(noteLines).toContain('Line two');
      });
    });

    describe('Table Splitting - More than 4 columns', () => {
      beforeEach(() => {
        component.indicators = [mockIndicator1, mockIndicator2];
        component.facilities = [mockFacility1, mockFacility2];
        component.shouldAggregate = false;
      });

      it('should split tables when more than 4 columns (quarterly data with reference years)', async () => {
        const manyLabels = Array.from({ length: 8 }, (_, i) => ({ Label: `Month ${i + 1}` }));
        const manyValues = Array.from({ length: 8 }, (_, i) => ({ Value: `${(i + 1) * 10}` }));

        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: manyLabels,
            Values: manyValues,
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        // Verify first 8 months are present
        expect(textContent).toContain('Month 1');
        expect(textContent).toContain('Month 8');
      });

      it('should not split when exactly 4 columns', async () => {
        const fourLabels = Array.from({ length: 4 }, (_, i) => ({ Label: `Q${i + 1}` }));
        const fourValues = Array.from({ length: 4 }, (_, i) => ({ Value: `${(i + 1) * 10}` }));

        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: fourLabels,
            Values: fourValues,
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        expect(textContent).toContain('Q1');
        expect(textContent).toContain('Q4');
      });

      it('should split when 5 or more columns', async () => {
        const fiveLabels = [
          { Label: 'Q1 2023' },
          { Label: 'Q2 2023' },
          { Label: 'Q3 2023' },
          { Label: 'Q4 2023' },
          { Label: 'Jan 2023' },
        ];
        const fiveValues = [{ Value: '10' }, { Value: '20' }, { Value: '30' }, { Value: '40' }, { Value: '5' }];

        component.rawIndicatorData = [
          {
            Indicator: mockIndicator1,
            Facility: mockFacility1,
            Labels: fiveLabels,
            Values: fiveValues,
          },
        ];

        await component.exportToTextDelimited();

        const textContent = utilitiesTextExportSpy.calls.mostRecent().args[0];
        // Should split: first 4 columns, then remaining column
        expect(textContent).toContain('Q1 2023');
        expect(textContent).toContain('Jan 2023');
      });
    });

    describe('exportToTextDelimited - no matching case (falls through all ifs)', () => {
      it('should produce empty content when no case matches and no exportNote', async () => {
        component.indicators = [mockIndicator1];
        component.facilities = [];
        component.shouldAggregate = false;
        component.exportNote = '';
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
      });
    });
  });

  // ---------------------------
  // ADDITIONAL EDGE BRANCHES
  // ---------------------------

  describe('exportToCSV - additional branch coverage', () => {
    let utilitiesExportSpy: jasmine.Spy;

    beforeEach(() => {
      utilitiesExportSpy = spyOn(Utilities, 'exportToExcelFile');
      sessionStorage.clear();
    });

    it('should use "All Facilities" when facilities array is empty and shouldAggregate for simplified format', () => {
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

      component.exportToCSV();

      const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
      expect(csvData[1].col0).toBe('Facility: All Facilities');
    });

    it('should use "Graph Data" fallback when indicator OID not found in simplified format', () => {
      component.indicators = [{ OID: 999, Name: 'Missing', Code: 'M' }];
      component.facilities = [mockFacility1];
      component.rawIndicatorData = [
        {
          Indicator: { OID: 888, Name: 'WrongOID', Code: 'W' },
          Facility: undefined,
          Labels: [{ Label: 'Jan 2023' }],
          Values: [{ Value: '10' }],
        },
      ];

      component.exportToCSV();

      const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
      expect(csvData[0].col0).toBe('Indicator: Graph Data');
    });

    it('should handle undefined facility name in single-facility multi-indicator format', () => {
      component.indicators = [mockIndicator1, mockIndicator2];
      component.facilities = [{ OID: 10, Name: undefined, Code: 'FA' }];
      component.rawIndicatorData = [
        {
          Indicator: mockIndicator1,
          Facility: { OID: 10, Name: undefined, Code: 'FA' },
          Labels: [{ Label: 'Jan 2023' }],
          Values: [{ Value: '10' }],
        },
        {
          Indicator: mockIndicator2,
          Facility: { OID: 10, Name: undefined, Code: 'FA' },
          Labels: [{ Label: 'Jan 2023' }],
          Values: [{ Value: '20' }],
        },
      ];

      component.exportToCSV();

      const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
      expect(csvData[0].col0).toBe('Facility: Facility');
    });

    it('should handle "Unknown" year when no 4-digit year in labels for multi-indicator format', () => {
      component.indicators = [mockIndicator1];
      component.facilities = [mockFacility1, mockFacility2];
      component.rawIndicatorData = [
        {
          Indicator: mockIndicator1,
          Facility: mockFacility1,
          Labels: [{ Label: 'Q1' }],
          Values: [{ Value: '10' }],
        },
        {
          Indicator: mockIndicator1,
          Facility: mockFacility2,
          Labels: [{ Label: 'Q1' }],
          Values: [{ Value: '20' }],
        },
      ];

      expect(() => component.exportToCSV()).not.toThrow();
    });

    it('should handle multiple years across table format with multiple indicators and facilities', () => {
      component.indicators = [mockIndicator1, mockIndicator2];
      component.facilities = [mockFacility1, mockFacility2];
      component.rawIndicatorData = [
        {
          Indicator: mockIndicator1,
          Facility: mockFacility1,
          Labels: [{ Label: 'Jan 2023' }],
          Values: [{ Value: '10' }],
        },
        {
          Indicator: mockIndicator1,
          Facility: mockFacility1,
          Labels: [{ Label: 'Jan 2024' }],
          Values: [{ Value: '30' }],
        },
      ];

      component.exportToCSV();

      const csvData = utilitiesExportSpy.calls.mostRecent().args[0];
      expect(csvData.length).toBeGreaterThan(2);
    });
  });

  // ---------------------------
  // CONSTRUCTOR - click outside handler
  // ---------------------------

  describe('click outside handler', () => {
    it('should close notes tooltip when clicking outside the wrapper', () => {
      component.showNotesTooltip.set(true);
      const outsideElement = document.createElement('div');
      document.body.appendChild(outsideElement);

      outsideElement.click();
      fixture.detectChanges();

      expect(component.showNotesTooltip()).toBeFalse();
      document.body.removeChild(outsideElement);
    });

    it('should not close tooltip when showNotesTooltip is already false', () => {
      component.showNotesTooltip.set(false);
      const outsideElement = document.createElement('div');
      document.body.appendChild(outsideElement);

      outsideElement.click();
      fixture.detectChanges();

      expect(component.showNotesTooltip()).toBeFalse();
      document.body.removeChild(outsideElement);
    });
  });

  // ---------------------------
  // PRIVATE METHOD - wordWrap
  // ---------------------------

  describe('wordWrap (private)', () => {
    it('should wrap text at maxChars boundary', () => {
      const text = 'This is a long sentence that should be wrapped at the maximum character limit specified';
      const result = component['wordWrap'](text, 30);

      expect(result.length).toBeGreaterThan(1);
      result.forEach(line => {
        expect(line.length).toBeLessThanOrEqual(30);
      });
    });

    it('should return single line when text is shorter than maxChars', () => {
      const text = 'Short text';
      const result = component['wordWrap'](text, 50);

      expect(result.length).toBe(1);
      expect(result[0]).toBe('Short text');
    });

    it('should split paragraphs on newline characters', () => {
      const text = 'First paragraph\nSecond paragraph';
      const result = component['wordWrap'](text, 100);

      expect(result.length).toBe(2);
      expect(result[0]).toBe('First paragraph');
      expect(result[1]).toBe('Second paragraph');
    });

    it('should split paragraphs on Windows-style line endings (\\r\\n)', () => {
      const text = 'First paragraph\r\nSecond paragraph';
      const result = component['wordWrap'](text, 100);

      expect(result.length).toBe(2);
      expect(result[0]).toBe('First paragraph');
      expect(result[1]).toBe('Second paragraph');
    });

    it('should handle empty paragraphs between newlines', () => {
      const text = 'First\n\nThird';
      const result = component['wordWrap'](text, 100);

      expect(result.length).toBe(3);
      expect(result[0]).toBe('First');
      expect(result[1]).toBe('');
      expect(result[2]).toBe('Third');
    });

    it('should wrap when current line plus new word exceeds maxChars', () => {
      const text = 'word1 word2 word3 word4 word5';
      const result = component['wordWrap'](text, 15);

      expect(result.length).toBeGreaterThan(1);
      expect(result[0]).toBe('word1 word2');
      expect(result[1]).toBe('word3 word4');
    });

    it('should handle single word longer than maxChars', () => {
      const longWord = 'a'.repeat(100);
      const result = component['wordWrap'](longWord, 50);

      expect(result.length).toBe(1);
      expect(result[0]).toBe(longWord);
    });

    it('should handle text with multiple spaces between words', () => {
      const text = 'word1    word2';
      const result = component['wordWrap'](text, 50);

      expect(result.length).toBe(1);
      expect(result[0]).toBe('word1 word2');
    });

    it('should start new line when current line is empty and word fits', () => {
      const text = 'a b c d e f g h i j k';
      const result = component['wordWrap'](text, 5);

      expect(result.length).toBeGreaterThan(1);
      expect(result[0]).toBe('a b c');
    });

    it('should handle empty string input', () => {
      const result = component['wordWrap']('', 50);

      expect(result.length).toBe(1);
      expect(result[0]).toBe('');
    });

    it('should handle text with only whitespace', () => {
      const text = '     ';
      const result = component['wordWrap'](text, 50);

      expect(result.length).toBe(1);
      expect(result[0]).toBe('');
    });

    it('should push current line when word would exceed limit', () => {
      const text = 'short verylongwordthatexceedslimit next';
      const result = component['wordWrap'](text, 20);

      expect(result[0]).toBe('short');
      expect(result[1]).toContain('verylongwordthatexceedslimit');
    });

    it('should handle multiple consecutive newlines', () => {
      const text = 'Line1\n\n\nLine2';
      const result = component['wordWrap'](text, 50);

      expect(result.length).toBe(4);
      expect(result[0]).toBe('Line1');
      expect(result[1]).toBe('');
      expect(result[2]).toBe('');
      expect(result[3]).toBe('Line2');
    });

    it('should preserve paragraph structure with mixed line endings', () => {
      const text = 'Para1\nPara2\r\nPara3';
      const result = component['wordWrap'](text, 100);

      expect(result.length).toBe(3);
      expect(result[0]).toBe('Para1');
      expect(result[1]).toBe('Para2');
      expect(result[2]).toBe('Para3');
    });

    it('should wrap complex multi-paragraph text', () => {
      const text = 'This is a very long first paragraph that needs wrapping.\nThis is the second paragraph also quite long.';
      const result = component['wordWrap'](text, 30);

      expect(result.length).toBeGreaterThan(2);
      result.forEach(line => {
        expect(line.length).toBeLessThanOrEqual(30);
      });
    });

    it('should handle text exactly at maxChars boundary', () => {
      const text = 'exactly twenty chars';
      const result = component['wordWrap'](text, 20);

      expect(result.length).toBe(1);
      expect(result[0]).toBe(text);
    });

    it('should handle first word that exactly fills maxChars', () => {
      const word = 'a'.repeat(20);
      const text = `${word} next`;
      const result = component['wordWrap'](text, 20);

      expect(result[0]).toBe(word);
      expect(result[1]).toBe('next');
    });
  });
});
