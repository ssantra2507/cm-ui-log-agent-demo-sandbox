import { TestBed } from '@angular/core/testing';
import { MemberRelations, RegistrationService as ApiRegistrationService } from 'projects/cm-midas-api';
import { of } from 'rxjs';
import { LockingService } from 'src/cm-services/public-api';
import { MemberRelationsService } from './member-relations.service';

describe('MemberRelationsService', () => {
  let service: MemberRelationsService;
  let mockApi: jasmine.SpyObj<ApiRegistrationService>;
  let mockLockingService: jasmine.SpyObj<LockingService>;

  beforeEach(() => {
    mockApi = jasmine.createSpyObj('ApiRegistrationService', [
      'getMemberRelations',
      'setMemberRelations',
      'getMemberRelationsEventNumber',
      'isMemberRelationsEventNumberUnique',
    ]);
    mockLockingService = jasmine.createSpyObj('LockingService', ['removeLock']);

    TestBed.configureTestingModule({
      providers: [
        MemberRelationsService,
        { provide: ApiRegistrationService, useValue: mockApi },
        { provide: LockingService, useValue: mockLockingService },
      ],
    });

    service = TestBed.inject(MemberRelationsService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getMemberRelations', () => {
    beforeEach(() => {
      mockApi.getMemberRelations.and.returnValue(of({}) as never);
    });

    // The inquiry flag is derived from the function code, so MRELI must send true and MRELE false - getting this
    // backwards would silently open an entry form read-only, or an inquiry form editable.
    it('should send isInquiry true for MRELI', () => {
      service.getMemberRelations(11, 22, 'MRELI' as never).subscribe();
      expect(mockApi.getMemberRelations).toHaveBeenCalledWith(11, 22, true);
    });

    it('should send isInquiry false for MRELE', () => {
      service.getMemberRelations(11, 22, 'MRELE' as never).subscribe();
      expect(mockApi.getMemberRelations).toHaveBeenCalledWith(11, 22, false);
    });
  });

  describe('setMemberRelations', () => {
    // ExtScreenData carries the User Fields tab and is always present on the request body, defaulting to null
    // when the form has no extended screen (or the tab was never rendered) rather than being omitted.  SaveOnly
    // defaults to undefined when the caller (a test, here) doesn't pass one - finishSave() always supplies it.
    it('should wrap the payload in Data and default ExtScreenData to null when none is given', () => {
      mockApi.setMemberRelations.and.returnValue(of(7) as never);
      const payload = { OID: 3 } as MemberRelations;

      service.setMemberRelations(payload).subscribe();

      expect(mockApi.setMemberRelations).toHaveBeenCalledWith({
        Data: payload,
        ExtScreenData: null,
        SaveOnly: undefined,
      } as never);
      const body = mockApi.setMemberRelations.calls.mostRecent().args[0] as Record<string, unknown>;
      expect(Object.keys(body)).toEqual(['Data', 'ExtScreenData', 'SaveOnly']);
    });

    // A rendered User Fields tab supplies its own extended-screen payload, which must be posted alongside Data
    // rather than dropped - legacy validates it before assembling MemberRelSet's payload.
    it('should pass a supplied ExtScreenData through unchanged', () => {
      mockApi.setMemberRelations.and.returnValue(of(7) as never);
      const payload = { OID: 3 } as MemberRelations;
      const extScreenData = { RootField: { Fields: [] } } as never;

      service.setMemberRelations(payload, extScreenData).subscribe();

      expect(mockApi.setMemberRelations).toHaveBeenCalledWith({
        Data: payload,
        ExtScreenData: extScreenData,
        SaveOnly: undefined,
      } as never);
    });

    // SaveOnly distinguishes the two footer actions on the same MemberRelSet call - finishSave() passes 1 for a
    // plain Save and 0 for Save & Close - so both values have to reach the request body untouched.
    it('should pass a supplied SaveOnly value through unchanged', () => {
      mockApi.setMemberRelations.and.returnValue(of(7) as never);
      const payload = { OID: 3 } as MemberRelations;

      service.setMemberRelations(payload, null, 1).subscribe();

      expect(mockApi.setMemberRelations).toHaveBeenCalledWith({
        Data: payload,
        ExtScreenData: null,
        SaveOnly: 1,
      } as never);
    });

    it('should return the new OID from the API', () => {
      mockApi.setMemberRelations.and.returnValue(of(42) as never);
      let result: number;

      service.setMemberRelations({} as MemberRelations).subscribe((res) => (result = res));

      expect(result).toBe(42);
    });
  });

  describe('createEvent', () => {
    it('should pass the event date through and return the allocated number', () => {
      mockApi.getMemberRelationsEventNumber.and.returnValue(of('MR-001') as never);
      let result: string;

      service.createEvent('01/15/2026').subscribe((res) => (result = res));

      expect(mockApi.getMemberRelationsEventNumber).toHaveBeenCalledWith('01/15/2026');
      expect(result).toBe('MR-001');
    });
  });

  describe('isEventNoUnique', () => {
    // Argument order matters: episodeOID first, then the event number.  Passing the OID of the wrong entity makes
    // the uniqueness check silently pass for numbers that are already taken.
    it('should call the API with episodeOID then eventNo', () => {
      mockApi.isMemberRelationsEventNumberUnique.and.returnValue(of(true) as never);

      service.isEventNoUnique(99, 'MR-001').subscribe();

      expect(mockApi.isMemberRelationsEventNumberUnique).toHaveBeenCalledWith(99, 'MR-001');
    });

    it('should surface a false result', () => {
      mockApi.isMemberRelationsEventNumberUnique.and.returnValue(of(false) as never);
      let result: boolean;

      service.isEventNoUnique(99, 'MR-001').subscribe((res) => (result = res));

      expect(result).toBeFalse();
    });
  });

  describe('removeLock', () => {
    it('should delegate to the locking service', () => {
      service.removeLock(1234);
      expect(mockLockingService.removeLock).toHaveBeenCalledWith(1234);
    });
  });
});
