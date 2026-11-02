import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import {
  CoreService as ApiCoreService,
  FocusDefnType,
  FocusService as ApiFocusService,
  MidasFunctions,
} from 'projects/cm-midas-api';
import { FocusService } from './focus.service';

describe('FocusService', () => {
  let service: FocusService;
  let apiFocusService: jasmine.SpyObj<ApiFocusService>;
  let apiCoreService: jasmine.SpyObj<ApiCoreService>;

  beforeEach(() => {
    const focusSpy = jasmine.createSpyObj<ApiFocusService>('ApiFocusService', [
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
    ]);
    const coreSpy = jasmine.createSpyObj<ApiCoreService>('ApiCoreService', ['saveUserForm']);

    // Safe default returns
    Object.values(focusSpy).forEach((spy) => {
      if (typeof spy?.and?.returnValue === 'function') {
        spy.and.returnValue(of(null) as any);
      }
    });
    coreSpy.saveUserForm.and.returnValue(of(null) as any);

    TestBed.configureTestingModule({
      providers: [
        FocusService,
        { provide: ApiFocusService, useValue: focusSpy },
        { provide: ApiCoreService, useValue: coreSpy },
      ],
    });

    service = TestBed.inject(FocusService);
    apiFocusService = TestBed.inject(ApiFocusService) as jasmine.SpyObj<ApiFocusService>;
    apiCoreService = TestBed.inject(ApiCoreService) as jasmine.SpyObj<ApiCoreService>;
  });

  // ─── INITIAL STATE ────────────────────────────────────────────────────────

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // ─── findFocusID ──────────────────────────────────────────────────────────

  describe('findFocusID', () => {
    it('should delegate to apiFocusService.focusLookupByIDAllTypes', () => {
      service.findFocusID('20-172', true, true);
      expect(apiFocusService.focusLookupByIDAllTypes).toHaveBeenCalled();
    });

    it('should call with correct focusId, inquiryMode and Precheck args', () => {
      service.findFocusID('20-172', true, true);
      expect(apiFocusService.focusLookupByIDAllTypes).toHaveBeenCalledWith('20-172', true, true, undefined);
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

    it('should return the Observable from apiFocusService', () => {
      const mockObs = of(0) as any;
      apiFocusService.duplicateIDCheck.and.returnValue(mockObs);
      expect(service.checkForDuplicateFocusID('X', 1, 2)).toBe(mockObs);
    });
  });

  // ─── deleteFocusProcessEntry ──────────────────────────────────────────────

  describe('deleteFocusProcessEntry', () => {
    it('should delegate to apiFocusService.focusDelete', () => {
      service.deleteFocusProcessEntry(1830, 3);
      expect(apiFocusService.focusDelete).toHaveBeenCalled();
    });

    it('should call focusDelete with correct focusOID and episodeOID', () => {
      service.deleteFocusProcessEntry(1830, 3);
      expect(apiFocusService.focusDelete).toHaveBeenCalledWith(1830, 3);
    });

    it('should return the Observable from apiFocusService', () => {
      const mockObs = of(true) as any;
      apiFocusService.focusDelete.and.returnValue(mockObs);
      expect(service.deleteFocusProcessEntry(1, 2)).toBe(mockObs);
    });
  });

  // ─── saveFocusEntry ───────────────────────────────────────────────────────

  describe('saveFocusEntry', () => {
    const mockForm = { OID: 1 } as any;

    it('should delegate to apiCoreService.saveUserForm', () => {
      service.saveFocusEntry(mockForm);
      expect(apiCoreService.saveUserForm).toHaveBeenCalled();
    });

    it('should default updateOnly to false and saveOnly to 0', () => {
      service.saveFocusEntry(mockForm);
      expect(apiCoreService.saveUserForm).toHaveBeenCalledWith(mockForm, false, 0);
    });

    it('should pass explicit updateOnly and saveOnly when provided', () => {
      service.saveFocusEntry(mockForm, true, 1);
      expect(apiCoreService.saveUserForm).toHaveBeenCalledWith(mockForm, true, 1);
    });

    it('should return the Observable from apiCoreService', () => {
      const mockObs = of({ saved: true }) as any;
      apiCoreService.saveUserForm.and.returnValue(mockObs);
      expect(service.saveFocusEntry(mockForm)).toBe(mockObs);
    });
  });

  // ─── getFocusFiles ────────────────────────────────────────────────────────

  describe('getFocusFiles', () => {
    it('should delegate to apiFocusService.getFocusFiles', () => {
      service.getFocusFiles({});
      expect(apiFocusService.getFocusFiles).toHaveBeenCalled();
    });

    it('should call with the correct payload', () => {
      const payload = { FocusOID: 42 } as any;
      service.getFocusFiles(payload);
      expect(apiFocusService.getFocusFiles).toHaveBeenCalledWith(payload);
    });

    it('should return the Observable from apiFocusService', () => {
      const mockObs = of([]) as any;
      apiFocusService.getFocusFiles.and.returnValue(mockObs);
      expect(service.getFocusFiles({})).toBe(mockObs);
    });
  });

  // ─── setFocusFiles ────────────────────────────────────────────────────────

  describe('setFocusFiles', () => {
    it('should delegate to apiFocusService.setFocusFiles', () => {
      service.setFocusFiles([], {});
      expect(apiFocusService.setFocusFiles).toHaveBeenCalled();
    });

    it('should wrap payload and params as { Item1, Item2 }', () => {
      const files = [{ OID: 1 }] as any;
      const params = { FocusOID: 10 } as any;
      service.setFocusFiles(files, params);
      expect(apiFocusService.setFocusFiles).toHaveBeenCalledWith({ Item1: files, Item2: params });
    });

    it('should return the Observable from apiFocusService', () => {
      const mockObs = of(true) as any;
      apiFocusService.setFocusFiles.and.returnValue(mockObs);
      expect(service.setFocusFiles([], {})).toBe(mockObs);
    });
  });

  // ─── getProcessFocusLookupFields ──────────────────────────────────────────

  describe('getProcessFocusLookupFields', () => {
    it('should delegate to apiFocusService.getProcessFocusLookupFields', () => {
      service.getProcessFocusLookupFields(55);
      expect(apiFocusService.getProcessFocusLookupFields).toHaveBeenCalled();
    });

    it('should call with the correct focusOID', () => {
      service.getProcessFocusLookupFields(55);
      expect(apiFocusService.getProcessFocusLookupFields).toHaveBeenCalledWith(55);
    });

    it('should return the Observable from apiFocusService', () => {
      const mockObs = of([]) as any;
      apiFocusService.getProcessFocusLookupFields.and.returnValue(mockObs);
      expect(service.getProcessFocusLookupFields(1)).toBe(mockObs);
    });
  });

  // ─── getProcessFocusLookup ────────────────────────────────────────────────

  describe('getProcessFocusLookup', () => {
    it('should delegate to apiFocusService.processFocusLookup', () => {
      service.getProcessFocusLookup({ FocusOID: 10 } as any);
      expect(apiFocusService.processFocusLookup).toHaveBeenCalled();
    });

    it('should call with the correct params', () => {
      const params = { FocusOID: 10 } as any;
      service.getProcessFocusLookup(params);
      expect(apiFocusService.processFocusLookup).toHaveBeenCalledWith(params);
    });

    it('should return the Observable from apiFocusService', () => {
      const mockObs = of([]) as any;
      apiFocusService.processFocusLookup.and.returnValue(mockObs);
      expect(service.getProcessFocusLookup({} as any)).toBe(mockObs);
    });
  });

  // ─── getProcessFocusLookupPrevious ────────────────────────────────────────

  describe('getProcessFocusLookupPrevious', () => {
    it('should delegate to apiFocusService.processFocusLookupPrevious', () => {
      service.getProcessFocusLookupPrevious();
      expect(apiFocusService.processFocusLookupPrevious).toHaveBeenCalled();
    });

    it('should return the Observable from apiFocusService', () => {
      const mockObs = of([]) as any;
      apiFocusService.processFocusLookupPrevious.and.returnValue(mockObs);
      expect(service.getProcessFocusLookupPrevious()).toBe(mockObs);
    });
  });

  // ─── getProcessFocusLookupNext ────────────────────────────────────────────

  describe('getProcessFocusLookupNext', () => {
    it('should delegate to apiFocusService.processFocusLookupNext', () => {
      service.getProcessFocusLookupNext();
      expect(apiFocusService.processFocusLookupNext).toHaveBeenCalled();
    });

    it('should return the Observable from apiFocusService', () => {
      const mockObs = of([]) as any;
      apiFocusService.processFocusLookupNext.and.returnValue(mockObs);
      expect(service.getProcessFocusLookupNext()).toBe(mockObs);
    });
  });

  // ─── fetchQCData ──────────────────────────────────────────────────────────

  describe('fetchQCData', () => {
    it('should delegate to apiFocusService.focusQualifyingCriteria', () => {
      service.fetchQCData(123);
      expect(apiFocusService.focusQualifyingCriteria).toHaveBeenCalled();
    });

    it('should call with the correct focusQCid', () => {
      service.fetchQCData(456);
      expect(apiFocusService.focusQualifyingCriteria).toHaveBeenCalledWith(456);
    });

    it('should return the Observable from apiFocusService', () => {
      const mockObs = of({ QC: 'data' }) as any;
      apiFocusService.focusQualifyingCriteria.and.returnValue(mockObs);
      expect(service.fetchQCData(1)).toBe(mockObs);
    });
  });

  // ─── getIndicatorMsg ──────────────────────────────────────────────────────

  describe('getIndicatorMsg', () => {
    it('should call getIndicatorMsg with formOid AND StandardFileNumber when functionCode is ESD', () => {
      service.getIndicatorMsg(100, 5, MidasFunctions.ESD);
      expect(apiFocusService.getIndicatorMsg).toHaveBeenCalledWith(100, 5);
    });

    it('should call getIndicatorMsg with formOid ONLY when functionCode is not ESD', () => {
      service.getIndicatorMsg(100, 5, MidasFunctions.FD);
      expect(apiFocusService.getIndicatorMsg).toHaveBeenCalledWith(100);
    });

    it('should call with formOid only for any non-ESD function code', () => {
      service.getIndicatorMsg(200, 9, MidasFunctions.RDEDR);
      expect(apiFocusService.getIndicatorMsg).toHaveBeenCalledWith(200);
    });

    it('should return the Observable from ESD path', () => {
      const mockObs = of({ msg: 'indicator' }) as any;
      apiFocusService.getIndicatorMsg.and.returnValue(mockObs);
      expect(service.getIndicatorMsg(1, 2, MidasFunctions.ESD)).toBe(mockObs);
    });

    it('should return the Observable from non-ESD path', () => {
      const mockObs = of({ msg: 'other' }) as any;
      apiFocusService.getIndicatorMsg.and.returnValue(mockObs);
      expect(service.getIndicatorMsg(1, 2, MidasFunctions.FD)).toBe(mockObs);
    });
  });

  // ─── getProcessFocusLookupControlType ────────────────────────────────────

  describe('getProcessFocusLookupControlType', () => {
    it('should return empty string for null', () => {
      expect(service.getProcessFocusLookupControlType(null)).toBe('');
    });
    it('should return empty string for empty string', () => {
      expect(service.getProcessFocusLookupControlType('')).toBe('');
    });
    it('CombinedDateTime → 4FR', () => {
      expect(service.getProcessFocusLookupControlType('CombinedDateTime')).toBe('4FR');
    });
    it('ElapsedCombinedDateTime → 4FR', () => {
      expect(service.getProcessFocusLookupControlType('ElapsedCombinedDateTime')).toBe('4FR');
    });
    it('ElapsedTime → 4FR', () => {
      expect(service.getProcessFocusLookupControlType('ElapsedTime')).toBe('4FR');
    });
    it('DateField → 2FRFW', () => {
      expect(service.getProcessFocusLookupControlType('DateField')).toBe('2FRFW');
    });
    it('Computed → 2FR', () => {
      expect(service.getProcessFocusLookupControlType('Computed')).toBe('2FR');
    });
    it('ElapsedDays → 2FR', () => {
      expect(service.getProcessFocusLookupControlType('ElapsedDays')).toBe('2FR');
    });
    it('Numeric → 2FR', () => {
      expect(service.getProcessFocusLookupControlType('Numeric')).toBe('2FR');
    });
    it('TimeField → 2FR', () => {
      expect(service.getProcessFocusLookupControlType('TimeField')).toBe('2FR');
    });
    it('TextSingle → TXT', () => {
      expect(service.getProcessFocusLookupControlType('TextSingle')).toBe('TXT');
    });
    it('Categorical → DDL', () => {
      expect(service.getProcessFocusLookupControlType('Categorical')).toBe('DDL');
    });
    it('CheckBox → DDL', () => {
      expect(service.getProcessFocusLookupControlType('CheckBox')).toBe('DDL');
    });
    it('RadioGroup → DDL', () => {
      expect(service.getProcessFocusLookupControlType('RadioGroup')).toBe('DDL');
    });
    it('YesNo → DDL', () => {
      expect(service.getProcessFocusLookupControlType('YesNo')).toBe('DDL');
    });
    it('YesNoBlank → DDL', () => {
      expect(service.getProcessFocusLookupControlType('YesNoBlank')).toBe('DDL');
    });
    it('YesNoNABlank → DDL', () => {
      expect(service.getProcessFocusLookupControlType('YesNoNABlank')).toBe('DDL');
    });
    it('YesNoUnknown → DDL', () => {
      expect(service.getProcessFocusLookupControlType('YesNoUnknown')).toBe('DDL');
    });
    it('YesNoUnknownBlank → DDL', () => {
      expect(service.getProcessFocusLookupControlType('YesNoUnknownBlank')).toBe('DDL');
    });
    it('SelectSingleFromLookup → DIC', () => {
      expect(service.getProcessFocusLookupControlType('SelectSingleFromLookup')).toBe('DIC');
    });
    it('SelectSingleFromList → DIC', () => {
      expect(service.getProcessFocusLookupControlType('SelectSingleFromList')).toBe('DIC');
    });
    it('unknown type → empty string', () => {
      expect(service.getProcessFocusLookupControlType('UnknownType')).toBe('');
    });
  });

  // ─── getProcessFocusLookupControlWidth ────────────────────────────────────

  describe('getProcessFocusLookupControlWidth', () => {
    it('null → 0', () => {
      expect(service.getProcessFocusLookupControlWidth(null)).toBe(0);
    });
    it('empty string → 0', () => {
      expect(service.getProcessFocusLookupControlWidth('')).toBe(0);
    });
    it('unknown type → 0 (default)', () => {
      expect(service.getProcessFocusLookupControlWidth('UnknownType')).toBe(0);
    });
    it('CombinedDateTime → 12', () => {
      expect(service.getProcessFocusLookupControlWidth('CombinedDateTime')).toBe(12);
    });
    it('ElapsedCombinedDateTime → 12', () => {
      expect(service.getProcessFocusLookupControlWidth('ElapsedCombinedDateTime')).toBe(12);
    });
    it('ElapsedTime → 12', () => {
      expect(service.getProcessFocusLookupControlWidth('ElapsedTime')).toBe(12);
    });
    it('DateField → 12', () => {
      expect(service.getProcessFocusLookupControlWidth('DateField')).toBe(12);
    });
    it('Computed → 6', () => {
      expect(service.getProcessFocusLookupControlWidth('Computed')).toBe(6);
    });
    it('ElapsedDays → 6', () => {
      expect(service.getProcessFocusLookupControlWidth('ElapsedDays')).toBe(6);
    });
    it('Numeric → 6', () => {
      expect(service.getProcessFocusLookupControlWidth('Numeric')).toBe(6);
    });
    it('TimeField → 6', () => {
      expect(service.getProcessFocusLookupControlWidth('TimeField')).toBe(6);
    });
    it('TextSingle → 6', () => {
      expect(service.getProcessFocusLookupControlWidth('TextSingle')).toBe(6);
    });
    it('Categorical → 6', () => {
      expect(service.getProcessFocusLookupControlWidth('Categorical')).toBe(6);
    });
    it('CheckBox → 6', () => {
      expect(service.getProcessFocusLookupControlWidth('CheckBox')).toBe(6);
    });
    it('RadioGroup → 6', () => {
      expect(service.getProcessFocusLookupControlWidth('RadioGroup')).toBe(6);
    });
    it('YesNo → 6', () => {
      expect(service.getProcessFocusLookupControlWidth('YesNo')).toBe(6);
    });
    it('YesNoBlank → 6', () => {
      expect(service.getProcessFocusLookupControlWidth('YesNoBlank')).toBe(6);
    });
    it('YesNoNABlank → 6', () => {
      expect(service.getProcessFocusLookupControlWidth('YesNoNABlank')).toBe(6);
    });
    it('YesNoUnknown → 6', () => {
      expect(service.getProcessFocusLookupControlWidth('YesNoUnknown')).toBe(6);
    });
    it('YesNoUnknownBlank → 6', () => {
      expect(service.getProcessFocusLookupControlWidth('YesNoUnknownBlank')).toBe(6);
    });
    it('SelectSingleFromLookup → 6', () => {
      expect(service.getProcessFocusLookupControlWidth('SelectSingleFromLookup')).toBe(6);
    });
    it('SelectSingleFromList → 6', () => {
      expect(service.getProcessFocusLookupControlWidth('SelectSingleFromList')).toBe(6);
    });
  });
});
