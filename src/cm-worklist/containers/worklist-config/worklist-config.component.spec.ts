import { ComponentFixture, TestBed } from '@angular/core/testing';
import { WorklistConfigComponent } from './worklist-config.component';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of, throwError } from 'rxjs';
import { SmarTrackWorklistColumnSettings, SmarTrackWorklistColumnType, SmarTrackWorklistColumn } from 'projects/cm-midas-api';
import { WorklistService, AuthenticationService } from 'src/cm-services/public-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';

function buildColumnSettings(overrides: Partial<SmarTrackWorklistColumnSettings> = {}): SmarTrackWorklistColumnSettings {
  return {
    IncompleteWorklistsOnly: false,
    Columns: [
      { ColumnType: SmarTrackWorklistColumnType.Patient, Title: 'Patient', Position: 1, Visible: true, Width: 150 },
      { ColumnType: SmarTrackWorklistColumnType.AdmitDate, Title: 'Admit Date', Position: 2, Visible: true, Width: 100 },
      { ColumnType: SmarTrackWorklistColumnType.AdmitStatus, Title: 'Admit Status', Position: 3, Visible: true, Width: 100 },
      { ColumnType: SmarTrackWorklistColumnType.Location, Title: 'Location', Position: 4, Visible: true, Width: 100 },
      { ColumnType: SmarTrackWorklistColumnType.DischargeDate, Title: 'Discharge Date', Position: 5, Visible: false, Width: 100 },
      { ColumnType: SmarTrackWorklistColumnType.Room, Title: 'Room', Position: 6, Visible: false, Width: 80 },
    ],
    SortSettings: [
      { SortBy: SmarTrackWorklistColumnType.AdmitDate, SortOrder: 1 },
      { SortBy: SmarTrackWorklistColumnType.Patient, SortOrder: 0 },
    ],
    ...overrides,
  };
}

describe('WorklistConfigComponent', () => {
  let component: WorklistConfigComponent;
  let fixture: ComponentFixture<WorklistConfigComponent>;

  const modalRefMock = {
    hide: jasmine.createSpy('hide'),
  };

  const worklistServiceMock = {
    getColumnSettings: jasmine.createSpy('getColumnSettings').and.returnValue(of(buildColumnSettings())),
    getDefaultColumnSettings: jasmine.createSpy('getDefaultColumnSettings').and.returnValue(of(buildColumnSettings())),
    saveColumnSettings: jasmine.createSpy('saveColumnSettings').and.returnValue(of(true)),
  };

  const authServiceMock = {
    getUser: jasmine.createSpy('getUser').and.returnValue({ name: 'TestUser' }),
    getSessionId: jasmine.createSpy('getSessionId').and.returnValue('session-123'),
    hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy('hasFunctionOrWorklistFunctionSecurity').and.returnValue(true),
  };

  const helpServiceMock = {
    loadHelpDocument: jasmine.createSpy('loadHelpDocument'),
  };

  const commonPropertiesMock = {
    getMidasCareManagementWLFP: jasmine.createSpy('getMidasCareManagementWLFP').and.returnValue(1),
    setMidasCareManagementWLFP: jasmine.createSpy('setMidasCareManagementWLFP'),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [WorklistConfigComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRefMock },
        { provide: WorklistService, useValue: worklistServiceMock },
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: HelpService, useValue: helpServiceMock },
        { provide: CommonPropertiesService, useValue: commonPropertiesMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(() => {
    // Reset spies
    modalRefMock.hide.calls.reset();
    worklistServiceMock.getColumnSettings.calls.reset();
    worklistServiceMock.getDefaultColumnSettings.calls.reset();
    worklistServiceMock.saveColumnSettings.calls.reset();
    authServiceMock.getUser.calls.reset();
    authServiceMock.getSessionId.calls.reset();
    helpServiceMock.loadHelpDocument.calls.reset();
    commonPropertiesMock.getMidasCareManagementWLFP.calls.reset();
    commonPropertiesMock.setMidasCareManagementWLFP.calls.reset();

    // Reset return values to defaults
    worklistServiceMock.getColumnSettings.and.returnValue(of(buildColumnSettings()));
    worklistServiceMock.getDefaultColumnSettings.and.returnValue(of(buildColumnSettings()));
    worklistServiceMock.saveColumnSettings.and.returnValue(of(true));
    authServiceMock.getUser.and.returnValue({ name: 'TestUser' });
    authServiceMock.getSessionId.and.returnValue('session-123');
    commonPropertiesMock.getMidasCareManagementWLFP.and.returnValue(1);

    fixture = TestBed.createComponent(WorklistConfigComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should have default title', () => {
      expect(component.title).toBe('Configure Worklist');
    });

    it('should have optionsupdated as false', () => {
      expect(component.optionsupdated).toBeFalse();
    });

    it('should have shown as false', () => {
      expect(component.shown).toBeFalse();
    });

    it('should have touched as false', () => {
      expect(component.touched).toBeFalse();
    });

    it('should have default freezePoint of 1', () => {
      expect(component.freezePoint).toBe(1);
    });

    it('should have default sort array with 3 None items', () => {
      expect(component.sort.length).toBe(3);
      component.sort.forEach(s => {
        expect(s.SortBy).toBe(SmarTrackWorklistColumnType.None);
        expect(s.SortOrder).toBe(0);
      });
    });

    it('should have default sort0, sort1, sort2', () => {
      expect(component.sort0.SortBy).toBe(SmarTrackWorklistColumnType.None);
      expect(component.sort1.SortBy).toBe(SmarTrackWorklistColumnType.None);
      expect(component.sort2.SortBy).toBe(SmarTrackWorklistColumnType.None);
    });

    it('should have emptyItemListMessage defined', () => {
      expect(component.emptyItemListMessage).toContain('Select and Add');
    });

    it('should have filtereditems as empty array', () => {
      expect(component.filtereditems).toEqual([]);
    });
  });

  describe('ngOnInit', () => {
    it('should load column settings when user is authenticated', () => {
      component.ngOnInit();
      expect(authServiceMock.getUser).toHaveBeenCalled();
      expect(commonPropertiesMock.getMidasCareManagementWLFP).toHaveBeenCalled();
      expect(worklistServiceMock.getColumnSettings).toHaveBeenCalled();
    });

    it('should use stored frozen cols when available', () => {
      commonPropertiesMock.getMidasCareManagementWLFP.and.returnValue(3);
      component.ngOnInit();
      // freezePoint gets clamped in updateColumnSettings, but getMidasCareManagementWLFP was called
      expect(commonPropertiesMock.getMidasCareManagementWLFP).toHaveBeenCalled();
    });

    it('should default frozen cols to 1 when stored value is falsy', () => {
      commonPropertiesMock.getMidasCareManagementWLFP.and.returnValue(0);
      component.ngOnInit();
      // storedFrozenCols is falsy so nFrozenCols stays 1
      expect(component.freezePoint).toBeGreaterThanOrEqual(1);
    });

    it('should not load column settings when user is not authenticated', () => {
      authServiceMock.getUser.and.returnValue(null);
      component.ngOnInit();
      expect(worklistServiceMock.getColumnSettings).not.toHaveBeenCalled();
    });

    it('should handle error from getColumnSettings', () => {
      spyOn(console, 'log');
      worklistServiceMock.getColumnSettings.and.returnValue(throwError(() => 'error'));
      component.ngOnInit();
      expect(console.log).toHaveBeenCalledWith('error');
    });
  });

  describe('ngAfterViewInit', () => {
    it('should remove classes from verttable native element', () => {
      const mockClassList = ['class1', 'class2'];
      const removeSpy = jasmine.createSpy('remove');
      component.verttable = {
        el: {
          nativeElement: {
            childNodes: [{
              classList: {
                forEach: (fn: (v: string) => void) => mockClassList.forEach(fn),
                remove: removeSpy,
              },
            }],
          },
        },
      } as any;
      component.ngAfterViewInit();
      expect(removeSpy).toHaveBeenCalledWith('class1');
      expect(removeSpy).toHaveBeenCalledWith('class2');
    });

    it('should handle missing childNodes gracefully', () => {
      component.verttable = {
        el: {
          nativeElement: {
            childNodes: [{}],
          },
        },
      } as any;
      expect(() => component.ngAfterViewInit()).not.toThrow();
    });
  });

  describe('updateColumnSettings', () => {
    it('should populate selectedColumns and wlColumnDict with visible columns', () => {
      component.updateColumnSettings(buildColumnSettings());
      expect(component.selectedColumns.length).toBeGreaterThan(0);
      expect(component.wlColumnDict).toBeDefined();
      expect(component.wlColumnDict.Results.Results.length).toBe(6);
    });

    it('should insert freeze column at freezePoint position', () => {
      component.freezePoint = 1;
      component.updateColumnSettings(buildColumnSettings());
      const freezeCol = component.selectedColumns.find(c => c.ColumnType === SmarTrackWorklistColumnType.None);
      expect(freezeCol).toBeTruthy();
      expect(freezeCol.Title).toBe('Freeze Columns Above');
    });

    it('should update sort settings from response', () => {
      component.updateColumnSettings(buildColumnSettings());
      expect(component.sort0.SortBy).toBe(SmarTrackWorklistColumnType.AdmitDate as any);
      expect(component.sort0.SortOrder).toBe(1);
    });

    it('should handle null colSettings', () => {
      spyOn(console, 'log');
      component.updateColumnSettings(null);
      expect(console.log).toHaveBeenCalledWith('No Column Settings Available.');
    });

    it('should handle colSettings without SortSettings', () => {
      const settings = buildColumnSettings();
      settings.SortSettings = null;
      component.updateColumnSettings(settings);
      // sort should remain default (None)
      expect(component.sort0.SortBy).toBe(SmarTrackWorklistColumnType.None);
    });

    it('should clamp freezePoint if greater than selected columns minus 2', () => {
      component.freezePoint = 100;
      component.updateColumnSettings(buildColumnSettings());
      // 4 visible columns, freezePoint should be clamped to 2
      expect(component.freezePoint).toBeLessThanOrEqual(4);
    });

    it('should set freezePoint to 1 if clamped value is less than 1', () => {
      // Build settings with only 1 visible column
      const settings: SmarTrackWorklistColumnSettings = {
        IncompleteWorklistsOnly: false,
        Columns: [
          { ColumnType: SmarTrackWorklistColumnType.Patient, Title: 'Patient', Position: 1, Visible: true, Width: 150 },
        ],
        SortSettings: [],
      };
      component.freezePoint = 100;
      component.updateColumnSettings(settings);
      expect(component.freezePoint).toBe(1);
    });

    it('should add filtereditems for visible columns', () => {
      component.filtereditems = [];
      component.updateColumnSettings(buildColumnSettings());
      expect(component.filtereditems.length).toBeGreaterThan(0);
    });
  });

  describe('updateSorts', () => {
    it('should assign sort0, sort1, sort2 from sort array', () => {
      component.sort = [
        { SortBy: SmarTrackWorklistColumnType.AdmitDate, SortOrder: 1 },
        { SortBy: SmarTrackWorklistColumnType.Patient, SortOrder: 0 },
        { SortBy: SmarTrackWorklistColumnType.None, SortOrder: 0 },
      ];
      component.updateSorts();
      expect(component.sort0.SortBy).toBe(SmarTrackWorklistColumnType.AdmitDate);
      expect(component.sort1.SortBy).toBe(SmarTrackWorklistColumnType.Patient);
      expect(component.sort2.SortBy).toBe(SmarTrackWorklistColumnType.None);
    });

    it('should reset sort array when reset is true', () => {
      component.sort = [
        { SortBy: SmarTrackWorklistColumnType.AdmitDate, SortOrder: 1 },
        { SortBy: SmarTrackWorklistColumnType.Patient, SortOrder: 0 },
        { SortBy: SmarTrackWorklistColumnType.Location, SortOrder: 1 },
      ];
      component.updateSorts(true);
      expect(component.sort0.SortBy).toBe(SmarTrackWorklistColumnType.None);
      expect(component.sort1.SortBy).toBe(SmarTrackWorklistColumnType.None);
      expect(component.sort2.SortBy).toBe(SmarTrackWorklistColumnType.None);
    });

    it('should not reset sort array when reset is false (default)', () => {
      component.sort[0] = { SortBy: SmarTrackWorklistColumnType.AdmitDate, SortOrder: 1 };
      component.updateSorts(false);
      expect(component.sort0.SortBy).toBe(SmarTrackWorklistColumnType.AdmitDate);
    });
  });

  describe('updateFromSort', () => {
    it('should update sort array from sort0, sort1, sort2', () => {
      component.sort0 = { SortBy: SmarTrackWorklistColumnType.AdmitDate, SortOrder: 1 };
      component.sort1 = { SortBy: SmarTrackWorklistColumnType.Patient, SortOrder: 0 };
      component.sort2 = { SortBy: SmarTrackWorklistColumnType.Location, SortOrder: 1 };
      component.updateFromSort();
      expect(component.sort[0].SortBy).toBe(SmarTrackWorklistColumnType.AdmitDate);
      expect(component.sort[1].SortBy).toBe(SmarTrackWorklistColumnType.Patient);
      expect(component.sort[2].SortBy).toBe(SmarTrackWorklistColumnType.Location);
    });
  });

  describe('close', () => {
    it('should set shown to false and hide modal', () => {
      component.shown = true;
      component.close();
      expect(component.shown).toBeFalse();
      expect(modalRefMock.hide).toHaveBeenCalled();
    });
  });

  describe('save', () => {
    beforeEach(() => {
      component.updateColumnSettings(buildColumnSettings());
    });

    it('should set all columns to not visible then restore selected columns', () => {
      component.save();
      expect(worklistServiceMock.saveColumnSettings).toHaveBeenCalled();
      const savedSettings = worklistServiceMock.saveColumnSettings.calls.mostRecent().args[0] as SmarTrackWorklistColumnSettings;
      expect(savedSettings.IncompleteWorklistsOnly).toBeFalse();
      expect(savedSettings.SortSettings).toBeDefined();
    });

    it('should save freeze point to common properties', () => {
      component.save();
      expect(commonPropertiesMock.setMidasCareManagementWLFP).toHaveBeenCalled();
    });

    it('should call close when save is successful', () => {
      spyOn(component, 'close');
      component.save();
      expect(component.optionsupdated).toBeTrue();
      expect(component.close).toHaveBeenCalled();
    });

    it('should log message when save returns false', () => {
      spyOn(console, 'log');
      worklistServiceMock.saveColumnSettings.and.returnValue(of(false));
      component.save();
      expect(console.log).toHaveBeenCalledWith('Failed to save Worklist Configuration');
    });

    it('should not call saveColumnSettings when session id is falsy', () => {
      authServiceMock.getSessionId.and.returnValue(null);
      worklistServiceMock.saveColumnSettings.calls.reset();
      component.save();
      expect(worklistServiceMock.saveColumnSettings).not.toHaveBeenCalled();
    });

    it('should handle save error', () => {
      spyOn(console, 'log');
      worklistServiceMock.saveColumnSettings.and.returnValue(throwError(() => 'save error'));
      component.save();
      expect(console.log).toHaveBeenCalledWith('save error');
    });

    it('should call updateFromSort before saving', () => {
      spyOn(component, 'updateFromSort').and.callThrough();
      component.save();
      expect(component.updateFromSort).toHaveBeenCalled();
    });
  });

  describe('addColumn', () => {
    beforeEach(() => {
      component.updateColumnSettings(buildColumnSettings());
      component.adddict = { value: null } as any;
    });

    it('should add column when columnToAdd has valid OID > 0', () => {
      const initialCount = component.selectedColumns.length;
      component.columnToAdd = { OID: 5, Code: SmarTrackWorklistColumnType.DischargeDate, Name: 'Discharge Date' };
      component.addColumn();
      expect(component.selectedColumns.length).toBe(initialCount + 1);
      expect(component.touched).toBeTrue();
    });

    it('should add to filtereditems and reset columnToAdd', () => {
      const initialFilterCount = component.filtereditems.length;
      component.columnToAdd = { OID: 5, Code: SmarTrackWorklistColumnType.DischargeDate, Name: 'Discharge Date' };
      component.addColumn();
      expect(component.filtereditems.length).toBe(initialFilterCount + 1);
      expect(component.columnToAdd).toBeNull();
      expect(component.adddict.value).toBeNull();
    });

    it('should not add column when columnToAdd is null', () => {
      component.columnToAdd = null;
      const initialCount = component.selectedColumns.length;
      component.addColumn();
      expect(component.selectedColumns.length).toBe(initialCount);
      expect(component.touched).toBeTrue();
    });

    it('should not add column when columnToAdd OID is 0', () => {
      component.columnToAdd = { OID: 0, Code: 'Test', Name: 'Test' };
      const initialCount = component.selectedColumns.length;
      component.addColumn();
      expect(component.selectedColumns.length).toBe(initialCount);
    });

    it('should not add column when columnToAdd OID is negative', () => {
      component.columnToAdd = { OID: -1, Code: 'Test', Name: 'Test' };
      const initialCount = component.selectedColumns.length;
      component.addColumn();
      expect(component.selectedColumns.length).toBe(initialCount);
    });

    it('should still add to filtereditems even if col not found in columnSettings', () => {
      const initialFilterCount = component.filtereditems.length;
      component.columnToAdd = { OID: 99, Code: 'NonExistent' as any, Name: 'Non Existent' };
      component.addColumn();
      // filtereditems gets the columnToAdd regardless
      expect(component.filtereditems.length).toBe(initialFilterCount + 1);
    });
  });

  describe('removeColumn', () => {
    beforeEach(() => {
      component.updateColumnSettings(buildColumnSettings());
    });

    it('should remove column from selectedColumns', () => {
      const initialCount = component.selectedColumns.length;
      const colToRemove = component.selectedColumns.find(c => c.ColumnType === SmarTrackWorklistColumnType.AdmitDate);
      component.removeColumn(colToRemove);
      expect(component.selectedColumns.length).toBe(initialCount - 1);
      expect(component.touched).toBeTrue();
    });

    it('should remove corresponding item from filtereditems', () => {
      const initialFilterCount = component.filtereditems.length;
      const colToRemove = component.selectedColumns.find(c => c.ColumnType === SmarTrackWorklistColumnType.AdmitDate);
      component.removeColumn(colToRemove);
      expect(component.filtereditems.length).toBe(initialFilterCount - 1);
    });

    it('should set touched to true even if column not found', () => {
      component.touched = false;
      const fakeCol: SmarTrackWorklistColumn = {
        ColumnType: 'FakeType' as any,
        Title: 'Fake',
        Position: 99,
        Visible: true,
        Width: 0,
      };
      component.removeColumn(fakeCol);
      expect(component.touched).toBeTrue();
    });
  });

  describe('restoreDefaults', () => {
    it('should call getDefaultColumnSettings and reset freezePoint', () => {
      component.freezePoint = 5;
      component.restoreDefaults();
      expect(worklistServiceMock.getDefaultColumnSettings).toHaveBeenCalled();
      expect(component.touched).toBeTrue();
    });

    it('should reset sorts', () => {
      component.sort0 = { SortBy: SmarTrackWorklistColumnType.AdmitDate, SortOrder: 1 };
      component.restoreDefaults();
      expect(component.sort0.SortBy).toBe(SmarTrackWorklistColumnType.None);
      expect(component.sort1.SortBy).toBe(SmarTrackWorklistColumnType.None);
      expect(component.sort2.SortBy).toBe(SmarTrackWorklistColumnType.None);
    });

    it('should handle error from getDefaultColumnSettings', () => {
      spyOn(console, 'log');
      worklistServiceMock.getDefaultColumnSettings.and.returnValue(throwError(() => 'default error'));
      component.restoreDefaults();
      expect(console.log).toHaveBeenCalledWith('default error');
    });
  });

  describe('trackColResize', () => {
    beforeEach(() => {
      component.updateColumnSettings(buildColumnSettings());
    });

    it('should update selectedColumns widths from hortable', () => {
      const widths = component.selectedColumns.map(() => '120').join(',');
      component.hortable = {
        saveColumnWidths: jasmine.createSpy('saveColumnWidths').and.callFake((st: any) => {
          st.columnWidths = widths;
        }),
      } as any;
      component.trackColResize();
      expect(component.touched).toBeTrue();
      component.selectedColumns.forEach(col => {
        expect(col.Width).toBe('120' as any);
      });
    });
  });

  describe('trackColReOrder', () => {
    beforeEach(() => {
      component.updateColumnSettings(buildColumnSettings());
    });

    it('should keep Patient column at position 0', () => {
      // Move a non-patient column to position 0
      const patIdx = component.selectedColumns.findIndex(c => c.ColumnType === SmarTrackWorklistColumnType.Patient);
      const nonPatCol = component.selectedColumns.splice(patIdx, 1);
      component.selectedColumns.push(nonPatCol[0]);
      component.trackColReOrder();
      expect(component.selectedColumns[0].ColumnType).toBe(SmarTrackWorklistColumnType.Patient);
      expect(component.touched).toBeTrue();
    });

    it('should not reorder when Patient is already first', () => {
      component.trackColReOrder();
      expect(component.selectedColumns[0].ColumnType).toBe(SmarTrackWorklistColumnType.Patient);
    });

    it('should move freeze point up when it is at the end', () => {
      // Move freeze column to the end
      const freezeIdx = component.selectedColumns.findIndex(c => c.ColumnType === SmarTrackWorklistColumnType.None);
      const freezeCol = component.selectedColumns.splice(freezeIdx, 1);
      component.selectedColumns.push(freezeCol[0]);
      component.trackColReOrder();
      const newFreezeIdx = component.selectedColumns.findIndex(c => c.ColumnType === SmarTrackWorklistColumnType.None);
      expect(newFreezeIdx).toBeLessThan(component.selectedColumns.length - 2);
    });

    it('should set insertpoint to 1 when selectedColumns length is very small', () => {
      // Setup with only 3 columns (Patient, freeze, one other)
      component.selectedColumns = [
        { ColumnType: SmarTrackWorklistColumnType.Patient, Title: 'Patient', Position: 1, Visible: true, Width: 150 },
        { ColumnType: SmarTrackWorklistColumnType.AdmitDate, Title: 'Admit Date', Position: 2, Visible: true, Width: 100 },
        { ColumnType: SmarTrackWorklistColumnType.None, Title: 'Freeze', Position: 3, Visible: true, Width: 0 },
      ];
      component.trackColReOrder();
      const freezeIdx = component.selectedColumns.findIndex(c => c.ColumnType === SmarTrackWorklistColumnType.None);
      expect(freezeIdx).toBe(1);
    });
  });

  describe('trackRowReOrder', () => {
    beforeEach(() => {
      component.updateColumnSettings(buildColumnSettings());
    });

    it('should keep Patient column at position 0', () => {
      const patIdx = component.selectedColumns.findIndex(c => c.ColumnType === SmarTrackWorklistColumnType.Patient);
      const nonPatCol = component.selectedColumns.splice(patIdx, 1);
      component.selectedColumns.push(nonPatCol[0]);
      component.trackRowReOrder();
      expect(component.selectedColumns[0].ColumnType).toBe(SmarTrackWorklistColumnType.Patient);
      expect(component.touched).toBeTrue();
    });

    it('should not reorder when Patient is already first', () => {
      component.trackRowReOrder();
      expect(component.selectedColumns[0].ColumnType).toBe(SmarTrackWorklistColumnType.Patient);
    });

    it('should move freeze point up when it is at the end', () => {
      const freezeIdx = component.selectedColumns.findIndex(c => c.ColumnType === SmarTrackWorklistColumnType.None);
      const freezeCol = component.selectedColumns.splice(freezeIdx, 1);
      component.selectedColumns.push(freezeCol[0]);
      component.trackRowReOrder();
      const newFreezeIdx = component.selectedColumns.findIndex(c => c.ColumnType === SmarTrackWorklistColumnType.None);
      expect(newFreezeIdx).toBeLessThan(component.selectedColumns.length - 2);
    });

    it('should set insertpoint to 1 when selectedColumns length is very small', () => {
      component.selectedColumns = [
        { ColumnType: SmarTrackWorklistColumnType.Patient, Title: 'Patient', Position: 1, Visible: true, Width: 150 },
        { ColumnType: SmarTrackWorklistColumnType.AdmitDate, Title: 'Admit Date', Position: 2, Visible: true, Width: 100 },
        { ColumnType: SmarTrackWorklistColumnType.None, Title: 'Freeze', Position: 3, Visible: true, Width: 0 },
      ];
      component.trackRowReOrder();
      const freezeIdx = component.selectedColumns.findIndex(c => c.ColumnType === SmarTrackWorklistColumnType.None);
      expect(freezeIdx).toBe(1);
    });
  });

  describe('validateSorts', () => {
    it('should set sort1 to None when sort0 is None', () => {
      component.sort0 = { SortBy: SmarTrackWorklistColumnType.None, SortOrder: 0 };
      component.sort1 = { SortBy: SmarTrackWorklistColumnType.AdmitDate, SortOrder: 1 };
      component.sort2 = { SortBy: SmarTrackWorklistColumnType.Patient, SortOrder: 0 };
      component.validateSorts();
      expect(component.sort1.SortBy).toBe(SmarTrackWorklistColumnType.None);
      expect(component.sort2.SortBy).toBe(SmarTrackWorklistColumnType.None);
      expect(component.touched).toBeTrue();
    });

    it('should set sort2 to None when sort1 is None', () => {
      component.sort0 = { SortBy: SmarTrackWorklistColumnType.AdmitDate, SortOrder: 1 };
      component.sort1 = { SortBy: SmarTrackWorklistColumnType.None, SortOrder: 0 };
      component.sort2 = { SortBy: SmarTrackWorklistColumnType.Patient, SortOrder: 0 };
      component.validateSorts();
      expect(component.sort0.SortBy).toBe(SmarTrackWorklistColumnType.AdmitDate);
      expect(component.sort1.SortBy).toBe(SmarTrackWorklistColumnType.None);
      expect(component.sort2.SortBy).toBe(SmarTrackWorklistColumnType.None);
    });

    it('should not change sorts when all have values', () => {
      component.sort0 = { SortBy: SmarTrackWorklistColumnType.AdmitDate, SortOrder: 1 };
      component.sort1 = { SortBy: SmarTrackWorklistColumnType.Patient, SortOrder: 0 };
      component.sort2 = { SortBy: SmarTrackWorklistColumnType.Location, SortOrder: 1 };
      component.validateSorts();
      expect(component.sort0.SortBy).toBe(SmarTrackWorklistColumnType.AdmitDate);
      expect(component.sort1.SortBy).toBe(SmarTrackWorklistColumnType.Patient);
      expect(component.sort2.SortBy).toBe(SmarTrackWorklistColumnType.Location);
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService with correct document name', () => {
      component.loadHelpDocument();
      expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledWith('Worklist_DisplayOptions');
    });
  });

  describe('identify', () => {
    it('should return col Title when col is defined', () => {
      expect(component.identify({ Title: 'Test Column', ColumnType: 'AdmitDate' })).toBe('Test Column');
    });

    it('should return undefined when col is null', () => {
      expect(component.identify(null)).toBeUndefined();
    });

    it('should return undefined when col is undefined', () => {
      expect(component.identify(undefined)).toBeUndefined();
    });

    it('should return undefined when col has no Title', () => {
      expect(component.identify({ ColumnType: 'AdmitDate' })).toBeUndefined();
    });
  });
});
