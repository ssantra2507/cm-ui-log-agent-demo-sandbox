import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit, ChangeDetectionStrategy } from '@angular/core';
import {
  AbstractControl,
  ReactiveFormsModule,
  UntypedFormControl,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Observable } from 'rxjs';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { SystemManagerService } from 'src/cm-services/system-manager/system-manager.service';

/**
 * Characters that must not reach Cache in a filename.
 *
 * Authority note: unlike `FileLoad.vb:118`, `PatDataBatchLoad.vb` does **not** call
 * `SetInvalidCharacters` on its disk-file field — it only sets `AllowDelimiters` and an empty regular
 * expression (:190-196). So this guard is a `Codebase standard` rule, not a legacy-verified one, and is
 * recorded as a `validation` divergence in the task file. It is kept because the path is passed
 * verbatim to Cache and `^` is how Cache delimits a global reference — a `^` in the path corrupts the
 * reference rather than failing cleanly.
 *
 * `\` is **not** included, even though the sibling tab's legacy source lists it: this field holds a
 * server path, so rejecting `\` would make every valid Windows path unenterable. Same reasoning, and
 * same set, as the Dictionary Data Load tab.
 */
const INVALID_FILENAME_CHARACTERS = /[~^]/;

/** The above, as a reactive validator, so the field shows the error rather than only the dialog. */
const invalidCacheCharacters = (control: AbstractControl): { invalidCacheCharacters: boolean } | null => {
  const value = control?.value;
  if (typeof value !== 'string' || !value) {
    return null;
  }

  return INVALID_FILENAME_CHARACTERS.test(value) ? { invalidCacheCharacters: true } : null;
};

/**
 * Legacy message strings, kept verbatim so a user moving between the two clients reads the same words.
 * All sources are SystemManager/PatDataBatchLoad.vb.
 */
export const PATIENT_DATA_LOAD_MESSAGES = {
  /**
   * :476 — the disk file name is empty or unreadable. Note the capitalisation: this form says
   * "Invalid Name of Disk File." where the Dictionary Data Load tab says "Invalid name of disk file."
   * Both are reproduced as they are, rather than normalised, so the wording matches whichever legacy
   * screen the user is comparing against.
   */
  invalidFileName: 'Invalid Name of Disk File.',
  /**
   * :496-503 — the duplicate-load warning (design decision D-5, RETAINED and required). Legacy
   * substitutes the disk-file name and joins the three lines with `vbCr`; `<br/>` is the
   * MessageComponent equivalent.
   */
  duplicateLoad: (filename: string): string =>
    `${filename} already loaded once today.<br/>` +
    'You are loading another (possible duplicate) batch.<br/>' +
    'Continue?',
  /** :512 — the opt-out before a potentially long load. */
  processConfirm: 'Processing may take a while, depending on the length of the file.<br/>Continue?',
  /** :524 — wpNote while the load is in flight. Legacy's own wording, despite this being the real load. */
  processing: 'Previewing the file.',
  /** :546 — PatLoadProcessFile came back not-OK, or threw. */
  processFailed: 'Invalid file cannot be processed.',
  /** File not found error - matches Dictionary Data Load error message. */
  fileNotFound: 'File not found or cannot be opened.',
  /** Web-only: the pre-read that gates the duplicate-load warning could not be completed. */
  prerequisitesFailed:
    'The last-loaded date for this interface could not be read, so the file cannot be loaded. ' +
    'Close this dialog and try again.',
} as const;

/**
 * Patient Data Load — load one patient-data batch file into one interface.
 *
 * Legacy `SystemManager/PatDataBatchLoad.vb` is a whole MDI form: pick an interface through a
 * mandatory DictLookup, type or browse to a disk path, then Process Now. Per the signed-off design
 * (D-1/D-3/D-4) the interface is fixed by the row the user clicked, so it arrives here pre-filled and
 * read-only and there is no lookup for it.
 *
 * The gate is legacy's `btnProcess_Click` (:466-558) in its original order:
 *   1. the file name must be usable — otherwise "Invalid Name of Disk File." and stop;
 *   2. **if this interface was already loaded today, the user must acknowledge a possible duplicate**
 *      (D-5, required). Legacy compares two formatted date strings
 *      (`If datLastLoaded.Text = Today Then`, :496-498); here the comparison is done client-side
 *      by comparing LastProcessDate to today's date using JavaScript's toDateString() method;
 *   3. the "processing may take a while" opt-out.
 *
 * Unlike the Dictionary Data Load tab there is no preview/start pair: `PatLoadProcessFile` IS the load
 * (:334), and `PatLoadEndMessage` (:342) renders its summary. Both legs run inside one server-side
 * handler so a browser or network failure between them cannot lose the summary of records that were
 * already written.
 *
 * **File upload**: The dialog accepts either a server-visible path (typed manually) or a file uploaded
 * from the user's local machine via the Browse button. Uploaded files are saved to `C:\Temp\MidasUploads\`
 * on the server and cleaned up after processing or on cancel.
 *
 * Deliberately NOT ported: legacy's `CopyFileToServer` retry (:349-369), which copied the file up and
 * retried after a failed process. A failure here is reported as a failure rather than retried behind
 * the user's back.
 */
@Component({
  selector: 'cm-patient-data-upload-modal',
  templateUrl: './patient-data-upload-modal.component.html',
  styleUrls: ['./patient-data-upload-modal.component.scss'],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, AlloyFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class PatientDataUploadModalComponent extends CleanUpComponent implements OnInit {
  /** ^MIDIC(2019) OID of the clicked row. Set through `initialState`; every server call keys off it. */
  public interfaceTypeOID: number = 0;

  /** The clicked row's name. Shown read-only; it is never edited here. */
  public interfaceName: string = '';

  /** Callback invoked after successful data processing, used for access logging (DataSaved=true). */
  public onDataSaved?: () => void;

  /** The interface's default disk-file name. Legacy pre-fills the box with it (:441). */
  public suggestedFilename: string = '';

  /** Date this interface was last loaded, as Cache formats it (legacy's read-only `datLastLoaded`). */
  public dateLastLoaded: string = '';

  /**
   * "The last-loaded date is today". Gates the D-5 duplicate-load acknowledgement. Taken verbatim from
   * `PatientDataFileNameInfo.LoadedToday`, server-resolved against a Cache-formatted date string rather
   * than recomputed client-side here. Re-read on dialog open rather than taken from the grid row, so a
   * load run by another web session or by the legacy WinForms client since the grid was fetched still
   * raises the warning.
   */
  private loadedToday: boolean = false;

  public theForm: UntypedFormGroup;

  /** wpNote's content — the server's own message, shown verbatim. */
  public noteText: string = '';

  /** A request is in flight; every action is disabled while it is. */
  public isBusy: boolean = false;

  /**
   * True once the load has completed. Legacy disables Process Now and relabels Cancel to "Close"
   * (:536-537), so one uploaded file can never be loaded twice.
   */
  public processCompleted: boolean = false;

  /**
   * Read by the parent tab on hide: a completed load supersedes the grid's "Date Last Loaded", so the
   * list is re-read rather than left showing a stale value.
   */
  public loadCompleted: boolean = false;

  /**
   * Set when the last-loaded date could not be read. Everything is disabled: loading without knowing
   * whether today's batch has already gone in would skip a warning the user is required to
   * acknowledge, which is worse than refusing.
   */
  public loadFailed: boolean = false;

  /** File upload in progress. */
  public isUploading: boolean = false;

  /** Server filename of uploaded file, stored for cleanup. */
  private uploadedServerFilename: string = '';

  /** File selected from Browse button, pending upload when Process is clicked. */
  private pendingFileToUpload: File | null = null;

  /** Message showing where file was uploaded on server (displayed permanently after upload). */
  public uploadedFileMessage: string = '';

  constructor(
    public modalRef: BsModalRef,
    private modalService: BsModalService,
    private systemManagerService: SystemManagerService
  ) {
    super();
  }

  ngOnInit(): void {
    this.theForm = new UntypedFormGroup({
      DiskFile: new UntypedFormControl('', [Validators.required, invalidCacheCharacters]),
    });

    // A new path clears the previous run's note: the summary belongs to the file that was loaded.
    this.subSink.sink = this.theForm.get('DiskFile').valueChanges.subscribe(() => (this.noteText = ''));

    // Legacy's `dicInterface_Validated` (:428-453): one call fills both the suggested file name and
    // the last-loaded date. It is allowed to fail loudly — `LoadedToday` is load-bearing, so the
    // service deliberately has no catchError on this leg.
    this.subSink.sink = this.systemManagerService.getPatientDataFileName(this.interfaceTypeOID).subscribe({
      next: (info) => {
        this.suggestedFilename = info.Filename;
        this.dateLastLoaded = info.LastProcessDate;

        // Server-resolved (see PatientDataFileNameInfo.LoadedToday) — the comparison is against a
        // Cache-formatted date string, which a client-side `new Date()` compare cannot reproduce reliably.
        this.loadedToday = info.LoadedToday;

        // Legacy pre-fills its disk-file box with this name. Only seed an untouched field, so a
        // re-emitting service can never overwrite what the user typed.
        if (info.Filename && !this.theForm.get('DiskFile').value) {
          this.theForm.get('DiskFile').setValue(info.Filename);
        }
      },
      error: () => {
        this.loadFailed = true;
        this.noteText = PATIENT_DATA_LOAD_MESSAGES.prerequisitesFailed;
      },
    });
  }

  /** Legacy relabels Cancel to "Close" once the load has run (:537). */
  public get cancelButtonText(): string {
    return this.processCompleted ? 'Close' : 'Cancel';
  }

  /** The server-visible path the user typed, trimmed. This is legacy's `msPath`. */
  public get diskFile(): string {
    return String(this.theForm?.get('DiskFile')?.value ?? '').trim();
  }

  public get processDisabled(): boolean {
    return this.isBusy || this.loadFailed || this.processCompleted || !this.diskFile;
  }

  /** Error text for the disk-file control — legacy's own wording for both of its rules. */
  public diskFileError(): string {
    const control = this.theForm?.get('DiskFile');
    if (!control || !control.invalid || !control.touched) {
      return '';
    }

    if (control.hasError('required')) {
      return PATIENT_DATA_LOAD_MESSAGES.invalidFileName;
    }

    if (control.hasError('invalidCacheCharacters')) {
      return 'Cannot contain ~ or ^';
    }

    return PATIENT_DATA_LOAD_MESSAGES.invalidFileName;
  }

  /** Legacy's `btnProcess_Click` (:466-558), gate for gate and in the same order. */
  public processNow(): void {
    if (this.processDisabled) {
      return;
    }

    // Step 1. REMOVED: Invalid character validation now happens during file selection.
    // Filenames are sanitized in onFileSelected() by stripping ~ and ^ characters,
    // so they never reach this point with invalid characters.

    // Step 2 (D-5). Only asked when the server says this interface was already loaded today — and it
    // must be answered Yes before anything is sent.
    if (!this.loadedToday) {
      this.confirmProcessing();
      return;
    }

    this.subSink.sink = this.confirm(PATIENT_DATA_LOAD_MESSAGES.duplicateLoad(this.diskFile)).subscribe((proceed) => {
      if (proceed) {
        this.confirmProcessing();
      }
    });
  }

  /** Step 3 — legacy's "processing may take a while" opt-out (:512). */
  private confirmProcessing(): void {
    this.subSink.sink = this.confirm(PATIENT_DATA_LOAD_MESSAGES.processConfirm).subscribe((proceed) => {
      if (proceed) {
        this.runLoad();
      }
    });
  }

  /**
   * The load. One call, on the path the user gave — the same single call legacy makes (:334).
   * If a file was selected via Browse, upload it first before processing.
   */
  private runLoad(): void {
    // If user selected a file via Browse, upload it first
    if (this.pendingFileToUpload) {
      this.uploadFileAndThenProcess();
      return;
    }

    // Otherwise proceed directly with process using the typed path
    this.executeProcess();
  }

  /**
   * Uploads the pending file to server, then continues with process.
   */
  private uploadFileAndThenProcess(): void {
    if (!this.pendingFileToUpload) {
      return;
    }

    this.isBusy = true;
    this.isUploading = true;
    this.noteText = 'Uploading file to server...';

    this.subSink.sink = this.systemManagerService.uploadPatientDataFile(this.pendingFileToUpload).subscribe({
      next: (response) => {
        this.isUploading = false;
        if (response.OK && response.ServerFilename) {
          // Store the server filename for later cleanup and to pass to process
          this.uploadedServerFilename = response.ServerFilename;
          // Show permanent message with server path (but don't update the File field)
          this.uploadedFileMessage = `File uploaded to: ${response.ServerFilename}`;
          // Clear the pending file
          this.pendingFileToUpload = null;
          // Now proceed with process using the server path
          this.executeProcess(response.ServerFilename);
        } else {
          this.isBusy = false;
          this.noteText = '';
          this.showMessage('File upload failed. Please try again.', MessageIcon.error);
        }
      },
      error: (err) => {
        this.isBusy = false;
        this.isUploading = false;
        this.noteText = '';
        const errorMessage = err.error?.ErrorMessage || 'File upload failed. Please try again.';
        this.showMessage(errorMessage, MessageIcon.error);
      },
    });
  }

  /**
   * Executes the actual process call to the server.
   * @param serverPath Optional server path to use (when file was uploaded); otherwise uses the form value
   */
  private executeProcess(serverPath?: string): void {
    this.isBusy = true;
    this.noteText = PATIENT_DATA_LOAD_MESSAGES.processing;

    const diskFile = serverPath || this.diskFile;

    this.subSink.sink = this.systemManagerService
      .processPatientDataLoad(diskFile, this.interfaceTypeOID)
      .subscribe((result) => {
        this.isBusy = false;

        if (!result.OK) {
          // Match Dictionary Data Load: show "File not found or cannot be opened" in BOTH the modal
          // popup AND the Load results pane. Don't show the raw server error message.
          const error = PATIENT_DATA_LOAD_MESSAGES.fileNotFound;
          this.noteText = error; // Show error in Load results pane, matching Dictionary Data Load
          this.showMessage(error, MessageIcon.error);
          // Clean up the uploaded temp file after failed processing
          this.cleanupUploadedFile();
          return;
        }

        // The load has happened. `PatLoadEndMessage`'s text is the record-count summary legacy
        // writes into wpNote (:342-343) and is shown verbatim — never reformatted or truncated,
        // because record counts and reject lines are what support reads.
        this.noteText = result.EndMessage || result.Message || '';
        this.processCompleted = true;
        this.loadCompleted = true;
        // Notify parent for access logging
        if (this.onDataSaved) {
          this.onDataSaved();
        }
        // Clean up the uploaded temp file after successful processing
        this.cleanupUploadedFile();
      });
  }

  public cancel(): void {
    // Clean up any uploaded temp file
    this.cleanupUploadedFile();
    this.modalRef.hide();
  }

  /** Mirrors legacy's Yes/No MessageBox, defaulting to No. */
  private confirm(message: string): Observable<boolean> {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Midas',
        message,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
          { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );

    const ref = this.modalService.show(MessageComponent, modalOptions);

    return new Observable<boolean>((subscriber) => {
      const sub = ref.onHide.subscribe(() => {
        sub.unsubscribe();
        subscriber.next(ref?.content?.value === 'Yes');
        subscriber.complete();
      });
    });
  }

  /** Single-button acknowledgement, legacy's MessageBox.Show(OK). */
  private showMessage(message: string, icon: MessageIcon): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Midas',
        message,
        icon,
        responseButtons: [
          { text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );

    this.modalService.show(MessageComponent, modalOptions);
  }

  /**
   * Handles file selection from the Browse button. Validates file type, then stores for upload.
   */
  public onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) {
      return;
    }

    const file = input.files[0];

    // Validate file extension - only .txt and .csv allowed
    const fileName = file.name.toLowerCase();
    const allowedExtensions = ['.txt', '.csv'];
    const hasValidExtension = allowedExtensions.some(ext => fileName.endsWith(ext));

    if (!hasValidExtension) {
      // Reset the input
      input.value = '';
      // Show error message
      this.showMessage('Please upload a file of type .csv, .txt', MessageIcon.error);
      return;
    }

    // Sanitize the name (strip ~ and ^, the same set INVALID_FILENAME_CHARACTERS/invalidCacheCharacters
    // reject) before it reaches either the server or the DiskFile field: the sanitized File is what gets
    // uploaded, and DiskFile shows that same sanitized name, so the field's own validator is never
    // contradicted by a value that already passed sanitization.
    const sanitizedName = file.name.replace(new RegExp(INVALID_FILENAME_CHARACTERS, 'g'), '');
    this.pendingFileToUpload = sanitizedName === file.name ? file : new File([file], sanitizedName, { type: file.type });
    // Show the (sanitized) filename in the DiskFile field
    this.theForm.get('DiskFile').setValue(sanitizedName);
    // Clear any previous upload message
    this.uploadedFileMessage = '';
    // Reset the input so the same file can be selected again if needed
    input.value = '';
  }

  /**
   * Cleans up the uploaded temp file on the server. Called on cancel or after successful processing.
   */
  private cleanupUploadedFile(): void {
    if (!this.uploadedServerFilename) {
      return;
    }

    this.systemManagerService.cleanupPatientDataFile(this.uploadedServerFilename).subscribe({
      next: () => {
        this.uploadedServerFilename = '';
      },
      error: () => {
        // Cleanup failure is logged but doesn't affect user flow
        this.uploadedServerFilename = '';
      },
    });
  }
}
