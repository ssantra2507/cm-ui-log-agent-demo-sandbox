import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { ReporTrackService } from 'projects/cm-midas-api/api/reporTrack.service';
import { Configuration } from 'projects/cm-midas-api/configuration';
import { CrystalReportFileImportResult } from 'projects/cm-midas-api/model/crystalReportFileImportResult';
import { CrystalReportFileRenameResult } from 'projects/cm-midas-api/model/crystalReportFileRenameResult';
import { FileFolder } from 'projects/cm-midas-api/model/fileFolder';

/** One file row in the Crystal File Maintenance drawer. */
export interface CrystalReportFileRow {
  oid: number;
  name: string;
  /** Pre-formatted by the server — do not re-parse and re-format it. */
  dateModifiedDisplay: string;
  /** Pre-formatted by the server (e.g. `"12 KB"`). */
  fileSizeDisplay: string;
}

/** The folder listing, plus the server's own truncation flag. */
export interface CrystalReportFolder {
  rows: CrystalReportFileRow[];
  /** True when the server capped the listing — the drawer must say so rather than look complete. */
  maxReached: boolean;
}

/**
 * Crystal report file maintenance for the User Report Definition screen (17.1).
 *
 * Legacy source: `Utilities/FileManager.vb`, opened from `UserReportDefn` with
 * `SingleFolder = ServerClasses.FileFolders.Reports` — so every call here is scoped to that one
 * folder and the folder is never a parameter. All six endpoints are gated
 * `[RequiredPermissions(MidasFunctions.RPD)]`.
 *
 * A separate service from `ReportingService` on purpose: this is the file-system surface, it is reached
 * only from the drawer, and its members are the ones with destructive side effects.
 */
@Injectable({ providedIn: 'root' })
export class CrystalReportFileService {
  private reporTrackService = inject(ReporTrackService);
  private httpClient = inject(HttpClient);
  private configuration = inject(Configuration, { optional: true });

  /** List the Reports folder. `filename` is an optional server-side name filter. */
  public folderGet(filename: string = ''): Observable<CrystalReportFolder> {
    return this.reporTrackService.crystalReportFolderGet(filename).pipe(
      map((folder: FileFolder) => ({
        rows: (folder?.Files ?? []).map((file) => ({
          oid: file.OID ?? 0,
          name: file.Name ?? '',
          dateModifiedDisplay: file.DateModifiedDisplay ?? '',
          fileSizeDisplay: file.FileSizeDisplay ?? '',
        })),
        maxReached: folder?.MaxReached ?? false,
      }))
    );
  }

  /**
   * Download one file (legacy Export) as a raw `Blob`.
   *
   * The endpoint now returns a binary stream (`FileContentResult`) rather than a JSON-wrapped
   * `FileItem`, so the generated client (which hardcodes JSON Accept headers) is bypassed in favour
   * of a direct `HttpClient` call with `responseType: 'blob'`. Auth headers are added by
   * `TokenInterceptorService` automatically (AB#1712496).
   */
  public fileGet(filename: string): Observable<Blob> {
    const url = `${this.configuration?.basePath ?? ''}/api/ReporTrack/CrystalReportFileGet/${encodeURIComponent(filename)}`;
    return this.httpClient.get(url, { responseType: 'blob' });
  }

  /**
   * Upload one file (legacy Import).
   *
   * `replace` is the web stand-in for legacy's `FileManagerReplace` confirm dialog: call once with
   * `false`, and if the result comes back `AlreadyExists`, show the confirm with `ExistingFile` and
   * only then call again with `true`. The server refuses invalid Cache characters in the name and
   * anything over 25 MB, returning legacy's own wording in `Message`.
   */
  public fileImport(
    file: Blob,
    originalFileName: string,
    replace: boolean = false
  ): Observable<CrystalReportFileImportResult> {
    return this.reporTrackService.crystalReportFileImportForm(file, originalFileName, replace);
  }

  /**
   * Rename a file. Keyed by OID, matching legacy's `FileRename(item.OID, Filename)`.
   *
   * `filename` is the CURRENT name and is required — the server uses it for the
   * referenced-by-a-definition guard, and omitting it would skip that guard. A `Succeeded: false`
   * result is a normal outcome (name taken, or file referenced), with the reason in `Message`.
   */
  public fileRename(
    oid: number,
    filename: string,
    newFilename: string
  ): Observable<CrystalReportFileRenameResult> {
    return this.reporTrackService.crystalReportFileRename({
      OID: oid,
      Filename: filename,
      NewFilename: newFilename,
    });
  }

  /**
   * Delete a file. Keyed by OID, matching legacy's `FileDelete(OID)`.
   *
   * `filename` is required for the same reason as on rename: it is what the server's
   * referenced-by-a-definition guard tests. Passing it is what makes the guard run.
   */
  public fileDelete(oid: number, filename: string): Observable<boolean> {
    return this.reporTrackService.crystalReportFileDelete(oid, filename);
  }

  /**
   * True when a User Report Definition still points at this file. Legacy blocks both rename and
   * delete on it (`Utilities/FileManager.vb:1470`, `:1773`). Exposed separately so the drawer can
   * disable the actions up front instead of only failing on submit; the server checks again anyway.
   */
  public isReferenced(filename: string): Observable<boolean> {
    if (!filename) {
      return of(false);
    }
    return this.reporTrackService
      .userReportIsReferenced(filename)
      .pipe(catchError(() => of(false)));
  }
}
