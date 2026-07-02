import { TestBed } from '@angular/core/testing';
import {
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import {
  CommentTemplateFunction,
  CoreService as ApiCoreService,
  Dictionary,
  DictProperty,
  EpisodeLUParameters,
  FunctionType,
  MidasFunctions,
  ReporTrackDocumentListItem,
  UserFormGetParams,
} from 'projects/cm-midas-api';
import { of } from 'rxjs';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { BaseFieldTypes } from 'projects/cm-midas-api/model/baseFieldTypes';
import { CoreService } from './core.service';

describe('CoreService', () => {
  let service: CoreService;
  let apiMock: jasmine.SpyObj<ApiCoreService>;

  beforeEach(() => {
    apiMock = jasmine.createSpyObj('ApiCoreService', [
      'getSiteParameter',
      'getExtendedScreenAppVars',
      'getExtendedScreen',
      'saveExtendedScreen',
      'initUserForm',
      'getUserForm',
      'episodeLookup',
      'isFocusEpisodeExists',
      'dictionaryExists',
      'userHasSecurityForPatient',
      'userHasSecurityForEncounter',
      'userHasSecurityForFacility',
      'getFunctionDefn',
      'dictPropertyGet',
      'dictItemGet',
      'riskMgmtIncTypeClass',
      'getSecureCommentInfo',
      'documentListDelete',
      'documentCMDocListSet',
      'getCommentTemplateInfo',
      'getPayerRequirements',
    ]);

    TestBed.configureTestingModule({
      providers: [
        CoreService,
        { provide: ApiCoreService, useValue: apiMock },
      ],
    });

    service = TestBed.inject(CoreService);

    // Static caches persist across tests — clear them each time
    (CoreService as any).parametersCache.clear();
    (CoreService as any).commentsCache.clear();
  });

  // ─── INITIAL STATE ──────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('countOfDocument signal should initialise to null', () => {
      expect(service.countOfDocument()).toBeNull();
    });

    it('listOfDocument signal should initialise to null', () => {
      expect(service.listOfDocument()).toBeNull();
    });

    it('fileDirty BehaviorSubject should initialise to false', () => {
      expect(service.fileDirty.getValue()).toBeFalse();
    });

    it('focusFunctionCode BehaviorSubject should initialise to null', () => {
      expect(service.focusFunctionCode.getValue()).toBeNull();
    });

    it('closePill BehaviorSubject should initialise to null', () => {
      expect(service.closePill.getValue()).toBeNull();
    });
  });

  // ─── Reactive signals / BehaviorSubjects ────────────────────────────────────

  describe('countOfDocument signal', () => {
    it('should update when set', () => {
      service.countOfDocument.set(true);
      expect(service.countOfDocument()).toBeTrue();
    });
  });

  describe('listOfDocument signal', () => {
    it('should update when set', () => {
      service.listOfDocument.set(true);
      expect(service.listOfDocument()).toBeTrue();
    });
  });

  describe('fileDirty BehaviorSubject', () => {
    it('should emit updated value', () => {
      service.fileDirty.next(true);
      expect(service.fileDirty.getValue()).toBeTrue();
    });
  });

  describe('focusFunctionCode BehaviorSubject', () => {
    it('should emit updated value', () => {
      service.focusFunctionCode.next('URE');
      expect(service.focusFunctionCode.getValue()).toBe('URE');
    });
  });

  describe('closePill BehaviorSubject', () => {
    it('should emit updated value', () => {
      service.closePill.next(true);
      expect(service.closePill.getValue()).toBeTrue();
    });
  });

  // ─── setCommonCodes / getCommonCodes ────────────────────────────────────────

  describe('setCommonCodes / getCommonCodes', () => {
    it('should store all four codes and return them via getCommonCodes', () => {
      service.setCommonCodes(MidasFunctions.URE, 10, 20, 30);
      const codes = service.getCommonCodes();
      expect(codes.functionCode).toBe(MidasFunctions.URE);
      expect(codes.episodeOID).toBe(10);
      expect(codes.patientOID).toBe(20);
      expect(codes.encounterOID).toBe(30);
    });

    it('should overwrite previously stored codes', () => {
      service.setCommonCodes(MidasFunctions.URE, 10, 20, 30);
      service.setCommonCodes(MidasFunctions.REG, 1, 2, 3);
      const codes = service.getCommonCodes();
      expect(codes.functionCode).toBe(MidasFunctions.REG);
      expect(codes.episodeOID).toBe(1);
    });

    it('getCommonCodes should return undefined values when setCommonCodes not called', () => {
      const codes = service.getCommonCodes();
      expect(codes.functionCode).toBeUndefined();
    });
  });

  // ─── getSiteParameter ────────────────────────────────────────────────────────

  describe('getSiteParameter', () => {
    it('should call apiCoreService.getSiteParameter on cache miss', (done) => {
      apiMock.getSiteParameter.and.returnValue(of('30') as any);
      service.getSiteParameter('GUI TIMEOUT').subscribe((val) => {
        expect(apiMock.getSiteParameter).toHaveBeenCalledWith('GUI TIMEOUT');
        expect(val).toBe('30');
        done();
      });
    });

    it('should cache the result and NOT call apiCoreService on a second request', (done) => {
      apiMock.getSiteParameter.and.returnValue(of('60') as any);
      service.getSiteParameter('SOME PARAM').subscribe(() => {
        // Second call — should hit cache
        service.getSiteParameter('SOME PARAM').subscribe((val) => {
          expect(apiMock.getSiteParameter).toHaveBeenCalledTimes(1);
          expect(val).toBe('60');
          done();
        });
      });
    });

    it('should return cached value immediately (as of()) on cache hit', (done) => {
      // Pre-populate the cache
      (CoreService as any).parametersCache.set('CACHED PARAM', 'cached-value');
      service.getSiteParameter('CACHED PARAM').subscribe((val) => {
        expect(apiMock.getSiteParameter).not.toHaveBeenCalled();
        expect(val).toBe('cached-value');
        done();
      });
    });
  });

  // ─── getSecureComment ────────────────────────────────────────────────────────

  describe('getSecureComment', () => {
    const mockInfo = { IsSecured: true, CommentName: 'Notes' } as any;

    it('should call apiCoreService.getSecureCommentInfo on cache miss', (done) => {
      apiMock.getSecureCommentInfo.and.returnValue(of(mockInfo) as any);
      service.getSecureComment('Notes').subscribe((val) => {
        expect(apiMock.getSecureCommentInfo).toHaveBeenCalledWith('Notes');
        expect(val).toBe(mockInfo);
        done();
      });
    });

    it('should cache the result and NOT call apiCoreService on a second request', (done) => {
      apiMock.getSecureCommentInfo.and.returnValue(of(mockInfo) as any);
      service.getSecureComment('Notes').subscribe(() => {
        service.getSecureComment('Notes').subscribe((val) => {
          expect(apiMock.getSecureCommentInfo).toHaveBeenCalledTimes(1);
          expect(val).toBe(mockInfo);
          done();
        });
      });
    });

    it('should return cached value immediately on cache hit', (done) => {
      (CoreService as any).commentsCache.set('Secure', mockInfo);
      service.getSecureComment('Secure').subscribe((val) => {
        expect(apiMock.getSecureCommentInfo).not.toHaveBeenCalled();
        expect(val).toBe(mockInfo);
        done();
      });
    });
  });

  // ─── Delegation methods ──────────────────────────────────────────────────────

  describe('documentListDelete', () => {
    it('should delegate to apiCoreService.documentListDelete', () => {
      apiMock.documentListDelete.and.returnValue(of(null) as any);
      service.documentListDelete(42);
      expect(apiMock.documentListDelete).toHaveBeenCalledWith(42);
    });
  });

  describe('documentCMDocListSet', () => {
    it('should delegate to apiCoreService.documentCMDocListSet', () => {
      apiMock.documentCMDocListSet.and.returnValue(of(null) as any);
      const item = { OID: 1 } as ReporTrackDocumentListItem;
      service.documentCMDocListSet(item);
      expect(apiMock.documentCMDocListSet).toHaveBeenCalledWith(item);
    });
  });

  describe('loadPayerRequirement', () => {
    it('should delegate to apiCoreService.getPayerRequirements', () => {
      apiMock.getPayerRequirements.and.returnValue(of(null) as any);
      service.loadPayerRequirement(10, 20);
      expect(apiMock.getPayerRequirements).toHaveBeenCalledWith(10, 20);
    });
  });

  describe('extendedScreenAppVarsGet', () => {
    it('should delegate to apiCoreService.getExtendedScreenAppVars', () => {
      apiMock.getExtendedScreenAppVars.and.returnValue(of(null) as any);
      service.extendedScreenAppVarsGet('EXT001');
      expect(apiMock.getExtendedScreenAppVars).toHaveBeenCalledWith('EXT001');
    });
  });

  describe('extendedScreenGet', () => {
    it('should delegate to apiCoreService.getExtendedScreen', () => {
      apiMock.getExtendedScreen.and.returnValue(of(null) as any);
      service.extendedScreenGet('EXT001');
      expect(apiMock.getExtendedScreen).toHaveBeenCalledWith('EXT001');
    });
  });

  describe('saveExtendedScreen', () => {
    it('should delegate to apiCoreService.saveExtendedScreen', () => {
      apiMock.saveExtendedScreen.and.returnValue(of(null) as any);
      service.saveExtendedScreen({} as any);
      expect(apiMock.saveExtendedScreen).toHaveBeenCalled();
    });
  });

  describe('requestUserFormInit', () => {
    it('should delegate to apiCoreService.initUserForm', () => {
      apiMock.initUserForm.and.returnValue(of(null) as any);
      const params = { FunctionCode: 'URE' } as UserFormGetParams;
      service.requestUserFormInit(params);
      expect(apiMock.initUserForm).toHaveBeenCalledWith(params);
    });
  });

  describe('requestUserFormGet', () => {
    it('should delegate to apiCoreService.getUserForm', () => {
      apiMock.getUserForm.and.returnValue(of(null) as any);
      const params = { FunctionCode: 'URE' } as UserFormGetParams;
      service.requestUserFormGet(params);
      expect(apiMock.getUserForm).toHaveBeenCalledWith(params);
    });
  });

  describe('doesFocusEpisodeExist', () => {
    it('should delegate to apiCoreService.isFocusEpisodeExists', () => {
      apiMock.isFocusEpisodeExists.and.returnValue(of(true) as any);
      service.doesFocusEpisodeExist(547, 1);
      expect(apiMock.isFocusEpisodeExists).toHaveBeenCalledWith(547, 1);
    });
  });

  describe('doesDictionaryOIDExist', () => {
    it('should delegate to apiCoreService.dictionaryExists', () => {
      apiMock.dictionaryExists.and.returnValue(of(true) as any);
      service.doesDictionaryOIDExist('MIDRSK' as Dictionary, 99);
      expect(apiMock.dictionaryExists).toHaveBeenCalledWith('MIDRSK' as any, 99);
    });
  });

  describe('doesFunctionEpisodeExist', () => {
    it('should call dictionaryExists with the mapped dictionary for RE function code', () => {
      apiMock.dictionaryExists.and.returnValue(of(true) as any);
      service.doesFunctionEpisodeExist(MidasFunctions.RE, 123);
      expect(apiMock.dictionaryExists).toHaveBeenCalledWith('RiskManagement_11' as any, 123);
    });

    it('should call dictionaryExists with the mapped dictionary for RI function code', () => {
      apiMock.dictionaryExists.and.returnValue(of(true) as any);
      service.doesFunctionEpisodeExist(MidasFunctions.RI, 456);
      expect(apiMock.dictionaryExists).toHaveBeenCalledWith('RiskManagement_11' as any, 456);
    });

    it('should call dictionaryExists with the mapped dictionary for QAE function code', () => {
      apiMock.dictionaryExists.and.returnValue(of(true) as any);
      service.doesFunctionEpisodeExist(MidasFunctions.QAE, 789);
      expect(apiMock.dictionaryExists).toHaveBeenCalledWith('QualityManagement_47' as any, 789);
    });

    it('should return the result from dictionaryExists', () => {
      const expectedResult = of(true) as any;
      apiMock.dictionaryExists.and.returnValue(expectedResult);
      const result = service.doesFunctionEpisodeExist(MidasFunctions.RE, 123);
      expect(result).toBe(expectedResult);
    });

    it('should handle function codes not in CMFunctionsTree gracefully', () => {
      apiMock.dictionaryExists.and.returnValue(of(false) as any);
      service.doesFunctionEpisodeExist('UNKNOWN' as MidasFunctions, 999);
      // Should call dictionaryExists with empty string as dictionary
      expect(apiMock.dictionaryExists).toHaveBeenCalledWith('' as any, 999);
    });
  });

  describe('userHasSecurityForPatient', () => {
    it('should delegate to apiCoreService.userHasSecurityForPatient', () => {
      apiMock.userHasSecurityForPatient.and.returnValue(of('OK') as any);
      service.userHasSecurityForPatient(MidasFunctions.RE, 1234);
      expect(apiMock.userHasSecurityForPatient).toHaveBeenCalledWith(1234, MidasFunctions.RE);
    });
  });

  describe('userHasSecurityForEncounter', () => {
    it('should delegate with default moduleType empty string', () => {
      apiMock.userHasSecurityForEncounter.and.returnValue(of(null) as any);
      service.userHasSecurityForEncounter(MidasFunctions.URE, 555);
      expect(apiMock.userHasSecurityForEncounter).toHaveBeenCalledWith(555, MidasFunctions.URE, '');
    });

    it('should pass provided moduleType to apiCoreService', () => {
      apiMock.userHasSecurityForEncounter.and.returnValue(of(null) as any);
      service.userHasSecurityForEncounter(MidasFunctions.URE, 555, '1');
      expect(apiMock.userHasSecurityForEncounter).toHaveBeenCalledWith(555, MidasFunctions.URE, '1');
    });
  });

  describe('userHasSecurityForFacility', () => {
    it('should delegate to apiCoreService.userHasSecurityForFacility', () => {
      apiMock.userHasSecurityForFacility.and.returnValue(of(true) as any);
      service.userHasSecurityForFacility('Entry' as FunctionType, 7);
      expect(apiMock.userHasSecurityForFacility).toHaveBeenCalledWith('Entry', 7);
    });
  });

  describe('getFunctionDefn', () => {
    it('should delegate to apiCoreService.getFunctionDefn', () => {
      apiMock.getFunctionDefn.and.returnValue(of(null) as any);
      service.getFunctionDefn(MidasFunctions.URE);
      expect(apiMock.getFunctionDefn).toHaveBeenCalledWith(MidasFunctions.URE);
    });
  });

  describe('dictPropertyGet', () => {
    it('should delegate to apiCoreService.dictPropertyGet', () => {
      apiMock.dictPropertyGet.and.returnValue(of('value') as any);
      service.dictPropertyGet('MIDRSK' as Dictionary, 1, 'Name' as DictProperty, 'param');
      expect(apiMock.dictPropertyGet).toHaveBeenCalledWith('MIDRSK' as any, 1, 'Name', 'param');
    });
  });

  describe('dictItemGet', () => {
    it('should delegate to apiCoreService.dictItemGet', () => {
      apiMock.dictItemGet.and.returnValue(of(null) as any);
      service.dictItemGet('MIDRSK' as Dictionary, 1, 0);
      expect(apiMock.dictItemGet).toHaveBeenCalledWith('MIDRSK' as any, 1, 0);
    });
  });

  describe('getRiskMgmtIncTypeCLass', () => {
    it('should delegate to apiCoreService.riskMgmtIncTypeClass with provided OID', () => {
      apiMock.riskMgmtIncTypeClass.and.returnValue(of(5) as any);
      service.getRiskMgmtIncTypeCLass(3);
      expect(apiMock.riskMgmtIncTypeClass).toHaveBeenCalledWith(3);
    });

    it('should default eventTypeOID to 0 when not provided', () => {
      apiMock.riskMgmtIncTypeClass.and.returnValue(of(0) as any);
      service.getRiskMgmtIncTypeCLass();
      expect(apiMock.riskMgmtIncTypeClass).toHaveBeenCalledWith(0);
    });
  });

  describe('getCommentTemplateData', () => {
    it('should delegate to apiCoreService.getCommentTemplateInfo', () => {
      apiMock.getCommentTemplateInfo.and.returnValue(of(null) as any);
      service.getCommentTemplateData('URE' as CommentTemplateFunction, 1);
      expect(apiMock.getCommentTemplateInfo).toHaveBeenCalledWith('URE' as any, 1);
    });
  });

  describe('getPayerInfo', () => {
    it('should delegate to apiCoreService.getPayerRequirements', () => {
      apiMock.getPayerRequirements.and.returnValue(of(null) as any);
      service.getPayerInfo(10, 20);
      expect(apiMock.getPayerRequirements).toHaveBeenCalledWith(10, 20);
    });
  });

  // ─── getEpisodes ─────────────────────────────────────────────────────────────

  describe('getEpisodes', () => {
    beforeEach(() => {
      apiMock.episodeLookup.and.returnValue(of(null) as any);
    });

    it('should call episodeLookup with base payload when addlParams not provided', () => {
      service.getEpisodes(MidasFunctions.URE, 10, 20, 30, 40, false);
      const [payload, searchByQM] = apiMock.episodeLookup.calls.mostRecent().args;
      expect(payload.FunctionCode).toBe(MidasFunctions.URE);
      expect(payload.EncounterOID).toBe(10);
      expect(payload.PatientOID).toBe(20);
      expect(payload.UserOID).toBe(30);
      expect(payload.FocusOID).toBe(40);
      expect(payload.InquiryMode).toBeFalse();
      expect(searchByQM).toBeFalse();
    });

    it('should merge addlParams into the payload when provided', () => {
      const addl: EpisodeLUParameters = { RequireEpisode: true } as any;
      service.getEpisodes(MidasFunctions.URE, 10, 20, 30, 40, true, addl);
      const [payload] = apiMock.episodeLookup.calls.mostRecent().args;
      expect((payload as any).RequireEpisode).toBeTrue();
      expect(payload.FunctionCode).toBe(MidasFunctions.URE);
    });

    it('should pass searchByQMNumber to episodeLookup', () => {
      service.getEpisodes(MidasFunctions.QAR, 1, 2, 3, 4, true);
      const [, searchByQM] = apiMock.episodeLookup.calls.mostRecent().args;
      expect(searchByQM).toBeTrue();
    });
  });

  // ─── getDictKeyByValue ───────────────────────────────────────────────────────

  describe('getDictKeyByValue', () => {
    it('should return empty string when value does not exist in DictionaryEnum', () => {
      expect(service.getDictKeyByValue('DEFINITELY_NOT_A_DICT_VALUE')).toBe('');
    });

    it('should return the enum key when value exists in DictionaryEnum', () => {
      // Use the first key-value pair from the actual enum
      const firstKey = Object.keys(DictionaryEnum)[0];
      const firstValue = DictionaryEnum[firstKey];
      const result = service.getDictKeyByValue(firstValue as string);
      expect(result).toBe(firstKey);
    });
  });

  // ─── getDictValueByFunctionCode ──────────────────────────────────────────────

  describe('getDictValueByFunctionCode', () => {
    it('should return RiskManagement_11 for function code RE', () => {
      const result = service.getDictValueByFunctionCode(MidasFunctions.RE);
      expect(result).toBe('RiskManagement_11');
    });

    it('should return RiskManagement_11 for function code RI', () => {
      const result = service.getDictValueByFunctionCode(MidasFunctions.RI);
      expect(result).toBe('RiskManagement_11');
    });

    it('should return PatientRelations_36 for function code PRE', () => {
      const result = service.getDictValueByFunctionCode(MidasFunctions.PRE);
      expect(result).toBe('PatientRelations_36');
    });

    it('should return PatientRelations_36 for function code PRI', () => {
      const result = service.getDictValueByFunctionCode(MidasFunctions.PRI);
      expect(result).toBe('PatientRelations_36');
    });

    it('should return QualityManagement_47 for function code QAE', () => {
      const result = service.getDictValueByFunctionCode(MidasFunctions.QAE);
      expect(result).toBe('QualityManagement_47');
    });

    it('should return QualityManagement_47 for function code QAI', () => {
      const result = service.getDictValueByFunctionCode(MidasFunctions.QAI);
      expect(result).toBe('QualityManagement_47');
    });

    it('should return Encounter_72 for function code EE', () => {
      const result = service.getDictValueByFunctionCode(MidasFunctions.EE);
      expect(result).toBe('Encounter_72');
    });

    it('should return Encounter_72 for function code EI', () => {
      const result = service.getDictValueByFunctionCode(MidasFunctions.EI);
      expect(result).toBe('Encounter_72');
    });

    it('should return Patient_70 for function code REG', () => {
      const result = service.getDictValueByFunctionCode(MidasFunctions.REG);
      expect(result).toBe('Patient_70');
    });

    it('should return Patient_70 for function code REGI', () => {
      const result = service.getDictValueByFunctionCode(MidasFunctions.REGI);
      expect(result).toBe('Patient_70');
    });

    it('should return empty string for function code not in CMFunctionsTree', () => {
      // Use a function code that doesn't have a CMModuleFunction mapping
      const result = service.getDictValueByFunctionCode('UNKNOWN' as MidasFunctions);
      expect(result).toBe('');
    });

    it('should return empty string when CMModuleFunction has no MidFMNumber', () => {
      // Some functions may not have MidFMNumber defined
      // Using a system function that might not have it
      const result = service.getDictValueByFunctionCode(MidasFunctions.STW);
      expect(result).toBe('');
    });
  });

  // ─── cleanupSecureCommentsFrom ───────────────────────────────────────────────

  describe('cleanupSecureCommentsFrom', () => {
    it('should not throw for null input', () => {
      expect(() => service.cleanupSecureCommentsFrom(null)).not.toThrow();
    });

    it('should not throw for undefined input', () => {
      expect(() => service.cleanupSecureCommentsFrom(undefined)).not.toThrow();
    });

    it('should not throw when Data is null', () => {
      expect(() => service.cleanupSecureCommentsFrom({ Data: null } as any)).not.toThrow();
    });

    it('should not throw when Data is empty array', () => {
      expect(() => service.cleanupSecureCommentsFrom({ Data: [] } as any)).not.toThrow();
    });

    it('should not modify DisplayValue that does not start with char 4', () => {
      const screenData = { Data: [{ DisplayValue: 'normal text' }] } as any;
      service.cleanupSecureCommentsFrom(screenData);
      expect(screenData.Data[0].DisplayValue).toBe('normal text');
    });

    it('should strip leading char(4) from DisplayValue', () => {
      const screenData = { Data: [{ DisplayValue: '\u0004stripped' }] } as any;
      service.cleanupSecureCommentsFrom(screenData);
      expect(screenData.Data[0].DisplayValue).toBe('stripped');
    });

    it('should strip char(4) leaving empty string when it is the only character', () => {
      const screenData = { Data: [{ DisplayValue: '\u0004' }] } as any;
      service.cleanupSecureCommentsFrom(screenData);
      expect(screenData.Data[0].DisplayValue).toBe('');
    });

    it('should not modify null DisplayValue', () => {
      const screenData = { Data: [{ DisplayValue: null }] } as any;
      service.cleanupSecureCommentsFrom(screenData);
      expect(screenData.Data[0].DisplayValue).toBeNull();
    });

    it('should not modify non-string DisplayValue (number)', () => {
      const screenData = { Data: [{ DisplayValue: 42 }] } as any;
      service.cleanupSecureCommentsFrom(screenData);
      expect(screenData.Data[0].DisplayValue).toBe(42);
    });

    it('should handle array with null entries gracefully', () => {
      expect(() => service.cleanupSecureCommentsFrom({ Data: [null] } as any)).not.toThrow();
    });

    it('should process multiple items, only stripping char(4) from those that have it', () => {
      const screenData = {
        Data: [
          { DisplayValue: '\u0004secured' },
          { DisplayValue: 'unsecured' },
        ],
      } as any;
      service.cleanupSecureCommentsFrom(screenData);
      expect(screenData.Data[0].DisplayValue).toBe('secured');
      expect(screenData.Data[1].DisplayValue).toBe('unsecured');
    });
  });

  // ─── getInvalidControlNames / findInvalidControls ────────────────────────────

  describe('getInvalidControlNames', () => {
    const fb = new UntypedFormBuilder();

    it('should return field IDs of invalid controls', () => {
      const form = fb.group({
        name: ['', Validators.required],
        age: ['', Validators.required],
      });
      expect(service.getInvalidControlNames(form)).toEqual(
        jasmine.arrayContaining(['name', 'age'])
      );
    });

    it('should return empty array when all controls are valid', () => {
      const form = fb.group({
        name: ['John', Validators.required],
      });
      expect(service.getInvalidControlNames(form).length).toBe(0);
    });

    it('should recurse into nested FormGroup and collect invalid controls', () => {
      const form = fb.group({
        personal: fb.group({
          firstName: ['', Validators.required],
          lastName: ['Smith', Validators.required],
        }),
      });
      const invalid = service.getInvalidControlNames(form);
      expect(invalid).toContain('firstName');
      expect(invalid).not.toContain('lastName');
    });

    it('should recurse into FormArray and collect invalid controls', () => {
      const form = fb.group({
        items: fb.array([
          fb.group({ title: ['', Validators.required] }),
        ]),
      });
      const invalid = service.getInvalidControlNames(form);
      expect(invalid).toContain('title');
    });

    it('should not include valid controls from nested structures', () => {
      const form = fb.group({
        nested: fb.group({
          good: ['value', Validators.required],
          bad: ['', Validators.required],
        }),
      });
      const invalid = service.getInvalidControlNames(form);
      expect(invalid).toContain('bad');
      expect(invalid).not.toContain('good');
    });
  });

  // ─── buildExtScreenData ──────────────────────────────────────────────────────

  describe('buildExtScreenData', () => {
    const fb = new UntypedFormBuilder();

    it('should return extScreenData unchanged when RootField is null', () => {
      const form = fb.group({ field1: ['value'] });
      const model = {} as any;
      const extScreenData = { RootField: null, Data: [] } as any;

      const result = service.buildExtScreenData(form, model, extScreenData);

      expect(result).toBe(extScreenData);
    });

    it('should return extScreenData unchanged when RootField.Fields is null', () => {
      const form = fb.group({ field1: ['value'] });
      const model = {} as any;
      const extScreenData = { RootField: { Fields: null }, Data: [] } as any;

      const result = service.buildExtScreenData(form, model, extScreenData);

      expect(result).toBe(extScreenData);
    });

    it('should return extScreenData unchanged when extScreenData is null', () => {
      const form = fb.group({});
      const result = service.buildExtScreenData(form, {} as any, null);
      expect(result).toBeNull();
    });

    it('should process form data and return extScreenData when RootField.Fields exists', () => {
      const form = fb.group({ TXT1: ['hello'] });
      const model = { isVisible: new Map() } as any;
      const extScreenData = {
        RootField: {
          Fields: [
            { FieldID: 'TXT1', Type: 'Text', Fields: [] },
          ],
        },
        Data: [
          {
            FieldID: 'TXT1',
            DisplayValue: '',
            LogicalValue: '',
            RowID: 0,
            ParentRowID: 0,
            OID: 0,
            ApplicationVariableOID: 0,
          },
        ],
      } as any;

      const result = service.buildExtScreenData(form, model, extScreenData);

      expect(result).toBe(extScreenData);
      const fieldData = result.Data.find((d: any) => d.FieldID === 'TXT1');
      expect(fieldData.DisplayValue).toBe('hello');
    });

    it('should initialise Data as empty array when extScreenData.Data is null', () => {
      const form = fb.group({ TXT1: ['test'] });
      const model = { isVisible: new Map() } as any;
      const extScreenData = {
        RootField: {
          Fields: [{ FieldID: 'TXT1', Type: 'Text', Fields: [] }],
        },
        Data: null,
      } as any;

      const result = service.buildExtScreenData(form, model, extScreenData);

      expect(result.Data).toBeDefined();
    });

    // ── helpers ──────────────────────────────────────────────────────────────
    function mkData(fieldID: string): any {
      return { FieldID: fieldID, DisplayValue: '', LogicalValue: '', RowID: 0, ParentRowID: 0, OID: 0, ApplicationVariableOID: 0 };
    }
    function mkExt(fields: any[], data: any[]): any {
      return { RootField: { Fields: fields }, Data: data };
    }

    // ── buildField – existing field (theField found in data) ─────────────────

    it('should set DisplayValue from form value for YesNo (existing field)', () => {
      const form = fb.group({ YESNO: ['Y'] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'YESNO', Type: BaseFieldTypes.YesNo, Fields: [] }], [mkData('YESNO')]);
      service.buildExtScreenData(form, model, ext);
      expect(ext.Data.find((d: any) => d.FieldID === 'YESNO').DisplayValue).toBe('Y');
    });

    it('should set DisplayValue to "True" for CheckBox true value (existing field)', () => {
      const form = fb.group({ CB: [true] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'CB', Type: BaseFieldTypes.CheckBox, Fields: [] }], [mkData('CB')]);
      service.buildExtScreenData(form, model, ext);
      expect(ext.Data.find((d: any) => d.FieldID === 'CB').DisplayValue).toBe('True');
    });

    it('should set DisplayValue to "False" for CheckBox false value (existing field)', () => {
      const form = fb.group({ CB: [false] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'CB', Type: BaseFieldTypes.CheckBox, Fields: [] }], [mkData('CB')]);
      service.buildExtScreenData(form, model, ext);
      expect(ext.Data.find((d: any) => d.FieldID === 'CB').DisplayValue).toBe('False');
    });

    it('should default CheckBox to "False" when value is null (existing field)', () => {
      const form = fb.group({ CB: [null] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'CB', Type: BaseFieldTypes.CheckBox, Fields: [] }], [mkData('CB')]);
      service.buildExtScreenData(form, model, ext);
      expect(ext.Data.find((d: any) => d.FieldID === 'CB').DisplayValue).toBe('False');
    });

    it('should set DisplayValue/LogicalValue for SelectSingleFromList with value (existing field)', () => {
      const form = fb.group({ SL: [{ label: 'Option A', value: '1' }] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'SL', Type: BaseFieldTypes.SelectSingleFromList, Fields: [] }], [mkData('SL')]);
      service.buildExtScreenData(form, model, ext);
      const field = ext.Data.find((d: any) => d.FieldID === 'SL');
      expect(field.DisplayValue).toBe('Option A');
      expect(field.LogicalValue).toBe('1');
      expect(field.OID).toBe(1);
    });

    it('should remove SelectSingleFromList entry when form value is null (existing field)', () => {
      const form = fb.group({ SL: [null] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'SL', Type: BaseFieldTypes.SelectSingleFromList, Fields: [] }], [mkData('SL')]);
      service.buildExtScreenData(form, model, ext);
      expect(ext.Data.find((d: any) => d.FieldID === 'SL')).toBeUndefined();
    });

    it('should set DisplayValue/LogicalValue for SelectSingleFromLookup with value.value (existing field)', () => {
      const form = fb.group({ LKP: [{ label: 'Term X', value: '42' }] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'LKP', Type: BaseFieldTypes.SelectSingleFromLookup, Fields: [] }], [mkData('LKP')]);
      service.buildExtScreenData(form, model, ext);
      const field = ext.Data.find((d: any) => d.FieldID === 'LKP');
      expect(field.DisplayValue).toBe('Term X');
      expect(field.OID).toBe(42);
    });

    it('should set DisplayValue/LogicalValue for SelectSingleFromLookup with DictTerm (existing field)', () => {
      const form = fb.group({ LKP: [{ Name: 'Term Y', OID: 7 }] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'LKP', Type: BaseFieldTypes.SelectSingleFromLookup, Fields: [] }], [mkData('LKP')]);
      service.buildExtScreenData(form, model, ext);
      const field = ext.Data.find((d: any) => d.FieldID === 'LKP');
      expect(field.DisplayValue).toBe('Term Y');
      expect(field.OID).toBe(7);
    });

    it('should remove SelectSingleFromLookup entry when form value is null (existing field)', () => {
      const form = fb.group({ LKP: [null] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'LKP', Type: BaseFieldTypes.SelectSingleFromLookup, Fields: [] }], [mkData('LKP')]);
      service.buildExtScreenData(form, model, ext);
      expect(ext.Data.find((d: any) => d.FieldID === 'LKP')).toBeUndefined();
    });

    it('should set DisplayValue/LogicalValue for RadioGroup with matching value (existing field)', () => {
      const form = fb.group({ RG: ['Yes'] });
      const model = { isVisible: new Map() } as any;
      const fieldType = { FieldID: 'RG', Type: BaseFieldTypes.RadioGroup, Fields: [{ RadioButtonValue: 'Yes' }, { RadioButtonValue: 'No' }] };
      const ext = mkExt([fieldType], [mkData('RG')]);
      service.buildExtScreenData(form, model, ext);
      const field = ext.Data.find((d: any) => d.FieldID === 'RG');
      expect(field.DisplayValue).toBe('Yes');
      expect(field.LogicalValue).toBe('Yes');
    });

    it('should clear DisplayValue/LogicalValue for RadioGroup with null value (existing field)', () => {
      const form = fb.group({ RG: [null] });
      const model = { isVisible: new Map() } as any;
      const fieldType = { FieldID: 'RG', Type: BaseFieldTypes.RadioGroup, Fields: [{ RadioButtonValue: 'Yes' }] };
      const ext = mkExt([fieldType], [mkData('RG')]);
      service.buildExtScreenData(form, model, ext);
      const field = ext.Data.find((d: any) => d.FieldID === 'RG');
      expect(field.DisplayValue).toBe('');
      expect(field.LogicalValue).toBe('');
    });

    it('should return early (no change) for existing field with "null#null" value', () => {
      const form = fb.group({ TXT: ['null#null'] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'TXT', Type: BaseFieldTypes.YesNo, Fields: [] }], [mkData('TXT')]);
      service.buildExtScreenData(form, model, ext);
      // DisplayValue should remain unchanged (empty string from mkData)
      expect(ext.Data.find((d: any) => d.FieldID === 'TXT').DisplayValue).toBe('');
    });

    it('should handle Categorical field type without changing field data (existing field)', () => {
      const form = fb.group({ CAT: ['some-cat'] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'CAT', Type: BaseFieldTypes.Categorical, Fields: [] }], [mkData('CAT')]);
      // Categorical is a no-op — should not throw
      expect(() => service.buildExtScreenData(form, model, ext)).not.toThrow();
    });

    it('should create separate rows for TextMultiple array value (existing field)', () => {
      const form = fb.group({ TM: [['val1', 'val2']] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'TM', Type: BaseFieldTypes.TextMultiple, Fields: [] }], [mkData('TM')]);
      service.buildExtScreenData(form, model, ext);
      const items = ext.Data.filter((d: any) => d.FieldID === 'TM');
      expect(items.length).toBe(2);
      expect(items[0].DisplayValue).toBe('val1');
      expect(items[1].DisplayValue).toBe('val2');
    });

    it('should set DisplayValue for TextMultiple non-array value (existing field)', () => {
      const form = fb.group({ TM: ['single text'] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'TM', Type: BaseFieldTypes.TextMultiple, Fields: [] }], [mkData('TM')]);
      service.buildExtScreenData(form, model, ext);
      expect(ext.Data.find((d: any) => d.FieldID === 'TM').DisplayValue).toBe('single text');
    });

    // ── buildField – new field (theField NOT in data) ─────────────────────────

    it('should create new data item for default (text) type when field not in data', () => {
      const form = fb.group({ TXT: ['new-value'] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'TXT', Type: BaseFieldTypes.TextSingle, Fields: [] }], []);
      service.buildExtScreenData(form, model, ext);
      const item = ext.Data.find((d: any) => d.FieldID === 'TXT');
      expect(item).toBeDefined();
      expect(item.DisplayValue).toBe('new-value');
    });

    it('should NOT push new item when form value is null for default type (new field)', () => {
      const form = fb.group({ TXT: [null] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'TXT', Type: BaseFieldTypes.TextSingle, Fields: [] }], []);
      service.buildExtScreenData(form, model, ext);
      expect(ext.Data.find((d: any) => d.FieldID === 'TXT')).toBeUndefined();
    });

    it('should create new YesNo item when field not in data and value is set', () => {
      const form = fb.group({ YN: ['Y'] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'YN', Type: BaseFieldTypes.YesNo, Fields: [] }], []);
      service.buildExtScreenData(form, model, ext);
      const item = ext.Data.find((d: any) => d.FieldID === 'YN');
      expect(item).toBeDefined();
      expect(item.DisplayValue).toBe('Y');
    });

    it('should create new item with "True" for CheckBox true value (new field)', () => {
      const form = fb.group({ CB: [true] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'CB', Type: BaseFieldTypes.CheckBox, Fields: [] }], []);
      service.buildExtScreenData(form, model, ext);
      const item = ext.Data.find((d: any) => d.FieldID === 'CB');
      expect(item).toBeDefined();
      expect(item.DisplayValue).toBe('True');
    });

    it('should create new item with "False" for CheckBox false value (new field)', () => {
      const form = fb.group({ CB: [false] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'CB', Type: BaseFieldTypes.CheckBox, Fields: [] }], []);
      service.buildExtScreenData(form, model, ext);
      const item = ext.Data.find((d: any) => d.FieldID === 'CB');
      expect(item).toBeDefined();
      expect(item.DisplayValue).toBe('False');
    });

    it('should NOT push item for CheckBox with null value (new field)', () => {
      const form = fb.group({ CB: [null] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'CB', Type: BaseFieldTypes.CheckBox, Fields: [] }], []);
      service.buildExtScreenData(form, model, ext);
      expect(ext.Data.find((d: any) => d.FieldID === 'CB')).toBeUndefined();
    });

    it('should create SelectSingleFromList item when value present (new field)', () => {
      const form = fb.group({ SL: [{ label: 'New Item', value: '99' }] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'SL', Type: BaseFieldTypes.SelectSingleFromList, Fields: [] }], []);
      service.buildExtScreenData(form, model, ext);
      const item = ext.Data.find((d: any) => d.FieldID === 'SL');
      expect(item).toBeDefined();
      expect(item.DisplayValue).toBe('New Item');
    });

    it('should NOT push item for SelectSingleFromList with null value (new field)', () => {
      const form = fb.group({ SL: [null] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'SL', Type: BaseFieldTypes.SelectSingleFromList, Fields: [] }], []);
      service.buildExtScreenData(form, model, ext);
      expect(ext.Data.find((d: any) => d.FieldID === 'SL')).toBeUndefined();
    });

    it('should create SelectSingleFromLookup item from DictTerm (new field)', () => {
      const form = fb.group({ LKP: [{ Name: 'Dict Term', OID: 55 }] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'LKP', Type: BaseFieldTypes.SelectSingleFromLookup, Fields: [] }], []);
      service.buildExtScreenData(form, model, ext);
      const item = ext.Data.find((d: any) => d.FieldID === 'LKP');
      expect(item).toBeDefined();
      expect(item.DisplayValue).toBe('Dict Term');
      expect(item.OID).toBe(55);
    });

    it('should create RadioGroup item when value matches a RadioButtonValue (new field)', () => {
      const form = fb.group({ RG: ['No'] });
      const model = { isVisible: new Map() } as any;
      const fieldType = { FieldID: 'RG', Type: BaseFieldTypes.RadioGroup, Fields: [{ RadioButtonValue: 'Yes' }, { RadioButtonValue: 'No' }] };
      const ext = mkExt([fieldType], []);
      service.buildExtScreenData(form, model, ext);
      const item = ext.Data.find((d: any) => d.FieldID === 'RG');
      expect(item).toBeDefined();
    });

    it('should create TextMultiple items from array (new field)', () => {
      const form = fb.group({ TM: [['alpha', 'beta']] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'TM', Type: BaseFieldTypes.TextMultiple, Fields: [] }], []);
      service.buildExtScreenData(form, model, ext);
      const items = ext.Data.filter((d: any) => d.FieldID === 'TM');
      expect(items.length).toBe(2);
    });

    // ── buildTextMultipleData – item extraction variants ─────────────────────

    it('should extract value from objects with .value string property (TextMultiple)', () => {
      const form = fb.group({ TM: [[{ value: 'obj-value' }, 'plain']] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'TM', Type: BaseFieldTypes.TextMultiple, Fields: [] }], [mkData('TM')]);
      service.buildExtScreenData(form, model, ext);
      const items = ext.Data.filter((d: any) => d.FieldID === 'TM');
      expect(items.some((i: any) => i.DisplayValue === 'obj-value')).toBeTrue();
      expect(items.some((i: any) => i.DisplayValue === 'plain')).toBeTrue();
    });

    it('should extract first string property from objects without .value (TextMultiple)', () => {
      const form = fb.group({ TM: [[{ label: 'first-str-prop' }]] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'TM', Type: BaseFieldTypes.TextMultiple, Fields: [] }], [mkData('TM')]);
      service.buildExtScreenData(form, model, ext);
      const items = ext.Data.filter((d: any) => d.FieldID === 'TM');
      expect(items.some((i: any) => i.DisplayValue === 'first-str-prop')).toBeTrue();
    });

    it('should filter out empty/whitespace strings from TextMultiple array', () => {
      const form = fb.group({ TM: [['val', '   ', '']] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt([{ FieldID: 'TM', Type: BaseFieldTypes.TextMultiple, Fields: [] }], [mkData('TM')]);
      service.buildExtScreenData(form, model, ext);
      const items = ext.Data.filter((d: any) => d.FieldID === 'TM');
      expect(items.length).toBe(1);
      expect(items[0].DisplayValue).toBe('val');
    });

    // ── buildData – invisible field loop (buildInvisibleField) ───────────────

    it('should call buildInvisibleField for invisible fields not in form controls (default type)', () => {
      const form = fb.group({ VISIBLE: ['v'] });
      const model = {
        isVisible: new Map([['INV', false]]),
        INV: 'invisible-data',
      } as any;
      const ext = mkExt(
        [
          { FieldID: 'VISIBLE', Type: BaseFieldTypes.TextSingle, Fields: [] },
          { FieldID: 'INV', Type: BaseFieldTypes.TextSingle, Fields: [] },
        ],
        [mkData('VISIBLE'), mkData('INV')]
      );
      service.buildExtScreenData(form, model, ext);
      const invField = ext.Data.find((d: any) => d.FieldID === 'INV');
      expect(invField.DisplayValue).toBe('invisible-data');
    });

    it('should remove invisible field entry when fieldValue is null', () => {
      const form = fb.group({ VISIBLE: ['v'] });
      const model = {
        isVisible: new Map([['INV', false]]),
        INV: null,
      } as any;
      const ext = mkExt(
        [
          { FieldID: 'VISIBLE', Type: BaseFieldTypes.TextSingle, Fields: [] },
          { FieldID: 'INV', Type: BaseFieldTypes.TextSingle, Fields: [] },
        ],
        [mkData('VISIBLE'), mkData('INV')]
      );
      service.buildExtScreenData(form, model, ext);
      expect(ext.Data.find((d: any) => d.FieldID === 'INV')).toBeUndefined();
    });

    it('should add new invisible field item to data when it was not in data', () => {
      const form = fb.group({ VISIBLE: ['v'] });
      const model = {
        isVisible: new Map([['INV', false]]),
        INV: 'new-inv-data',
      } as any;
      const ext = mkExt(
        [
          { FieldID: 'VISIBLE', Type: BaseFieldTypes.TextSingle, Fields: [] },
          { FieldID: 'INV', Type: BaseFieldTypes.TextSingle, Fields: [] },
        ],
        [mkData('VISIBLE')]  // INV not in data → newField=true
      );
      service.buildExtScreenData(form, model, ext);
      const invField = ext.Data.find((d: any) => d.FieldID === 'INV');
      expect(invField).toBeDefined();
      expect(invField.DisplayValue).toBe('new-inv-data');
    });

    it('should set DisplayValue for invisible YesNo field', () => {
      const form = fb.group({ VIS: ['v'] });
      const model = {
        isVisible: new Map([['YN_INV', false]]),
        YN_INV: 'N',
      } as any;
      const ext = mkExt(
        [
          { FieldID: 'VIS', Type: BaseFieldTypes.TextSingle, Fields: [] },
          { FieldID: 'YN_INV', Type: BaseFieldTypes.YesNo, Fields: [] },
        ],
        [mkData('VIS'), mkData('YN_INV')]
      );
      service.buildExtScreenData(form, model, ext);
      expect(ext.Data.find((d: any) => d.FieldID === 'YN_INV').DisplayValue).toBe('N');
    });

    it('should set DisplayValue "True" for invisible CheckBox true field', () => {
      const form = fb.group({ VIS: ['v'] });
      const model = {
        isVisible: new Map([['CB_INV', false]]),
        CB_INV: true,
      } as any;
      const ext = mkExt(
        [
          { FieldID: 'VIS', Type: BaseFieldTypes.TextSingle, Fields: [] },
          { FieldID: 'CB_INV', Type: BaseFieldTypes.CheckBox, Fields: [] },
        ],
        [mkData('VIS'), mkData('CB_INV')]
      );
      service.buildExtScreenData(form, model, ext);
      expect(ext.Data.find((d: any) => d.FieldID === 'CB_INV').DisplayValue).toBe('True');
    });

    it('should NOT call buildInvisibleField for visible fields (isVisible = true)', () => {
      const form = fb.group({ VISIBLE: ['v'] });
      const model = {
        isVisible: new Map([['OTHER', true]]),  // isVisible = true → skipped
        OTHER: 'should-not-change',
      } as any;
      const ext = mkExt(
        [{ FieldID: 'VISIBLE', Type: BaseFieldTypes.TextSingle, Fields: [] }],
        [mkData('VISIBLE')]
      );
      service.buildExtScreenData(form, model, ext);
      // OTHER was not processed as invisible field
      expect(ext.Data.find((d: any) => d.FieldID === 'OTHER')).toBeUndefined();
    });

    // ── isMemberOfGrid – invisible field skipped when it is a grid member ────

    it('should skip buildInvisibleField for invisible fields that are Grid members', () => {
      const form = fb.group({ VIS: ['v'] });
      const model = {
        isVisible: new Map([['COL', false]]),
        COL: 'grid-col-value',
      } as any;
      const ext = mkExt(
        [
          { FieldID: 'VIS', Type: BaseFieldTypes.TextSingle, Fields: [] },
          { FieldID: 'MYGRID', Type: BaseFieldTypes.Grid, Fields: [] },
          { FieldID: 'COL', Type: BaseFieldTypes.TextSingle, Fields: [], MemberOf: 'MYGRID' },
        ],
        [mkData('VIS'), mkData('COL')]
      );
      service.buildExtScreenData(form, model, ext);
      // COL is a grid member → buildInvisibleField skipped → DisplayValue unchanged
      expect(ext.Data.find((d: any) => d.FieldID === 'COL').DisplayValue).toBe('');
    });

    // ── flattenArray – recursive with nested Fields ───────────────────────────

    it('should flatten nested RootField.Fields so child fields are found in fieldTypes', () => {
      const form = fb.group({ CHILD: ['nested-value'] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt(
        [
          {
            FieldID: 'PARENT',
            Type: BaseFieldTypes.TextSingle,
            Fields: [{ FieldID: 'CHILD', Type: BaseFieldTypes.TextSingle, Fields: [] }],
          },
        ],
        [mkData('CHILD')]
      );
      service.buildExtScreenData(form, model, ext);
      expect(ext.Data.find((d: any) => d.FieldID === 'CHILD').DisplayValue).toBe('nested-value');
    });

    it('should flatten deeply nested fields (2 levels)', () => {
      const form = fb.group({ GRANDCHILD: ['deep'] });
      const model = { isVisible: new Map() } as any;
      const ext = mkExt(
        [
          {
            FieldID: 'GRANDPARENT',
            Type: BaseFieldTypes.TextSingle,
            Fields: [
              {
                FieldID: 'PARENT2',
                Type: BaseFieldTypes.TextSingle,
                Fields: [{ FieldID: 'GRANDCHILD', Type: BaseFieldTypes.TextSingle, Fields: [] }],
              },
            ],
          },
        ],
        [mkData('GRANDCHILD')]
      );
      service.buildExtScreenData(form, model, ext);
      expect(ext.Data.find((d: any) => d.FieldID === 'GRANDCHILD').DisplayValue).toBe('deep');
    });

    // ── buildInvisibleField – SelectSingleFromList invisible field ────────────

    it('should set DisplayValue for invisible SelectSingleFromList with value.value', () => {
      const form = fb.group({ VIS: ['v'] });
      const model = {
        isVisible: new Map([['SL_INV', false]]),
        SL_INV: { label: 'Invisible Option', value: '7' },
      } as any;
      const ext = mkExt(
        [
          { FieldID: 'VIS', Type: BaseFieldTypes.TextSingle, Fields: [] },
          { FieldID: 'SL_INV', Type: BaseFieldTypes.SelectSingleFromList, Fields: [] },
        ],
        [mkData('VIS'), mkData('SL_INV')]
      );
      service.buildExtScreenData(form, model, ext);
      const field = ext.Data.find((d: any) => d.FieldID === 'SL_INV');
      expect(field.DisplayValue).toBe('Invisible Option');
      expect(field.OID).toBe(7);
    });

    it('should set DisplayValue for invisible SelectSingleFromLookup with value.value', () => {
      const form = fb.group({ VIS: ['v'] });
      const model = {
        isVisible: new Map([['LKP_INV', false]]),
        LKP_INV: { label: 'Lkp Label', value: '3' },
      } as any;
      const ext = mkExt(
        [
          { FieldID: 'VIS', Type: BaseFieldTypes.TextSingle, Fields: [] },
          { FieldID: 'LKP_INV', Type: BaseFieldTypes.SelectSingleFromLookup, Fields: [] },
        ],
        [mkData('VIS'), mkData('LKP_INV')]
      );
      service.buildExtScreenData(form, model, ext);
      const field = ext.Data.find((d: any) => d.FieldID === 'LKP_INV');
      expect(field.DisplayValue).toBe('Lkp Label');
      expect(field.OID).toBe(3);
    });

    it('should set DisplayValue for invisible RadioGroup with matching value', () => {
      const form = fb.group({ VIS: ['v'] });
      const model = {
        isVisible: new Map([['RG_INV', false]]),
        RG_INV: 'Yes',
      } as any;
      const fieldType = { FieldID: 'RG_INV', Type: BaseFieldTypes.RadioGroup, Fields: [{ RadioButtonValue: 'Yes' }] };
      const ext = mkExt(
        [{ FieldID: 'VIS', Type: BaseFieldTypes.TextSingle, Fields: [] }, fieldType],
        [mkData('VIS'), mkData('RG_INV')]
      );
      service.buildExtScreenData(form, model, ext);
      const field = ext.Data.find((d: any) => d.FieldID === 'RG_INV');
      expect(field.DisplayValue).toBe('Yes');
    });
  });
});
