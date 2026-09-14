import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
import { OutboundInterfaceExportComponent, OUTBOUND_INCLUDE_TYPES } from './outbound-interface-export.component';
import { SystemManagerService, OutboundInterfaceItem } from 'src/cm-services/system-manager/system-manager.service';
import { CMValidators } from 'src/cm-core/classes/validators';

describe('OutboundInterfaceExportComponent', () => {
  let component: OutboundInterfaceExportComponent;
  let fixture: ComponentFixture<OutboundInterfaceExportComponent>;
  let mockSystemManagerService: jasmine.SpyObj<SystemManagerService>;
  let mockModalService: jasmine.SpyObj<BsModalService>;

  const mockInterfaces: OutboundInterfaceItem[] = [
    { OID: 1, Name: 'ADT Interface', Code: 'ADT' },
    { OID: 2, Name: 'HBO TRENDSTAR', Code: 'HBO' },
    { OID: 3, Name: 'Lab Interface', Code: 'LAB' },
  ];

  beforeEach(async () => {
    mockSystemManagerService = jasmine.createSpyObj('SystemManagerService', [
      'getOutboundInterfaces',
      'startOutboundExport',
      'getOutboundExportStatus',
      'getOutboundExportLastDate',
    ]);
    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);

    mockSystemManagerService.getOutboundInterfaces.and.returnValue(of(mockInterfaces));
    mockSystemManagerService.startOutboundExport.and.returnValue(
      of({ OK: true, ErrorMessage: '' })
    );
    mockSystemManagerService.getOutboundExportStatus.and.returnValue(
      of({
        ProcessComplete: true,
        NumberOfFiles: 1,
        Files: ['export.txt'],
        ServerDirectory: 'C:\\Export',
        ClientDirectory: 'C:\\Export',
        InterfaceType: 'ADT',
      })
    );
    mockSystemManagerService.getOutboundExportLastDate.and.returnValue(
      of({ InterfaceName: 'ADT Interface', LastExportedDate: '01/01/2026' })
    );

    await TestBed.configureTestingModule({
      imports: [OutboundInterfaceExportComponent, ReactiveFormsModule],
      providers: [
        { provide: SystemManagerService, useValue: mockSystemManagerService },
        { provide: BsModalService, useValue: mockModalService },
        CMValidators,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(OutboundInterfaceExportComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    it('should initialize with empty arrays', () => {
      expect(component.interfaces).toEqual([]);
      expect(component.interfaceOptions).toEqual([]);
      expect(component.exportedFiles).toEqual([]);
    });

    it('should initialize with loading and exporting flags false', () => {
      expect(component.isLoading).toBe(false);
      expect(component.isExporting).toBe(false);
      expect(component.isPanelOpen).toBe(false);
    });

    it('should initialize with empty strings', () => {
      expect(component.searchFilter).toBe('');
      expect(component.statusMessage).toBe('');
      expect(component.exportedDirectory).toBe('');
    });

    it('should have includeTypes constant', () => {
      expect(component.includeTypes).toEqual(OUTBOUND_INCLUDE_TYPES);
    });
  });

  describe('ngOnInit', () => {
    it('should load interfaces on init', () => {
      fixture.detectChanges();
      expect(mockSystemManagerService.getOutboundInterfaces).toHaveBeenCalled();
    });

    it('should set interfaces on successful load', () => {
      fixture.detectChanges();
      expect(component.interfaces).toEqual(mockInterfaces);
      expect(component.interfaceOptions.length).toBe(3);
    });

    it('should map interface names to options', () => {
      fixture.detectChanges();
      expect(component.interfaceOptions[0]).toEqual({ key: 'ADT Interface', text: 'ADT Interface' });
    });

    it('should handle load error', () => {
      mockSystemManagerService.getOutboundInterfaces.and.returnValue(
        throwError(() => new Error('Load error'))
      );
      fixture.detectChanges();
      expect(component.interfaces).toEqual([]);
      expect(component.interfaceOptions).toEqual([]);
    });

    it('should create form with required controls', () => {
      fixture.detectChanges();
      expect(component.theForm.get('InterfaceName')).toBeDefined();
      expect(component.theForm.get('Directory')).toBeDefined();
      expect(component.theForm.get('IncludeType')).toBeDefined();
      expect(component.theForm.get('DateOnOrAfter')).toBeDefined();
      expect(component.theForm.get('AdmitFromDate')).toBeDefined();
      expect(component.theForm.get('AdmitThroughDate')).toBeDefined();
      expect(component.theForm.get('DischargeFromDate')).toBeDefined();
      expect(component.theForm.get('DischargeThroughDate')).toBeDefined();
      expect(component.theForm.get('IncludeAllDictionaries')).toBeDefined();
      expect(component.theForm.get('LastExportedDate')).toBeDefined();
    });
  });

  describe('COMPUTED GETTERS', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should return includeType from form value', () => {
      component.theForm.get('IncludeType').setValue('1');
      expect(component.includeType).toBe(1);
    });

    it('should return empty string when no selectedInterface', () => {
      component.selectedInterface = null;
      expect(component.interfaceName).toBe('');
    });

    it('should show modified date when includeType is 0', () => {
      component.theForm.get('IncludeType').setValue('0');
      expect(component.showModifiedDate).toBeTrue();
      expect(component.showAdmitDates).toBeFalse();
      expect(component.showDischargeDates).toBeFalse();
    });

    it('should show admit dates when includeType is 1', () => {
      component.theForm.get('IncludeType').setValue('1');
      expect(component.showModifiedDate).toBeFalse();
      expect(component.showAdmitDates).toBeTrue();
      expect(component.showDischargeDates).toBeFalse();
    });

    it('should show discharge dates when includeType is 2', () => {
      component.theForm.get('IncludeType').setValue('2');
      expect(component.showModifiedDate).toBeFalse();
      expect(component.showAdmitDates).toBeFalse();
      expect(component.showDischargeDates).toBeTrue();
    });

    it('should not show IncludeAllDictionaries for other interfaces', () => {
      component.selectedInterface = mockInterfaces[0]; // ADT
      expect(component.showIncludeAllDictionaries).toBeFalse();
    });
  });

  describe('filteredInterfaces', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should return all interfaces when no search filter', () => {
      component.searchFilter = '';
      expect(component.filteredInterfaces).toEqual(mockInterfaces);
    });

    it('should filter interfaces by name case-insensitively', () => {
      component.searchFilter = 'adt';
      const result = component.filteredInterfaces;
      expect(result.length).toBe(1);
      expect(result[0].Name).toBe('ADT Interface');
    });

    it('should filter with uppercase search term', () => {
      component.searchFilter = 'LAB';
      const result = component.filteredInterfaces;
      expect(result.length).toBe(1);
      expect(result[0].Name).toBe('Lab Interface');
    });

    it('should return empty array when no matches', () => {
      component.searchFilter = 'xyz';
      expect(component.filteredInterfaces).toEqual([]);
    });
  });

  describe('openPanel', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should set selectedInterface and open panel', () => {
      const intf = mockInterfaces[0];
      component.openPanel(intf);
      expect(component.selectedInterface).toBe(intf);
      expect(component.isPanelOpen).toBeTrue();
    });
  });

  describe('clearOutputDirectory', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should clear Directory control', () => {
      component.theForm.get('Directory').setValue('C:\\Exports');
      component.clearOutputDirectory();
      expect(component.theForm.get('Directory').value).toBe('');
    });

    it('should clear selectedDirectoryHandle', () => {
      component['selectedDirectoryHandle'] = {} as any;
      component.clearOutputDirectory();
      expect(component['selectedDirectoryHandle']).toBeNull();
    });
  });

  describe('closePanel', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should close panel', () => {
      component.isPanelOpen = true;
      component.closePanel();
      expect(component.isPanelOpen).toBeFalse();
    });

    it('should reset form', () => {
      component.theForm.get('Directory').setValue('C:\\Test');
      component.closePanel();
      expect(component.theForm.get('Directory').value).toBe('');
    });

    it('should clear exported files', () => {
      component.exportedFiles = ['file1.txt'];
      component.closePanel();
      expect(component.exportedFiles).toEqual([]);
    });
  });

  describe('cancelForm', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should reset form to default state', () => {
      component.theForm.get('InterfaceName').setValue('ADT Interface');
      component.cancelForm();
      expect(component.theForm.get('InterfaceName').value).toBe('');
    });
  });
});
