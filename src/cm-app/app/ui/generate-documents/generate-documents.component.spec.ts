import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { GenerateDocumentsComponent } from './generate-documents.component';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DocumentViewerService } from 'projects/cm-midas-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DictionaryService } from 'src/cm-services/public-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { of, Subject, throwError } from 'rxjs';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { ModuleInfo } from 'src/cm-model/documen-generate';

describe('GenerateDocumentsComponent', () => {
  let component: GenerateDocumentsComponent;
  let fixture: ComponentFixture<GenerateDocumentsComponent>;

  const mockModalOnHide = new Subject<void>();

  const mockModalService = {
    show: jasmine.createSpy('show'),
    onHide: mockModalOnHide.asObservable(),
  };

  const mockModalRef = {};

  const mockDocumentReport = {
    documentGroupsExist: jasmine.createSpy('documentGroupsExist').and.returnValue(of(true)),
    reporTrackDataSourceDictCreate: jasmine.createSpy('reporTrackDataSourceDictCreate').and.returnValue(of(true)),
    documentGroupFncLUSet: jasmine.createSpy('documentGroupFncLUSet').and.returnValue(of({})),
    getCareManagementDocsLUSet: jasmine.createSpy('getCareManagementDocsLUSet').and.returnValue(of(true)),
  };

  const mockToastService = {
    genericToast: jasmine.createSpy('genericToast'),
    ErrorToast: jasmine.createSpy('ErrorToast'),
  };

  const mockDictionaryService = {
    getDictionary: jasmine.createSpy('getDictionary').and.returnValue(of({ Results: { Dict: [{ id: 1 }] } })),
  };

  const mockCommonProperties = {
    getMidasUser: jasmine.createSpy('getMidasUser').and.returnValue({
      AuthFunctions: [{ FuncCode: 'TEST_PERM' }],
    }),
  };

  const defaultModuleInfo: ModuleInfo = {
    functionCode: 'CM',
    EncounterOID: '100',
    EpisodeOID: '200',
    UserOID: 300,
    PatientOID: '400',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GenerateDocumentsComponent],
      providers: [
        { provide: BsModalService, useValue: mockModalService },
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: DocumentViewerService, useValue: mockDocumentReport },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: DictionaryService, useValue: mockDictionaryService },
        { provide: CommonPropertiesService, useValue: mockCommonProperties },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(GenerateDocumentsComponent);
    component = fixture.componentInstance;
    component.moduleInfo = { ...defaultModuleInfo };

    // Setup default ViewChild mocks
    component.Overlay = { nativeElement: { visible: false, show: jasmine.createSpy('show'), hide: jasmine.createSpy('hide') } } as any;
    component.singleDocument = {
      nativeElement: { selected: false, deselectItem: jasmine.createSpy('deselectItem').and.returnValue(Promise.resolve()) },
    } as any;
    component.groupDocument = {
      nativeElement: { selected: false, deselectItem: jasmine.createSpy('deselectItem').and.returnValue(Promise.resolve()) },
    } as any;

    // Reset spies
    mockDocumentReport.documentGroupsExist.calls.reset();
    mockDocumentReport.reporTrackDataSourceDictCreate.calls.reset();
    mockDocumentReport.documentGroupFncLUSet.calls.reset();
    mockDocumentReport.getCareManagementDocsLUSet.calls.reset();
    mockToastService.genericToast.calls.reset();
    mockToastService.ErrorToast.calls.reset();
    mockDictionaryService.getDictionary.calls.reset();
    mockCommonProperties.getMidasUser.calls.reset();
    mockModalService.show.calls.reset();

    // Reset return values to defaults
    mockDocumentReport.documentGroupsExist.and.returnValue(of(true));
    mockDocumentReport.reporTrackDataSourceDictCreate.and.returnValue(of(true));
    mockDocumentReport.documentGroupFncLUSet.and.returnValue(of({}));
    mockDocumentReport.getCareManagementDocsLUSet.and.returnValue(of(true));
    mockDictionaryService.getDictionary.and.returnValue(of({ Results: { Dict: [{ id: 1 }] } }));
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have enableGenerateDocument set to true by default', () => {
      expect(component.enableGenerateDocument).toBeTrue();
    });

    it('should have isFormValid as EventEmitter', () => {
      expect(component.isFormValid).toBeDefined();
    });

    it('should have modalClick as EventEmitter', () => {
      expect(component.modalClick).toBeDefined();
    });
  });

  describe('INPUT / OUTPUT BINDINGS', () => {
    it('should accept Inquiry input', () => {
      component.Inquiry = true;
      expect(component.Inquiry).toBeTrue();
    });

    it('should accept disabledGenerateDocument input', () => {
      component.disabledGenerateDocument = true;
      expect(component.disabledGenerateDocument).toBeTrue();
    });

    it('should accept moduleInfo input', () => {
      component.moduleInfo = defaultModuleInfo;
      expect(component.moduleInfo.functionCode).toBe('CM');
    });

    it('should emit isFormValid output', () => {
      spyOn(component.isFormValid, 'emit');
      component.isFormValid.emit('test');
      expect(component.isFormValid.emit).toHaveBeenCalledWith('test');
    });
  });

  describe('ngAfterViewInit', () => {
    it('should check permission and enable generate document when user has permission', () => {
      component.moduleInfo = { ...defaultModuleInfo, PermissionCode: 'TEST_PERM' };
      mockCommonProperties.getMidasUser.and.returnValue({
        AuthFunctions: [{ FuncCode: 'TEST_PERM' }],
      });

      component.ngAfterViewInit();

      expect(mockCommonProperties.getMidasUser).toHaveBeenCalled();
      expect(component.enableGenerateDocument).toBeTrue();
    });

    it('should disable generate document when user does not have permission', () => {
      component.moduleInfo = { ...defaultModuleInfo, PermissionCode: 'TEST_PERM' };
      mockCommonProperties.getMidasUser.and.returnValue({
        AuthFunctions: [{ FuncCode: 'OTHER_PERM' }],
      });

      component.ngAfterViewInit();

      expect(component.enableGenerateDocument).toBeFalse();
    });

    it('should not check permission when PermissionCode is not set', () => {
      component.moduleInfo = { ...defaultModuleInfo, PermissionCode: undefined };

      component.ngAfterViewInit();

      expect(mockCommonProperties.getMidasUser).not.toHaveBeenCalled();
      expect(component.enableGenerateDocument).toBeTrue();
    });

    it('should handle midasUser with undefined AuthFunctions', () => {
      component.moduleInfo = { ...defaultModuleInfo, PermissionCode: 'TEST_PERM' };
      mockCommonProperties.getMidasUser.and.returnValue({ AuthFunctions: undefined });

      component.ngAfterViewInit();

      expect(component.enableGenerateDocument).toBeUndefined();
    });

    it('should handle null midasUser', () => {
      component.moduleInfo = { ...defaultModuleInfo, PermissionCode: 'TEST_PERM' };
      mockCommonProperties.getMidasUser.and.returnValue(null);

      component.ngAfterViewInit();

      expect(component.enableGenerateDocument).toBeUndefined();
    });

    it('should handle empty AuthFunctions array', () => {
      component.moduleInfo = { ...defaultModuleInfo, PermissionCode: 'TEST_PERM' };
      mockCommonProperties.getMidasUser.and.returnValue({ AuthFunctions: [] });

      component.ngAfterViewInit();

      expect(component.enableGenerateDocument).toBeFalse();
    });
  });

  describe('loadGroupDocument', () => {
    it('should use functionCode EE when moduleInfo functionCode is DC', () => {
      component.moduleInfo = { ...defaultModuleInfo, functionCode: 'DC' };

      component.loadGroupDocument();

      expect(mockDocumentReport.documentGroupsExist).toHaveBeenCalledWith('EE');
    });

    it('should use original functionCode for non-DC codes', () => {
      component.moduleInfo = { ...defaultModuleInfo, functionCode: 'CM' };

      component.loadGroupDocument();

      expect(mockDocumentReport.documentGroupsExist).toHaveBeenCalledWith('CM');
    });

    it('should show toast and stop when no documents exist', () => {
      mockDocumentReport.documentGroupsExist.and.returnValue(of(false));

      component.loadGroupDocument();

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'No documents linked',
        'There are currently no documents associated with this function.',
        'warning'
      );
      expect(mockDocumentReport.documentGroupFncLUSet).not.toHaveBeenCalled();
    });

    it('should NOT prime the ReporTrack data-source dictionary (GetDocument rebuilds it server-side)', () => {
      component.loadGroupDocument();

      expect(mockDocumentReport.reporTrackDataSourceDictCreate).not.toHaveBeenCalled();
      expect(mockDocumentReport.documentGroupFncLUSet).toHaveBeenCalledTimes(1);
    });

    it('should show the error toast (not throw) when moduleInfo is not set', () => {
      component.moduleInfo = undefined;

      expect(() => component.loadGroupDocument()).not.toThrow();

      expect(mockDocumentReport.documentGroupsExist).not.toHaveBeenCalled();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Failed to load document group.',
        'Failed to load document group.',
        'warning'
      );
    });

    it('should stop the group flow when the component is destroyed mid-request', () => {
      const exists$ = new Subject<boolean>();
      mockDocumentReport.documentGroupsExist.and.returnValue(exists$.asObservable());
      spyOn(component, 'showDictLookup');

      component.loadGroupDocument();
      fixture.destroy();
      exists$.next(true);

      expect(mockDocumentReport.documentGroupFncLUSet).not.toHaveBeenCalled();
      expect(component.showDictLookup).not.toHaveBeenCalled();
    });

    it('should call documentGroupFncLUSet with correct request object', () => {
      component.moduleInfo = { ...defaultModuleInfo, functionCode: 'CM' };

      component.loadGroupDocument();

      expect(mockDocumentReport.documentGroupFncLUSet).toHaveBeenCalledWith(
        jasmine.objectContaining({
          FunctionCode: 'CM',
          BWordDocsOnly: false,
        })
      );
    });

    it('should include FocusName and FocusOID when both are present', () => {
      component.moduleInfo = { ...defaultModuleInfo, FocusName: 'TestFocus', FocusOID: 999 };

      component.loadGroupDocument();

      expect(mockDocumentReport.documentGroupFncLUSet).toHaveBeenCalledWith(
        jasmine.objectContaining({
          FocusName: 'TestFocus',
          FocusOID: 999,
        })
      );
    });

    it('should NOT include FocusName/FocusOID when FocusName is missing', () => {
      component.moduleInfo = { ...defaultModuleInfo, FocusName: undefined, FocusOID: 999 };

      component.loadGroupDocument();

      const callArgs = mockDocumentReport.documentGroupFncLUSet.calls.mostRecent().args[0];
      expect(callArgs.FocusName).toBeUndefined();
      expect(callArgs.FocusOID).toBeUndefined();
    });

    it('should NOT include FocusName/FocusOID when FocusOID is missing', () => {
      component.moduleInfo = { ...defaultModuleInfo, FocusName: 'TestFocus', FocusOID: undefined };

      component.loadGroupDocument();

      const callArgs = mockDocumentReport.documentGroupFncLUSet.calls.mostRecent().args[0];
      expect(callArgs.FocusName).toBeUndefined();
    });

    it('should call showDictLookup with ReporTrackGroups config on success', () => {
      spyOn(component, 'showDictLookup');

      component.loadGroupDocument();

      expect(component.showDictLookup).toHaveBeenCalledWith(
        {
          dictionary: DictionaryEnum.ReporTrackGroups,
          lookuptitle: 'Document Groups',
          fieldLabelText: 'Generate document group',
          isSingle: false,
        },
        4
      );
    });

    it('should handle error in the pipeline and show toast', () => {
      mockDocumentReport.documentGroupsExist.and.returnValue(throwError(() => new Error('Network error')));

      component.loadGroupDocument();

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Failed to load document group.',
        'Failed to load document group.',
        'warning'
      );
    });
  });

  describe('loadSingleDocument', () => {
    it('should NOT prime the ReporTrack data-source dictionary (GetDocument rebuilds it server-side)', () => {
      component.loadSingleDocument();

      expect(mockDocumentReport.reporTrackDataSourceDictCreate).not.toHaveBeenCalled();
      expect(mockDocumentReport.getCareManagementDocsLUSet).toHaveBeenCalledTimes(1);
    });

    it('should show the error toast (not throw) when moduleInfo is not set', () => {
      component.moduleInfo = undefined;

      expect(() => component.loadSingleDocument()).not.toThrow();

      expect(mockDocumentReport.getCareManagementDocsLUSet).not.toHaveBeenCalled();
      expect(mockToastService.genericToast).toHaveBeenCalledWith('', 'Something went wrong!', 'warning');
    });

    it('should stop the single flow when the component is destroyed mid-request', () => {
      const status$ = new Subject<boolean>();
      mockDocumentReport.getCareManagementDocsLUSet.and.returnValue(status$.asObservable());
      spyOn(component, 'showDictLookup');

      component.loadSingleDocument();
      fixture.destroy();
      status$.next(true);

      expect(component.showDictLookup).not.toHaveBeenCalled();
    });

    it('should use functionCode EE when moduleInfo functionCode is DC', () => {
      component.moduleInfo = { ...defaultModuleInfo, functionCode: 'DC' };

      component.loadSingleDocument();

      expect(mockDocumentReport.getCareManagementDocsLUSet).toHaveBeenCalledWith(
        jasmine.objectContaining({ FunctionCode: 'EE' })
      );
    });

    it('should use original functionCode for non-DC codes', () => {
      component.moduleInfo = { ...defaultModuleInfo, functionCode: 'CM' };

      component.loadSingleDocument();

      expect(mockDocumentReport.getCareManagementDocsLUSet).toHaveBeenCalledWith(
        jasmine.objectContaining({ FunctionCode: 'CM' })
      );
    });

    it('should include FocusName and FocusOID when both are present', () => {
      component.moduleInfo = { ...defaultModuleInfo, FocusName: 'TestFocus', FocusOID: 999 };

      component.loadSingleDocument();

      expect(mockDocumentReport.getCareManagementDocsLUSet).toHaveBeenCalledWith(
        jasmine.objectContaining({
          FocusName: 'TestFocus',
          FocusOID: 999,
        })
      );
    });

    it('should NOT include FocusName/FocusOID when FocusName is missing', () => {
      component.moduleInfo = { ...defaultModuleInfo, FocusName: undefined, FocusOID: 999 };

      component.loadSingleDocument();

      const callArgs = mockDocumentReport.getCareManagementDocsLUSet.calls.mostRecent().args[0];
      expect(callArgs.FocusName).toBeUndefined();
    });

    it('should call showDictLookup when status is truthy', () => {
      spyOn(component, 'showDictLookup');
      mockDocumentReport.getCareManagementDocsLUSet.and.returnValue(of(true));

      component.loadSingleDocument();

      expect(component.showDictLookup).toHaveBeenCalledWith(
        {
          dictionary: DictionaryEnum.CareManagementDocuments,
          lookuptitle: 'Single Document List',
          fieldLabelText: 'Generate single document',
          isSingle: true,
        },
        5
      );
    });

    it('should show no documents toast when status is falsy', () => {
      mockDocumentReport.getCareManagementDocsLUSet.and.returnValue(of(false));

      component.loadSingleDocument();

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'No documents linked',
        'There are currently no documents associated with this function.',
        'warning'
      );
    });

    it('should handle error in the pipeline and show toast', () => {
      mockDocumentReport.getCareManagementDocsLUSet.and.returnValue(throwError(() => new Error('fail')));

      component.loadSingleDocument();

      expect(mockToastService.genericToast).toHaveBeenCalledWith('', 'Something went wrong!', 'warning');
    });
  });

  describe('addPayerAndContext', () => {
    it('should return base params with LookupPayerOID 0 and empty SearchColumn', () => {
      const result = component['addPayerAndContext']();

      expect(result.LookupPayerOID).toBe(0);
      expect(result.SearchColumn).toBe('');
    });

    it('should set PageSize when provided', () => {
      const result = component['addPayerAndContext'](10);

      expect(result.PageSize).toBe(10);
    });

    it('should include EncounterOID as number when set', () => {
      component.moduleInfo = { ...defaultModuleInfo, EncounterOID: '100' };

      const result = component['addPayerAndContext']();

      expect(result.EncounterOID).toBe(100);
    });

    it('should not include EncounterOID when not set', () => {
      component.moduleInfo = { ...defaultModuleInfo, EncounterOID: undefined };

      const result = component['addPayerAndContext']();

      expect(result.EncounterOID).toBeUndefined();
    });

    it('should include UserOID as number when set', () => {
      component.moduleInfo = { ...defaultModuleInfo, UserOID: 300 };

      const result = component['addPayerAndContext']();

      expect(result.UserOID).toBe(300);
    });

    it('should not include UserOID when not set', () => {
      component.moduleInfo = { ...defaultModuleInfo, UserOID: undefined };

      const result = component['addPayerAndContext']();

      expect(result.UserOID).toBeUndefined();
    });

    it('should include FunctionCode when functionCode is set', () => {
      component.moduleInfo = { ...defaultModuleInfo, functionCode: 'CM' };

      const result = component['addPayerAndContext']();

      expect(result.FunctionCode).toBe('CM');
    });

    it('should not include FunctionCode when functionCode is empty', () => {
      component.moduleInfo = { ...defaultModuleInfo, functionCode: '' };

      const result = component['addPayerAndContext']();

      expect(result.FunctionCode).toBeUndefined();
    });

    it('should include EpisodeOID as number when set', () => {
      component.moduleInfo = { ...defaultModuleInfo, EpisodeOID: '200' };

      const result = component['addPayerAndContext']();

      expect(result.EpisodeOID).toBe(200);
    });

    it('should not include EpisodeOID when not set', () => {
      component.moduleInfo = { ...defaultModuleInfo, EpisodeOID: undefined };

      const result = component['addPayerAndContext']();

      expect(result.EpisodeOID).toBeUndefined();
    });
  });

  describe('showDictLookup', () => {
    const dictionaryConfig = {
      dictionary: DictionaryEnum.CareManagementDocuments,
      lookuptitle: 'Single Document List',
      fieldLabelText: 'Generate single document',
      isSingle: true,
    };

    it('should open modal when documents are available', () => {
      mockDictionaryService.getDictionary.and.returnValue(of({ Results: { Dict: [{ id: 1 }] } }));

      component.showDictLookup(dictionaryConfig, 5);

      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should show toast when no documents are available', () => {
      mockDictionaryService.getDictionary.and.returnValue(of({ Results: { Dict: [] } }));

      component.showDictLookup(dictionaryConfig, 5);

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'No documents linked',
        'There are currently no documents associated with this function.',
        'warning'
      );
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should show toast when Dict is null/undefined', () => {
      mockDictionaryService.getDictionary.and.returnValue(of({ Results: { Dict: null } }));

      component.showDictLookup(dictionaryConfig, 5);

      expect(mockToastService.genericToast).toHaveBeenCalled();
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should pass correct addlParams to modal options', () => {
      mockDictionaryService.getDictionary.and.returnValue(of({ Results: { Dict: [{ id: 1 }] } }));
      component.Inquiry = true;

      component.showDictLookup(dictionaryConfig, 5);

      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should NOT leave a subscription on modalService.onHide when modal is shown', () => {
      mockDictionaryService.getDictionary.and.returnValue(of({ Results: { Dict: [{ id: 1 }] } }));

      component.showDictLookup(dictionaryConfig, 5);

      expect(mockModalService.show).toHaveBeenCalled();
      expect(mockModalOnHide.observed).toBeFalse();
    });
  });

  describe('isDocumentListAvailable', () => {
    const config = { dictionary: DictionaryEnum.CareManagementDocuments };

    it('should return true when Dict has items', (done) => {
      mockDictionaryService.getDictionary.and.returnValue(of({ Results: { Dict: [{ id: 1 }] } }));

      component.isDocumentListAvailable(config).subscribe((result) => {
        expect(result).toBeTrue();
        done();
      });
    });

    it('should return false when Dict is empty', (done) => {
      mockDictionaryService.getDictionary.and.returnValue(of({ Results: { Dict: [] } }));

      component.isDocumentListAvailable(config).subscribe((result) => {
        expect(result).toBeFalse();
        done();
      });
    });

    it('should return false on error', (done) => {
      mockDictionaryService.getDictionary.and.returnValue(throwError(() => new Error('fail')));

      component.isDocumentListAvailable(config).subscribe((result) => {
        expect(result).toBeFalse();
        done();
      });
    });

    it('should include FunctionCode in additionalParameters when set', () => {
      component.moduleInfo = { ...defaultModuleInfo, functionCode: 'CM' };
      mockDictionaryService.getDictionary.and.returnValue(of({ Results: { Dict: [] } }));

      component.isDocumentListAvailable(config).subscribe();

      expect(mockDictionaryService.getDictionary).toHaveBeenCalledWith(
        config.dictionary,
        jasmine.objectContaining({ FunctionCode: 'CM' })
      );
    });
  });

  describe('toolsMenuSelected', () => {
    let mockPanel: any;

    beforeEach(() => {
      mockPanel = {
        visible: false,
        show: jasmine.createSpy('show'),
        hide: jasmine.createSpy('hide'),
      };
      component.Overlay = { nativeElement: mockPanel } as any;
    });

    it('should call show() when panel is not visible', () => {
      mockPanel.visible = false;

      component.toolsMenuSelected();

      expect(mockPanel.show).toHaveBeenCalled();
      expect(mockPanel.hide).not.toHaveBeenCalled();
    });

    it('should call hide() when panel is visible', () => {
      mockPanel.visible = true;

      component.toolsMenuSelected();

      expect(mockPanel.hide).toHaveBeenCalled();
      expect(mockPanel.show).not.toHaveBeenCalled();
    });
  });

  describe('onItemSelect', () => {
    it('should deselect groupDocument and emit singleDocument when singleDocument is selected and group is selected', fakeAsync(async () => {
      component.groupDocument.nativeElement.selected = true;
      spyOn(component.isFormValid, 'emit');

      await component.onItemSelect('singleDocument');
      tick(1000);

      expect(component.groupDocument.nativeElement.deselectItem).toHaveBeenCalled();
      expect(component.singleDocument.nativeElement.deselectItem).toHaveBeenCalled();
      expect(component.Overlay.nativeElement.hide).toHaveBeenCalled();
      expect(component.isFormValid.emit).toHaveBeenCalledWith('singleDocument');
    }));

    it('should not deselect groupDocument when it is not selected', fakeAsync(async () => {
      component.groupDocument.nativeElement.selected = false;
      spyOn(component.isFormValid, 'emit');

      await component.onItemSelect('singleDocument');
      tick(1000);

      expect(component.groupDocument.nativeElement.deselectItem).not.toHaveBeenCalled();
      expect(component.isFormValid.emit).toHaveBeenCalledWith('singleDocument');
    }));

    it('should deselect singleDocument and emit groupDocument when groupDocument is selected and single is selected', fakeAsync(async () => {
      component.singleDocument.nativeElement.selected = true;
      spyOn(component.isFormValid, 'emit');

      await component.onItemSelect('groupDocument');
      tick(1000);

      expect(component.singleDocument.nativeElement.deselectItem).toHaveBeenCalled();
      expect(component.groupDocument.nativeElement.deselectItem).toHaveBeenCalled();
      expect(component.Overlay.nativeElement.hide).toHaveBeenCalled();
      expect(component.isFormValid.emit).toHaveBeenCalledWith('groupDocument');
    }));

    it('should not deselect singleDocument when it is not selected', fakeAsync(async () => {
      component.singleDocument.nativeElement.selected = false;
      spyOn(component.isFormValid, 'emit');

      await component.onItemSelect('groupDocument');
      tick(1000);

      expect(component.singleDocument.nativeElement.deselectItem).not.toHaveBeenCalled();
      expect(component.isFormValid.emit).toHaveBeenCalledWith('groupDocument');
    }));

    it('should do nothing for unknown selectedItem', fakeAsync(async () => {
      spyOn(component.isFormValid, 'emit');

      await component.onItemSelect('unknown');
      tick(1000);

      expect(component.isFormValid.emit).not.toHaveBeenCalled();
    }));
  });
});
