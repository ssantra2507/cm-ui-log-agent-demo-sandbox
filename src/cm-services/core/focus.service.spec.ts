import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { CoreService, FocusService as ApiFocusService, MidasFunctions,FocusDefnType, FocusDefnCriteriaOrigin } from 'projects/cm-midas-api';
import { BaseFieldTypes } from 'projects/cm-midas-api/model/baseFieldTypes';
import { FocusService } from './focus.service';

describe('FocusService', () => {
  let service: FocusService;
  let apiFocusService: jasmine.SpyObj<ApiFocusService>;
  let apiCoreService: jasmine.SpyObj<CoreService>;

  beforeEach(() => {
    apiFocusService = jasmine.createSpyObj<ApiFocusService>('ApiFocusService', [
      'focusLookupByIDAllTypes',
      'focusIDAutoAssign',
      'duplicateIDCheck',
      'focusDelete',
      'getFocusFiles',
      'setFocusFiles',
      'getProcessFocusLookupFields',
      'processFocusLookup',
      'processFocusLookupPrevious',
      'processFocusLookupNext',
      'focusQualifyingCriteria',
      'getIndicatorMsg',
      'getFocusCriteriaDefnList',
      'getUserFormDefinition',
      'setUserFormDefinition',
      'userFormDefnCopy',
      'focusExport',
      'focusImportFileUpload',
      'focusImport',
    ]);
    apiCoreService = jasmine.createSpyObj<CoreService>('CoreService', ['saveUserForm']);

    TestBed.configureTestingModule({
      providers: [
        FocusService,
        { provide: ApiFocusService, useValue: apiFocusService },
        { provide: CoreService, useValue: apiCoreService },
      ],
    });
    service = TestBed.inject(FocusService);
  });

  // ─── findFocusID ──────────────────────────────────────────────────────────

  describe('findFocusID', () => {
    it('should delegate to focusLookupByIDAllTypes', () => {
      apiFocusService.focusLookupByIDAllTypes.and.returnValue(of({}) as never);
      service.findFocusID('20-1', true, true);
      expect(apiFocusService.focusLookupByIDAllTypes).toHaveBeenCalledWith('20-1', true, true, undefined);
    });

    it('should default Precheck to false when not supplied', () => {
      service.findFocusID('10-001', false);
      expect(apiFocusService.focusLookupByIDAllTypes).toHaveBeenCalledWith('10-001', false, false, undefined);
    });

    it('should pass focusType through as the FocusType argument', () => {
      service.findFocusID('26-125', true, true, FocusDefnType.Patient);
      expect(apiFocusService.focusLookupByIDAllTypes).toHaveBeenCalledWith('26-125', true, true, FocusDefnType.Patient);
    });

    it('should return the Observable from apiFocusService', () => {
      const mockObs = of({ result: 'ok' }) as any;
      apiFocusService.focusLookupByIDAllTypes.and.returnValue(mockObs);
      expect(service.findFocusID('1', false)).toBe(mockObs);
    });
  });

  // ─── autoAssignFocusID ────────────────────────────────────────────────────

  describe('autoAssignFocusID', () => {
    it('should delegate to apiFocusService.focusIDAutoAssign', () => {
      service.autoAssignFocusID('01/01/2020');
      expect(apiFocusService.focusIDAutoAssign).toHaveBeenCalled();
    });

    it('should call with the correct focusDate', () => {
      service.autoAssignFocusID('12/31/2023');
      expect(apiFocusService.focusIDAutoAssign).toHaveBeenCalledWith('12/31/2023');
    });

    it('should return the Observable from apiFocusService', () => {
      const mockObs = of('24-001') as any;
      apiFocusService.focusIDAutoAssign.and.returnValue(mockObs);
      expect(service.autoAssignFocusID('01/01/2024')).toBe(mockObs);
    });
  });

  // ─── checkForDuplicateFocusID ─────────────────────────────────────────────

  describe('checkForDuplicateFocusID', () => {
    it('should delegate to apiFocusService.duplicateIDCheck', () => {
      service.checkForDuplicateFocusID('20-172', 861, 0);
      expect(apiFocusService.duplicateIDCheck).toHaveBeenCalled();
    });

    it('should call duplicateIDCheck with args in order: formOID, episodeOID, focusID', () => {
      service.checkForDuplicateFocusID('20-172', 861, 99);
      expect(apiFocusService.duplicateIDCheck).toHaveBeenCalledWith(861, 99, '20-172');
    });
  });

  it('deleteFocusProcessEntry delegates to focusDelete', () => {
    apiFocusService.focusDelete.and.returnValue(of(true) as never);
    service.deleteFocusProcessEntry(1, 2);
    expect(apiFocusService.focusDelete).toHaveBeenCalledWith(1, 2);
  });

  it('saveFocusEntry delegates to CoreService.saveUserForm', () => {
    apiCoreService.saveUserForm.and.returnValue(of(1) as never);
    const entry = {} as never;
    service.saveFocusEntry(entry, true, 1);
    expect(apiCoreService.saveUserForm).toHaveBeenCalledWith(entry, true, 1);
  });

  it('saveFocusEntry defaults updateOnly and saveOnly', () => {
    apiCoreService.saveUserForm.and.returnValue(of(1) as never);
    const entry = {} as never;
    service.saveFocusEntry(entry);
    expect(apiCoreService.saveUserForm).toHaveBeenCalledWith(entry, false, 0);
  });

  it('getFocusFiles delegates to ApiFocusService.getFocusFiles', () => {
    apiFocusService.getFocusFiles.and.returnValue(of({}) as never);
    const payload = {} as never;
    service.getFocusFiles(payload);
    expect(apiFocusService.getFocusFiles).toHaveBeenCalledWith(payload);
  });

  it('setFocusFiles wraps payload and params into Item1/Item2', () => {
    apiFocusService.setFocusFiles.and.returnValue(of({}) as never);
    const files = [{}] as never;
    const params = {} as never;
    service.setFocusFiles(files, params);
    expect(apiFocusService.setFocusFiles).toHaveBeenCalledWith({ Item1: files, Item2: params });
  });

  it('getProcessFocusLookupFields delegates with the focus OID', () => {
    apiFocusService.getProcessFocusLookupFields.and.returnValue(of([]) as never);
    service.getProcessFocusLookupFields(42);
    expect(apiFocusService.getProcessFocusLookupFields).toHaveBeenCalledWith(42);
  });

  it('getProcessFocusLookup delegates to processFocusLookup', () => {
    apiFocusService.processFocusLookup.and.returnValue(of({}) as never);
    const params = {} as never;
    service.getProcessFocusLookup(params);
    expect(apiFocusService.processFocusLookup).toHaveBeenCalledWith(params);
  });

  it('getProcessFocusLookupPrevious delegates with no arguments', () => {
    apiFocusService.processFocusLookupPrevious.and.returnValue(of({}) as never);
    service.getProcessFocusLookupPrevious();
    expect(apiFocusService.processFocusLookupPrevious).toHaveBeenCalled();
  });

  it('getProcessFocusLookupNext delegates with no arguments', () => {
    apiFocusService.processFocusLookupNext.and.returnValue(of({}) as never);
    service.getProcessFocusLookupNext();
    expect(apiFocusService.processFocusLookupNext).toHaveBeenCalled();
  });

  describe('getProcessFocusLookupControlType', () => {
    it('maps 4-field-range types', () => {
      expect(service.getProcessFocusLookupControlType(BaseFieldTypes.CombinedDateTime)).toBe('4FR');
      expect(service.getProcessFocusLookupControlType(BaseFieldTypes.ElapsedCombinedDateTime)).toBe('4FR');
      expect(service.getProcessFocusLookupControlType(BaseFieldTypes.ElapsedTime)).toBe('4FR');
    });

    it('maps the full-width date type', () => {
      expect(service.getProcessFocusLookupControlType(BaseFieldTypes.DateField)).toBe('2FRFW');
    });

    it('maps 2-field-range types', () => {
      expect(service.getProcessFocusLookupControlType(BaseFieldTypes.Computed)).toBe('2FR');
      expect(service.getProcessFocusLookupControlType(BaseFieldTypes.ElapsedDays)).toBe('2FR');
      expect(service.getProcessFocusLookupControlType(BaseFieldTypes.Numeric)).toBe('2FR');
      expect(service.getProcessFocusLookupControlType(BaseFieldTypes.TimeField)).toBe('2FR');
    });

    it('maps the free-text type', () => {
      expect(service.getProcessFocusLookupControlType(BaseFieldTypes.TextSingle)).toBe('TXT');
    });

    it('maps every dropdown-rendered type', () => {
      [
        BaseFieldTypes.Categorical,
        BaseFieldTypes.CheckBox,
        BaseFieldTypes.RadioGroup,
        BaseFieldTypes.YesNo,
        BaseFieldTypes.YesNoBlank,
        BaseFieldTypes.YesNoNABlank,
        BaseFieldTypes.YesNoUnknown,
        BaseFieldTypes.YesNoUnknownBlank,
      ].forEach((type) => expect(service.getProcessFocusLookupControlType(type)).toBe('DDL'));
    });

    it('maps dictionary lookup types', () => {
      expect(service.getProcessFocusLookupControlType(BaseFieldTypes.SelectSingleFromLookup)).toBe('DIC');
      expect(service.getProcessFocusLookupControlType(BaseFieldTypes.SelectSingleFromList)).toBe('DIC');
    });

    it('falls back to an empty string for an unrecognised type', () => {
      expect(service.getProcessFocusLookupControlType('NOT-A-TYPE')).toBe('');
    });
  });

  describe('getProcessFocusLookupControlWidth', () => {
    it('gives 12 columns to the 4-field-range and full-width date types', () => {
      expect(service.getProcessFocusLookupControlWidth(BaseFieldTypes.CombinedDateTime)).toBe(12);
      expect(service.getProcessFocusLookupControlWidth(BaseFieldTypes.DateField)).toBe(12);
    });

    it('gives 6 columns to every other recognised type', () => {
      expect(service.getProcessFocusLookupControlWidth(BaseFieldTypes.Computed)).toBe(6);
      expect(service.getProcessFocusLookupControlWidth(BaseFieldTypes.TextSingle)).toBe(6);
      expect(service.getProcessFocusLookupControlWidth(BaseFieldTypes.SelectSingleFromList)).toBe(6);
    });

    it('gives 0 columns to an unrecognised type', () => {
      expect(service.getProcessFocusLookupControlWidth('NOT-A-TYPE')).toBe(0);
    });
  });

  it('fetchQCData delegates to focusQualifyingCriteria', () => {
    apiFocusService.focusQualifyingCriteria.and.returnValue(of({}) as never);
    service.fetchQCData(9);
    expect(apiFocusService.focusQualifyingCriteria).toHaveBeenCalledWith(9);
  });

  describe('getIndicatorMsg', () => {
    it('passes the standard file number for User Fields (ESD)', () => {
      apiFocusService.getIndicatorMsg.and.returnValue(of('') as never);
      service.getIndicatorMsg(1, 22, MidasFunctions.ESD);
      expect(apiFocusService.getIndicatorMsg).toHaveBeenCalledWith(1, 22);
    });

    it('omits the standard file number for every other function', () => {
      apiFocusService.getIndicatorMsg.and.returnValue(of('') as never);
      service.getIndicatorMsg(1, 22, MidasFunctions.FD);
      expect(apiFocusService.getIndicatorMsg).toHaveBeenCalledWith(1);
    });
  });

  it('getFocusCriteriaDefnList delegates with all four parameters', () => {
    apiFocusService.getFocusCriteriaDefnList.and.returnValue(of({}) as never);
    service.getFocusCriteriaDefnList(FocusDefnCriteriaOrigin.Focus, 2, 25, 'alpha');
    expect(apiFocusService.getFocusCriteriaDefnList).toHaveBeenCalledWith(FocusDefnCriteriaOrigin.Focus, 2, 25, 'alpha');
  });

  it('getFocusCriteriaDefnList applies its documented defaults', () => {
    apiFocusService.getFocusCriteriaDefnList.and.returnValue(of({}) as never);
    service.getFocusCriteriaDefnList();
    expect(apiFocusService.getFocusCriteriaDefnList).toHaveBeenCalledWith(FocusDefnCriteriaOrigin.Focus, 1, 0, '');
  });

  it('getUserFormDefinition delegates with the inquiry flag', () => {
    apiFocusService.getUserFormDefinition.and.returnValue(of({}) as never);
    service.getUserFormDefinition(42, true);
    expect(apiFocusService.getUserFormDefinition).toHaveBeenCalledWith(42, true);
  });

  it('getUserFormDefinition defaults inquiryMode to false', () => {
    apiFocusService.getUserFormDefinition.and.returnValue(of({}) as never);
    service.getUserFormDefinition(42);
    expect(apiFocusService.getUserFormDefinition).toHaveBeenCalledWith(42, false);
  });

  it('setUserFormDefinition delegates with the saveOnly flag', () => {
    apiFocusService.setUserFormDefinition.and.returnValue(of(1) as never);
    const definition = {} as never;
    service.setUserFormDefinition(definition, 1);
    expect(apiFocusService.setUserFormDefinition).toHaveBeenCalledWith(definition, 1);
  });

  it('setUserFormDefinition defaults saveOnly to 0', () => {
    apiFocusService.setUserFormDefinition.and.returnValue(of(1) as never);
    const definition = {} as never;
    service.setUserFormDefinition(definition);
    expect(apiFocusService.setUserFormDefinition).toHaveBeenCalledWith(definition, 0);
  });

  it('userFormDefnCopy delegates to the server-side copy endpoint', () => {
    apiFocusService.userFormDefnCopy.and.returnValue(of({}) as never);
    service.userFormDefnCopy(7, 'Focus');
    expect(apiFocusService.userFormDefnCopy).toHaveBeenCalledWith(7, 'Focus');
  });

  it('focusExport delegates with the definition name', () => {
    apiFocusService.focusExport.and.returnValue(of(new Blob()) as never);
    service.focusExport('Alpha');
    expect(apiFocusService.focusExport).toHaveBeenCalledWith('Alpha');
  });

  it('focusImportFileUpload delegates the file and its original name', () => {
    apiFocusService.focusImportFileUpload.and.returnValue(of(1) as never);
    const file = new Blob();
    service.focusImportFileUpload(file, 'alpha.xml');
    expect(apiFocusService.focusImportFileUpload).toHaveBeenCalledWith(file, 'alpha.xml');
  });

  it('focusImport delegates the upload request', () => {
    apiFocusService.focusImport.and.returnValue(of({}) as never);
    const request = { FileOID: 1, OriginalFileName: 'alpha.xml' } as never;
    service.focusImport(request);
    expect(apiFocusService.focusImport).toHaveBeenCalledWith(request);
  });
});
