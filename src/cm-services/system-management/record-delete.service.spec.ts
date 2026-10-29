import { TestBed } from '@angular/core/testing';
import { throwError, of } from 'rxjs';

import {
  DeleteEncounterCommand,
  DeleteEpisodesCommand,
  DeletePatientCommand,
  DeleteSingleEpisodeCommand,
  GetRecordTreeDetailsQuery,
  PatExplorerDetails,
  PatExplorerNode,
  RecordDeleteResult,
} from 'projects/cm-midas-api';
import { RecordDeleteService as ApiRecordDeleteService } from 'projects/cm-midas-api/api/recordDelete.service';

import { RecordDeleteDataService } from './record-delete.service';

/**
 * This wrapper adds no transformation, so every test below is about something it must *not* do:
 * not coerce `EpInfo`, not default an OID, not swallow an error, and not reinterpret the
 * `{ Succeeded, Message }` pair. On a permanent-delete screen each of those is a data-loss path, which
 * is why a pure pass-through is still worth pinning down.
 */
describe('RecordDeleteDataService', () => {
  let service: RecordDeleteDataService;

  const ok: RecordDeleteResult = { Succeeded: true, Message: '' };

  const mockApi = {
    getRecordDeleteTree: jasmine.createSpy('getRecordDeleteTree'),
    getRecordDeleteTreeDetails: jasmine.createSpy('getRecordDeleteTreeDetails'),
    deleteRecordPatient: jasmine.createSpy('deleteRecordPatient'),
    deleteRecordEncounter: jasmine.createSpy('deleteRecordEncounter'),
    deleteRecordEpisodes: jasmine.createSpy('deleteRecordEpisodes'),
    deleteRecordSingleEpisode: jasmine.createSpy('deleteRecordSingleEpisode'),
    releaseRecordDeleteLock: jasmine.createSpy('releaseRecordDeleteLock'),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [RecordDeleteDataService, { provide: ApiRecordDeleteService, useValue: mockApi }],
    });
    service = TestBed.inject(RecordDeleteDataService);

    Object.values(mockApi).forEach((spy) => (spy as jasmine.Spy).calls.reset());
    mockApi.getRecordDeleteTree.and.returnValue(of({} as PatExplorerNode));
    mockApi.getRecordDeleteTreeDetails.and.returnValue(of({} as PatExplorerDetails));
    mockApi.deleteRecordPatient.and.returnValue(of(ok));
    mockApi.deleteRecordEncounter.and.returnValue(of(ok));
    mockApi.deleteRecordEpisodes.and.returnValue(of(ok));
    mockApi.deleteRecordSingleEpisode.and.returnValue(of(ok));
    mockApi.releaseRecordDeleteLock.and.returnValue(of(true));
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // Reads
  // -------------------------------------------------------------------------

  describe('getRecordTree', () => {
    it('delegates with the patient OID, unmodified', () => {
      service.getRecordTree(7788);

      expect(mockApi.getRecordDeleteTree).toHaveBeenCalledWith(7788);
    });

    it('emits exactly the payload the API client emitted', (done) => {
      const payload: PatExplorerNode = { Nodes: [{ Description: 'Patient: DOE, JANE' }] };
      mockApi.getRecordDeleteTree.and.returnValue(of(payload));

      service.getRecordTree(7788).subscribe((result) => {
        expect(result).toBe(payload);
        done();
      });
    });

    it('takes no lock — the read path touches only the one GET', () => {
      service.getRecordTree(7788);

      expect(mockApi.releaseRecordDeleteLock).not.toHaveBeenCalled();
    });
  });

  describe('getRecordTreeDetails', () => {
    /**
     * `ListEncOIDs` and `Level` look optional on the generated model and are not: dropping either
     * does not error, it returns a different, plausible-looking row set. So the assertion is on the
     * whole object, not on the fields the caller happens to care about.
     */
    it('forwards the whole query object, including ListEncOIDs and Level', () => {
      const query: GetRecordTreeDetailsQuery = {
        Global: 'MIDINF(123)',
        PatOID: 7788,
        EncOID: 0,
        ListEncOIDs: '70,71,',
        Level: 'SERVER',
      };

      service.getRecordTreeDetails(query);

      expect(mockApi.getRecordDeleteTreeDetails).toHaveBeenCalledWith(query);
    });

    it('emits exactly the payload the API client emitted', (done) => {
      const payload: PatExplorerDetails = { ColumnHeaders: ['Episode'], ColumnWidths: [2], Records: [] };
      mockApi.getRecordDeleteTreeDetails.and.returnValue(of(payload));

      service.getRecordTreeDetails({ PatOID: 1 }).subscribe((result) => {
        expect(result).toBe(payload);
        done();
      });
    });
  });

  // -------------------------------------------------------------------------
  // Deletes
  // -------------------------------------------------------------------------

  describe('deletePatient', () => {
    it('forwards the command unchanged', () => {
      const command: DeletePatientCommand = { PatOID: 7788, Level: 'SERVER' };

      service.deletePatient(command);

      expect(mockApi.deleteRecordPatient).toHaveBeenCalledWith(command);
    });
  });

  describe('deleteEncounter', () => {
    it('forwards a single-encounter delete unchanged', () => {
      const command: DeleteEncounterCommand = { PatOID: 7788, EncOID: 70, Level: 'SERVER' };

      service.deleteEncounter(command);

      expect(mockApi.deleteRecordEncounter).toHaveBeenCalledWith(command);
    });

    /**
     * `EncOID: 0` is the documented "all encounters" mode, not a missing value. A wrapper that
     * normalised it — to `undefined`, or by refusing the call — would turn the widest delete on the
     * screen into a silent no-op.
     */
    it('forwards EncOID 0 as the "all encounters" mode rather than treating it as absent', () => {
      service.deleteEncounter({ PatOID: 7788, EncOID: 0, Level: 'SERVER' });

      expect(mockApi.deleteRecordEncounter).toHaveBeenCalledWith({ PatOID: 7788, EncOID: 0, Level: 'SERVER' });
    });
  });

  describe('deleteEpisodes', () => {
    /** The globref goes over the wire unsplit — `MIDINF(123)`, not `MIDINF`. */
    it('forwards the full unsplit globref', () => {
      const command: DeleteEpisodesCommand = {
        PatOID: 7788,
        EncOID: 70,
        EpInfo: '',
        Global: 'MIDINF(123)',
        Level: 'SERVER',
      };

      service.deleteEpisodes(command);

      expect(mockApi.deleteRecordEpisodes).toHaveBeenCalledWith(command);
      expect(mockApi.deleteRecordEpisodes.calls.mostRecent().args[0].Global).toBe('MIDINF(123)');
    });
  });

  describe('deleteSingleEpisode', () => {
    /**
     * `EpInfo` is a string, and sometimes a composite sub-node value (`'67,1,2'`). Numeric coercion
     * anywhere on this path truncates it to `67` and irreversibly deletes a different record, so the
     * value is asserted for identity, not equality-after-parse.
     */
    it('keeps a composite EpInfo as a string, uncoerced', () => {
      const command: DeleteSingleEpisodeCommand = {
        PatOID: 7788,
        EncOID: 70,
        EpInfo: '67,1,2',
        Global: 'MIDINF(123)',
        Level: 'SERVER',
        AuditDesc: 'Episode: 01/02/2026 Infection',
      };

      service.deleteSingleEpisode(command);

      const sent = mockApi.deleteRecordSingleEpisode.calls.mostRecent().args[0] as DeleteSingleEpisodeCommand;
      expect(sent.EpInfo).toBe('67,1,2');
      expect(typeof sent.EpInfo).toBe('string');
    });

    /** `AuditDesc` cannot be re-derived server-side — the server never sees the rendered headers. */
    it('forwards the client-composed AuditDesc', () => {
      service.deleteSingleEpisode({ PatOID: 1, AuditDesc: 'Episode: row text' });

      expect(mockApi.deleteRecordSingleEpisode.calls.mostRecent().args[0].AuditDesc).toBe('Episode: row text');
    });
  });

  // -------------------------------------------------------------------------
  // The result contract — CF-008
  // -------------------------------------------------------------------------

  describe('delete results', () => {
    /**
     * CF-008. All four `PatDel*` routines signal success with an **empty** message, so `Succeeded`
     * is the only usable test. The wrapper must hand both fields back untouched — collapsing the pair
     * (or inferring success from `!Message`) is how a cancelled or refused delete reads as a
     * completed one.
     */
    it('passes a refusal through with Succeeded false and its reason intact', (done) => {
      const refusal: RecordDeleteResult = {
        Succeeded: false,
        Message: 'This patient has open windows.',
        IsRefusal: true,
      };
      mockApi.deleteRecordPatient.and.returnValue(of(refusal));

      service.deletePatient({ PatOID: 7788 }).subscribe((result) => {
        expect(result).toBe(refusal);
        expect(result.Succeeded).toBeFalse();
        expect(result.Message).toBe('This patient has open windows.');
        expect(result.IsRefusal).toBeTrue();
        done();
      });
    });

    it('passes a success through with its empty message, not rewritten to a word', (done) => {
      mockApi.deleteRecordEncounter.and.returnValue(of({ Succeeded: true, Message: '' } as RecordDeleteResult));

      service.deleteEncounter({ PatOID: 1, EncOID: 0 }).subscribe((result) => {
        expect(result.Succeeded).toBeTrue();
        expect(result.Message).toBe('');
        done();
      });
    });

    /**
     * No `catchError` anywhere in the wrapper, deliberately: a swallowed error on this screen is a
     * failed delete that looks like a completed one. The error must reach the caller's error channel.
     */
    it('lets an HTTP failure propagate instead of substituting a fallback value', (done) => {
      mockApi.deleteRecordSingleEpisode.and.returnValue(throwError(() => new Error('500')));

      service.deleteSingleEpisode({ PatOID: 1 }).subscribe({
        next: () => fail('the wrapper must not emit a value for a failed delete'),
        error: (error) => {
          expect(error.message).toBe('500');
          done();
        },
      });
    });
  });

  // -------------------------------------------------------------------------
  // Lock release
  // -------------------------------------------------------------------------

  describe('releaseLock', () => {
    /**
     * Takes no argument on purpose: the server routine is keyed by session id alone, so a caller can
     * only clear its own lock and clearing a session that holds none is a no-op. That is what makes
     * it safe to call unconditionally from every exit path.
     */
    it('delegates with no arguments at all', () => {
      service.releaseLock();

      expect(mockApi.releaseRecordDeleteLock).toHaveBeenCalledTimes(1);
      expect(mockApi.releaseRecordDeleteLock.calls.mostRecent().args.length).toBe(0);
    });

    it('is safe to call repeatedly — each call is forwarded, none is suppressed', () => {
      service.releaseLock();
      service.releaseLock();

      expect(mockApi.releaseRecordDeleteLock).toHaveBeenCalledTimes(2);
    });

    it('reports a false result rather than assuming the release worked', (done) => {
      mockApi.releaseRecordDeleteLock.and.returnValue(of(false));

      service.releaseLock().subscribe((result) => {
        expect(result).toBeFalse();
        done();
      });
    });
  });
});
