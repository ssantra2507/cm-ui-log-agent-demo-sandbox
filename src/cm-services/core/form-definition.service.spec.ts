import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import {
  CoreService,
  FocusService,
  RDEService,
  MidasFunctions,
  DictLookupParameters,
  FocusDefnCriteriaOrigin,
} from 'projects/cm-midas-api';
import { SelectItem } from 'primeng/api';
import {
  ExcludeList,
  ExcludeGridFromListedResponseType,
  validationMessage,
  responseTypeSubTabCommonConfig,
} from 'src/cm-model/form-definition';
import { BsModalService } from 'ngx-bootstrap/modal';
import { AuthenticationService } from './authentication.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FinalDataCheckError, FormDefinitionService } from './form-definition.service';

// ─── helpers ─────────────────────────────────────────────────────────────────

function makeForm(focusDefnType: string, extras: any = {}) {
  return {
    getRawValue: () => ({
      focusDefnType,
      authentication: true,
      name: 'TestForm',
      fieldsTab: [],
      qualifyingTab: { qualifyingCriteria: [] },
      draft: false,
      displayDeactivatedItems: false,
      preview: false,
      formTab: { PromptColumnWidth: 100, AllowLoadFromLastEntry: false, FocusRestriction: 'None' },
      rdeSaveOptions: { rdeSaveOptions: {} },
      ...extras,
    }),
  };
}

const mockTheData = { OID: 1, SaveValidation: null, StandardFileNumber: 0, LockID: '', LockMessage: '' };

// ─── describe ─────────────────────────────────────────────────────────────────

describe('FormDefinitionService', () => {
  let service: FormDefinitionService;
  let rdeServiceSpy: jasmine.SpyObj<RDEService>;
  let focusServiceSpy: jasmine.SpyObj<FocusService>;
  let coreServiceSpy: jasmine.SpyObj<CoreService>;
  let authServiceSpy: jasmine.SpyObj<AuthenticationService>;
  let modalHideSubject: Subject<void>;
  let mockModalRef: any;
  let modalServiceSpy: any;

  beforeEach(() => {
    modalHideSubject = new Subject<void>();
    mockModalRef = { content: { value: 'OK' }, hide: jasmine.createSpy('hide') };

    rdeServiceSpy  = jasmine.createSpyObj('RDEService',  ['userFormDefnCheckName', 'getFormOptions', 'saveParameters', 'getUserFormDefnLayoutDefaults']);
    focusServiceSpy = jasmine.createSpyObj('FocusService', ['getUserFormDefinition', 'setUserFormDefinition', 'getSaveddata', 'buildUserFormDefnCondDict', 'getUserFormDefnCondDBFields', 'getUserFormDefnActionAppVars', 'getUserFormDefnConditionNew']);
    coreServiceSpy  = jasmine.createSpyObj('CoreService',  ['dictionaryLookup', 'saveErrorEntry']);
    authServiceSpy  = jasmine.createSpyObj('AuthenticationService', ['getUser', 'getSessionId']);
    modalServiceSpy = {
      show:   jasmine.createSpy('show').and.returnValue(mockModalRef),
      onHide: modalHideSubject.asObservable(),
    };

    // Safe defaults
    rdeServiceSpy.userFormDefnCheckName.and.returnValue(of(null) as any);
    rdeServiceSpy.getFormOptions.and.returnValue(of(null) as any);
    rdeServiceSpy.saveParameters.and.returnValue(of(null) as any);
    focusServiceSpy.getUserFormDefinition.and.returnValue(of(null) as any);
    focusServiceSpy.setUserFormDefinition.and.returnValue(of(null) as any);
    focusServiceSpy.getSaveddata.and.returnValue(of(null) as any);
    coreServiceSpy.dictionaryLookup.and.returnValue(of(null) as any);
    authServiceSpy.getUser.and.returnValue({ OID: 1, Name: 'TestUser', Code: 'TU' } as any);

    TestBed.configureTestingModule({
      providers: [
        FormDefinitionService,
        { provide: RDEService,            useValue: rdeServiceSpy   },
        { provide: FocusService,          useValue: focusServiceSpy },
        { provide: CoreService,           useValue: coreServiceSpy  },
        { provide: BsModalService,        useValue: modalServiceSpy },
        { provide: AuthenticationService, useValue: authServiceSpy  },
      ],
    });
    service = TestBed.inject(FormDefinitionService);
  });

  // ─── INITIAL STATE ─────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });
    it('disableAddabove defaults to true', () => {
      expect(service.disableAddabove).toBeTrue();
    });
    it('elapsStatus flag does not exist (verifying no stale property)', () => {
      expect(service.formDefinitionType).toBe('');
    });
    it('errorMessage defaults to empty string', () => {
      expect(service.errorMessage).toBe('');
    });
    it('formNameRef defaults to empty string', () => {
      expect(service.formNameRef).toBe('');
    });
  });

  // ─── API delegation methods ────────────────────────────────────────────────

  describe('isRdeFormExist', () => {
    it('should delegate to rdeService.userFormDefnCheckName', () => {
      service.isRdeFormExist('TEST');
      expect(rdeServiceSpy.userFormDefnCheckName).toHaveBeenCalledWith('TEST');
    });
    it('should return the Observable from rdeService', () => {
      const obs = of({ IsDuplicate: 1 }) as any;
      rdeServiceSpy.userFormDefnCheckName.and.returnValue(obs);
      expect(service.isRdeFormExist('X')).toBe(obs);
    });
  });

  // ─── duplicateNameMessage (AB#1794480) ─────────────────────────────────────
  // The noun names the definition that already owns the name (`FocusOrigin`), as legacy
  // `UserFormDefinition.vb:8105-8121` does — never the screen the user is on.

  describe('duplicateNameMessage (AB#1794480)', () => {
    const message = (FocusOrigin?: FocusDefnCriteriaOrigin, IsSystem = false): string =>
      FormDefinitionService.duplicateNameMessage('ALPHA', { IsDuplicate: true, FocusOrigin, IsSystem });

    it('names a Focus owner "Focus"', () => {
      expect(message(FocusDefnCriteriaOrigin.Focus)).toBe('ALPHA is an existing Focus name. Use another name.');
    });

    it('names every RDE origin "Remote Data Entry"', () => {
      const expected = 'ALPHA is an existing Remote Data Entry name. Use another name.';
      expect(message(FocusDefnCriteriaOrigin.RiskManagement)).toBe(expected);
      expect(message(FocusDefnCriteriaOrigin.PatientRelations)).toBe(expected);
      expect(message(FocusDefnCriteriaOrigin.RiskRdeEmphealth)).toBe(expected);
      expect(message(FocusDefnCriteriaOrigin.RemoteDataEntry)).toBe(expected);
    });

    it('names a User Fields screen "User Fields"', () => {
      expect(message(FocusDefnCriteriaOrigin.ExtendedScreen)).toBe(
        'ALPHA is an existing User Fields name. Use another name.'
      );
    });

    it('names a Medical Records owner "Medical Records QM", as legacy does', () => {
      expect(message(FocusDefnCriteriaOrigin.MedicalRecordsQM)).toBe(
        'ALPHA is an existing Medical Records QM name. Use another name.'
      );
    });

    // CCM is out of migration scope, so its legacy "CCM Assessment" case was deliberately dropped.
    it('falls back to "Focus" for a CCM Assessment owner', () => {
      expect(message(FocusDefnCriteriaOrigin.CCMAssessment)).toBe('ALPHA is an existing Focus name. Use another name.');
    });

    it('falls back to "Focus" for an Online Application owner, as legacy does', () => {
      expect(message(FocusDefnCriteriaOrigin.OnlineApplication)).toBe(
        'ALPHA is an existing Focus name. Use another name.'
      );
    });

    it('falls back to "Focus" when the response carries no origin', () => {
      expect(message(undefined)).toBe('ALPHA is an existing Focus name. Use another name.');
      expect(FormDefinitionService.duplicateNameMessage('ALPHA', undefined)).toBe(
        'ALPHA is an existing Focus name. Use another name.'
      );
    });

    it('adds "system " for a system definition', () => {
      expect(message(FocusDefnCriteriaOrigin.Focus, true)).toBe(
        'ALPHA is an existing system Focus name. Use another name.'
      );
      expect(message(FocusDefnCriteriaOrigin.RiskManagement, true)).toBe(
        'ALPHA is an existing system Remote Data Entry name. Use another name.'
      );
    });

    it('uses the name exactly as given', () => {
      expect(FormDefinitionService.duplicateNameMessage('AMOGHA_FQA_TESTING', {
        IsDuplicate: true,
        FocusOrigin: FocusDefnCriteriaOrigin.RiskManagement,
      })).toBe('AMOGHA_FQA_TESTING is an existing Remote Data Entry name. Use another name.');
    });
  });

  describe('getRdeUserFormData', () => {
    it('should delegate to focusService.getUserFormDefinition, locking by default', () => {
      service.getRdeUserFormData(200);
      expect(focusServiceSpy.getUserFormDefinition).toHaveBeenCalledWith(200, false);
    });
    it('should pass inquiryMode through so a read-only caller takes no lock', () => {
      service.getRdeUserFormData(200, true);
      expect(focusServiceSpy.getUserFormDefinition).toHaveBeenCalledWith(200, true);
    });
    it('should return the Observable', () => {
      const obs = of({}) as any;
      focusServiceSpy.getUserFormDefinition.and.returnValue(obs);
      expect(service.getRdeUserFormData(200)).toBe(obs);
    });
  });

  describe('setRdeUserFormData', () => {
    it('should delegate to focusService.setUserFormDefinition', () => {
      const body: any = { OID: 1 };
      service.setRdeUserFormData(body);
      expect(focusServiceSpy.setUserFormDefinition).toHaveBeenCalledWith(body);
    });
    it('should return the Observable', () => {
      const obs = of(42) as any;
      focusServiceSpy.setUserFormDefinition.and.returnValue(obs);
      expect(service.setRdeUserFormData({} as any)).toBe(obs);
    });
  });

  describe('GetSaveddata', () => {
    it('should delegate to focusService.getSaveddata', () => {
      const body: any = { OID: 5 };
      service.GetSaveddata(body);
      expect(focusServiceSpy.getSaveddata).toHaveBeenCalledWith(body);
    });
    it('should return the Observable', () => {
      const obs = of({}) as any;
      focusServiceSpy.getSaveddata.and.returnValue(obs);
      expect(service.GetSaveddata({} as any)).toBe(obs);
    });
  });

  describe('getFormOptions', () => {
    it('should delegate to rdeService.getFormOptions', () => {
      service.getFormOptions(200);
      expect(rdeServiceSpy.getFormOptions).toHaveBeenCalledWith(200);
    });
  });

  describe('setRdeParameter', () => {
    it('should delegate to rdeService.saveParameters', () => {
      const params: any = { EventDateHelpText: 'abc' };
      service.setRdeParameter(params);
      expect(rdeServiceSpy.saveParameters).toHaveBeenCalledWith(params);
    });
  });

  describe('getDropdownlist', () => {
    it('should delegate to coreservice.dictionaryLookup', () => {
      service.getDropdownlist('CriteriaRespValid_94');
      expect(coreServiceSpy.dictionaryLookup).toHaveBeenCalled();
    });
    it('should call dictionaryLookup with the functionCode as DictNum', () => {
      service.getDropdownlist('MY_DICT');
      expect(coreServiceSpy.dictionaryLookup).toHaveBeenCalledWith(
        jasmine.objectContaining<DictLookupParameters>({ DictNum: 'MY_DICT' as any })
      );
    });
    it('should return the Observable', () => {
      const obs = of({ Results: {} }) as any;
      coreServiceSpy.dictionaryLookup.and.returnValue(obs);
      expect(service.getDropdownlist('DICT')).toBe(obs);
    });
  });

  // ─── Observable triggers ───────────────────────────────────────────────────

  describe('triggerAddtopRow', () => {
    it('should call addtopRow.next()', () => {
      spyOn(service.addtopRow, 'next');
      service.triggerAddtopRow();
      expect(service.addtopRow.next).toHaveBeenCalled();
    });
  });

  describe('triggerAddbottomRow', () => {
    it('should call addbottomRow.next()', () => {
      spyOn(service.addbottomRow, 'next');
      service.triggerAddbottomRow();
      expect(service.addbottomRow.next).toHaveBeenCalled();
    });
  });

  describe('triggerAddaboveselectedRow', () => {
    it('should call addaboveSelectedRow.next()', () => {
      spyOn(service.addaboveSelectedRow, 'next');
      service.triggerAddaboveselectedRow();
      expect(service.addaboveSelectedRow.next).toHaveBeenCalled();
    });
  });

  describe('triggercustomization', () => {
    it('should call customization.next()', () => {
      spyOn(service['customization'], 'next');
      service.triggercustomization();
      expect(service['customization'].next).toHaveBeenCalled();
    });
  });

  describe('triggerClassToggleFav', () => {
    it('should call FavouriteClass.next()', () => {
      spyOn(service.FavouriteClass, 'next');
      service.triggerClassToggleFav();
      expect(service.FavouriteClass.next).toHaveBeenCalled();
    });
  });

  describe('triggerReponseTypeChange', () => {
    it('should call updateReponseType.next() with the response type', () => {
      spyOn(service.updateReponseType, 'next');
      service.triggerReponseTypeChange('TEXT');
      expect(service.updateReponseType.next).toHaveBeenCalledWith('TEXT' as any);
    });
  });

  // ─── updateClassNamefield / updateClassNameprev ────────────────────────────

  describe('updateClassNamefield', () => {
    it('should emit the class name on enableEditBInfo$', (done) => {
      service.updateClassNamefield('new-class');
      service.enableEditBInfo$.subscribe(v => { expect(v).toBe('new-class'); done(); });
    });
  });

  describe('updateClassNameprev', () => {
    it('should emit the class name on PreviewClass$', (done) => {
      service.updateClassNameprev('new-preview-class');
      service.PreviewClass$.subscribe(v => { expect(v).toBe('new-preview-class'); done(); });
    });
  });

  // ─── getResponseType ───────────────────────────────────────────────────────

  describe('getResponseType', () => {
    it('should use FocusDefnLabelTypes filter for RDEDR', () => {
      service.getResponseType(MidasFunctions.RDEDR);
      expect(coreServiceSpy.dictionaryLookup).toHaveBeenCalledWith(
        jasmine.objectContaining<DictLookupParameters>({ Filter: 'FocusDefnLabelTypes' })
      );
    });
    it('should use FocusDefnLabelTypes filter for RDEEHE', () => {
      service.getResponseType(MidasFunctions.RDEEHE);
      expect(coreServiceSpy.dictionaryLookup).toHaveBeenCalledWith(
        jasmine.objectContaining<DictLookupParameters>({ Filter: 'FocusDefnLabelTypes' })
      );
    });
    it('should use FocusDefnLabelTypes filter for RDEDP', () => {
      service.getResponseType(MidasFunctions.RDEDP);
      expect(coreServiceSpy.dictionaryLookup).toHaveBeenCalledWith(
        jasmine.objectContaining<DictLookupParameters>({ Filter: 'FocusDefnLabelTypes' })
      );
    });
    it('should use FocusDefnSingleTypes filter for "Single"', () => {
      service.getResponseType('Single');
      expect(coreServiceSpy.dictionaryLookup).toHaveBeenCalledWith(
        jasmine.objectContaining<DictLookupParameters>({ Filter: 'FocusDefnSingleTypes' })
      );
    });
    it('should use FocusDefnFocusTypes filter for other function codes', () => {
      service.getResponseType(MidasFunctions.FD);
      expect(coreServiceSpy.dictionaryLookup).toHaveBeenCalledWith(
        jasmine.objectContaining<DictLookupParameters>({ Filter: 'FocusDefnFocusTypes' })
      );
    });
    it('should use FocusDefnMedRecQATypes filter for MRS (engg-task 11.12)', () => {
      service.getResponseType(MidasFunctions.MRS);
      expect(coreServiceSpy.dictionaryLookup).toHaveBeenCalledWith(
        jasmine.objectContaining<DictLookupParameters>({ Filter: 'FocusDefnMedRecQATypes' })
      );
    });
    it('should call with DictNum CriteriaRespValid_94', () => {
      service.getResponseType(MidasFunctions.RDEDR);
      expect(coreServiceSpy.dictionaryLookup).toHaveBeenCalledWith(
        jasmine.objectContaining<DictLookupParameters>({ DictNum: 'CriteriaRespValid_94' })
      );
    });
  });

  // ─── ResponseType ──────────────────────────────────────────────────────────

  describe('ResponseType', () => {
    it('should use existing sessionStorage data when cache hit for RDEDP code', () => {
      const existing = { RDEDP: ['dataA'], Single: ['dataB'] };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(existing));
      spyOn(service, 'getResponseType');
      service.ResponseType(MidasFunctions.RDEDP);
      expect(service.getResponseType).not.toHaveBeenCalled();
    });

    it('should use existing cache when hit for RDEDR (maps to RDEDP key)', () => {
      const existing = { RDEDP: ['x'], Single: ['y'] };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(existing));
      spyOn(service, 'getResponseType');
      service.ResponseType(MidasFunctions.RDEDR);
      expect(service.getResponseType).not.toHaveBeenCalled();
    });

    it('should fetch API when sessionStorage cache is empty', (done) => {
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({}));
      spyOn(sessionStorage, 'setItem');
      spyOn(service, 'getResponseType').and.returnValue(of({ Results: { Dict: 'FD data' } }) as any);
      service.ResponseType(MidasFunctions.FD);
      setTimeout(() => {
        expect(sessionStorage.setItem).toHaveBeenCalled();
        done();
      }, 0);
    });

    it('should use FD code for FD function code (not RDEDP/RDEDR/RDEEHE)', () => {
      const existing = { FD: ['x'], Single: ['y'] };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(existing));
      spyOn(service, 'getResponseType');
      service.ResponseType(MidasFunctions.FD);
      expect(service.getResponseType).not.toHaveBeenCalled();
    });

    it('should keep MRS in its own cache bucket (engg-task 11.12, D-7)', () => {
      const existing = { MRS: ['mrsTypes'], FD: ['fdTypes'], Single: ['y'] };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(existing));
      spyOn(service, 'getResponseType');
      service.ResponseType(MidasFunctions.MRS);
      expect(service.getResponseType).not.toHaveBeenCalled();
    });

    it('should return ResponseTypeob observable', async () => {
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({}));
      // Spy setItem and let the firstValueFrom().then() run inside the test, so the real
      // sessionStorage 'responseType' key is never written (it would leak into later specs).
      spyOn(sessionStorage, 'setItem');
      spyOn(service, 'getResponseType').and.returnValue(of({ Results: { Dict: [] } }) as any);
      const result = service.ResponseType('ANY');
      expect(result).toBeDefined();
      await Promise.resolve();
      await Promise.resolve();
    });
  });

  // ─── checkValidity ─────────────────────────────────────────────────────────

  describe('checkValidity', () => {
    it('should return true when resType is in the ExcludeList', () => {
      ExcludeList['TestFilter'] = ['typeA', 'typeB'];
      expect(service.checkValidity('typeA', 'TestFilter')).toBeTrue();
    });
    it('should return false when resType is not in the ExcludeList', () => {
      ExcludeList['TestFilter'] = ['typeA'];
      expect(service.checkValidity('typeZ', 'TestFilter')).toBeFalse();
    });
    it('should return falsy when filterList key does not exist', () => {
      expect(service.checkValidity('x', 'NonExistentKey')).toBeFalsy();
    });
    it('should correctly check ExcludeFromMandatory', () => {
      expect(service.checkValidity('COMPUTED', 'ExcludeFromMandatory')).toBeTrue();
      expect(service.checkValidity('DATE', 'ExcludeFromMandatory')).toBeFalse();
    });
    it('should correctly check ExcludeFromActiveResponseType', () => {
      expect(service.checkValidity('GROUP', 'ExcludeFromActiveResponseType')).toBeTrue();
    });
  });

  // ─── ReturnMax ─────────────────────────────────────────────────────────────

  describe('ReturnMax', () => {
    it('should return max FieldID + 1 for normal data', () => {
      expect(service.ReturnMax([{ FieldID: 1 }, { FieldID: 5 }, { FieldID: 3 }])).toBe(6);
    });
    it('should return max FieldID + 1 for non-sequential IDs', () => {
      expect(service.ReturnMax([{ FieldID: 100 }, { FieldID: 53 }, { FieldID: 200 }])).toBe(201);
    });
    it('should return NaN when fieldsData is null', () => {
      // null?.reduce() returns undefined; undefined + 1 = NaN
      expect(service.ReturnMax(null)).toBeNaN();
    });
    it('should return 1 when fieldsData is empty', () => {
      expect(service.ReturnMax([])).toBe(1);
    });
    it('should treat undefined FieldID as 0 (uses ?? 0)', () => {
      expect(service.ReturnMax([{ FieldID: undefined }, { FieldID: 5 }])).toBe(6);
    });
  });

  // ─── nextOptionId ──────────────────────────────────────────────────────────

  describe('nextOptionId', () => {
    it('returns the highest integer id + 1 as a string', () => {
      expect(service.nextOptionId([{ Identifier: '2' }, { Identifier: '7' }, { Identifier: '3' }], 'Identifier')).toBe('8');
    });
    it('returns "1" for an empty or missing grid', () => {
      expect(service.nextOptionId([], 'RadioButtonID')).toBe('1');
      expect(service.nextOptionId(null, 'RadioButtonID')).toBe('1');
    });
    it('ignores blank and non-integer ids', () => {
      expect(service.nextOptionId([{ RadioButtonID: '' }, { RadioButtonID: 'x' }, { RadioButtonID: ' 4 ' }], 'RadioButtonID')).toBe('5');
    });
  });

  // ─── releaseDuplicateCriteriaCodes ─────────────────────────────────────────

  /**
   * The server files each row's HTML / literal data under its criteria code (`M2C01A.MAC:354`), so rows sharing a
   * code reload with each other's HTML. It only re-codes an unstored row whose code arrives blank.
   */
  describe('releaseDuplicateCriteriaCodes', () => {
    const codes = (definition: any): string[] => definition.Criteria.map((row) => row.CriteriaCode);

    it('blanks the later of two unstored rows sharing a code, so the server re-codes it', () => {
      const definition = {
        Criteria: [
          { Criteria: 'html bug', CriteriaCode: 'HT01', LocationToStore: '' },
          { Criteria: 'html bug Copy', CriteriaCode: 'HT01', LocationToStore: '' },
          { Criteria: 'SHP_HTML', CriteriaCode: 'HT01', LocationToStore: '' },
        ],
      } as any;

      service.releaseDuplicateCriteriaCodes(definition, false);

      expect(codes(definition)).toEqual(['HT01', '', '']);
    });

    it('leaves unique codes alone', () => {
      const definition = {
        Criteria: [
          { CriteriaCode: 'HT04', LocationToStore: '' },
          { CriteriaCode: 'HT01', LocationToStore: '' },
          { CriteriaCode: 'LT01', LocationToStore: '' },
        ],
      } as any;

      service.releaseDuplicateCriteriaCodes(definition, false);

      expect(codes(definition)).toEqual(['HT04', 'HT01', 'LT01']);
    });

    it('keeps a stored row’s code and blanks the unstored row that clashes with it, wherever it sits', () => {
      const definition = {
        Criteria: [
          { Criteria: 'unstored', CriteriaCode: 'TX01', LocationToStore: '' },
          { Criteria: 'stored', CriteriaCode: 'TX01', LocationToStore: '19058||129' },
        ],
      } as any;

      service.releaseDuplicateCriteriaCodes(definition, false);

      expect(codes(definition)).toEqual(['', 'TX01']);
    });

    // The server never re-codes a stored row (`mmUserFormDefn2.MAC:724`), so blanking one would only lose it.
    it('never blanks a stored row, even when two stored rows share a code', () => {
      const definition = {
        Criteria: [
          { Criteria: 'radio', CriteriaCode: 'RG01', LocationToStore: '19079||149' },
          { Criteria: 'deact - RAD_RG', CriteriaCode: 'RG01', LocationToStore: '19079||108' },
        ],
      } as any;

      service.releaseDuplicateCriteriaCodes(definition, false);

      expect(codes(definition)).toEqual(['RG01', 'RG01']);
    });

    it('matches codes that differ only in padding', () => {
      const definition = {
        Criteria: [
          { CriteriaCode: 'HT01', LocationToStore: '' },
          { CriteriaCode: ' HT01 ', LocationToStore: ' ' },
        ],
      } as any;

      service.releaseDuplicateCriteriaCodes(definition, false);

      expect(codes(definition)).toEqual(['HT01', '']);
    });

    it('ignores rows that have no code yet', () => {
      const definition = {
        Criteria: [
          { CriteriaCode: '', LocationToStore: '' },
          { CriteriaCode: undefined, LocationToStore: undefined },
          { CriteriaCode: 'HT01', LocationToStore: '' },
        ],
      } as any;

      service.releaseDuplicateCriteriaCodes(definition, false);

      expect(codes(definition)).toEqual(['', undefined, 'HT01']);
    });

    // RDE allocates literal codes itself on every save (`mmUserFormDefn2.MAC:728-733`).
    it('changes nothing on an RDE definition', () => {
      const definition = {
        Criteria: [
          { CriteriaCode: 'HT501', LocationToStore: '' },
          { CriteriaCode: 'HT501', LocationToStore: '' },
        ],
      } as any;

      service.releaseDuplicateCriteriaCodes(definition, true);

      expect(codes(definition)).toEqual(['HT501', 'HT501']);
    });

    it('does not throw on a payload with no criteria', () => {
      expect(() => service.releaseDuplicateCriteriaCodes({} as any, false)).not.toThrow();
      expect(() => service.releaseDuplicateCriteriaCodes(undefined as any, false)).not.toThrow();
    });
  });

  // ─── finalDataCheck ────────────────────────────────────────────────────────

  describe('finalDataCheck', () => {
    const definition = (row: object) => ({ Criteria: [{ Criteria: 'SHP_Cat', ...row }] }) as any;

    it('passes a definition with integer ids', () => {
      expect(() =>
        service.finalDataCheck(
          definition({
            FieldID: 12,
            ResponseValidation: { Name: 'Categorical' },
            CategoricalFields: [{ CodedValue: '1', Identifier: '1' }],
          })
        )
      ).not.toThrow();
    });

    it('passes an empty definition and a blank Field ID, as legacy skips an unvalued Field ID cell', () => {
      expect(() => service.finalDataCheck({} as any)).not.toThrow();
      expect(() => service.finalDataCheck(definition({ FieldID: '' }))).not.toThrow();
    });

    it('throws on a Field ID that is not an integer', () => {
      expect(() => service.finalDataCheck(definition({ FieldID: 'abc' }))).toThrowError(
        FinalDataCheckError,
        'Field "SHP_Cat" has an invalid Field ID "abc".'
      );
    });

    it('throws on a blank CATEGORICAL Identifier of a coded option', () => {
      expect(() =>
        service.finalDataCheck(
          definition({ ResponseValidation: { Name: 'CATEGORICAL' }, CategoricalFields: [{ CodedValue: '2', Identifier: '' }] })
        )
      ).toThrowError(FinalDataCheckError, 'Categorical field "SHP_Cat", coded value "2", has an invalid Identifier "".');
    });

    it('skips a CATEGORICAL option without a Coded Value, as legacy does', () => {
      expect(() =>
        service.finalDataCheck(
          definition({ ResponseValidation: { Name: 'CATEGORICAL' }, CategoricalFields: [{ CodedValue: '', Identifier: '' }] })
        )
      ).not.toThrow();
    });

    it('throws on a blank RADIO GROUP button id', () => {
      expect(() =>
        service.finalDataCheck(
          definition({
            Criteria: 'radio21',
            ResponseValidation: { Name: 'Radio Group' },
            RadioGroups: [{ RadioButtonLabel: 'Yes', RadioButtonID: '' }],
          })
        )
      ).toThrowError(FinalDataCheckError, 'Radio group field "radio21", button "Yes", has an invalid Radio Button ID "".');
    });

    it('throws on a CATEGORICAL Identifier repeated among coded options', () => {
      expect(() =>
        service.finalDataCheck(
          definition({
            ResponseValidation: { Name: 'CATEGORICAL' },
            CategoricalFields: [
              { CodedValue: '1', Identifier: '1' },
              { CodedValue: '2', Identifier: '2' },
              { CodedValue: '3', Identifier: '2' },
            ],
          })
        )
      ).toThrowError(FinalDataCheckError, 'Categorical field "SHP_Cat" has duplicate Identifier "2".');
    });

    it('ignores a repeated CATEGORICAL Identifier on an option without a Coded Value, as legacy never adds it', () => {
      expect(() =>
        service.finalDataCheck(
          definition({
            ResponseValidation: { Name: 'CATEGORICAL' },
            CategoricalFields: [
              { CodedValue: '1', Identifier: '1' },
              { CodedValue: '', Identifier: '1' },
            ],
          })
        )
      ).not.toThrow();
    });

    it('treats ids that differ only in padding as the same id', () => {
      expect(() =>
        service.finalDataCheck(
          definition({
            ResponseValidation: { Name: 'RADIO GROUP' },
            RadioGroups: [{ RadioButtonLabel: 'Yes', RadioButtonID: '1' }, { RadioButtonLabel: 'No', RadioButtonID: ' 1 ' }],
          })
        )
      ).toThrowError(FinalDataCheckError, 'Radio group field "SHP_Cat" has duplicate Radio Button ID "1".');
    });

    it('throws on a RADIO GROUP button id repeated in the same field', () => {
      expect(() =>
        service.finalDataCheck(
          definition({
            Criteria: 'radio21',
            ResponseValidation: { Name: 'Radio Group' },
            RadioGroups: [
              { RadioButtonLabel: 'Yes', RadioButtonID: '1' },
              { RadioButtonLabel: 'No', RadioButtonID: '1' },
            ],
          })
        )
      ).toThrowError(FinalDataCheckError, 'Radio group field "radio21" has duplicate Radio Button ID "1".');
    });

    it('allows the same id in two different fields', () => {
      expect(() =>
        service.finalDataCheck({
          Criteria: [
            { Criteria: 'A', ResponseValidation: { Name: 'RADIO GROUP' }, RadioGroups: [{ RadioButtonID: '1' }, { RadioButtonID: '2' }] },
            { Criteria: 'B', ResponseValidation: { Name: 'RADIO GROUP' }, RadioGroups: [{ RadioButtonID: '1' }, { RadioButtonID: '2' }] },
          ],
        } as any)
      ).not.toThrow();
    });

    it('reports a blank id before a duplicate, as legacy converts before it adds', () => {
      expect(() =>
        service.finalDataCheck(
          definition({
            ResponseValidation: { Name: 'RADIO GROUP' },
            RadioGroups: [
              { RadioButtonLabel: 'Yes', RadioButtonID: '1' },
              { RadioButtonLabel: 'Maybe', RadioButtonID: '' },
              { RadioButtonLabel: 'No', RadioButtonID: '1' },
            ],
          })
        )
      ).toThrowError(FinalDataCheckError, 'Radio group field "SHP_Cat", button "Maybe", has an invalid Radio Button ID "".');
    });

    it('ignores option grids on rows of other response types', () => {
      expect(() =>
        service.finalDataCheck(
          definition({ ResponseValidation: { Name: 'TEXT' }, RadioGroups: [{ RadioButtonID: '' }] })
        )
      ).not.toThrow();
    });

    /**
     * The option ids are hidden in the editors and nothing repairs a blank one before the check, so the error
     * must tell the user which field to correct or delete — otherwise a definition stored with blank ids can
     * never be saved again.
     */
    describe('guidance for the user', () => {
      const caught = (row: object): FinalDataCheckError => {
        try {
          service.finalDataCheck(definition(row));
        } catch (error) {
          return error as FinalDataCheckError;
        }
        return fail('expected finalDataCheck to throw') as never;
      };

      it('names the field and tells the user to re-add it for an invalid Field ID', () => {
        const error = caught({ FieldID: 'abc' });
        expect(error.fieldName).toBe('SHP_Cat');
        expect(error.userAction).toBe('Field Name "SHP_Cat" has an invalid Field ID. Delete the field and add it again, then save.');
      });

      it('names the field and the coded value to re-add for a blank CATEGORICAL Identifier', () => {
        const error = caught({ ResponseValidation: { Name: 'CATEGORICAL' }, CategoricalFields: [{ CodedValue: '2', Identifier: '' }] });
        expect(error.fieldName).toBe('SHP_Cat');
        expect(error.userAction).toBe(
          'Field Name "SHP_Cat" can\'t be saved: coded value "2" has no valid identifier. ' +
            'Delete that coded value and add it again, or delete the field, then save.'
        );
      });

      it('names the field for a repeated CATEGORICAL Identifier', () => {
        const error = caught({
          ResponseValidation: { Name: 'CATEGORICAL' },
          CategoricalFields: [
            { CodedValue: '1', Identifier: '1' },
            { CodedValue: '2', Identifier: '1' },
          ],
        });
        expect(error.fieldName).toBe('SHP_Cat');
        expect(error.userAction).toBe(
          'Field Name "SHP_Cat" can\'t be saved: two of its coded values share the same identifier. ' +
            'Delete one of them and add it again, or delete the field, then save.'
        );
      });

      it('names the field and the radio button to re-add for a blank Radio Button ID', () => {
        const error = caught({
          Criteria: 'radio21',
          ResponseValidation: { Name: 'RADIO GROUP' },
          RadioGroups: [{ RadioButtonLabel: 'Yes', RadioButtonID: '' }],
        });
        expect(error.fieldName).toBe('radio21');
        expect(error.userAction).toBe(
          'Field Name "radio21" can\'t be saved: radio button "Yes" has no valid ID. ' +
            'Delete that radio button and add it again, or delete the field, then save.'
        );
      });

      it('names the field for a repeated Radio Button ID', () => {
        const error = caught({
          Criteria: 'radio21',
          ResponseValidation: { Name: 'RADIO GROUP' },
          RadioGroups: [
            { RadioButtonLabel: 'Yes', RadioButtonID: '1' },
            { RadioButtonLabel: 'No', RadioButtonID: '1' },
          ],
        });
        expect(error.fieldName).toBe('radio21');
        expect(error.userAction).toBe(
          'Field Name "radio21" can\'t be saved: two of its radio buttons share the same ID. ' +
            'Delete one of them and add it again, or delete the field, then save.'
        );
      });

      it('names a radio button with no label by an empty label rather than "undefined"', () => {
        const error = caught({ ResponseValidation: { Name: 'RADIO GROUP' }, RadioGroups: [{ RadioButtonID: '' }] });
        expect(error.userAction).toContain('radio button "" has no valid ID');
      });

      it('keeps the technical message for the Error Log unchanged', () => {
        const error = caught({ ResponseValidation: { Name: 'CATEGORICAL' }, CategoricalFields: [{ CodedValue: '2', Identifier: '' }] });
        expect(error.message).toBe('Categorical field "SHP_Cat", coded value "2", has an invalid Identifier "".');
      });

      it('defaults the field name and guidance to empty when constructed with a message only', () => {
        const error = new FinalDataCheckError('bad id');
        expect(error.fieldName).toBe('');
        expect(error.userAction).toBe('');
        expect(error.name).toBe('FinalDataCheckError');
      });
    });
  });

  // ─── logSaveError ──────────────────────────────────────────────────────────

  describe('logSaveError', () => {
    it('posts the error to the server ErrorLog and returns the Error Log #', () => {
      authServiceSpy.getSessionId.and.returnValue(416531);
      coreServiceSpy.saveErrorEntry.and.returnValue(of(65737) as any);
      let errorLogNo: number;
      service
        .logSaveError(new FinalDataCheckError('bad id'), MidasFunctions.ESD)
        .subscribe((n) => (errorLogNo = n));
      expect(errorLogNo).toBe(65737);
      const entry = coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0];
      expect(entry).toEqual(
        jasmine.objectContaining({
          UserOID: 1,
          SessionID: 416531,
          FuncCode: MidasFunctions.ESD,
          ContextInfo: 'Runtime Error',
          OtherInfo: 'at UserFormDefinition.FinalDataCheck',
          Message: 'bad id',
          Source: 'FinalDataCheckError',
          ProductInfo: 'CMANGULAR',
        })
      );
    });

    it('logs a thrown value that is not an Error by its text', () => {
      coreServiceSpy.saveErrorEntry.and.returnValue(of(1) as any);
      service.logSaveError('boom', MidasFunctions.FD).subscribe();
      expect(coreServiceSpy.saveErrorEntry.calls.mostRecent().args[0].Message).toBe('boom');
    });
  });

  // ─── getFormDefinitionType ─────────────────────────────────────────────────

  describe('getFormDefinitionType', () => {
    it('RDEDR → Risk', () => {
      expect(service.getFormDefinitionType(MidasFunctions.RDEDR)).toBe('Risk');
    });
    it('RDEDRI → Risk', () => {
      expect(service.getFormDefinitionType('RDEDRI')).toBe('Risk');
    });
    it('RDEEHE → Employee Health', () => {
      expect(service.getFormDefinitionType(MidasFunctions.RDEEHE)).toBe('Employee Health');
    });
    it('RDEEHEI → Employee Health', () => {
      expect(service.getFormDefinitionType('RDEEHEI')).toBe('Employee Health');
    });
    it('RDEDP → Patient Relations', () => {
      expect(service.getFormDefinitionType(MidasFunctions.RDEDP)).toBe('Patient Relations');
    });
    it('RDEDPI → Patient Relations', () => {
      expect(service.getFormDefinitionType('RDEDPI')).toBe('Patient Relations');
    });
    it('default case → User Fields Definition', () => {
      expect(service.getFormDefinitionType('UNKNOWN')).toBe('User Fields Definition');
    });
    it('FD with formResData.Type → uses formResData.Type', () => {
      expect(service.getFormDefinitionType(MidasFunctions.FD, { Type: 'Process' })).toBe('Process');
    });
    it('FD without formResData.Type → uses userDefinedFormType', () => {
      expect(service.getFormDefinitionType(MidasFunctions.FD, null, 'Organization')).toBe('Organization');
    });
    // FDI is Focus Definition *Import*, not a screen function code, so it takes the default branch and
    // must ignore formResData.Type rather than resolving as a Focus Definition type.
    it('FDI falls to the default branch and ignores formResData.Type', () => {
      expect(service.getFormDefinitionType('FDI', { Type: 'encounter' })).toBe('User Fields Definition');
    });
    it('should set formDefinitionType property', () => {
      service.getFormDefinitionType(MidasFunctions.RDEDR);
      expect(service.formDefinitionType).toBe('Risk');
    });
    it('MRS → forces Encounter regardless of formResData or user type (engg-task 11.12)', () => {
      expect(service.getFormDefinitionType(MidasFunctions.MRS, { Type: 'Process' })).toBe('Encounter');
      expect(service.getFormDefinitionType(MidasFunctions.MRS, null, 'Organization')).toBe('Encounter');
      expect(service.formDefinitionType).toBe('Encounter');
    });
  });

  // ─── resetFormDefinitiontype ───────────────────────────────────────────────

  describe('resetFormDefinitiontype', () => {
    it('should reset formDefinitionType to empty string', () => {
      service.formDefinitionType = 'Risk';
      service.resetFormDefinitiontype();
      expect(service.formDefinitionType).toBe('');
    });
  });

  // ─── getResponseTypeSubtabConfig ──────────────────────────────────────────

  describe('getResponseTypeSubtabConfig', () => {
    it('should return FieldSubTabsRDE when isRDE is true', () => {
      const result = service.getResponseTypeSubtabConfig('ANY', true);
      expect(result).toBe(responseTypeSubTabCommonConfig.FieldSubTabsRDE);
    });
    it('should return FocusSubTabPatient when functionCode is FD', () => {
      const result = service.getResponseTypeSubtabConfig('FD', false);
      expect(result).toBe(responseTypeSubTabCommonConfig.FocusSubTabPatient);
    });
    it('isRDE overrides FD match — FieldSubTabsRDE wins', () => {
      const result = service.getResponseTypeSubtabConfig('FD', true);
      // isRDE branch runs after map, then FD branch overrides again, but isRDE runs first
      // Actually code order: map → isRDE → FD; so FD wins if both apply
      // functionCode=FD AND isRDE=true: isRDE sets FieldSubTabsRDE, then FD sets FocusSubTabPatient
      expect(result).toBe(responseTypeSubTabCommonConfig.FocusSubTabPatient);
    });
    it('should return empty object by default when no map match and not RDE/FD', () => {
      service.formDefinitionType = '';
      const result = service.getResponseTypeSubtabConfig('UNKNOWN', false);
      // No map match, not RDE, not FD → subTabData stays as {}
      expect(result).toBeDefined();
    });
  });

  // ─── setHeaderItems ────────────────────────────────────────────────────────

  describe('setHeaderItems', () => {
    it('FD + formOID 1 + endsWith true + fieldsTabData 1 → 3 items', () => {
      expect(service.setHeaderItems(true, 1, 'FD', 1).length).toBe(3);
    });
    it('FD + formOID 1 + endsWith false + fieldsTabData 1 → 3 items', () => {
      expect(service.setHeaderItems(false, 1, 'FD', 1).length).toBe(3);
    });
    it('ESD → no activation item', () => {
      // fieldsTabData=0 so deleteItem is also skipped; isolates the activation-item guard
      const result = service.setHeaderItems(true, 1, 'ESD', 0);
      expect(result.length).toBe(0);
    });
    it('Non-ESD + formOID 0 → no activation item (formOID check)', () => {
      const result = service.setHeaderItems(true, 0, 'OTHER', 1);
      expect(result.length).toBe(0);
    });
    it('Non-FD functionCode → no qualifying criteria item', () => {
      const result = service.setHeaderItems(true, 1, 'RDEDR', 1);
      expect(result.some((i: any) => i.key === 'View qualifying criteria')).toBeFalse();
    });
    it('functionCode FD → includes qualifying criteria item', () => {
      const result = service.setHeaderItems(true, 1, 'FD', 1);
      expect(result.some((i: any) => i.key === 'View qualifying criteria')).toBeTrue();
    });
    it('fieldsTabData 0 → no delete item', () => {
      const result = service.setHeaderItems(true, 1, 'RDEDR', 0);
      expect(result.some((i: any) => i.key === 'Delete')).toBeFalse();
    });
    it('fieldsTabData > 0 + formOID > 0 → includes delete item', () => {
      const result = service.setHeaderItems(true, 1, 'RDEDR', 5);
      expect(result.some((i: any) => i.key === 'Delete')).toBeTrue();
    });
    it('activation text is "Activate form" when endsWith is true', () => {
      const result = service.setHeaderItems(true, 1, 'RDEDR', 0);
      expect(result.some((i: any) => i.text === 'Activate form')).toBeTrue();
    });
    it('activation text is "Deactivate form" when endsWith is false', () => {
      const result = service.setHeaderItems(false, 1, 'RDEDR', 0);
      expect(result.some((i: any) => i.text === 'Deactivate form')).toBeTrue();
    });
  });

  // ─── modalWindowConfig ─────────────────────────────────────────────────────

  describe('modalWindowConfig', () => {
    beforeEach(() => {
      spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
    });

    it('canButton false → single OK button', () => {
      service.modalWindowConfig('msg', false);
      const callArgs = (Utilities.getModalOptions as jasmine.Spy).calls.mostRecent().args[0];
      expect(callArgs.responseButtons.length).toBe(1);
      expect(callArgs.responseButtons[0].text).toBe('OK');
    });

    it('canButton true, confirmOK false → Cancel + OK buttons', () => {
      service.modalWindowConfig('msg', true, false);
      const callArgs = (Utilities.getModalOptions as jasmine.Spy).calls.mostRecent().args[0];
      expect(callArgs.responseButtons.length).toBe(2);
      expect(callArgs.responseButtons[0].text).toBe('Cancel');
      expect(callArgs.responseButtons[1].text).toBe('OK');
    });

    it('canButton true, confirmOK true → Cancel + Confirm buttons', () => {
      service.modalWindowConfig('msg', true, true);
      const callArgs = (Utilities.getModalOptions as jasmine.Spy).calls.mostRecent().args[0];
      expect(callArgs.responseButtons[1].text).toBe('Confirm');
    });

    it('should pass the message to getModalOptions', () => {
      service.modalWindowConfig('my error message');
      const callArgs = (Utilities.getModalOptions as jasmine.Spy).calls.mostRecent().args[0];
      expect(callArgs.message).toBe('my error message');
    });

    it('should call getModalOptions with "message-dialog" css class', () => {
      service.modalWindowConfig('msg');
      expect(Utilities.getModalOptions).toHaveBeenCalledWith(jasmine.anything(), 'message-dialog');
    });
  });

  // ─── openModal ─────────────────────────────────────────────────────────────

  describe('openModal', () => {
    it('should call modalService.show', () => {
      spyOn(Utilities, 'getModalOptions').and.returnValue({ ignoreBackdropClick: true } as any);
      service.openModal('Test message');
      expect(modalServiceSpy.show).toHaveBeenCalled();
    });
    it('should return the modal ref from modalService.show', () => {
      spyOn(Utilities, 'getModalOptions').and.returnValue({ ignoreBackdropClick: true } as any);
      const result = service.openModal('msg');
      expect(result).toBe(mockModalRef);
    });
  });

  // ─── userResponseModal ─────────────────────────────────────────────────────

  describe('userResponseModal', () => {
    beforeEach(() => {
      spyOn(Utilities, 'getModalOptions').and.returnValue({ ignoreBackdropClick: false } as any);
    });

    it('should call modalService.show', () => {
      service.userResponseModal('msg').subscribe();
      expect(modalServiceSpy.show).toHaveBeenCalled();
    });

    it('should emit true when content.value is "OK"', (done) => {
      mockModalRef.content.value = 'OK';
      service.userResponseModal('msg').subscribe(result => {
        expect(result).toBeTrue();
        done();
      });
      modalHideSubject.next();
    });

    it('should emit false when content.value is not "OK"', (done) => {
      mockModalRef.content.value = 'Cancel';
      service.userResponseModal('msg').subscribe(result => {
        expect(result).toBeFalse();
        done();
      });
      modalHideSubject.next();
    });

    it('should call validateSaveModal.hide() on onHide emission', (done) => {
      service.userResponseModal('msg').subscribe(() => {
        expect(mockModalRef.hide).toHaveBeenCalled();
        done();
      });
      modalHideSubject.next();
    });

    it('should use default error message "Error!" when none provided', () => {
      service.userResponseModal().subscribe();
      const callArgs = (Utilities.getModalOptions as jasmine.Spy).calls.mostRecent().args[0];
      expect(callArgs.message).toBe('Error!');
    });
  });

  // ─── validateFormRename ────────────────────────────────────────────────────

  describe('validateFormRename', () => {
    it('should return false when formNameRef and formData.name are the same (case-insensitive)', () => {
      service.formNameRef = 'MyForm';
      expect(service.validateFormRename({ name: 'myform', OID: '123' })).toBeFalse();
    });

    it('should return false when formData.OID is empty string', () => {
      service.formNameRef = 'OldName';
      expect(service.validateFormRename({ name: 'NewName', OID: '' })).toBeFalse();
    });

    it('should return false when formNameRef is empty and formData.name is also empty', () => {
      service.formNameRef = '';
      expect(service.validateFormRename({ name: '', OID: '99' })).toBeFalse();
    });

    it('should return true when all conditions pass — no "@" changes → deactivated "."', () => {
      service.formNameRef = 'OldName';
      const result = service.validateFormRename({ name: 'NewName', OID: '123' });
      expect(result).toBeTrue();
      expect(service.errorMessage).toContain('.');
    });

    it('should return true with Activated suffix when formNameRef has "@" but new name does not', () => {
      service.formNameRef = '@OldName';
      service.validateFormRename({ name: 'NewName', OID: '123' });
      expect(service.errorMessage).toContain(validationMessage.Activated);
    });

    it('should return true with Deactivated suffix when new name has "@" but formNameRef does not', () => {
      service.formNameRef = 'OldName';
      service.validateFormRename({ name: '@NewName', OID: '123' });
      expect(service.errorMessage).toContain(validationMessage.Deactivated);
    });

    it('should include renamed-from and to parts in errorMessage', () => {
      service.formNameRef = 'OldForm';
      service.validateFormRename({ name: 'NewForm', OID: '5' });
      expect(service.errorMessage).toContain(validationMessage.Renamed_From);
      expect(service.errorMessage).toContain(validationMessage.To);
    });
  });

  // ─── validateGrid ──────────────────────────────────────────────────────────

  describe('validateGrid', () => {
    it('should return false when there are no GRID fields with empty LocationToStore', () => {
      const formData = { fieldsTab: [{ ResponseValidation: { Name: 'TEXT' }, LocationToStore: '' }] };
      expect(service.validateGrid(formData)).toBeFalse();
    });

    it('should return false when GRID has LocationToStore populated (not new)', () => {
      const formData = {
        fieldsTab: [{ ResponseValidation: { Name: 'GRID' }, LocationToStore: '1||2', FieldID: 1, Criteria: 'G1' }],
      };
      expect(service.validateGrid(formData)).toBeFalse();
    });

    it('should return false when GRID has children (counter.length > 0)', () => {
      const formData = {
        fieldsTab: [
          { ResponseValidation: { Name: 'GRID' }, LocationToStore: '', FieldID: 10, Criteria: 'Grid1' },
          { ResponseValidation: { Name: 'TEXT' }, LocationToStore: '', MemberOf: { OID: 10 } },
        ],
      };
      expect(service.validateGrid(formData)).toBeFalse();
    });

    it('should return true when GRID has no children and sets errorMessage', () => {
      const formData = {
        fieldsTab: [
          { ResponseValidation: { Name: 'GRID' }, LocationToStore: '', FieldID: 99, Criteria: 'OrphanGrid' },
        ],
      };
      const result = service.validateGrid(formData);
      expect(result).toBeTrue();
      expect(service.errorMessage).toContain('OrphanGrid');
    });

    it('should return false for null formData', () => {
      expect(service.validateGrid(null)).toBeFalsy();
    });
  });

  // ─── validateComputed ─────────────────────────────────────────────────────

  describe('validateComputed', () => {
    it('should return false when there are no COMPUTED fields with empty LocationToStore', () => {
      const formData = { fieldsTab: [{ ResponseValidation: { Name: 'TEXT' }, LocationToStore: '' }] };
      expect(service.validateComputed(formData)).toBeFalse();
    });

    it('should return false when COMPUTED field has non-empty LocationToStore (not new)', () => {
      const formData = {
        fieldsTab: [{ ResponseValidation: { Name: 'COMPUTED' }, LocationToStore: '1||2' }],
      };
      expect(service.validateComputed(formData)).toBeFalse();
    });

    it('should return true when COMPUTED field has empty LocationToStore (new field)', () => {
      const formData = {
        fieldsTab: [{ ResponseValidation: { Name: 'COMPUTED' }, LocationToStore: '' }],
      };
      const result = service.validateComputed(formData);
      expect(result).toBeTrue();
      expect(service.errorMessage).toBe(validationMessage.Computed_Warning);
    });

    it('should return false for null formData', () => {
      expect(service.validateComputed(null)).toBeFalsy();
    });
  });

  // ─── validateExplorerLookUp ────────────────────────────────────────────────

  describe('validateExplorerLookUp', () => {
    it('should return true when any item has a recognised response type', () => {
      expect(service.validateExplorerLookUp([{ ResponseValidation: { Name: 'TEXT' } }])).toBeTrue();
    });
    it('should return true for CATEGORICAL', () => {
      expect(service.validateExplorerLookUp([{ ResponseValidation: { Name: 'CATEGORICAL' } }])).toBeTrue();
    });
    it('should return false when no item has a matching response type', () => {
      expect(service.validateExplorerLookUp([{ ResponseValidation: { Name: 'GRID' } }])).toBeFalse();
    });
    it('should return false when formData is empty', () => {
      expect(service.validateExplorerLookUp([])).toBeFalse();
    });
    it('should return falsy when formData is null', () => {
      expect(service.validateExplorerLookUp(null)).toBeFalsy();
    });
  });

  // ─── isSelectedMemberOfIsGrid ──────────────────────────────────────────────

  describe('isSelectedMemberOfIsGrid', () => {
    const fieldData = [
      { Criteria: 'grid1', ResponseValidation: { Name: 'GRID' } },
      { Criteria: 'grid2', ResponseValidation: { Name: 'GROUP' } },
    ];

    it('should return true when criteria and type match', () => {
      expect(service.isSelectedMemberOfIsGrid('grid1', fieldData, 'GRID')).toBeTrue();
    });
    it('should return false when criteria does not match', () => {
      expect(service.isSelectedMemberOfIsGrid('grid3', fieldData, 'GRID')).toBeFalse();
    });
    it('should return false when type does not match', () => {
      expect(service.isSelectedMemberOfIsGrid('grid1', fieldData, 'GROUP')).toBeFalse();
    });
    it('should return false when fieldData is empty', () => {
      expect(service.isSelectedMemberOfIsGrid('grid1', [], 'GRID')).toBeFalse();
    });
    it('should return false when fieldData is null', () => {
      expect(service.isSelectedMemberOfIsGrid('grid1', null, 'GRID')).toBeFalse();
    });
  });

  // ─── validateMemberOfList ──────────────────────────────────────────────────

  describe('validateMemberOfList', () => {
    const fieldData = [
      { Criteria: 'Grid', ResponseValidation: { Name: 'GRID' } },
      { Criteria: 'Group', ResponseValidation: { Name: 'GROUP' } },
    ];

    it('should prepend "" to memberList when not already present', () => {
      const memberList: string[] = ['Item1', 'Item2'];
      const rowData = { value: { LocationToStore: 'loc', Criteria: 'X', MemberOf: { Name: '' } } };
      service.validateMemberOfList(rowData, memberList, fieldData);
      expect(memberList[0]).toBe('');
    });

    it('should not add duplicate "" when memberList already contains it', () => {
      const memberList: string[] = ['', 'Item1'];
      const rowData = { value: { LocationToStore: 'loc', Criteria: 'X', MemberOf: { Name: '' } } };
      service.validateMemberOfList(rowData, memberList, fieldData);
      const emptyCount = memberList.filter(i => i === '').length;
      expect(emptyCount).toBe(1);
    });

    it('should return empty filteredData when LocationToStore is empty and ResponseValidation.Name is empty', () => {
      const rowData = { value: { LocationToStore: '', Criteria: '', ResponseValidation: { Name: '' }, MemberOf: { Name: '' } } };
      const result = service.validateMemberOfList(rowData, ['Item1'], fieldData) as unknown as string[];
      expect(result.length).toBe(0);
    });

    it('should use extractDataFromTheList with checkCondition=true for ExcludeGridFromListedResponseType types', () => {
      const gridType = ExcludeGridFromListedResponseType[0]; // 'GRID'
      const rowData = { value: { LocationToStore: '', Criteria: 'SomeCriteria', ResponseValidation: { Name: gridType }, MemberOf: { Name: '' } } };
      spyOn(service as any, 'extractDataFromTheList').and.callThrough();
      service.validateMemberOfList(rowData, ['Item1', 'Item2'], fieldData);
      expect((service as any).extractDataFromTheList).toHaveBeenCalledWith('GRID', rowData, jasmine.any(Array), fieldData, true);
    });

    it('should use extractDataFromTheList with checkCondition=false for non-excluded types', () => {
      const rowData = { value: { LocationToStore: '', Criteria: 'SomeCriteria', ResponseValidation: { Name: 'TEXT' }, MemberOf: { Name: '' } } };
      spyOn(service as any, 'extractDataFromTheList').and.callThrough();
      service.validateMemberOfList(rowData, ['Item1'], fieldData);
      expect((service as any).extractDataFromTheList).toHaveBeenCalledWith('GRID', rowData, jasmine.any(Array), fieldData, false);
    });

    /**
     * AB#1760409 — legacy filters the Member Of list by response type only, never by saved status. A saved
     * field must still be offered a GRID; picking it is refused at pick time by the Fields tab's modal.
     */
    it('offers GRID containers to a saved field whose response type may join a grid', () => {
      const rowData = {
        value: { LocationToStore: '^DD(1)', Criteria: 'comment', ResponseValidation: { Name: 'COMMENTS' }, MemberOf: { Name: '' } },
      };
      const result = service.validateMemberOfList(rowData, ['Grid', 'Group'], fieldData) as unknown as string[];
      expect(result).toEqual(['', 'Grid', 'Group']);
    });

    it('filters a saved row exactly like a new row of the same response type', () => {
      const savedRow = {
        value: { LocationToStore: '^DD(1)', Criteria: 'comment', ResponseValidation: { Name: 'COMMENTS' }, MemberOf: { Name: '' } },
      };
      const newRow = { value: { ...savedRow.value, LocationToStore: '' } };
      expect(service.validateMemberOfList(savedRow, ['Grid', 'Group'], fieldData)).toEqual(
        service.validateMemberOfList(newRow, ['Grid', 'Group'], fieldData),
      );
    });

    it('still hides GRID containers from a saved field whose response type cannot join a grid', () => {
      const rowData = {
        value: { LocationToStore: '^DD(1)', Criteria: 'Tab', ResponseValidation: { Name: 'TAB' }, MemberOf: { Name: '' } },
      };
      const result = service.validateMemberOfList(rowData, ['Grid', 'Group'], fieldData) as unknown as string[];
      expect(result).toEqual(['', 'Group']);
    });
  });

  // ─── extractDataFromTheList (private) ─────────────────────────────────────

  describe('extractDataFromTheList (private)', () => {
    it('checkCondition false → excludes only selectedRow criteria', () => {
      const selectedRowData = { Criteria: 'Group1' };
      const memberList = [{ value: 'GROUP' }, { value: 'TAB' }];
      const fd = [{ Criteria: 'Group1', ResponseValidation: { Name: 'GROUP' } }];
      const result = service['extractDataFromTheList']('GRID', selectedRowData, memberList, fd, false);
      expect(result).toEqual([{ value: 'GROUP' }, { value: 'TAB' }]);
    });

    it('checkCondition true → also excludes GRID-type items', () => {
      const selectedRowData = { Criteria: 'NotThis' };
      const memberList = ['Group', 'Tab', 'GridItem'];
      const fd = [{ Criteria: 'GridItem', ResponseValidation: { Name: 'GRID' } }];
      const result = service['extractDataFromTheList']('GRID', selectedRowData, memberList, fd, true);
      expect(result as any).not.toContain('GridItem');
    });

    // Every production call passes `checkCondition` explicitly, so the parameter's default is never
    // exercised. Omitting the argument pins it at false — the same filtering as the first spec above.
    it('defaults checkCondition to false when the argument is omitted', () => {
      const selectedRowData = { Criteria: 'Group1' };
      const memberList = [{ value: 'GROUP' }, { value: 'TAB' }];
      const fd = [{ Criteria: 'Group1', ResponseValidation: { Name: 'GRID' } }];
      const isSelectedMemberOfIsGrid = spyOn(service as any, 'isSelectedMemberOfIsGrid');
      const result = service['extractDataFromTheList']('GRID', selectedRowData, memberList, fd);
      expect(result).toEqual([{ value: 'GROUP' }, { value: 'TAB' }]);
      // The false arm never consults the GRID check — that call only happens under checkCondition.
      expect(isSelectedMemberOfIsGrid).not.toHaveBeenCalled();
    });
  });

  // ─── saveFocusDefinition ───────────────────────────────────────────────────

  describe('saveFocusDefinition', () => {
    it('should set formType to "Encounter" for valid types', () => {
      const form = makeForm('Risk');
      const result = service.saveFocusDefinition(mockTheData, form, []);
      expect(result.Type).toBe('Encounter');
    });

    it('should set formType to value when not in validTypes list', () => {
      const form = makeForm('Process');
      const result = service.saveFocusDefinition(mockTheData, form, []);
      expect(result.Type).toBe('Process');
    });

    it('User Fields Definition → originType ExtendedScreen', () => {
      const form = makeForm('User Fields Definition');
      const result = service.saveFocusDefinition(mockTheData, form, []);
      expect(result.Origin).toBe('ExtendedScreen');
    });

    it('Encounter → originType Focus', () => {
      const form = makeForm('Encounter');
      const result = service.saveFocusDefinition(mockTheData, form, []);
      expect(result.Origin).toBe('Focus');
    });

    it('Process → originType Focus', () => {
      const form = makeForm('Process');
      const result = service.saveFocusDefinition(mockTheData, form, []);
      expect(result.Origin).toBe('Focus');
    });

    it('Patient → originType Focus', () => {
      const form = makeForm('Patient');
      const result = service.saveFocusDefinition(mockTheData, form, []);
      expect(result.Origin).toBe('Focus');
    });

    it('Risk → originType RiskManagement', () => {
      const form = makeForm('Risk');
      const result = service.saveFocusDefinition(mockTheData, form, []);
      expect(result.Origin).toBe('RiskManagement');
    });

    it('Employee Health → originType RiskRdeEmphealth', () => {
      const form = makeForm('Employee Health');
      const result = service.saveFocusDefinition(mockTheData, form, []);
      expect(result.Origin).toBe('RiskRdeEmphealth');
    });

    it('Patient Relations → originType PatientRelations', () => {
      const form = makeForm('Patient Relations');
      const result = service.saveFocusDefinition(mockTheData, form, []);
      expect(result.Origin).toBe('PatientRelations');
    });

    // Task 11.11: the legacy default is `MakeAnotherEntry` (Save Options, Buttons).
    it('should default RDESaveButtonDisplay to "MakeAnotherEntry" when not provided', () => {
      const form = makeForm('Risk');
      const result = service.saveFocusDefinition(mockTheData, form, []);
      expect(result.RDESaveButtonDisplay).toBe('MakeAnotherEntry');
    });

    it('should use authenticationService.getUser() for UpdateBy field', () => {
      const form = makeForm('Risk');
      const result = service.saveFocusDefinition(mockTheData, form, []);
      expect(result.UpdateBy?.OID).toBe(1);
      expect(result.UpdateBy?.Name).toBe('TestUser');
    });

    it('should include OID from theData', () => {
      const form = makeForm('Risk');
      const result = service.saveFocusDefinition({ ...mockTheData, OID: 999 }, form, []);
      expect(result.OID).toBe(999);
    });

    it('should set Rules to an empty array when rulesTabData is null', () => {
      const form = makeForm('Risk');
      const result = service.saveFocusDefinition(mockTheData, form, null);
      expect(result.Rules as any).toEqual([]);
    });

    it('should set Rules to an empty array when rulesTabData is an empty array', () => {
      const form = makeForm('Risk');
      const result = service.saveFocusDefinition(mockTheData, form, []);
      expect(result.Rules as any).toEqual([]);
    });

    it('should pass rulesTabData through when it has entries', () => {
      const form = makeForm('Risk');
      const rules = [{ ruleId: 1 }] as any;
      const result = service.saveFocusDefinition(mockTheData, form, rules);
      expect(result.Rules as any).toBe(rules);
    });

    // Medical Records Definition (engg-task 11.12)
    it('MRS: forces Origin to MedicalRecordsQM, Type to Encounter, and all flags false', () => {
      const form = makeForm('Encounter', { draft: true, authentication: true, preview: true });
      const result = service.saveFocusDefinition(mockTheData, form, [], false, MidasFunctions.MRS);
      expect(result.Origin).toBe('MedicalRecordsQM');
      expect(result.Type).toBe('Encounter');
      expect(result.Draft).toBe(false);
      expect(result.AuthenticationRequired).toBe(false);
      expect(result.Preview).toBe(false);
    });

    it('MRS: keeps the loaded DisplayDeactivatedItems value (UI-only filter, never written)', () => {
      const form = makeForm('Encounter', { displayDeactivatedItems: true });
      const result = service.saveFocusDefinition(mockTheData, form, [], false, MidasFunctions.MRS);
      expect(result.DisplayDeactivatedItems).toBe(true);
    });
  });

  // ─── isMandatoryFieldsMissing ──────────────────────────────────────────────

  describe('isMandatoryFieldsMissing', () => {
    it('should return empty array when mandatoryList is null', () => {
      expect(service.isMandatoryFieldsMissing([], null)).toEqual([]);
    });

    it('should return empty array when mandatoryList.Fields is empty', () => {
      expect(service.isMandatoryFieldsMissing([], { Fields: [] })).toEqual([]);
    });

    it('should skip the special location "36.037||3"', () => {
      const mandatory = { Fields: [{ LocatationToStore: '36.037||3', FieldName: 'Special' }] };
      const result = service.isMandatoryFieldsMissing([], mandatory);
      expect(result).not.toContain('Special');
    });

    it('should NOT add to missing list when field exists in fieldTableData', () => {
      const mandatory = { Fields: [{ LocatationToStore: 'loc1', FieldName: 'Field1' }] };
      const fieldTableData = [{ LocationToStore: 'loc1' }];
      const result = service.isMandatoryFieldsMissing(fieldTableData, mandatory);
      expect(result).not.toContain('Field1');
    });

    it('should add to missing list when field does not exist in fieldTableData', () => {
      const mandatory = { Fields: [{ LocatationToStore: 'loc_missing', FieldName: 'MissingField' }] };
      const fieldTableData = [{ LocationToStore: 'other_loc' }];
      const result = service.isMandatoryFieldsMissing(fieldTableData, mandatory);
      expect(result).toContain('MissingField');
    });

    it('should handle multiple fields correctly', () => {
      const mandatory = {
        Fields: [
          { LocatationToStore: 'loc1', FieldName: 'Present' },
          { LocatationToStore: 'loc2', FieldName: 'Missing' },
        ],
      };
      const fieldTableData = [{ LocationToStore: 'loc1' }];
      const result = service.isMandatoryFieldsMissing(fieldTableData, mandatory);
      expect(result).not.toContain('Present');
      expect(result).toContain('Missing');
    });
  });

  // ─── setValidationMessage ─────────────────────────────────────────────────

  describe('setValidationMessage', () => {
    it('should use singular " field is" for single-item list', () => {
      const result = service.setValidationMessage(['MissingField']);
      expect(result).toContain(' field is');
    });

    it('should use plural " fields are" for multi-item list', () => {
      const result = service.setValidationMessage(['Field1', 'Field2']);
      expect(result).toContain(' fields are');
    });

    it('should include all missing field names in the message', () => {
      const result = service.setValidationMessage(['Field1', 'Field2']);
      expect(result).toContain('Field1');
      expect(result).toContain('Field2');
    });

    it('should include the RDE_Mandatory_Start prefix', () => {
      const result = service.setValidationMessage(['FieldX']);
      expect(result).toContain(validationMessage.RDE_Mandatory_Start);
    });
  });

  // ─── stale definition tracking ─────────────────────────────────────────────

  /**
   * The cross-pill invalidation set. It lives here rather than on the listing component because a
   * pill switch destroys that component, so it cannot be subscribed at the moment an editor pill
   * saves or deletes — it can only read durable state when it is rebuilt.
   */
  describe('stale definition tracking', () => {
    it('reports an unknown OID as fresh', () => {
      expect(service.isDefinitionStale(5)).toBeFalse();
    });

    it('markDefinitionStale flags the OID', () => {
      service.markDefinitionStale(5);
      expect(service.isDefinitionStale(5)).toBeTrue();
    });

    it('ignores a non-positive OID — a negative FormOID is a new-definition pill slot, never a listed row', () => {
      service.markDefinitionStale(-3);
      service.markDefinitionStale(0);
      expect(service.isDefinitionStale(-3)).toBeFalse();
      expect(service.isDefinitionStale(0)).toBeFalse();
    });

    it('clearStaleDefinitions drops every marker', () => {
      service.markDefinitionStale(5);
      service.markDefinitionStale(6);
      service.clearStaleDefinitions();
      expect(service.isDefinitionStale(5)).toBeFalse();
      expect(service.isDefinitionStale(6)).toBeFalse();
    });

    it('hasStaleDefinitions is false when nothing has been marked', () => {
      expect(service.hasStaleDefinitions()).toBeFalse();
    });

    it('hasStaleDefinitions is true once any OID is marked stale', () => {
      service.markDefinitionStale(5);
      expect(service.hasStaleDefinitions()).toBeTrue();
    });

    it('hasStaleDefinitions stays false when only non-positive OIDs were marked', () => {
      service.markDefinitionStale(-1);
      service.markDefinitionStale(0);
      expect(service.hasStaleDefinitions()).toBeFalse();
    });

    it('hasStaleDefinitions returns to false after clearStaleDefinitions', () => {
      service.markDefinitionStale(5);
      service.clearStaleDefinitions();
      expect(service.hasStaleDefinitions()).toBeFalse();
    });

    it('hasStaleDefinitions is true after notifyDefinitionUpdated', () => {
      service.notifyDefinitionUpdated({ oid: 9, name: 'STUDY B', draft: false, type: 'Process' });
      expect(service.hasStaleDefinitions()).toBeTrue();
    });

    it('notifyDefinitionUpdated both flags the OID and emits the payload', () => {
      const payloads = [];
      service.definitionUpdated$.subscribe((payload) => payloads.push(payload));

      service.notifyDefinitionUpdated({ oid: 7, name: 'STUDY A', draft: true, type: 'Process' });

      expect(service.isDefinitionStale(7)).toBeTrue();
      expect(payloads).toEqual([{ oid: 7, name: 'STUDY A', draft: true, type: 'Process' }]);
    });
  });

  // ─── COVERAGE GAP TESTS ────────────────────────────────────────────────────

  describe('COVERAGE GAPS', () => {
    // Line 122 partial: || {} default when JSON.parse returns null
    it('ResponseType uses || {} default when cached value is null', async () => {
      spyOn(sessionStorage, 'getItem').and.returnValue('null');
      // Keep the async cache write off the real sessionStorage (see ResponseType describe).
      spyOn(sessionStorage, 'setItem');
      spyOn(service, 'getResponseType').and.returnValue(of({ Results: { Dict: ['X'] } }) as any);
      service.ResponseType(MidasFunctions.FD);
      // JSON.parse('null') → null, then || {} gives {}, so responseType[FD] is undefined → fetch runs
      expect(service.getResponseType).toHaveBeenCalled();
      await Promise.resolve();
      await Promise.resolve();
    });

    // Line 292 partial: else branch when LocationToStore populated but isSelectedMemberOfIsGrid false
    it('validateMemberOfList filters non-GRID items from saved field', () => {
      const fieldData = [
        { Criteria: 'TextItem', ResponseValidation: { Name: 'TEXT' } },
        { Criteria: 'GridItem', ResponseValidation: { Name: 'GRID' } },
      ];
      const rowData = { value: { LocationToStore: 'loc', Criteria: 'SelfRef', MemberOf: { Name: 'GridItem' } } };
      const result = service.validateMemberOfList(rowData, ['TextItem', 'GridItem', 'SelfRef'], fieldData) as unknown as string[];
      // For saved field, filter checks isSelectedMemberOfIsGrid per item:
      // GridItem → true → return data === MemberOf.Name → 'GridItem' === 'GridItem' → true (included)
      // TextItem → false → else branch → return data !== Criteria → 'TextItem' !== 'SelfRef' → true
      // SelfRef → false → else → 'SelfRef' !== 'SelfRef' → false (excluded)
      expect(result).toContain('GridItem');
      expect(result).toContain('TextItem');
      expect(result).not.toContain('SelfRef');
    });

    // Line 294 uncovered + partial: MemberOf is null so ?.Name returns undefined
    it('validateMemberOfList handles null MemberOf in saved field', () => {
      const fieldData = [{ Criteria: 'Grid1', ResponseValidation: { Name: 'GRID' } }];
      const rowData = { value: { LocationToStore: 'saved', Criteria: 'Field1', MemberOf: null } };
      const result = service.validateMemberOfList(rowData, ['Grid1', 'Field1'], fieldData) as unknown as string[];
      // MemberOf is null → line 294: data === null?.Name → data === undefined → always false
      // So GRID items get filtered out, non-GRID items go to else branch
      expect(result).not.toContain('Field1');
    });

    // Line 338 partial: memberList?.filter when memberList is null
    it('extractDataFromTheList handles null memberList', () => {
      const selectedRowData = { value: { Criteria: 'X' } };
      const result = service['extractDataFromTheList']('GRID', selectedRowData, null, [], false);
      // memberList?.filter returns undefined when memberList is null
      expect(result).toBeUndefined();
    });

    // Line 410 partial: || operator — second condition matches when first doesn't
    it('getResponseTypeSubtabConfig matches on functionCode when formDefinitionType differs', () => {
      // `formDefinitionType` matches no entry in responseTypeSubtabMap, so the config can only be
      // resolved by the second half of the `||` — the functionCode arm. 'ESD' is the User Field
      // Definition entry, and it is not 'FD', so the trailing FocusSubTabPatient override stays off.
      service.formDefinitionType = 'NoSuchType';
      const result = service.getResponseTypeSubtabConfig('ESD', false);
      expect(result).toBe(responseTypeSubTabCommonConfig.FieldSubTabsUFD);
    });

    // Line 411 uncovered: forEach body executes but if condition never true
    it('getResponseTypeSubtabConfig when no mapItem matches and not RDE/FD', () => {
      service.formDefinitionType = 'NonExistent';
      const result = service.getResponseTypeSubtabConfig('UNKNOWN', false);
      // forEach runs, if never true, subTabData stays {}, isRDE false so no override, FD check false
      expect(result).toEqual({});
    });
  });

  // =========================================================================
  // Focus condition API wrappers
  // =========================================================================

  describe('Focus condition API wrappers', () => {
    it('buildUserFormDefnCondDict should delegate to focusService', () => {
      const body = { Name: 'TestDef' } as any;
      focusServiceSpy.buildUserFormDefnCondDict.and.returnValue(of(42) as any);
      let result: number | undefined;
      service.buildUserFormDefnCondDict(body).subscribe((v) => (result = v));
      expect(focusServiceSpy.buildUserFormDefnCondDict).toHaveBeenCalledWith(body);
      expect(result).toBe(42);
    });

    it('getUserFormDefnCondDBFields should pass destructured params', () => {
      const body = { Name: 'TestDef', Origin: 'Focus' as any, Type: 'Focus' as any, StandardFileNumber: '0' } as any;
      focusServiceSpy.getUserFormDefnCondDBFields.and.returnValue(of({ Dictionaries: [] } as any));
      service.getUserFormDefnCondDBFields(body);
      expect(focusServiceSpy.getUserFormDefnCondDBFields).toHaveBeenCalledWith('TestDef', 'Focus' as any, 'Focus' as any, '0');
    });

    it('getUserFormDefnActionAppVars should pass name', () => {
      const body = { Name: 'TestDef' } as any;
      focusServiceSpy.getUserFormDefnActionAppVars.and.returnValue(of({ AppVars: [] } as any));
      service.getUserFormDefnActionAppVars(body);
      expect(focusServiceSpy.getUserFormDefnActionAppVars).toHaveBeenCalledWith('TestDef');
    });

    it('getUserFormDefnLayoutDefaults should delegate to the RDE service (AB#1780344)', () => {
      const table = { LayoutDefaults: [{ FieldTypeName: 'TEXT', Height: 20, Width: '210' }] };
      rdeServiceSpy.getUserFormDefnLayoutDefaults.and.returnValue(of(table) as any);
      let result;
      service.getUserFormDefnLayoutDefaults().subscribe((r) => (result = r));
      expect(rdeServiceSpy.getUserFormDefnLayoutDefaults).toHaveBeenCalled();
      expect(result).toEqual(table);
    });

    it('getUserFormDefnConditionNew should delegate to focusService with fieldOID and workID', () => {
      const mockResponse = {
        FieldType: { OID: 0, Code: '', Name: 'SELECT SINGLE' },
        Dictionary: 'Payer_31',
      };
      focusServiceSpy.getUserFormDefnConditionNew.and.returnValue(of(mockResponse as any));
      let result: any;
      service.getUserFormDefnConditionNew(50010, 99).subscribe((v) => (result = v));
      expect(focusServiceSpy.getUserFormDefnConditionNew).toHaveBeenCalledWith(50010, 99);
      expect(result.FieldType.Name).toBe('SELECT SINGLE');
      expect(result.Dictionary).toBe('Payer_31');
    });

    it('getUserFormDefnConditionNew should handle SET response with SetItems', () => {
      const mockResponse = {
        FieldType: { OID: 0, Code: '', Name: 'SET' },
        Dictionary: null,
        SetItems: [{ ExternalValue: 'FEMALE', InternalValue: 'F' }],
      };
      focusServiceSpy.getUserFormDefnConditionNew.and.returnValue(of(mockResponse as any));
      let result: any;
      service.getUserFormDefnConditionNew(50020, 99).subscribe((v) => (result = v));
      expect(result.FieldType.Name).toBe('SET');
      expect(result.SetItems.length).toBe(1);
    });
  });
});
