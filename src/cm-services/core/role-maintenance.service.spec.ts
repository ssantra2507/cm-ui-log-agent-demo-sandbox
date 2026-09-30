import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { RoleMaintenanceService } from './role-maintenance.service';
import { EnvironmentService } from './environment.service';
import {
  RoleMaintenanceGetResponse,
  RoleMaintenanceResetRequest,
  RoleMaintenanceResetResponse,
} from 'src/cm-model/role-maintenance';

describe('RoleMaintenanceService', () => {
  let service: RoleMaintenanceService;
  let httpMock: HttpTestingController;
  let mockEnvironmentService: jasmine.SpyObj<EnvironmentService>;

  const mockApiUrl = 'https://test-api.example.com';

  beforeEach(() => {
    mockEnvironmentService = jasmine.createSpyObj('EnvironmentService', [], {
      Config: { ApiUrl: mockApiUrl },
    });

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        RoleMaintenanceService,
        { provide: EnvironmentService, useValue: mockEnvironmentService },
      ],
    });

    service = TestBed.inject(RoleMaintenanceService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getRoles', () => {
    it('should fetch all roles with lock status', () => {
      const mockResponse: RoleMaintenanceGetResponse = {
        Roles: [
          { RoleID: 'ADMN', RoleName: 'Administrator', LastReset: null },
          { RoleID: 'NURS', RoleName: 'Nursing Staff', LastReset: '2026-09-20T10:30:00Z' },
        ],
        TotalCount: 2,
        LockID: 12345,
        LockMessage: '',
      };

      service.getRoles().subscribe((response) => {
        expect(response).toEqual(mockResponse);
        expect(response.Roles.length).toBe(2);
        expect(response.LockID).toBe(12345);
        expect(response.LockMessage).toBe('');
      });

      const req = httpMock.expectOne(
        (r) =>
          r.url === `${mockApiUrl}/api/RoleMaintenance/roles` &&
          r.params.get('curPage') === '1' &&
          r.params.get('pageSize') === '10'
      );
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should return response with non-empty LockMessage when blocked', () => {
      const mockResponse: RoleMaintenanceGetResponse = {
        Roles: [],
        TotalCount: 0,
        LockID: 0,
        LockMessage: 'User Definition is currently open. Close it to access Role Maintenance.',
      };

      service.getRoles().subscribe((response) => {
        expect(response.LockMessage).toBeTruthy();
        expect(response.LockMessage).toContain('User Definition');
      });

      const req = httpMock.expectOne(
        (r) =>
          r.url === `${mockApiUrl}/api/RoleMaintenance/roles` &&
          r.params.get('curPage') === '1' &&
          r.params.get('pageSize') === '10'
      );
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should handle empty roles array', () => {
      const mockResponse: RoleMaintenanceGetResponse = {
        Roles: [],
        TotalCount: 0,
        LockID: 12345,
        LockMessage: '',
      };

      service.getRoles().subscribe((response) => {
        expect(response.Roles).toEqual([]);
        expect(response.Roles.length).toBe(0);
      });

      const req = httpMock.expectOne(
        (r) =>
          r.url === `${mockApiUrl}/api/RoleMaintenance/roles` &&
          r.params.get('curPage') === '1' &&
          r.params.get('pageSize') === '10'
      );
      req.flush(mockResponse);
    });

    it('should handle roles with various LastReset timestamps', () => {
      const mockResponse: RoleMaintenanceGetResponse = {
        Roles: [
          { RoleID: 'ADMN', RoleName: 'Administrator', LastReset: null },
          { RoleID: 'NURS', RoleName: 'Nursing', LastReset: '2026-09-20T10:30:00Z' },
          { RoleID: 'PHYS', RoleName: 'Physician', LastReset: '2026-08-15T14:20:00Z' },
        ],
        TotalCount: 3,
        LockID: 12345,
        LockMessage: '',
      };

      service.getRoles().subscribe((response) => {
        expect(response.Roles[0].LastReset).toBeNull();
        expect(response.Roles[1].LastReset).toBe('2026-09-20T10:30:00Z');
        expect(response.Roles[2].LastReset).toBe('2026-08-15T14:20:00Z');
      });

      const req = httpMock.expectOne(
        (r) =>
          r.url === `${mockApiUrl}/api/RoleMaintenance/roles` &&
          r.params.get('curPage') === '1' &&
          r.params.get('pageSize') === '10'
      );
      req.flush(mockResponse);
    });

    it('should warn when ApiUrl is empty and still make request', () => {
      spyOn(console, 'warn');
      Object.defineProperty(mockEnvironmentService, 'Config', {
        get: () => ({ ApiUrl: '' }),
        configurable: true,
      });

      service.getRoles().subscribe();

      expect(console.warn).toHaveBeenCalledWith(
        '[RoleMaintenanceService] ApiUrl is not configured in EnvironmentService.Config'
      );
      const req = httpMock.expectOne(
        (r) =>
          r.url === '/api/RoleMaintenance/roles' &&
          r.params.get('curPage') === '1' &&
          r.params.get('pageSize') === '10'
      );
      expect(req.request.method).toBe('GET');
      req.flush({ Roles: [], TotalCount: 0, LockID: 0, LockMessage: '' });
    });

    it('should warn when Config is null and still make request', () => {
      spyOn(console, 'warn');
      Object.defineProperty(mockEnvironmentService, 'Config', {
        get: () => null,
        configurable: true,
      });

      service.getRoles().subscribe();

      expect(console.warn).toHaveBeenCalledWith(
        '[RoleMaintenanceService] ApiUrl is not configured in EnvironmentService.Config'
      );
      const req = httpMock.expectOne(
        (r) =>
          r.url === '/api/RoleMaintenance/roles' &&
          r.params.get('curPage') === '1' &&
          r.params.get('pageSize') === '10'
      );
      expect(req.request.method).toBe('GET');
      req.flush({ Roles: [], TotalCount: 0, LockID: 0, LockMessage: '' });
    });

    it('should fetch roles with custom curPage and pageSize', () => {
      const mockResponse: RoleMaintenanceGetResponse = {
        Roles: [
          { RoleID: 'PHYS', RoleName: 'Physician', LastReset: '2026-08-15T14:20:00Z' },
        ],
        TotalCount: 51,
        LockID: 12345,
        LockMessage: '',
      };

      service.getRoles(2, 25).subscribe((response) => {
        expect(response).toEqual(mockResponse);
        expect(response.TotalCount).toBe(51);
      });

      const req = httpMock.expectOne(
        (r) =>
          r.url === `${mockApiUrl}/api/RoleMaintenance/roles` &&
          r.params.get('curPage') === '2' &&
          r.params.get('pageSize') === '25'
      );
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should fetch roles with custom pageSize only', () => {
      const mockResponse: RoleMaintenanceGetResponse = {
        Roles: [
          { RoleID: 'ADMN', RoleName: 'Administrator', LastReset: null },
          { RoleID: 'NURS', RoleName: 'Nursing Staff', LastReset: '2026-09-20T10:30:00Z' },
        ],
        TotalCount: 2,
        LockID: 12345,
        LockMessage: '',
      };

      service.getRoles(1, 50).subscribe((response) => {
        expect(response.Roles.length).toBe(2);
      });

      const req = httpMock.expectOne(
        (r) =>
          r.url === `${mockApiUrl}/api/RoleMaintenance/roles` &&
          r.params.get('curPage') === '1' &&
          r.params.get('pageSize') === '50'
      );
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('resetRoleSecurity', () => {
    it('should reset security for multiple roles', () => {
      const roleIDs = ['ADMN', 'NURS', 'PHYS'];
      const mockResponse: RoleMaintenanceResetResponse = {
        AffectedRoleCount: 3,
        AffectedUserCount: 25,
        ResetTimestamp: '2026-09-24T15:45:00Z',
        LockID: 12346,
      };

      service.resetRoleSecurity(roleIDs).subscribe((response) => {
        expect(response).toEqual(mockResponse);
        expect(response.AffectedRoleCount).toBe(3);
        expect(response.AffectedUserCount).toBe(25);
        expect(response.ResetTimestamp).toBe('2026-09-24T15:45:00Z');
      });

      const req = httpMock.expectOne(`${mockApiUrl}/api/RoleMaintenance/reset`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ RoleIDs: roleIDs } as RoleMaintenanceResetRequest);
      req.flush(mockResponse);
    });

    it('should reset security for a single role', () => {
      const roleIDs = ['PHYS'];
      const mockResponse: RoleMaintenanceResetResponse = {
        AffectedRoleCount: 1,
        AffectedUserCount: 8,
        ResetTimestamp: '2026-09-24T16:00:00Z',
        LockID: 12346,
      };

      service.resetRoleSecurity(roleIDs).subscribe((response) => {
        expect(response.AffectedRoleCount).toBe(1);
        expect(response.AffectedUserCount).toBe(8);
      });

      const req = httpMock.expectOne(`${mockApiUrl}/api/RoleMaintenance/reset`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ RoleIDs: ['PHYS'] } as RoleMaintenanceResetRequest);
      req.flush(mockResponse);
    });

    it('should handle empty roleIDs array', () => {
      const roleIDs: string[] = [];
      const mockResponse: RoleMaintenanceResetResponse = {
        AffectedRoleCount: 0,
        AffectedUserCount: 0,
        ResetTimestamp: '2026-09-24T16:10:00Z',
        LockID: 12346,
      };

      service.resetRoleSecurity(roleIDs).subscribe((response) => {
        expect(response.AffectedRoleCount).toBe(0);
        expect(response.AffectedUserCount).toBe(0);
      });

      const req = httpMock.expectOne(`${mockApiUrl}/api/RoleMaintenance/reset`);
      expect(req.request.body).toEqual({ RoleIDs: [] } as RoleMaintenanceResetRequest);
      req.flush(mockResponse);
    });

    it('should handle large number of roles', () => {
      const roleIDs = Array.from({ length: 50 }, (_, i) => `ROLE${i + 1}`);
      const mockResponse: RoleMaintenanceResetResponse = {
        AffectedRoleCount: 50,
        AffectedUserCount: 500,
        ResetTimestamp: '2026-09-24T16:20:00Z',
        LockID: 12346,
      };

      service.resetRoleSecurity(roleIDs).subscribe((response) => {
        expect(response.AffectedRoleCount).toBe(50);
        expect(response.AffectedUserCount).toBe(500);
      });

      const req = httpMock.expectOne(`${mockApiUrl}/api/RoleMaintenance/reset`);
      expect(req.request.body.RoleIDs.length).toBe(50);
      req.flush(mockResponse);
    });

    it('should handle error response from server', () => {
      const roleIDs = ['ADMN', 'NURS'];
      const errorMessage = 'Failed to reset security';

      service.resetRoleSecurity(roleIDs).subscribe(
        () => fail('should have failed with error'),
        (error) => {
          expect(error.status).toBe(500);
          expect(error.error).toBe(errorMessage);
        }
      );

      const req = httpMock.expectOne(`${mockApiUrl}/api/RoleMaintenance/reset`);
      req.flush(errorMessage, { status: 500, statusText: 'Internal Server Error' });
    });

    it('should send correct request body format', () => {
      const roleIDs = ['ADMN', 'NURS', 'PHYS'];

      service.resetRoleSecurity(roleIDs).subscribe();

      const req = httpMock.expectOne(`${mockApiUrl}/api/RoleMaintenance/reset`);
      const body = req.request.body as RoleMaintenanceResetRequest;
      expect(body.RoleIDs).toBeDefined();
      expect(Array.isArray(body.RoleIDs)).toBeTrue();
      expect(body.RoleIDs).toEqual(roleIDs);
      req.flush({ AffectedRoleCount: 3, AffectedUserCount: 15, ResetTimestamp: '2026-09-24T16:30:00Z' });
    });
  });

  describe('resetSingleRoleSecurity', () => {
    it('should reset security for a single role', () => {
      const roleID = 'ADMN';
      const mockResponse: RoleMaintenanceResetResponse = {
        AffectedRoleCount: 1,
        AffectedUserCount: 12,
        ResetTimestamp: '2026-09-24T17:00:00Z',
        LockID: 12346,
      };

      service.resetSingleRoleSecurity(roleID).subscribe((response) => {
        expect(response).toEqual(mockResponse);
        expect(response.AffectedRoleCount).toBe(1);
        expect(response.AffectedUserCount).toBe(12);
      });

      const req = httpMock.expectOne(`${mockApiUrl}/api/RoleMaintenance/reset`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ RoleIDs: ['ADMN'] } as RoleMaintenanceResetRequest);
      req.flush(mockResponse);
    });

    it('should delegate to resetRoleSecurity with single-element array', () => {
      const roleID = 'NURS';
      spyOn(service, 'resetRoleSecurity').and.callThrough();

      service.resetSingleRoleSecurity(roleID).subscribe();

      // The spy should capture the call but we still need to handle the HTTP request
      const req = httpMock.expectOne(`${mockApiUrl}/api/RoleMaintenance/reset`);
      req.flush({ AffectedRoleCount: 1, AffectedUserCount: 5, ResetTimestamp: '2026-09-24T17:10:00Z' });

      expect(service.resetRoleSecurity).toHaveBeenCalledWith(['NURS']);
    });

    it('should handle empty string roleID', () => {
      const roleID = '';
      const mockResponse: RoleMaintenanceResetResponse = {
        AffectedRoleCount: 0,
        AffectedUserCount: 0,
        ResetTimestamp: '2026-09-24T17:20:00Z',
        LockID: 12346,
      };

      service.resetSingleRoleSecurity(roleID).subscribe((response) => {
        expect(response.AffectedRoleCount).toBe(0);
      });

      const req = httpMock.expectOne(`${mockApiUrl}/api/RoleMaintenance/reset`);
      expect(req.request.body).toEqual({ RoleIDs: [''] } as RoleMaintenanceResetRequest);
      req.flush(mockResponse);
    });

    it('should handle error response from server', () => {
      const roleID = 'UNKNOWN';
      const errorMessage = 'Role not found';

      service.resetSingleRoleSecurity(roleID).subscribe(
        () => fail('should have failed with error'),
        (error) => {
          expect(error.status).toBe(404);
          expect(error.error).toBe(errorMessage);
        }
      );

      const req = httpMock.expectOne(`${mockApiUrl}/api/RoleMaintenance/reset`);
      req.flush(errorMessage, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('BASEURL CONFIGURATION', () => {
    it('should use ApiUrl from environment service', () => {
      service.getRoles().subscribe();

      const req = httpMock.expectOne(
        (r) =>
          r.url === `${mockApiUrl}/api/RoleMaintenance/roles` &&
          r.params.get('curPage') === '1' &&
          r.params.get('pageSize') === '10'
      );
      expect(req.request.url).toContain(mockApiUrl);
      req.flush({ Roles: [], TotalCount: 0, LockID: 0, LockMessage: '' });
    });

    it('should handle different ApiUrl formats', () => {
      Object.defineProperty(mockEnvironmentService, 'Config', {
        get: () => ({ ApiUrl: 'http://localhost:3000' }),
        configurable: true,
      });

      service.getRoles().subscribe();

      const req = httpMock.expectOne(
        (r) =>
          r.url === 'http://localhost:3000/api/RoleMaintenance/roles' &&
          r.params.get('curPage') === '1' &&
          r.params.get('pageSize') === '10'
      );
      expect(req.request.url).toBe('http://localhost:3000/api/RoleMaintenance/roles');
      req.flush({ Roles: [], TotalCount: 0, LockID: 0, LockMessage: '' });
    });

    it('should strip trailing slash from ApiUrl to prevent double-slash', () => {
      Object.defineProperty(mockEnvironmentService, 'Config', {
        get: () => ({ ApiUrl: 'https://api.example.com/' }),
        configurable: true,
      });

      service.getRoles().subscribe();

      const req = httpMock.expectOne(
        (r) =>
          r.url === 'https://api.example.com/api/RoleMaintenance/roles' &&
          r.params.get('curPage') === '1' &&
          r.params.get('pageSize') === '10'
      );
      expect(req.request.url).toBe('https://api.example.com/api/RoleMaintenance/roles');
      req.flush({ Roles: [], TotalCount: 0, LockID: 0, LockMessage: '' });
    });
  });

  describe('INTEGRATION SCENARIOS', () => {
    it('should handle multiple concurrent getRoles requests', () => {
      const mockResponse1: RoleMaintenanceGetResponse = {
        Roles: [{ RoleID: 'ADMN', RoleName: 'Admin', LastReset: null }],
        TotalCount: 1,
        LockID: 1,
        LockMessage: '',
      };

      const mockResponse2: RoleMaintenanceGetResponse = {
        Roles: [{ RoleID: 'USER', RoleName: 'User', LastReset: null }],
        TotalCount: 1,
        LockID: 2,
        LockMessage: '',
      };

      service.getRoles().subscribe((response) => {
        expect(response).toEqual(mockResponse1);
      });

      service.getRoles().subscribe((response) => {
        expect(response).toEqual(mockResponse2);
      });

      const requests = httpMock.match(
        (r) => r.url === `${mockApiUrl}/api/RoleMaintenance/roles`
      );
      expect(requests.length).toBe(2);
      requests[0].flush(mockResponse1);
      requests[1].flush(mockResponse2);
    });

    it('should handle getRoles followed by resetRoleSecurity', () => {
      const getRolesResponse: RoleMaintenanceGetResponse = {
        Roles: [
          { RoleID: 'ADMN', RoleName: 'Admin', LastReset: null },
          { RoleID: 'USER', RoleName: 'User', LastReset: null },
        ],
        TotalCount: 2,
        LockID: 12345,
        LockMessage: '',
      };

      const resetResponse: RoleMaintenanceResetResponse = {
        AffectedRoleCount: 2,
        AffectedUserCount: 20,
        ResetTimestamp: '2026-09-24T18:00:00Z',
        LockID: 12346,
      };

      service.getRoles().subscribe((response) => {
        expect(response.Roles.length).toBe(2);
      });

      const getRolesReq = httpMock.expectOne(
        (r) =>
          r.url === `${mockApiUrl}/api/RoleMaintenance/roles` &&
          r.params.get('curPage') === '1' &&
          r.params.get('pageSize') === '10'
      );
      getRolesReq.flush(getRolesResponse);

      service.resetRoleSecurity(['ADMN', 'USER']).subscribe((response) => {
        expect(response.AffectedRoleCount).toBe(2);
      });

      const resetReq = httpMock.expectOne(`${mockApiUrl}/api/RoleMaintenance/reset`);
      resetReq.flush(resetResponse);
    });
  });
});
