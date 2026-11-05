import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, of } from 'rxjs';
import {
  Configuration,
  DictFilter,
  Dictionary,
  UserDefinitionService as UserDefinitionApiService,
} from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { UserDefinitionLookup } from 'src/cm-model/user-definition';
import { UserDefinitionService } from './user-definition.service';

describe('UserDefinitionService', () => {
  let service: UserDefinitionService;
  let api: jasmine.SpyObj<UserDefinitionApiService>;
  let dictionaryService: jasmine.SpyObj<DictionaryService>;
  let authenticationService: jasmine.SpyObj<AuthenticationService>;
  let httpMock: HttpTestingController;

  const emit = (body: unknown) => of(body) as Observable<never>;

  beforeEach(() => {
    api = jasmine.createSpyObj<UserDefinitionApiService>('UserDefinitionApiService', [
      'getUserDefinition',
      'saveUserDefinition',
      'deactivateUserDefinition',
      'releaseUserDefinitionLock',
      'checkUserDefinitionNameExists',
      'getUserDefinitionSecurities',
      'getUserDefinitionTreeDefinitions',
      'getUserDefinitionHasPasswordSecurityOnly',
      'getUserDefinitionReminderNoteCount',
      'getUserDefinitionLookup',
    ]);
    dictionaryService = jasmine.createSpyObj<DictionaryService>('DictionaryService', ['getDictionary', 'getBatch']);
    authenticationService = jasmine.createSpyObj<AuthenticationService>('AuthenticationService', ['getUser']);
    authenticationService.getUser.and.returnValue(undefined);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        UserDefinitionService,
        { provide: UserDefinitionApiService, useValue: api },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: AuthenticationService, useValue: authenticationService },
        { provide: Configuration, useValue: { basePath: 'https://api.test' } },
      ],
    });

    service = TestBed.inject(UserDefinitionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getUser', () => {
    // every member defaults when the response is empty
    it('should default every field when the response is empty', () => {
      api.getUserDefinition.and.returnValue(emit({}));
      let result: any;
      service.getUser(0).subscribe((r) => (result = r));

      expect(api.getUserDefinition).toHaveBeenCalledWith(0);
      expect(result.Active).toBeFalse();
      expect(result.Name).toBe('');
      expect(result.Password).toBe('');
      expect(result.Employee).toEqual({ OID: 0, Name: '', Code: '' });
      expect(result.EntryFacilities).toEqual([]);
      expect(result.Context).toBe('U');
      expect(result.SystemSecurity).toEqual([]);
      expect(result.WorklistAdditionalFunctions).toEqual([]);
    });

    // Context 'Role' maps to the app model's 'R'
    it('should map wire Context "Role" to "R"', () => {
      api.getUserDefinition.and.returnValue(emit({ Context: 'Role' }));
      let result: any;
      service.getUser(5).subscribe((r) => (result = r));
      expect(result.Context).toBe('R');
    });

    // any other Context value (including absent) maps to 'U'
    it('should map any other Context value to "U"', () => {
      api.getUserDefinition.and.returnValue(emit({ Context: 'User' }));
      let result: any;
      service.getUser(5).subscribe((r) => (result = r));
      expect(result.Context).toBe('U');
    });

    // the password always scrubs to '' even if the (already server-scrubbed) response carries a value
    it('should always scrub Password regardless of the response', () => {
      api.getUserDefinition.and.returnValue(emit({ Password: 'leaked' }));
      let result: any;
      service.getUser(5).subscribe((r) => (result = r));
      expect(result.Password).toBe('');
    });

    // a populated response maps booleans, term refs and child collections through
    it('should map a populated response', () => {
      api.getUserDefinition.and.returnValue(
        emit({
          Active: true,
          Employee: { OID: 10, Name: 'Jane', Code: 'JD' },
          EntryFacilities: [{ EntryFacilities: { OID: 1, Name: 'Facility A', Code: 'FA' } }],
          Roles: [{ Role: { OID: 2, Name: 'Admin', Code: 'ADM' } }],
          Dashboards: [{ Dashboard: { OID: 3, Name: 'Dash' } }],
        })
      );
      let result: any;
      service.getUser(5).subscribe((r) => (result = r));

      expect(result.Active).toBeTrue();
      expect(result.Employee).toEqual({ OID: 10, Name: 'Jane', Code: 'JD' });
      expect(result.EntryFacilities).toEqual([{ EntryFacilities: { OID: 1, Name: 'Facility A', Code: 'FA' } }]);
      expect(result.Roles).toEqual([{ Role: { OID: 2, Name: 'Admin', Code: 'ADM' } }]);
      expect(result.Dashboards).toEqual([{ Dashboard: { OID: 3, Name: 'Dash', Code: '' } }]);
    });
  });

  describe('saveUser', () => {
    // coerces every boolean flag and passes the User payload through
    it('should coerce flags to real booleans and pass the user through', () => {
      api.saveUserDefinition.and.returnValue(emit({}));
      service
        .saveUser({ User: { OID: 1 } as any, NewPassword: 'x', IsDeactivating: true, ConfirmedNoSecurities: true, ConfirmedBlankAccess: false })
        .subscribe();

      expect(api.saveUserDefinition).toHaveBeenCalledWith({
        User: { OID: 1 },
        NewPassword: 'x',
        IsDeactivating: true,
        ConfirmedNoSecurities: true,
        ConfirmedBlankAccess: false,
      });
    });

    // a missing/undefined request does not throw and defaults every flag to false
    it('should default every flag to false when the request is undefined', () => {
      api.saveUserDefinition.and.returnValue(emit({}));
      service.saveUser(undefined as any).subscribe();

      expect(api.saveUserDefinition).toHaveBeenCalledWith({
        User: undefined,
        NewPassword: undefined,
        IsDeactivating: false,
        ConfirmedNoSecurities: false,
        ConfirmedBlankAccess: false,
      });
    });

    // normalizeSaveResult defaults every field on an empty response
    it('should default every save-result field on an empty response', () => {
      api.saveUserDefinition.and.returnValue(emit({}));
      let result: any;
      service.saveUser({ User: {} } as any).subscribe((r) => (result = r));
      expect(result).toEqual({
        DuplicateEUMEmailUserName: '',
        DuplicateSSOLoginUserName: '',
        PasswordRuleMessage: '',
        RequiresBlankAccessConfirmation: false,
        RequiresNoSecuritiesConfirmation: false,
        Saved: false,
        UserOID: 0,
      });
    });

    // the EUM duplicate refusal rides the save result alongside the SSO one
    it('should carry the duplicate EUM Email user name through', () => {
      api.saveUserDefinition.and.returnValue(emit({ Saved: false, DuplicateEUMEmailUserName: 'allien,kumar' }));
      let result: any;
      service.saveUser({ User: {} } as any).subscribe((r) => (result = r));
      expect(result.Saved).toBeFalse();
      expect(result.DuplicateEUMEmailUserName).toBe('allien,kumar');
    });

    // Saved: true passes through
    it('should report Saved true when the server reports success', () => {
      api.saveUserDefinition.and.returnValue(emit({ Saved: true, UserOID: 7 }));
      let result: any;
      service.saveUser({ User: {} } as any).subscribe((r) => (result = r));
      expect(result.Saved).toBeTrue();
      expect(result.UserOID).toBe(7);
    });
  });

  describe('deactivateUser', () => {
    // coerces DeleteReminderNotes and passes the user through
    it('should coerce DeleteReminderNotes to a real boolean', () => {
      api.deactivateUserDefinition.and.returnValue(emit({}));
      service.deactivateUser({ User: { OID: 1 } as any, DeleteReminderNotes: true }).subscribe();
      expect(api.deactivateUserDefinition).toHaveBeenCalledWith({ User: { OID: 1 }, DeleteReminderNotes: true });
    });

    // undefined request defaults to false without throwing
    it('should default DeleteReminderNotes to false when the request is undefined', () => {
      api.deactivateUserDefinition.and.returnValue(emit({}));
      service.deactivateUser(undefined as any).subscribe();
      expect(api.deactivateUserDefinition).toHaveBeenCalledWith({ User: undefined, DeleteReminderNotes: false });
    });
  });

  describe('releaseLock', () => {
    // maps a true response to boolean true
    it('should map a true response to true', () => {
      api.releaseUserDefinitionLock.and.returnValue(emit(true));
      let result: boolean | undefined;
      service.releaseLock(42).subscribe((r) => (result = r));
      expect(api.releaseUserDefinitionLock).toHaveBeenCalledWith(42);
      expect(result).toBeTrue();
    });

    // any non-true response maps to false
    it('should map a falsy response to false', () => {
      api.releaseUserDefinitionLock.and.returnValue(emit(false));
      let result: boolean | undefined;
      service.releaseLock(42).subscribe((r) => (result = r));
      expect(result).toBeFalse();
    });
  });

  describe('checkUserIdExists', () => {
    // sends the expected query params, defaulting excludeOID/context
    it('should send userId, excludeOID and the default "U" context', () => {
      service.checkUserIdExists('JDOE').subscribe();
      const req = httpMock.expectOne(
        (r) => r.url === 'https://api.test/api/UserDefinition/check-userid'
      );
      expect(req.request.params.get('userId')).toBe('JDOE');
      expect(req.request.params.get('excludeOID')).toBe('0');
      expect(req.request.params.get('context')).toBe('U');
      req.flush({ exists: true, oid: 1 });
    });

    // an explicit context and excludeOID override the defaults
    it('should send an explicit excludeOID and Role context', () => {
      service.checkUserIdExists('RADMIN', 9, 'R').subscribe();
      const req = httpMock.expectOne(
        (r) => r.url === 'https://api.test/api/UserDefinition/check-userid'
      );
      expect(req.request.params.get('excludeOID')).toBe('9');
      expect(req.request.params.get('context')).toBe('R');
      req.flush({ exists: false, oid: 0 });
    });

    // maps exists: true to true
    it('should map exists: true to true', () => {
      let result: boolean | undefined;
      service.checkUserIdExists('JDOE').subscribe((r) => (result = r));
      httpMock.expectOne((r) => r.url.endsWith('/check-userid')).flush({ exists: true, oid: 1 });
      expect(result).toBeTrue();
    });

    // a missing/false exists value maps to false
    it('should map a missing exists value to false', () => {
      let result: boolean | undefined;
      service.checkUserIdExists('JDOE').subscribe((r) => (result = r));
      httpMock.expectOne((r) => r.url.endsWith('/check-userid')).flush({});
      expect(result).toBeFalse();
    });
  });

  describe('checkEUMEmailDuplicate', () => {
    const URL = 'https://api.test/api/UserDefinition/check-eum-email';

    // sends the address and defaults excludeOID to 0 (ValEUMEmail's new-user UsrLFN)
    it('should send eumEmail and default excludeOID to 0', () => {
      service.checkEUMEmailDuplicate('cgouda@symplr.com').subscribe();
      const req = httpMock.expectOne((r) => r.url === URL);
      expect(req.request.params.get('eumEmail')).toBe('cgouda@symplr.com');
      expect(req.request.params.get('excludeOID')).toBe('0');
      req.flush({ duplicateUserName: '' });
    });

    // an explicit excludeOID rides along, so editing a record never flags its own address
    it('should send an explicit excludeOID', () => {
      service.checkEUMEmailDuplicate('cgouda@symplr.com', 42).subscribe();
      const req = httpMock.expectOne((r) => r.url === URL);
      expect(req.request.params.get('excludeOID')).toBe('42');
      req.flush({ duplicateUserName: '' });
    });

    // the colliding user's name comes through intact — a non-empty answer is the "duplicate" signal
    it('should return the duplicate user name', () => {
      let result: string | undefined;
      service.checkEUMEmailDuplicate('cgouda@symplr.com').subscribe((r) => (result = r));
      httpMock.expectOne((r) => r.url === URL).flush({ duplicateUserName: 'allien,kumar' });
      expect(result).toBe('allien,kumar');
    });

    // whitespace-only and absent answers are both "no duplicate"
    it('should normalize an empty or missing answer to an empty string', () => {
      let result: string | undefined;
      service.checkEUMEmailDuplicate('cgouda@symplr.com').subscribe((r) => (result = r));
      httpMock.expectOne((r) => r.url === URL).flush({ duplicateUserName: '   ' });
      expect(result).toBe('');

      let missing: string | undefined;
      service.checkEUMEmailDuplicate('cgouda@symplr.com').subscribe((r) => (missing = r));
      httpMock.expectOne((r) => r.url === URL).flush({});
      expect(missing).toBe('');
    });

    // ValEUMEmail's own argument guards share the user-name slot; they must not read as a duplicate
    it('should map ValEUMEmail guard answers to "" rather than treat them as a user name', () => {
      ['EUM Email is Null', 'Invalid User LFN', 'INVALID USER LFN'].forEach((guard) => {
        let result: string | undefined;
        service.checkEUMEmailDuplicate('cgouda@symplr.com').subscribe((r) => (result = r));
        httpMock.expectOne((r) => r.url === URL).flush({ duplicateUserName: guard });
        expect(result).toBe('');
      });
    });
  });

  describe('checkNameExists', () => {
    // defaults excludeOID to 0
    it('should call the API with a default excludeOID of 0', () => {
      api.checkUserDefinitionNameExists.and.returnValue(emit(true));
      service.checkNameExists('Jane Doe').subscribe();
      expect(api.checkUserDefinitionNameExists).toHaveBeenCalledWith('Jane Doe', 0);
    });

    // maps true/false through
    it('should map the response to a strict boolean', () => {
      api.checkUserDefinitionNameExists.and.returnValue(emit('not-a-boolean'));
      let result: boolean | undefined;
      service.checkNameExists('Jane Doe', 5).subscribe((r) => (result = r));
      expect(api.checkUserDefinitionNameExists).toHaveBeenCalledWith('Jane Doe', 5);
      expect(result).toBeFalse();
    });
  });

  describe('getSecurities', () => {
    // defaults to an empty array when SystemSecurities is absent
    it('should default to an empty array when SystemSecurities is absent', () => {
      api.getUserDefinitionSecurities.and.returnValue(emit({}));
      let result: any;
      service.getSecurities().subscribe((r) => (result = r));
      expect(result.SystemSecurities).toEqual([]);
    });

    // maps each security's fields, defaulting missing sub-fields
    it('should map each security, defaulting missing Security fields', () => {
      api.getUserDefinitionSecurities.and.returnValue(
        emit({ SystemSecurities: [{ SecurityCode: 'SM', SubLevelSecurity: '0' }] })
      );
      let result: any;
      service.getSecurities().subscribe((r) => (result = r));
      expect(result.SystemSecurities).toEqual([
        { IndependentNode: '', Security: { Code: '', Name: '', OID: 0 }, SecurityCode: 'SM', SubLevelSecurity: '0' },
      ]);
    });
  });

  describe('getTreeDefinitions', () => {
    // defaults to an empty array when TreeNodeDefinition is absent
    it('should default to an empty array when TreeNodeDefinition is absent', () => {
      api.getUserDefinitionTreeDefinitions.and.returnValue(emit({}));
      let result: any;
      service.getTreeDefinitions().subscribe((r) => (result = r));
      expect(result.TreeNodeDefinition).toEqual([]);
    });

    // maps each definition, defaulting its nested UserSecurity.Security
    it('should map each definition, defaulting the nested UserSecurity.Security', () => {
      api.getUserDefinitionTreeDefinitions.and.returnValue(
        emit({ TreeNodeDefinition: [{ ChildOID: 20, ChildName: 'Registration', ParentOID: 10 }] })
      );
      let result: any;
      service.getTreeDefinitions().subscribe((r) => (result = r));
      expect(result.TreeNodeDefinition[0]).toEqual({
        ActionContradictsLabel: '',
        ChildName: 'Registration',
        ChildOID: 20,
        IndependentNode: '',
        Order: 0,
        ParentName: '',
        ParentOID: 10,
        TreeBranchOIDs: [],
        UserSecurity: { IndependentNode: '', Security: { OID: 0, Name: '', Code: '' }, SecurityCode: '', SubLevelSecurity: '' },
      });
    });
  });

  describe('hasPasswordSecurityOnly', () => {
    // strict boolean coercion, both directions
    it('should map true to true', () => {
      api.getUserDefinitionHasPasswordSecurityOnly.and.returnValue(emit(true));
      let result: boolean | undefined;
      service.hasPasswordSecurityOnly().subscribe((r) => (result = r));
      expect(result).toBeTrue();
    });

    it('should map anything else to false', () => {
      api.getUserDefinitionHasPasswordSecurityOnly.and.returnValue(emit(undefined));
      let result: boolean | undefined;
      service.hasPasswordSecurityOnly().subscribe((r) => (result = r));
      expect(result).toBeFalse();
    });
  });

  describe('getReminderNoteCount', () => {
    // pure pass-through
    it('should pass the count straight through', () => {
      api.getUserDefinitionReminderNoteCount.and.returnValue(emit(3));
      let result: number | undefined;
      service.getReminderNoteCount(5).subscribe((r) => (result = r));
      expect(api.getUserDefinitionReminderNoteCount).toHaveBeenCalledWith(5);
      expect(result).toBe(3);
    });
  });

  describe('getLookup', () => {
    // resolves the display name from a "Description" header
    it('should resolve Name from a Description header', () => {
      api.getUserDefinitionLookup.and.returnValue(
        emit({ ColumnHeaders: ['OID', 'Code', 'Description'], Results: { Dict: [{ OID: '1', Code: 'FA', Description: 'Facility A' }] } })
      );
      let result: any;
      service.getLookup(UserDefinitionLookup.Dashboards, 'term').subscribe((r) => (result = r));
      expect(api.getUserDefinitionLookup).toHaveBeenCalledWith(UserDefinitionLookup.Dashboards as any, 'term');
      expect(result).toEqual([{ Code: 'FA', Name: 'Facility A', OID: 1 }]);
    });

    // falls back to the first header when there is no Description column
    it('should fall back to the first header when there is no Description column', () => {
      api.getUserDefinitionLookup.and.returnValue(
        emit({ ColumnHeaders: ['Name'], Results: { Dict: [{ OID: '2', Name: 'Jane Doe' }] } })
      );
      let result: any;
      service.getLookup(UserDefinitionLookup.Dashboards).subscribe((r) => (result = r));
      expect(result).toEqual([{ Code: '', Name: 'Jane Doe', OID: 2 }]);
    });

    // DisplayValue, when present, takes priority over the resolved name header
    it('should prefer DisplayValue over the resolved name header', () => {
      api.getUserDefinitionLookup.and.returnValue(
        emit({ ColumnHeaders: ['OID', 'Description'], Results: { Dict: [{ OID: '3', Description: 'Raw', DisplayValue: 'Pretty' }] } })
      );
      let result: any;
      service.getLookup(UserDefinitionLookup.Dashboards).subscribe((r) => (result = r));
      expect(result).toEqual([{ Code: '', Name: 'Pretty', OID: 3 }]);
    });

    // rows with a non-positive OID are filtered out
    it('should filter out rows whose OID is not positive', () => {
      api.getUserDefinitionLookup.and.returnValue(
        emit({ ColumnHeaders: ['OID', 'Description'], Results: { Dict: [{ OID: '0', Description: 'Zero' }, { OID: '5', Description: 'Five' }] } })
      );
      let result: any;
      service.getLookup(UserDefinitionLookup.Dashboards).subscribe((r) => (result = r));
      expect(result).toEqual([{ Code: '', Name: 'Five', OID: 5 }]);
    });

    // a completely empty response defaults to no rows
    it('should default to an empty array when the response is empty', () => {
      api.getUserDefinitionLookup.and.returnValue(emit({}));
      let result: any;
      service.getLookup(UserDefinitionLookup.Dashboards).subscribe((r) => (result = r));
      expect(result).toEqual([]);
    });
  });

  describe('searchUsers / searchRoles (via searchUserDefn)', () => {
    function captureRequest() {
      let captured: any;
      dictionaryService.getDictionary.and.callFake((_dict, params) => {
        captured = params;
        return emit({});
      });
      return () => captured;
    }

    // searchUsers uses the User-scoped filter
    it('should search with the UserDefnCheckProduct filter', () => {
      const getCaptured = captureRequest();
      service.searchUsers().subscribe();
      expect(dictionaryService.getDictionary).toHaveBeenCalledWith(Dictionary.UserDefn2006, jasmine.any(Object), true);
      expect(getCaptured().Filter).toBe(DictFilter.UserDefnCheckProduct);
    });

    // searchRoles uses the Role-scoped filter
    it('should search with the UserDefnRole filter', () => {
      const getCaptured = captureRequest();
      service.searchRoles().subscribe();
      expect(getCaptured().Filter).toBe(DictFilter.UserDefnRole);
    });

    // an empty search sends legacy's "?" sentinel with no SearchColumn
    it('should send "?" and an empty SearchColumn for an empty search term', () => {
      const getCaptured = captureRequest();
      service.searchUsers('').subscribe();
      expect(getCaptured().Input).toBe('?');
      expect(getCaptured().SearchColumn).toBe('');
    });

    // a real search term sends the "[" contains-prefix and SearchColumn: "Both"
    it('should send the "[" contains-prefix and SearchColumn "Both" for a real search term', () => {
      const getCaptured = captureRequest();
      service.searchUsers('  jane  ').subscribe();
      expect(getCaptured().Input).toBe('[jane');
      expect(getCaptured().SearchColumn).toBe('Both');
    });

    // sortField maps to the right DataSet column index
    it('should map sortField Name/Code to the right SortColumn index', () => {
      const getCaptured = captureRequest();
      service.searchUsers('', 'Code').subscribe();
      expect(getCaptured().SortColumn).toBe(1);
      service.searchUsers('', 'Name').subscribe();
      expect(getCaptured().SortColumn).toBe(2);
    });

    // sortOrder maps to Ascending/Descending
    it('should map sortOrder 1/-1 to Ascending/Descending', () => {
      const getCaptured = captureRequest();
      service.searchUsers('', 'Name', 1).subscribe();
      expect(getCaptured().SortColumnDirection).toBe('Ascending');
      service.searchUsers('', 'Name', -1).subscribe();
      expect(getCaptured().SortColumnDirection).toBe('Descending');
    });

    // UserOID comes from the signed-in user, defaulting to 0 when absent
    it('should default UserOID to 0 when there is no signed-in user', () => {
      const getCaptured = captureRequest();
      authenticationService.getUser.and.returnValue(undefined);
      service.searchUsers().subscribe();
      expect(getCaptured().UserOID).toBe(0);
    });

    it('should read UserOID from the signed-in user when present', () => {
      const getCaptured = captureRequest();
      authenticationService.getUser.and.returnValue({ OID: 42 } as any);
      service.searchUsers().subscribe();
      expect(getCaptured().UserOID).toBe(42);
    });

    // an explicit pageSize overrides both LEGACY_MAX_TO_RETURN and LEGACY_PAGE_SIZE
    it('should use the legacy defaults when no pageSize is given, and the override when given', () => {
      const getCaptured = captureRequest();
      service.searchUsers().subscribe();
      expect(getCaptured().MaxToReturn).toBe(10000);
      expect(getCaptured().PageSize).toBe(500);

      service.searchUsers('', 'Name', 1, 25).subscribe();
      expect(getCaptured().MaxToReturn).toBe(25);
      expect(getCaptured().PageSize).toBe(25);
    });

    // the paged result shape defaults every paging field
    it('should default every paging field on an empty response', () => {
      dictionaryService.getDictionary.and.returnValue(emit({}));
      let result: any;
      service.searchUsers().subscribe((r) => (result = r));
      expect(result.paging).toEqual({ TotalCases: 0, TotalBatches: 0, BatchNumber: 1, WorkID: 0, SelectedBatch: 1 });
    });
  });

  describe('pageUserDefnList', () => {
    // delegates to DictionaryService.getBatch with the same direction/workID/page
    it('should delegate to getBatch and map the paged result', () => {
      dictionaryService.getBatch.and.returnValue(
        emit({ NumResults: 12, PageCount: 2, CurrentPage: 2, WorkID: 99, ColumnHeaders: [], Results: { Dict: [] } })
      );
      let result: any;
      service.pageUserDefnList('next', 99, 2).subscribe((r) => (result = r));
      expect(dictionaryService.getBatch).toHaveBeenCalledWith('next', 99, 2);
      expect(result.paging).toEqual({ TotalCases: 12, TotalBatches: 2, BatchNumber: 2, WorkID: 99, SelectedBatch: 2 });
    });
  });
});
