/// <reference types="jasmine" />
import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { ReporTrackService } from 'projects/cm-midas-api/api/reporTrack.service';
import { Configuration } from 'projects/cm-midas-api/configuration';
import { CrystalReportFileService, CrystalReportFolder } from './crystal-report-file.service';

/**
 * 17.1 User Report Definition — the Crystal File Maintenance file surface (Task 2.4).
 *
 * Legacy source: `Utilities/FileManager.vb`, opened with `SingleFolder = FileFolders.Reports`. The two
 * contracts under test that are easy to break silently are (a) every mapper defaulting a missing server
 * field rather than leaking `undefined` into a drawer row, and (b) `fileRename`/`fileDelete` passing the
 * CURRENT filename, which is what makes the server's referenced-by-a-definition guard run at all.
 */
describe('CrystalReportFileService (17.1 Crystal File Maintenance)', () => {
  let service: CrystalReportFileService;
  let reporTrack: jasmine.SpyObj<ReporTrackService>;
  let httpClient: jasmine.SpyObj<HttpClient>;

  beforeEach(() => {
    reporTrack = jasmine.createSpyObj('ReporTrackService', [
      'crystalReportFolderGet',
      'crystalReportFileImportForm',
      'crystalReportFileRename',
      'crystalReportFileDelete',
      'userReportIsReferenced',
    ]);
    httpClient = jasmine.createSpyObj('HttpClient', ['get']);

    TestBed.configureTestingModule({
      providers: [
        CrystalReportFileService,
        { provide: ReporTrackService, useValue: reporTrack },
        { provide: HttpClient, useValue: httpClient },
        { provide: Configuration, useValue: new Configuration({ basePath: 'http://localhost' }) },
      ],
    });
    service = TestBed.inject(CrystalReportFileService);
  });

  // INITIAL STATE
  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // PUBLIC METHODS — folderGet
  describe('folderGet', () => {
    /** Verifies the happy path maps every server field onto the drawer row shape. */
    it('should map each server file onto a CrystalReportFileRow', () => {
      reporTrack.crystalReportFolderGet.and.returnValue(
        of({
          Files: [
            {
              OID: 12,
              Name: '855i.rpt',
              DateModifiedDisplay: '01/02/2026 10:11',
              FileSizeDisplay: '832 KB',
            },
          ],
          MaxReached: false,
        }) as never
      );

      let result: CrystalReportFolder | undefined;
      service.folderGet().subscribe((r) => (result = r));

      expect(result?.rows.length).toBe(1);
      expect(result?.rows[0]).toEqual({
        oid: 12,
        name: '855i.rpt',
        dateModifiedDisplay: '01/02/2026 10:11',
        fileSizeDisplay: '832 KB',
      });
      expect(result?.maxReached).toBeFalse();
    });

    /** Verifies the default empty filter is forwarded, since folder is never a parameter (SingleFolder). */
    it('should default the name filter to an empty string', () => {
      reporTrack.crystalReportFolderGet.and.returnValue(of({ Files: [] }) as never);

      service.folderGet().subscribe();

      expect(reporTrack.crystalReportFolderGet).toHaveBeenCalledWith('');
    });

    /** Verifies an explicit filter reaches the server rather than being applied client-side. */
    it('should forward an explicit name filter to the server', () => {
      reporTrack.crystalReportFolderGet.and.returnValue(of({ Files: [] }) as never);

      service.folderGet('855').subscribe();

      expect(reporTrack.crystalReportFolderGet).toHaveBeenCalledWith('855');
    });

    /** Verifies every `??` guard on the row mapper — a server row with no fields at all. */
    it('should default oid to 0 and every display string to empty when the server omits them', () => {
      reporTrack.crystalReportFolderGet.and.returnValue(of({ Files: [{}] }) as never);

      let result: CrystalReportFolder | undefined;
      service.folderGet().subscribe((r) => (result = r));

      expect(result?.rows[0]).toEqual({
        oid: 0,
        name: '',
        dateModifiedDisplay: '',
        fileSizeDisplay: '',
      });
    });

    /** Verifies the `folder?.Files ?? []` guard — a folder payload with no Files array. */
    it('should return an empty row list when the server omits Files', () => {
      reporTrack.crystalReportFolderGet.and.returnValue(of({ MaxReached: true }) as never);

      let result: CrystalReportFolder | undefined;
      service.folderGet().subscribe((r) => (result = r));

      expect(result?.rows).toEqual([]);
    });

    /** Verifies the outer `folder?.` guard — a null folder must not throw. */
    it('should return an empty, uncapped folder when the server returns null', () => {
      reporTrack.crystalReportFolderGet.and.returnValue(of(null) as never);

      let result: CrystalReportFolder | undefined;
      service.folderGet().subscribe((r) => (result = r));

      expect(result).toEqual({ rows: [], maxReached: false });
    });

    /**
     * Verifies the truncation flag is carried through. The drawer must be able to say the listing was
     * capped rather than look complete.
     */
    it('should carry the server MaxReached flag through as maxReached', () => {
      reporTrack.crystalReportFolderGet.and.returnValue(
        of({ Files: [], MaxReached: true }) as never
      );

      let result: CrystalReportFolder | undefined;
      service.folderGet().subscribe((r) => (result = r));

      expect(result?.maxReached).toBeTrue();
    });

    /** Verifies `MaxReached: false` is preserved and not coerced by the `??` default. */
    it('should default maxReached to false when the server omits it', () => {
      reporTrack.crystalReportFolderGet.and.returnValue(of({ Files: [] }) as never);

      let result: CrystalReportFolder | undefined;
      service.folderGet().subscribe((r) => (result = r));

      expect(result?.maxReached).toBeFalse();
    });
  });

  // PUBLIC METHODS — fileGet
  describe('fileGet', () => {
    /** Verifies the request goes to the right endpoint as a binary stream (not JSON). */
    it('should GET the file as a blob from the correct endpoint URL', () => {
      const blob = new Blob(['hello'], { type: 'application/octet-stream' });
      httpClient.get.and.returnValue(of(blob) as never);

      let result: Blob | undefined;
      service.fileGet('855i.rpt').subscribe((r) => (result = r));

      expect(httpClient.get).toHaveBeenCalledWith(
        'http://localhost/api/ReporTrack/CrystalReportFileGet/855i.rpt',
        { responseType: 'blob' } as never
      );
      expect(result).toBe(blob);
    });

    /** Verifies special characters in the filename are percent-encoded in the URL. */
    it('should percent-encode special characters in the filename', () => {
      httpClient.get.and.returnValue(of(new Blob()) as never);

      service.fileGet('my report (v2).rpt').subscribe();

      expect(httpClient.get).toHaveBeenCalledWith(
        jasmine.stringContaining('my%20report%20(v2).rpt'),
        jasmine.anything()
      );
    });
  });

  // PUBLIC METHODS — fileImport
  describe('fileImport', () => {
    /**
     * Verifies `replace` defaults to false. This is the first half of the legacy
     * `FileManagerReplace` two-call protocol: call once with false, confirm, then call again with true.
     */
    it('should default replace to false so the AlreadyExists confirm can happen first', () => {
      const blob = new Blob(['x']);
      reporTrack.crystalReportFileImportForm.and.returnValue(of({ Succeeded: true }) as never);

      service.fileImport(blob, '855i.rpt').subscribe();

      expect(reporTrack.crystalReportFileImportForm).toHaveBeenCalledWith(blob, '855i.rpt', false);
    });

    /** Verifies the second half of the protocol — the post-confirm overwrite call. */
    it('should forward replace=true on the post-confirm overwrite call', () => {
      const blob = new Blob(['x']);
      reporTrack.crystalReportFileImportForm.and.returnValue(of({ Succeeded: true }) as never);

      service.fileImport(blob, '855i.rpt', true).subscribe();

      expect(reporTrack.crystalReportFileImportForm).toHaveBeenCalledWith(blob, '855i.rpt', true);
    });

    /**
     * Verifies an unsuccessful import is a normal emission, not an error. The server returns legacy's
     * own wording (invalid Cache characters, 25 MB cap, AlreadyExists) in `Message`.
     */
    it('should surface a refused import as a normal result carrying the server message', () => {
      reporTrack.crystalReportFileImportForm.and.returnValue(
        of({ Succeeded: false, AlreadyExists: true, ExistingFile: '855i.rpt' }) as never
      );

      let result: { Succeeded?: boolean; AlreadyExists?: boolean } | undefined;
      service.fileImport(new Blob(['x']), '855i.rpt').subscribe((r) => (result = r));

      expect(result?.Succeeded).toBeFalse();
      expect(result?.AlreadyExists).toBeTrue();
    });
  });

  // PUBLIC METHODS — fileRename
  describe('fileRename', () => {
    /**
     * Verifies the request carries OID **and** the current Filename. OID is legacy's key
     * (`FileRename(item.OID, Filename)`); the current filename is what the server's
     * referenced-by-a-definition guard tests, so dropping it would silently skip that guard.
     */
    it('should send OID, the current filename and the new filename', () => {
      reporTrack.crystalReportFileRename.and.returnValue(of({ Succeeded: true }) as never);

      service.fileRename(12, '855i.rpt', '855i-v2.rpt').subscribe();

      expect(reporTrack.crystalReportFileRename).toHaveBeenCalledWith({
        OID: 12,
        Filename: '855i.rpt',
        NewFilename: '855i-v2.rpt',
      });
    });

    /** Verifies a refusal (name taken, or file referenced) is a normal emission with a reason. */
    it('should surface Succeeded:false as a normal result rather than an error', () => {
      reporTrack.crystalReportFileRename.and.returnValue(
        of({ Succeeded: false, Message: 'File is referenced by a User Report Definition.' }) as never
      );

      let result: { Succeeded?: boolean; Message?: string } | undefined;
      service.fileRename(12, '855i.rpt', 'taken.rpt').subscribe((r) => (result = r));

      expect(result?.Succeeded).toBeFalse();
      expect(result?.Message).toContain('referenced');
    });
  });

  // PUBLIC METHODS — fileDelete
  describe('fileDelete', () => {
    /** Verifies delete is OID-keyed and still passes the filename that triggers the server guard. */
    it('should send both the OID and the current filename', () => {
      reporTrack.crystalReportFileDelete.and.returnValue(of(true) as never);

      let result: boolean | undefined;
      service.fileDelete(12, '855i.rpt').subscribe((r) => (result = r));

      expect(reporTrack.crystalReportFileDelete).toHaveBeenCalledWith(12, '855i.rpt');
      expect(result).toBeTrue();
    });

    /** Verifies a server refusal comes back as false rather than throwing. */
    it('should return false when the server refuses the delete', () => {
      reporTrack.crystalReportFileDelete.and.returnValue(of(false) as never);

      let result: boolean | undefined;
      service.fileDelete(12, '855i.rpt').subscribe((r) => (result = r));

      expect(result).toBeFalse();
    });
  });

  // PUBLIC METHODS — isReferenced
  describe('isReferenced', () => {
    /**
     * Verifies the referenced-by-a-definition guard (legacy `FileManager.vb:1470`, `:1773`) returns
     * true so the drawer can disable Rename/Delete up front.
     */
    it('should return true when a definition still points at the file', () => {
      reporTrack.userReportIsReferenced.and.returnValue(of(true) as never);

      let result: boolean | undefined;
      service.isReferenced('855i.rpt').subscribe((r) => (result = r));

      expect(reporTrack.userReportIsReferenced).toHaveBeenCalledWith('855i.rpt');
      expect(result).toBeTrue();
    });

    /** Verifies the not-referenced path — the actions stay enabled. */
    it('should return false when no definition references the file', () => {
      reporTrack.userReportIsReferenced.and.returnValue(of(false) as never);

      let result: boolean | undefined;
      service.isReferenced('855i.rpt').subscribe((r) => (result = r));

      expect(result).toBeFalse();
    });

    /** Verifies the early-return guard: an empty filename never reaches the server. */
    it('should short-circuit to false without calling the server for an empty filename', () => {
      let result: boolean | undefined;
      service.isReferenced('').subscribe((r) => (result = r));

      expect(result).toBeFalse();
      expect(reporTrack.userReportIsReferenced).not.toHaveBeenCalled();
    });

    /**
     * Verifies the `catchError` arm. This is a pre-check for enabling the buttons only — the server
     * checks again on submit — so a failed pre-check must not break the drawer.
     */
    it('should fall back to false when the pre-check request fails', () => {
      reporTrack.userReportIsReferenced.and.returnValue(throwError(() => new Error('500')) as never);

      let result: boolean | undefined;
      let errored = false;
      service.isReferenced('855i.rpt').subscribe({
        next: (r) => (result = r),
        error: () => (errored = true),
      });

      expect(result).toBeFalse();
      expect(errored).toBeFalse();
    });
  });
});
