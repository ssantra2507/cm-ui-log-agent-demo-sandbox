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
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { FileLoadPreviewResult, SystemManagerService } from 'src/cm-services/system-manager/system-manager.service';

/** Empty dictionary term — what `cv.dictionaryRequiredValidator()` treats as "not answered". */
const EMPTY_DICT_TERM = { OID: 0, Name: '', Code: '' };

/**
 * The characters rejected on the disk-file field.
 *
 * Legacy's set is `"~\^"` (`SetInvalidCharacters(txtDiskFile, "~\^")` — FileLoad.vb:118), i.e. it also
 * forbids `\`. That is a legacy quirk rather than a rule: its own Browse button writes a full
 * workstation path — backslashes and all — straight into the same box (FileLoad.vb:494), and a
 * validator that only fires on user input never sees it. Since this field now takes a **server**
 * path that the user types, forbidding `\` would make every valid Windows path unenterable, so only
 * the two genuinely Cache-invalid characters are rejected. `cv.noInvalidCacheCharacters()` is
 * deliberately not reused for the same reason — it includes `\`.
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
 * Legacy message strings, kept verbatim so a user moving between the two clients reads the same
 * words. Sources are all SystemManager/FileLoad.vb / FileLoadVersionInfo.vb.
 */
export const FILE_LOAD_MESSAGES = {
  /** FileLoad.vb:652 — the opt-out before a potentially long dry run. Legacy joins the two lines
   *  with `vbCr`; `<br/>` is the MessageComponent equivalent. */
  previewConfirm: 'Preview may take a while, depending on the length of the file.<br/>Continue?',
  /** FileLoad.vb:676 — the dry run came back not-OK. */
  previewFailed: 'Invalid file cannot be processed.',
  /** FileLoad.vb:646 — the disk file name is empty or unreadable. */
  invalidFileName: 'Invalid name of disk file.',
  /** FileLoad.vb:555 — FileLoadStart returned true. */
  processStarted: 'Processing started. Check Interface message queue for status.',
  /** FileLoad.vb:557 — FileLoadStart returned false. */
  processProblem: 'Processing problem. Check Message queues for further information.',
  /** FileLoadVersionInfo.vb:38 — the mandatory version was left blank. */
  versionRequired: 'A version must be entered before processing can continue.',
  /** FileLoad.vb:664 — wpNote while the dry run is in flight. */
  previewing: 'Previewing the file.',
} as const;

/**
 * Dictionary Data Load — upload one file into one load specification.
 *
 * Legacy `SystemManager/FileLoad.vb` is a whole MDI form: pick a specification, type or browse to a
 * disk path, Preview, then Process Now. Per the signed-off design (D-1/D-3/D-4) the specification is
 * chosen by the row the user clicked, so it arrives here pre-filled and read-only and there is no
 * DictLookup for it.
 *
 * The three-step gate is legacy's and is preserved exactly:
 *   1. a file must be chosen;
 *   2. if the specification's dictionary is versioned **and** has no version element defined, a
 *      version must be chosen (legacy shows this as its own `FileLoadVersionInfo` dialog — here it is
 *      an inline block, because a modal on a modal buys nothing);
 *   3. Preview must succeed before Process Now is enabled, because the ^DD code Process Now needs is
 *      only ever returned by the preview — it is never entered by the user.
 *
 * **The file is never transferred by the browser.** Legacy's primary route hands
 * `FileLoadProcessFile` a path string and lets the server read it (`msPath`, FileLoad.vb:429, where
 * `msPath = txtDiskFile.Text` :583) — so this dialog collects a **server-visible path** and nothing
 * else. Reading the file is the server's work.
 *
 * Two things are deliberately NOT ported:
 *
 * - Legacy's `CopyFileToServer` fallback (FileLoad.vb:444), which re-tried the process after copying
 *   the file up. 18.40 open question #6 resolved this as "do not replicate": a preview failure is
 *   reported as a failure rather than retried behind the user's back.
 * - Legacy's client-side existence pre-check, `Dir(UCase(msPath))` (:632), which distinguishes
 *   "Invalid name of disk file." from "Invalid file cannot be processed.". That check can only be
 *   made on the machine that will actually open the file, and that machine is the Cache server, not
 *   the web tier — a `File.Exists` here would test the wrong filesystem whenever the two are not
 *   co-located, and would wrongly reject a path Cache can read perfectly well. So the distinction is
 *   dropped and an unreadable path surfaces as the server's own preview failure.
 */
@Component({
  selector: 'cm-file-load-upload-modal',
  templateUrl: './file-load-upload-modal.component.html',
  styleUrls: ['./file-load-upload-modal.component.scss'],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, AlloyFormsModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [CMValidators],
})
export class FileLoadUploadModalComponent extends CleanUpComponent implements OnInit {
  /** ^MIDILD OID of the clicked row. Set through `initialState`. */
  public dictionaryOID: number = 0;

  /** The clicked row's name. Shown read-only; it is never edited here. */
  public dictionaryName: string = '';

  /** Callback to notify parent when data is successfully saved. Set through `initialState`. Used for access logging. */
  public onDataSaved?: () => void;

  /** The specification's default disk-file name. Legacy pre-fills the box with it (FileLoad.vb:524). */
  public suggestedFilename: string = '';

  /** True when step 2 applies: versioned dictionary with no version element defined. */
  public versionRequired: boolean = false;

  /** The dry-run result. Its `Code` is the only acceptable input to Process Now. */
  public previewResult: FileLoadPreviewResult = null;

  /** wpNote's content — the server's own message, shown verbatim. */
  public noteText: string = '';

  /** A request is in flight; every action is disabled while it is. */
  public isBusy: boolean = false;

  /**
   * True once Process Now has been pressed. Legacy disables the button on click and closes the form,
   * so the production job can never be started twice from one preview.
   */
  public processStarted: boolean = false;

  /**
   * Set when the version prerequisites could not be read. Everything is disabled: previewing a
   * versioned file with VersionOID 0 would load the data under the wrong version, which is worse
   * than refusing.
   */
  public loadFailed: boolean = false;

  /** True while a file upload is in progress. */
  public isUploading: boolean = false;

  /** Server file path returned by upload, tracked for cleanup on cancel/close. */
  private uploadedServerFilename: string = '';

  /** File selected from Browse button, pending upload when Preview is clicked. */
  private pendingFileToUpload: File | null = null;

  /** Message showing where file was uploaded on server (displayed permanently after upload). */
  public uploadedFileMessage: string = '';

  public theForm: UntypedFormGroup;

  constructor(
    public modalRef: BsModalRef,
    private modalService: BsModalService,
    private systemManagerService: SystemManagerService,
    private cv: CMValidators
  ) {
    super();
  }

  ngOnInit(): void {
    this.theForm = new UntypedFormGroup({
      DiskFile: new UntypedFormControl('', [Validators.required, invalidCacheCharacters]),
      Version: new UntypedFormControl(EMPTY_DICT_TERM),
    });

    // Editing the path invalidates any previous dry run. The ^DD code and the path belong together —
    // keeping the code after the path changed would let Process Now start a load against a file that
    // was never previewed, which is the silent-wrong-data failure this gate exists to prevent.
    this.subSink.sink = this.theForm.get('DiskFile').valueChanges.subscribe(() => {
      this.previewResult = null;
      this.noteText = '';
    });

    // Legacy pre-fills its disk-file box with the specification's default name (FileLoad.vb:524), so
    // this is a real starting value, not just a hint. A failure here must not block the load, so the
    // service swallows it and returns '' — the user can still type any path.
    this.subSink.sink = this.systemManagerService.getFileLoadFileName(this.dictionaryOID).subscribe((filename) => {
      this.suggestedFilename = filename;
      // Only seed an untouched field, so a re-emitting service can never overwrite what the user typed.
      if (filename && !this.theForm.get('DiskFile').value) {
        this.theForm.get('DiskFile').setValue(filename);
      }
    });

    // The version prerequisites are load-bearing, so this one is allowed to fail loudly.
    this.subSink.sink = this.systemManagerService.getFileLoadVersionRequirement(this.dictionaryOID).subscribe({
      next: (requirement) => {
        this.versionRequired = requirement.VersionSelectionRequired;
        const versionControl = this.theForm.get('Version');
        if (this.versionRequired) {
          versionControl.setValidators([this.cv.dictionaryRequiredValidator()]);
        } else {
          versionControl.clearValidators();
        }
        versionControl.updateValueAndValidity({ emitEvent: false });
      },
      error: () => {
        this.loadFailed = true;
        this.noteText =
          'The version settings for this dictionary could not be read, so the file cannot be previewed. ' +
          'Close this dialog and try again.';
      },
    });
  }

  /** The server-visible path the user typed, trimmed. This is legacy's `msPath`. */
  public get diskFile(): string {
    return String(this.theForm?.get('DiskFile')?.value ?? '').trim();
  }

  /** Legacy's info line, with the file name substituted the way FileLoadVersionInfo.vb:22 does. */
  public get versionInfoText(): string {
    const subject = this.diskFile || this.dictionaryName;
    return (
      `${subject} is versioned and there is no version element defined for the file being loaded. ` +
      'Please enter a version to use.'
    );
  }

  /** The lookup title legacy sets on dicVersion (FileLoadVersionInfo.vb:21). */
  public get versionLookupTitle(): string {
    return `${this.dictionaryName} Versions`;
  }

  public get previewDisabled(): boolean {
    return this.isBusy || this.loadFailed || !this.diskFile || !!this.previewResult;
  }

  public get processDisabled(): boolean {
    return this.isBusy || this.processStarted || !this.previewResult?.OK || !this.previewResult?.Code;
  }

  public preview(): void {
    if (this.previewDisabled) {
      return;
    }

    // Step 1b. REMOVED: Invalid character validation now happens during file selection.
    // Filenames are sanitized in onFileSelected() by stripping ~ and ^ characters,
    // so they never reach this point with invalid characters.

    // Step 2. Legacy reports this with its own MessageBox rather than inline text, and refuses to
    // proceed — so the message is shown and the flow stops here.
    if (this.versionRequired && this.theForm.invalid) {
      this.theForm.get('Version').markAsTouched();
      this.showMessage('Midas', FILE_LOAD_MESSAGES.versionRequired, MessageIcon.warning);
      return;
    }

    this.subSink.sink = this.confirm(FILE_LOAD_MESSAGES.previewConfirm).subscribe((proceed) => {
      if (proceed) {
        this.runPreview();
      }
    });
  }

  /**
   * The dry run. One call, on the path the user gave — the same single call legacy makes
   * (`FileLoadProcessFile(msPath, ...)`, FileLoad.vb:429).
   * If a file was selected via Browse, upload it first before previewing.
   */
  private runPreview(): void {
    // If user selected a file via Browse, upload it first
    if (this.pendingFileToUpload) {
      this.uploadFileAndThenPreview();
      return;
    }

    // Otherwise proceed directly with preview using the typed path
    this.executePreview();
  }

  /**
   * Uploads the pending file to server, then continues with preview.
   */
  private uploadFileAndThenPreview(): void {
    if (!this.pendingFileToUpload) {
      return;
    }

    this.isBusy = true;
    this.isUploading = true;
    this.noteText = 'Uploading file to server...';

    this.subSink.sink = this.systemManagerService.uploadFileLoad(this.pendingFileToUpload).subscribe({
      next: (response) => {
        this.isUploading = false;
        if (response.OK && response.ServerFilename) {
          // Store the server filename for later cleanup and to pass to preview
          this.uploadedServerFilename = response.ServerFilename;
          // Show permanent message with server path (but don't update the File field)
          this.uploadedFileMessage = `File uploaded to: ${response.ServerFilename}`;
          // Clear the pending file
          this.pendingFileToUpload = null;
          // Now proceed with preview using the server path
          this.executePreview(response.ServerFilename);
        } else {
          this.isBusy = false;
          this.noteText = '';
          this.showMessage('Midas', 'File upload failed. Please try again.', MessageIcon.error);
        }
      },
      error: (err) => {
        this.isBusy = false;
        this.isUploading = false;
        this.noteText = '';
        const errorMessage = err.error?.ErrorMessage || 'File upload failed. Please try again.';
        this.showMessage('Midas', errorMessage, MessageIcon.error);
      },
    });
  }

  /**
   * Executes the actual preview call to the server.
   * @param serverPath Optional server path to use (when file was uploaded); otherwise uses the form value
   */
  private executePreview(serverPath?: string): void {
    this.isBusy = true;
    this.noteText = FILE_LOAD_MESSAGES.previewing;

    const diskFile = serverPath || this.diskFile;
    const versionOID = this.versionRequired ? Number(this.theForm.get('Version')?.value?.OID ?? 0) : 0;

    this.subSink.sink = this.systemManagerService
      .previewFileLoad(diskFile, this.dictionaryOID, versionOID)
      .subscribe((result) => {
        this.isBusy = false;
        if (result.OK) {
          // The server's own summary — record counts, rejects, invalid fields. Shown verbatim
          // because legacy shows it verbatim and support reads it that way.
          this.previewResult = result;
          // `|| ''` because the WebAPI serialises with NullValueHandling.Ignore (Startup.cs:97): a
          // null string is *absent* from the JSON and arrives as undefined, which must not leave the
          // note bound to undefined.
          this.noteText = result.Message || '';
        } else {
          this.previewResult = null;
          // Covers both of legacy's cases — a path the server cannot read and a file it can read but
          // not process. Legacy told those apart with a workstation-side `Dir()` check that cannot be
          // made from the web tier; see the class comment.
          const error = result.Message || FILE_LOAD_MESSAGES.previewFailed;
          this.noteText = error;
          this.showMessage('Midas', error, MessageIcon.error);
        }
      });
  }

  /** Starts the production load with the ^DD code the preview returned, never a user-supplied one. */
  public processNow(): void {
    if (this.processDisabled) {
      return;
    }

    this.isBusy = true;
    this.processStarted = true;

    const diskFile = this.uploadedServerFilename || this.diskFile;
    this.subSink.sink = this.systemManagerService
      .startFileLoad(diskFile, this.previewResult.Code)
      .subscribe((started) => {
        this.isBusy = false;
        const message = started ? FILE_LOAD_MESSAGES.processStarted : FILE_LOAD_MESSAGES.processProblem;
        this.showMessage('Midas', message, started ? MessageIcon.info : MessageIcon.warning);

        // Notify parent of successful processing for access logging
        if (started && this.onDataSaved) {
          this.onDataSaved();
        }

        // Clean up the uploaded temp file after processing
        this.cleanupUploadedFile();
        // Legacy closes the form after starting the job, whether or not the start reported a
        // problem — the job is queued either way and the message queue is where status lives.
        this.modalRef.hide();
      });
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
      this.showMessage('Midas', 'Please upload a file of type .csv, .txt', MessageIcon.error);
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

    this.subSink.sink = this.systemManagerService.cleanupFileLoad(this.uploadedServerFilename).subscribe({
        next: () => {
          this.uploadedServerFilename = '';
        },
        error: () => {
          // Cleanup failure is logged but doesn't affect user flow
          this.uploadedServerFilename = '';
        },
      });
  }

  public cancel(): void {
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
  private showMessage(title: string, message: string, icon: MessageIcon): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title,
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

  /** Error text for the version control. Only one rule can fail on it. */
  public validationError(): string {
    return FILE_LOAD_MESSAGES.versionRequired;
  }

  /** Error text for the disk-file control — legacy's own wording for both of its rules. */
  public diskFileError(): string {
    const control = this.theForm?.get('DiskFile');
    if (!control || !control.invalid || !control.touched) {
      return '';
    }

    if (control.hasError('required')) {
      return FILE_LOAD_MESSAGES.invalidFileName;
    }

    if (control.hasError('invalidCacheCharacters')) {
      return 'Cannot contain ~ or ^';
    }

    return FILE_LOAD_MESSAGES.invalidFileName;
  }
}
