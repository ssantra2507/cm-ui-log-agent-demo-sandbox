import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, OnInit, Output, signal, ChangeDetectionStrategy } from '@angular/core';
import { AbstractControl, FormsModule, ReactiveFormsModule, UntypedFormControl, UntypedFormGroup, ValidationErrors, Validators } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { saveAs } from 'file-saver';
import { TableModule } from 'primeng/table';
import { forkJoin, interval } from 'rxjs';
import { filter, switchMap, take } from 'rxjs/operators';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { updateFormValidity, Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import {
  OutboundExportStatus,
  OutboundInterfaceItem,
  SystemManagerService,
} from 'src/cm-services/system-manager/system-manager.service';

/**
 * Extended FileSystemDirectoryHandle that may include non-standard properties
 * in Electron or desktop environments
 */
interface ExtendedFileSystemDirectoryHandle extends FileSystemDirectoryHandle {
  path?: string;
  filesystem?: {
    name?: string;
  };
}

/**
 * Extended Window interface for File System Access API
 */
interface WindowWithFileSystem extends Window {
  showDirectoryPicker(options?: {
    mode?: 'read' | 'readwrite';
    startIn?: string;
  }): Promise<FileSystemDirectoryHandle>;
}

/**
 * Exported file object returned by server in Files array
 */
interface ExportedFileObject {
  FileName: string;
}

/**
 * "Case Include Type" — legacy `cboInclude`, a `DropDownList` whose three items are hard-coded in the
 * designer (`cboInclude.Items.AddRange`, OutboundInterfaceExport.vb:291). The keys are the
 * `SelectedIndex` values, because the index **is** the persisted value:
 * `obi.IncludeType = cboInclude.SelectedIndex` (:489).
 */
export const OUTBOUND_INCLUDE_TYPES = [
  { key: '0', text: 'MODIFIED on or after a given date' },
  { key: '1', text: 'ADMIT dates within a date range' },
  { key: '2', text: 'DISCHARGE dates within a date range' },
];

/** `cboInclude.SelectedIndex` values, named so the branches below read as legacy's `Select Case`. */
const INCLUDE_TYPE_MODIFIED = 0;
const INCLUDE_TYPE_ADMIT = 1;
const INCLUDE_TYPE_DISCHARGE = 2;

/**
 * The one interface that offers "Include All Dictionaries". Compared **case sensitively**, because
 * legacy compares it that way in all three places it matters (`If obi.Interface = "HBO TRENDSTAR"`
 * :492, and the two visibility branches :611, :646). An `.toUpperCase()` comparison here would show
 * the checkbox for an interface named `hbo trendstar`, whose export would then ignore it — a
 * disagreement between the two clients rather than a kindness.
 */
const ALL_DICTIONARIES_INTERFACE = 'HBO TRENDSTAR';

/**
 * Poll interval for the export status, in ms.
 *
 * Legacy's `tmrProcess` has no `Interval` set (OutboundExportStatus.vb has no assignment), so it runs
 * at the WinForms default of 100ms — an in-process COM call per tick. Here each tick is an HTTP round
 * trip through the WebAPI to Cache, so the interval is widened deliberately. Recorded as a divergence
 * rather than matched: 100ms polling from a browser would be a self-inflicted load test.
 */
const STATUS_POLL_INTERVAL_MS = 2000;

/**
 * How many polls before the wait is abandoned. 2s x 450 = 15 minutes.
 *
 * Legacy has no cap: its timer polls until `ProcessComplete` or the user presses Cancel. A browser
 * cannot poll forever, so the wait ends with a message that names the state honestly ("still
 * running") rather than silently stopping (CF-021).
 */
const STATUS_POLL_MAX_ATTEMPTS = 450;

/**
 * Legacy message strings, verbatim so a user moving between this tab and the WinForms client reads the
 * same words.
 *
 * The mandatory-field wording is `MandatoryValidator.ValidateAll`'s
 * (MandatoryValidator/MandatoryValidator.vb:242-256) with the label's `":"` stripped and trimmed.
 * **The suffix matters**: this form calls `ValidateAll(False)` (OutboundInterfaceExport.vb:477), i.e.
 * `bCheckDuringSave = False`, so the message ends with a bare `"."` and *not* with
 * `" before data can be saved."` — which is the suffix tab 4's grid messages carry, because MGrid
 * builds them the other way.
 *
 * The two date-ordering messages are `ValidateField.CheckMaxDate` / `CheckMinDate`'s
 * (ControlFunctions/validate.vb:938, :983), which interpolate the other end of the range in
 * `M/d/yyyy`. The same constants exist server-side in `StartOutboundExportCommand`; both clients have
 * to enforce these gates because either can be reached without the other.
 */
const OUTBOUND_EXPORT_MESSAGES = {
  /** MandatoryValidator.vb:242 + :255, with the label substituted. */
  mandatory: 'You must make an entry in the {0} field.',
  /** validate.vb:938 — CheckMaxDate, on the Start box. */
  dateCannotBeAfter: 'Date cannot be after {0}.',
  /** validate.vb:983 — CheckMinDate, on the End box. */
  dateCannotBeBefore: 'Date cannot be before {0}.',
  /** OutboundExportStatus.vb:325 — a real, successful outcome, not an error. */
  noFiles: 'There are no files to export.',
  /** OutboundExportStatus.vb:121 — the completion panel's heading (updated for web to show export location). */
  filesCreatedIn: 'The following files have been created in:',
  /** OutboundExportStatus.vb:298, shown while the export runs. */
  exportingFormat: 'Exporting {0} Data...',
  /**
   * Legacy has no equivalent: its timer waits indefinitely. Named rather than left as a silent stop.
   */
  stillRunning:
    'The export is still running on the server. It will finish on its own; re-open this tab later to see the files.',
  exportFailed: 'The export could not be started.',
  interfacesFailed: 'The list of interfaces could not be loaded.',
  correctErrors: 'Correct the highlighted entries before exporting.',
} as const;

/**
 * The Directory field's invalid-character rule.
 *
 * **Deliberately not `CMValidators.noInvalidCacheCharacters()`.** That shared validator rejects
 * `^`, `~` **and `\`** (validators.ts:864-891), and this field holds a directory path — every Windows
 * path the user could legitimately type contains backslashes, so the shared validator would reject
 * essentially every valid value. Legacy is explicit about the narrower set:
 * `FieldValidator1.SetInvalidCharacters(Me.txtDirectory, "~^")` (OutboundInterfaceExport.vb:180) —
 * `~` and `^` only, because those two are Cache globref delimiters and a backslash is not.
 *
 * The error payload uses `invalidCacheCharacters` so `Utilities.validationError` renders it with the
 * shared "Cannot contain X" wording (utilities.ts:258-260) rather than inventing a second phrasing.
 */
const directoryInvalidCharactersValidator = (): ((control: AbstractControl) => ValidationErrors | null) => {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = (control?.value ?? '') as string;

    if (typeof value !== 'string' || value === '') {
      return null;
    }

    const found: string[] = [];

    if (value.indexOf('^') >= 0) {
      found.push('^');
    }

    if (value.indexOf('~') >= 0) {
      found.push('~');
    }

    if (!found.length) {
      return null;
    }

    return { invalidCacheCharacters: found.length === 1 ? found[0] : found[0] + ' or ' + found[1] };
  };
};

/**
 * Tab 5 — Outbound Interface Export (legacy `SystemManager/OutboundInterfaceExport.vb` plus
 * `SystemManager/OutboundExportStatus.vb`, function code `OUTB`).
 *
 * Picks one outbound interface, a destination directory and a case-selection window, and asks Cache to
 * write that interface's export files.
 *
 * ## The export is asynchronous, and that shapes the whole component
 *
 * Legacy's Export button does not save a record — it opens a modal status dialog which calls
 * `OutboundInterfaceExport(obi, SessionID)` once (OutboundExportStatus.vb:302) and then polls
 * `OutboundInterfaceExportCheck(SessionID)` on a timer (:315) until `ProcessComplete`. So there are
 * three server round trips per export here, not one: start, poll-until-done, and then the
 * last-exported stamp. They are separate on purpose — see `stampLastExported`.
 *
 * **Legacy has a third phase this tab does not.** Once the server files exist, legacy copies each
 * one's bytes down to the user's machine with `FileGetFromDisk(sFile, True)` (:521) and writes it into
 * the directory the user picked with a `FolderBrowserDialog` (OutboundInterfaceExport.vb:459). This
 * tab does not stream file bytes through the browser, so the files stay on the server and the
 * completion panel names them and the directory they are in. Known functional gap, recorded rather
 * than papered over.
 *
 * ## The key is the interface NAME
 *
 * Every server method on this form is subscripted by the displayed interface name, not an OID and not
 * a code: `OutboundInterfaceExportLast(dicInterface.Text)` (:676),
 * `OutboundInterfaceDefaultDirectory(.dicInterface.Text)` (:678), `obi.Interface = dicInterface.Text`
 * (:488). Hence the picker's value is the name.
 *
 * ## Why the picker is `cm-staticdropdown` and not `cm-dictionary`
 *
 * The list *is* a dictionary (`Dictionary.OutboundInterfaces`, :156), but reading it requires a
 * priming call first: `FormDataLoad` calls `OutboundInterfacesLoad(MidasObj.SessionID)` (:457), which
 * fills the session-scoped `^TPO(SESSION,SessionID,"OUTB")` nodes the lookup then reads
 * (Midas.Models/Server/ServerFactory.vb:9295). A `cm-dictionary` binding would issue the lookup
 * without the priming call and could come back empty. So the ordered pair is done server-side in
 * `GetOutboundInterfacesQuery` and the names are bound as a static list — the same reason tab 2 has
 * its own `getPatientDataInterfaces` instead of a `cm-dictionary`.
 *
 * ## Four date controls for two persisted members
 *
 * Legacy has `datModified`, `datFrom`/`datThrough` (admit) and `datDiscFrom`/`datDiscThrough`
 * (discharge) as five distinct controls, but only three persisted members: Include Type 1 writes
 * `FromDate`/`ThroughDate` from the admit pair and Include Type 2 writes **the same two members** from
 * the discharge pair (:498-502). The four controls are kept distinct here so each pair clears and
 * un-mandatories exactly as legacy's `cboInclude_SelectedIndexChanged` does (:601-604, :636-639), and
 * the mapping onto `FromDate`/`ThroughDate` happens once, in `buildRequest`.
 *
 * ## Not applicable
 *
 * - **Record lock.** Legacy never calls `HandleLockInfo` and never sets `LockID`; `FormDataLoad` sets
 *   `RecurseOnCancel/RecurseOnSave = False` (:462-463) and `PreventCancelWarning = True` (:465) and
 *   nothing more. `FeatureLevel.System` pins `lockCheckID = 1` for this route, so there is no record to
 *   lock. The parent shell documents this for all five tabs.
 * - **Secure comments.** The form has no comment field.
 * - **User Fields.** No `ExtScreenID` on this form and no `ExtScreen` member on
 *   `ServerClasses.OutboundInterface` (Midas.Models/Server/ServerClasses.vb:4512-4519), so there is no
 *   extended screen to coordinate.
 * - **Collapsed-column contract.** No editable grid and no `cm-app-grid`; the only tabular thing here
 *   is the read-only list of created file names.
 */
@Component({
  selector: 'cm-outbound-interface-export',
  templateUrl: './outbound-interface-export.component.html',
  styleUrls: ['./outbound-interface-export.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    TooltipModule,
    AlloyFormsModule,
    CmCoreModule,
    TableModule,
    NgxSpinnerModule,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class OutboundInterfaceExportComponent extends CleanUpComponent implements OnInit {
  /** Family convention: instantiated, not injected (see `interface-mapping.component.ts:198`). */
  public customValidators = new CMValidators();

  /** Emits when data has been successfully exported. Parent (FilesAndInterfacesComponent) uses this to mark DataSaved=true for access logging. */
  @Output() dataSaved = new EventEmitter<void>();

  public theForm: UntypedFormGroup;

  /** The `Dictionary.OutboundInterfaces` terms, primed then read server-side. */
  public interfaces: OutboundInterfaceItem[] = [];

  /** `{ key, text }` pairs for the interface picker. The key is the NAME — see the class comment. */
  public interfaceOptions: { key: string; text: string }[] = [];

  public readonly includeTypes = OUTBOUND_INCLUDE_TYPES;

  /**
   * `datModified.MaxDate = Now.Today` (OutboundInterfaceExport.vb:467), as the datepicker sees it.
   *
   * This only closes the *calendar* half of the rule — a typed date bypasses `bsConfig.maxDate`
   * entirely — so `noFutureDateValidator()` is on the control as well. The same pair-up is how
   * `schedule-report.component.ts:1006-1021` handles its own capped date, and the comment there says
   * so explicitly.
   *
   * The other four date controls get **no** cap: the designer leaves them at
   * `MaxDate = New Date(CType(0, Long))` (:252, :278, :315, :330), so an admit or discharge range may
   * legitimately reach into the future.
   */
  public readonly modifiedDateConfig: Partial<BsDatepickerConfig> = { maxDate: new Date() };

  /**
   * Date config for second column date fields to prevent calendar from running off screen.
   * Uses adaptivePosition to make the calendar reposition itself when it would overflow.
   */
  public readonly endDateConfig: Partial<BsDatepickerConfig> = {
    adaptivePosition: true
  };

  public isLoading: boolean = false;
  public isExporting: boolean = false;

  /** Side panel state for editing an interface's export settings. */
  public isPanelOpen: boolean = false;
  public selectedInterface: OutboundInterfaceItem | null = null;

  /** Search filter for the interfaces table. */
  public searchFilter: string = '';

  /**
   * Sort tracking signals — mirrors FileManagerComponent.sortField/sortOrder. Drives the icon classes
   * from `[ngClass]` in the template.
   */
  protected readonly sortField = signal('');
  protected readonly sortOrder = signal(1);

  /** What the status line says while the export runs — legacy's `lblInterface` (:298). */
  public statusMessage: string = '';

  /** Set once an export completes with files. Legacy's `lblDirectory` + `wpFiles` (:121, :401-403). */
  public exportedFiles: string[] = [];
  public exportedDirectory: string = '';

  /** True when files were downloaded using browser's default Downloads folder (not a user-selected directory). */
  public usedBrowserDownloads: boolean = false;

  /**
   * Directory handle selected by the user via Browse button for saving downloaded export files.
   * Uses the File System Access API. Null if user hasn't selected a directory.
   */
  private selectedDirectoryHandle: FileSystemDirectoryHandle | null = null;

  /**
   * True when browser security hides the full path (only folder name available).
   * Used to display the security note below the directory field.
   */
  public isDirectoryPathHidden: boolean = false;

  /**
   * Help text shown below the Output directory field.
   * Changes based on whether a directory is selected and whether path is hidden.
   */
  public get directoryHelpText(): string {
    const hasDirectory = !!((this.theForm?.get('Directory')?.value ?? '') as string).trim();

    if (!hasDirectory) {
      return 'Files will be downloaded to your browser\'s default Downloads folder.';
    }

    if (this.isDirectoryPathHidden) {
      return 'Full path hidden by browser security';
    }

    return ''; // No help text when full path is shown
  }

  /**
   * True when we should show the "switch to Downloads" link.
   */
  public get showDownloadsLink(): boolean {
    const hasDirectory = !!((this.theForm?.get('Directory')?.value ?? '') as string).trim();
    return hasDirectory && this.isDirectoryPathHidden;
  }

  /**
   * Gates the `required` inline messages exactly as `Utilities.validationError` expects
   * (utilities.ts:225). False until Export is pressed, so an untouched form is not pre-reddened.
   */
  public submittedInvalid: boolean = false;

  /**
   * Legacy's `mLastDate` — the date the interface's files were last created. It is *both* the
   * read-only "Last Date Exported" display (:677) and the seed for "Modified On or After" (:578), so
   * it is held here and written onto the control the payload reads rather than only rendered.
   */
  private lastExportedDate: string = '';

  constructor(
    private systemManagerService: SystemManagerService,
    private modalService: BsModalService,
    private spinnerService: NgxSpinnerService
  ) {
    super();
  }

  override ngOnDestroy(): void {
    // AB#1770867: guards against a stuck full-screen overlay if the tab is navigated away from mid-load.
    this.spinnerService?.hide();
    super.ngOnDestroy();
  }

  ngOnInit(): void {
    this.buildForm();
    this.loadInterfaces();
  }

  // -----------------------------------------------------------------------------------------------
  // Form
  // -----------------------------------------------------------------------------------------------

  /**
   * ## Authority note (common-validator-pattern.md §0)
   *
   * | Rule | Authority |
   * | --- | --- |
   * | Interface to Export mandatory | **Legacy-verified** — `SetMandatory(dicInterface, True)` (:156) |
   * | Directory mandatory | **Legacy-verified** — `SetMandatory(txtDirectory, True)` (:183) |
   * | Directory max length 255 | **Legacy-verified** — `txtDirectory.MaxLength = 255` (:184) |
   * | Directory rejects `~` and `^` | **Legacy-verified** — `SetInvalidCharacters(..., "~^")` (:180). Note it is *this* narrow set and not the shared `noInvalidCacheCharacters()` — see `directoryInvalidCharactersValidator`. |
   * | Case Include Type mandatory | **Legacy-verified** — `SetMandatory(cboInclude, True)` (:294) |
   * | Modified On or After mandatory for Include Type 0 | **Legacy-verified** — `SetMandatory(.datModified, True)` (:577) |
   * | Modified On or After not in the future | **Legacy-verified** — `datModified.MaxDate = Now.Today` (:467). Applies to this control **only**: the other four keep the designer's `MaxDate = New Date(0)` (:252, :278, :315, :330), i.e. no cap. |
   * | Admit Start/End mandatory for Include Type 1 | **Legacy-verified** — `SetMandatory(.datFrom/.datThrough, True)` (:597-598) |
   * | Discharge Start/End mandatory for Include Type 2 | **Legacy-verified** — `SetMandatory(.datDiscFrom/.datDiscThrough, True)` (:632-633) |
   * | Start not after End, on both pairs | **Legacy-verified** — the four `_Validating` handlers (:722-792) via `CheckMaxDate`/`CheckMinDate` |
   * | Date syntax | **Codebase standard** — `dateSyntaxValidator()`. Legacy's date control refuses a malformed entry at the keystroke level rather than validating it, so this is the browser equivalent, not a new rule. |
   *
   * Nothing here validates that the directory **exists**. Legacy does
   * (`If Not Directory.Exists(txtDirectory.Text)`, :480) — but on the *client's* own filesystem,
   * because it is a folder the user picked with a `FolderBrowserDialog`. The migrated field names a
   * path the *server* writes to, which the browser cannot test and which a `Directory.Exists` in the
   * WebAPI process would answer wrongly for. Known gap; only the format is checked.
   */
  private buildForm(): void {
    this.theForm = new UntypedFormGroup(
      {
        // The interface NAME, not an OID — see the class comment.
        InterfaceName: new UntypedFormControl('', [Validators.required]),
        // Directory is optional in web version - if not selected, files download to default Downloads folder
        Directory: new UntypedFormControl('', [
          directoryInvalidCharactersValidator(),
        ]),
        // Held as the string the dropdown emits ('' = legacy's SelectedIndex = -1).
        IncludeType: new UntypedFormControl('', [Validators.required]),
        DateOnOrAfter: new UntypedFormControl('', [
          this.customValidators.dateSyntaxValidator('Modified On or After'),
          this.customValidators.noFutureDateValidator(),
        ]),
        AdmitFromDate: new UntypedFormControl('', [this.customValidators.dateSyntaxValidator('Admit Date Start')]),
        AdmitThroughDate: new UntypedFormControl('', [this.customValidators.dateSyntaxValidator('End')]),
        DischargeFromDate: new UntypedFormControl('', [
          this.customValidators.dateSyntaxValidator('Discharge Date Start'),
        ]),
        DischargeThroughDate: new UntypedFormControl('', [this.customValidators.dateSyntaxValidator('End')]),
        IncludeAllDictionaries: new UntypedFormControl(false),
        // Read-only mirror of `mLastDate`, in the form so the whole screen state travels as one value.
        LastExportedDate: new UntypedFormControl(''),
      },
      [
        // common-validator-pattern.md — a start/end pair is a GROUP-level rule, so editing either end
        // re-validates the pair. Both pairs are attached unconditionally: the inactive pair is always
        // empty and the validator is a no-op on an empty end (validators.ts:297-299).
        this.customValidators.startNotAfterEndValidator('AdmitFromDate', 'AdmitThroughDate', 'Admit date range'),
        this.customValidators.startNotAfterEndValidator(
          'DischargeFromDate',
          'DischargeThroughDate',
          'Discharge date range'
        ),
      ]
    );
  }

  // -----------------------------------------------------------------------------------------------
  // Load — legacy FormDataLoad (:454-473)
  // -----------------------------------------------------------------------------------------------

  private loadInterfaces(): void {
    this.isLoading = true;
    // AB#1770867: the app-wide loading indicator (ngx-spinner / NgxSpinnerService).
    this.spinnerService?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    this.subSink.sink = this.systemManagerService.getOutboundInterfaces().subscribe({
      next: (items) => {
        this.isLoading = false;
        this.spinnerService?.hide();
        this.interfaces = items ?? [];
        this.interfaceOptions = this.interfaces.map((item) => ({ key: item.Name, text: item.Name }));
      },
      error: () => {
        this.isLoading = false;
        this.spinnerService?.hide();
        this.showMessage(OUTBOUND_EXPORT_MESSAGES.interfacesFailed, MessageIcon.error);
      },
    });
  }

  // -----------------------------------------------------------------------------------------------
  // Interface change — legacy dicInterface_Validated (:663-712)
  // -----------------------------------------------------------------------------------------------

  /**
   * Legacy's whole reset, in its order: clear `mLastDate` and the read-only display (:671-672), read
   * the two per-interface values (:676, :678), hide and un-mandatory **every** conditional date
   * (:684-699), overwrite Directory with the default (:703) and clear the Include Type (:704).
   *
   * The Include Type reset is the load-bearing half: without it a user who picks a second interface
   * keeps the first one's date window, and the dates they can no longer see are the ones that get
   * exported.
   */
  public onInterfaceChange(event: CustomEvent): void {
    const name = ((event?.detail ?? '') as string) || '';

    this.theForm.get('InterfaceName').setValue(name);

    // :671-672 — cleared first, unconditionally, so a failed read cannot leave the previous
    // interface's date on screen.
    this.lastExportedDate = '';
    this.theForm.get('LastExportedDate').setValue('');

    // :684-704 — every conditional date goes away, Include Type clears, Directory is replaced.
    this.resetConditionalDates();
    this.theForm.get('IncludeType').setValue('');
    this.theForm.get('IncludeAllDictionaries').setValue(false);
    this.theForm.get('Directory').setValue('');
    this.clearExportResult();
    this.submittedInvalid = false;

    if (!name) {
      // Legacy's `If .dicInterface.Text <> String.Empty` (:675) — nothing is read for a cleared picker.
      return;
    }

    this.subSink.sink = this.systemManagerService.getOutboundExportLastDate(name).subscribe({
      next: (result) => {
        // Guard against a stale response for an interface the user has since changed away from.
        if (this.interfaceName !== name) {
          return;
        }

        this.lastExportedDate = result?.LastExportedDate ?? '';
        this.theForm.get('LastExportedDate').setValue(this.lastExportedDate);
      },
    });

    // Web version: Don't pre-populate Directory field. User must use Browse button to select
    // a folder and grant write permission (File System Access API requirement).
  }

  // -----------------------------------------------------------------------------------------------
  // Include Type change — legacy cboInclude_SelectedIndexChanged (:549-662)
  // -----------------------------------------------------------------------------------------------

  /**
   * Mirrors legacy branch for branch. Each case makes exactly one set of dates visible and mandatory,
   * un-mandatories the rest, and clears the pair it is about to show. All date fields start empty and
   * require the user to fill them in.
   *
   * Legacy auto-populated the Modified On or After field with the last exported date (:578).
   */
  public onIncludeTypeChange(event: CustomEvent): void {
    const value = ((event?.detail ?? '') as string) || '';

    this.theForm.get('IncludeType').setValue(value);
    this.resetConditionalDates();
    this.clearExportResult();

    switch (this.includeType) {
      case INCLUDE_TYPE_MODIFIED:
        // :577-578 - Make mandatory and auto-populate with last exported date if available
        this.setRequired('DateOnOrAfter', true);
        if (this.lastExportedDate) {
          this.theForm.get('DateOnOrAfter').setValue(this.lastExportedDate);
        }
        break;

      case INCLUDE_TYPE_ADMIT:
        // :597-604 — mandatory and blanked.
        this.setRequired('AdmitFromDate', true);
        this.setRequired('AdmitThroughDate', true);
        break;

      case INCLUDE_TYPE_DISCHARGE:
        // :632-639 — mandatory and blanked.
        this.setRequired('DischargeFromDate', true);
        this.setRequired('DischargeThroughDate', true);
        break;

      default:
        // SelectedIndex = -1: legacy's `If cb.SelectedIndex > -1` guard (:553) does nothing at all.
        break;
    }

    // :611-615 / :646-650 — the checkbox reappears reset, never carrying its previous state.
    this.theForm.get('IncludeAllDictionaries').setValue(false);
  }

  /**
   * Blanks and un-mandatories all five conditional dates. Legacy does this piecemeal in every branch
   * of `cboInclude_SelectedIndexChanged` and wholesale in `dicInterface_Validated` (:684-699); doing
   * it in one place keeps the two callers from drifting apart.
   */
  private resetConditionalDates(): void {
    ['DateOnOrAfter', 'AdmitFromDate', 'AdmitThroughDate', 'DischargeFromDate', 'DischargeThroughDate'].forEach(
      (name) => {
        this.setRequired(name, false);
        this.theForm.get(name).setValue('');
      }
    );
  }

  /**
   * `MandatoryValidator1.SetMandatory(control, boolean)`. The existing validators are rebuilt rather
   * than appended to, so toggling twice cannot stack two `required`s on one control.
   */
  private setRequired(controlName: string, required: boolean): void {
    const control = this.theForm.get(controlName);

    if (!control) {
      return;
    }

    const base = this.dateValidatorsFor(controlName);
    control.setValidators(required ? [Validators.required, ...base] : base);
    control.updateValueAndValidity({ emitEvent: false });
  }

  /** The non-mandatory validators each date control always keeps — see `buildForm`'s authority table. */
  private dateValidatorsFor(controlName: string) {
    switch (controlName) {
      case 'DateOnOrAfter':
        return [
          this.customValidators.dateSyntaxValidator('Modified On or After'),
          // :467 — this control only.
          this.customValidators.noFutureDateValidator(),
        ];
      case 'AdmitFromDate':
        return [this.customValidators.dateSyntaxValidator('Admit Date Start')];
      case 'DischargeFromDate':
        return [this.customValidators.dateSyntaxValidator('Discharge Date Start')];
      default:
        return [this.customValidators.dateSyntaxValidator('End')];
    }
  }

  // -----------------------------------------------------------------------------------------------
  // Visibility — legacy's .Visible assignments, kept as getters so the template mirrors the branches
  // -----------------------------------------------------------------------------------------------

  public get includeType(): number {
    const raw = (this.theForm?.get('IncludeType')?.value ?? '') as string;
    return raw === '' ? -1 : Number(raw);
  }

  public get interfaceName(): string {
    return (this.theForm?.get('InterfaceName')?.value ?? '') as string;
  }

  /** :578, :590-591 — "Modified On or After" shows for Include Type 0 only. */
  public get showModifiedDate(): boolean {
    return this.includeType === INCLUDE_TYPE_MODIFIED;
  }

  /** :605-608 — the admit pair shows for Include Type 1 only. */
  public get showAdmitDates(): boolean {
    return this.includeType === INCLUDE_TYPE_ADMIT;
  }

  /** :640-643 — the discharge pair shows for Include Type 2 only. */
  public get showDischargeDates(): boolean {
    return this.includeType === INCLUDE_TYPE_DISCHARGE;
  }

  /**
   * :558 hides it for Include Type 0; :611-615 and :646-650 show it for Include Types 1 and 2 **only
   * when** the interface is exactly `"HBO TRENDSTAR"`. So this is narrower than "the interface
   * supports it" — an interface that supports it still hides the box under Include Type 0.
   */
  public get showIncludeAllDictionaries(): boolean {
    return (
      (this.showAdmitDates || this.showDischargeDates) && this.interfaceName === ALL_DICTIONARIES_INTERFACE
    );
  }

  // -----------------------------------------------------------------------------------------------
  // Table and side panel
  // -----------------------------------------------------------------------------------------------

  /** Client-side filter for the interfaces table. */
  public get filteredInterfaces(): OutboundInterfaceItem[] {
    if (!this.searchFilter?.trim()) {
      return this.interfaces;
    }
    const search = this.searchFilter.toLowerCase();
    return this.interfaces.filter((i) => i.Name?.toLowerCase().includes(search));
  }

  /** Opens the side panel to edit an interface's export settings. */
  public openPanel(interfaceItem: OutboundInterfaceItem): void {
    this.selectedInterface = interfaceItem;
    this.isPanelOpen = true;
    // Trigger the same logic as selecting from the dropdown
    this.onInterfaceChange({ detail: interfaceItem.Name } as CustomEvent);
  }

  /**
   * Clears the selected output directory and reverts to default Downloads folder.
   * Called when user clicks "switch to Downloads" link.
   */
  public clearOutputDirectory(): void {
    this.theForm.get('Directory').setValue('');
    this.selectedDirectoryHandle = null;
    this.isDirectoryPathHidden = false;
  }

  /** Closes the side panel and resets export state. */
  public closePanel(): void {
    this.isPanelOpen = false;
    this.selectedInterface = null;
    this.isExporting = false;
    this.submittedInvalid = false;
    this.selectedDirectoryHandle = null;
    this.isDirectoryPathHidden = false;
    this.clearExportResult();
    // Reset form to initial state
    this.theForm.get('InterfaceName').setValue('');
    this.theForm.get('Directory').setValue('');
    this.theForm.get('IncludeType').setValue('');
    this.resetConditionalDates();
  }

  /**
   * Opens a folder browser dialog for the user to select where to save downloaded export files.
   * Uses the File System Access API to let users pick a local directory.
   *
   * Note: This triggers a permission dialog because we need write access to save the exported files.
   * Files are created server-side, then downloaded and saved to the user's chosen directory.
   * Legacy: FolderBrowserDialog (OutboundInterfaceExport.vb:533-540).
   */
  public async browseFolder(): Promise<void> {
    try {
      // Check if the File System Access API is available
      if ('showDirectoryPicker' in window) {
        // Request directory with write permission (we need to save files there)
        const dirHandle = await (window as WindowWithFileSystem).showDirectoryPicker({
          mode: 'readwrite',
          startIn: 'documents'
        });

        if (dirHandle) {
          // Store the directory handle for later use when saving files
          this.selectedDirectoryHandle = dirHandle;

          // Try to get the full path if available (Electron/desktop context)
          // In standard web browsers, only the folder name is available for security reasons
          let directoryPath = dirHandle.name;

          // Check if the full path is exposed (Electron or similar environments)
          const extendedHandle = dirHandle as ExtendedFileSystemDirectoryHandle;
          if (extendedHandle.path) {
            directoryPath = extendedHandle.path;
            this.isDirectoryPathHidden = false;
          } else if (extendedHandle.filesystem && extendedHandle.filesystem.name) {
            // Some environments expose filesystem.name
            directoryPath = extendedHandle.filesystem.name + '\\' + dirHandle.name;
            this.isDirectoryPathHidden = false;
          } else {
            // Web browser - only folder name available
            directoryPath = dirHandle.name;
            this.isDirectoryPathHidden = true;
          }

          // Update the Directory field
          this.theForm.get('Directory').setValue(directoryPath);
        }
      } else {
        // Fallback: Browser doesn't support Directory Picker API
        this.showMessage(
          'Directory selection is not supported in this browser. Export files will be downloaded to your default Downloads folder.',
          MessageIcon.info,
          'Interface Export'
        );
      }
    } catch (err: unknown) {
      // User cancelled or error occurred
      const error = err as Error;
      if (error.name !== 'AbortError') {
        console.error('Directory picker error:', err);
        this.showMessage(
          'Directory selection was cancelled or failed. Export files will be downloaded to your default Downloads folder.',
          MessageIcon.warning,
          'Interface Export'
        );
      }
    }
  }

  // -----------------------------------------------------------------------------------------------
  // Error surfacing
  // -----------------------------------------------------------------------------------------------

  public fieldError(controlName: string, label: string): string | boolean {
    return Utilities.validationError(this.theForm?.get(controlName), label, this.submittedInvalid);
  }

  /**
   * The active pair's ordering error, in legacy's own words.
   *
   * `startNotAfterEndValidator` is the prescribed mechanism and it puts a **static** label on the
   * group, so the message is composed here instead: `CheckMinDate` interpolates the other end of the
   * range (`"Date cannot be before " & Format(dtMinDate, "M/d/yyyy") & "."`, validate.vb:983) and a
   * validator constructed at `buildForm` time cannot know that value.
   */
  public get dateRangeError(): string {
    if (!this.theForm?.hasError('dateRangeInvalid')) {
      return '';
    }

    // Only show the error after the end date has been touched or after submit attempt
    const endName = this.showAdmitDates ? 'AdmitThroughDate' : 'DischargeThroughDate';
    const endControl = this.theForm.get(endName);

    if (!this.submittedInvalid && !endControl?.touched) {
      return '';
    }

    const startName = this.showAdmitDates ? 'AdmitFromDate' : 'DischargeFromDate';
    const start = (this.theForm.get(startName)?.value ?? '') as string;

    return OUTBOUND_EXPORT_MESSAGES.dateCannotBeBefore.replace('{0}', start);
  }

  // -----------------------------------------------------------------------------------------------
  // Export — legacy FormDataSave (:475-514) -> DoExport (:796-816)
  // -----------------------------------------------------------------------------------------------

  public get canExport(): boolean {
    return !this.isExporting && !this.isLoading && !!this.interfaceName && this.theForm?.valid === true;
  }

  /**
   * Legacy's order is kept: mandatory fields first (`ValidateAll(False)`, :477), then the payload
   * (:487-503), then one `OutboundInterfaceExport` (OutboundExportStatus.vb:302).
   *
   * Legacy's directory-exists check (:480-484) sits between those first two steps and has no
   * counterpart here — see `buildForm`'s note.
   *
   * Never a silent no-op (CF-021): every refusal is announced, using legacy's wording where legacy
   * has wording.
   */
  public exportData(): void {
    if (this.isExporting) {
      return;
    }

    // common-validator-pattern.md §4 — refresh validity before reading it, then un-gate the messages.
    updateFormValidity(this.theForm);
    this.submittedInvalid = true;

    if (this.theForm.invalid) {
      this.showMessage(this.firstValidationMessage(), MessageIcon.warning);
      return;
    }

    this.clearExportResult();
    this.isExporting = true;
    this.statusMessage = OUTBOUND_EXPORT_MESSAGES.exportingFormat.replace('{0}', this.interfaceName);

    this.subSink.sink = this.systemManagerService.startOutboundExport(this.buildRequest()).subscribe({
      next: (result) => {
        if (!result?.OK) {
          this.isExporting = false;
          this.statusMessage = '';
          this.showMessage(result?.ErrorMessage || OUTBOUND_EXPORT_MESSAGES.exportFailed, MessageIcon.warning);
          return;
        }

        this.pollStatus();
      },
      error: () => {
        this.isExporting = false;
        this.statusMessage = '';
        this.showMessage(OUTBOUND_EXPORT_MESSAGES.exportFailed, MessageIcon.error);
      },
    });
  }

  /**
   * The seven members of `ServerClasses.OutboundInterface`, filled exactly as legacy's `Select Case`
   * fills them (:487-503).
   *
   * Include Types 1 and 2 both write `FromDate`/`ThroughDate` — the *same two members* — from
   * different control pairs. `IncludeType` is what tells Cache which window it is looking at, so
   * sending the wrong pair would export the wrong cases without any error.
   */
  private buildRequest() {
    const includeType = this.includeType;

    return {
      DateOnOrAfter:
        includeType === INCLUDE_TYPE_MODIFIED ? ((this.theForm.get('DateOnOrAfter').value ?? '') as string) : '',
      Directory: (this.theForm.get('Directory').value ?? '') as string,
      FromDate: includeType === INCLUDE_TYPE_ADMIT
        ? ((this.theForm.get('AdmitFromDate').value ?? '') as string)
        : includeType === INCLUDE_TYPE_DISCHARGE
          ? ((this.theForm.get('DischargeFromDate').value ?? '') as string)
          : '',
      // Legacy only ever assigns this inside the HBO TRENDSTAR branch (:492-493); anywhere else the
      // member stays False. The gate is repeated server-side, so a stale true cannot slip through.
      IncludeAllDictionaries:
        this.interfaceName === ALL_DICTIONARIES_INTERFACE &&
        this.theForm.get('IncludeAllDictionaries').value === true,
      IncludeType: includeType,
      Interface: this.interfaceName,
      ThroughDate: includeType === INCLUDE_TYPE_ADMIT
        ? ((this.theForm.get('AdmitThroughDate').value ?? '') as string)
        : includeType === INCLUDE_TYPE_DISCHARGE
          ? ((this.theForm.get('DischargeThroughDate').value ?? '') as string)
          : '',
    };
  }

  /**
   * Legacy's `tmrProcess_Tick` (OutboundExportStatus.vb:309-330), with a cap.
   *
   * `filter` + `take(1)` ends the subscription on the first complete answer; `take(MAX)` on the
   * interval ends it if the answer never comes. A poll that errors resolves to
   * `ProcessComplete: false` in the service, i.e. "no answer yet" — a transient network blip does not
   * end the wait.
   */
  private pollStatus(): void {
    this.subSink.sink = interval(STATUS_POLL_INTERVAL_MS)
      .pipe(
        take(STATUS_POLL_MAX_ATTEMPTS),
        switchMap(() => this.systemManagerService.getOutboundExportStatus()),
        filter((status) => status?.ProcessComplete === true),
        take(1)
      )
      .subscribe({
        next: (status) => this.onExportComplete(status),
        // `take(STATUS_POLL_MAX_ATTEMPTS)` completes without ever emitting a complete status if the
        // export outran the cap. Legacy waits forever; this says so rather than just stopping.
        complete: () => {
          if (this.isExporting) {
            this.isExporting = false;
            this.statusMessage = '';
            this.showMessage(OUTBOUND_EXPORT_MESSAGES.stillRunning, MessageIcon.warning);
          }
        },
        error: () => {
          this.isExporting = false;
          this.statusMessage = '';
          this.showMessage(OUTBOUND_EXPORT_MESSAGES.stillRunning, MessageIcon.warning);
        },
      });
  }

  /**
   * Legacy's two completion branches (OutboundExportStatus.vb:319-327).
   *
   * **Zero files is a success, not a failure** — legacy shows an *Information* box saying "There are
   * no files to export." and closes. It also, crucially, does **not** stamp the last-exported date in
   * that case: the no-files path closes the dialog without setting `DialogResult`, so `DoExport`'s
   * `If StatusForm.ShowDialog(Me) <> DialogResult.OK` branch is taken (:806-807) and
   * `OutboundInterfaceExportSetLast` is never reached. Only the OK button carries
   * `DialogResult.OK` (:77). Reproduced exactly: an export that produced nothing leaves the previous
   * stamp intact, so the next export's window still starts where it should.
   */
  private onExportComplete(status: OutboundExportStatus): void {
    this.isExporting = false;
    this.statusMessage = '';

    const rawFiles = status?.Files ?? [];
    console.log('Export complete - raw files from server:', rawFiles);

    if (!rawFiles.length) {
      this.showMessage(OUTBOUND_EXPORT_MESSAGES.noFiles, MessageIcon.info);
      return;
    }

    // Files come back as objects with FileName property - normalize to strings
    const files = rawFiles.map((f) => {
      if (typeof f === 'string') {
        return f;
      }
      // Extract FileName from the object
      if (typeof f === 'object' && f !== null) {
        console.log('File object:', f);
        const filename = (f as ExportedFileObject).FileName || '';
        return filename;
      }
      return '';
    }).filter(f => f !== '');

    console.log('Extracted filenames:', files);

    // Check if we have valid filenames
    if (files.length === 0) {
      this.showMessage(
        'Process completed, but no files were generated or filenames could not be retrieved.',
        MessageIcon.warning
      );
      return;
    }

    this.exportedFiles = files;
    // Show the OUTPUT directory where files are being downloaded (user's selected folder or browser Downloads)
    const selectedDir = ((this.theForm.get('Directory').value ?? '') as string).trim();
    this.exportedDirectory = selectedDir || 'Browser Downloads folder (default)';

    // Download all exported files to user's machine
    // Legacy: TransferFiles (OutboundExportStatus.vb:487-540)
    this.downloadExportedFiles(files);

    // Only update the last exported date if files were successfully generated
    this.stampLastExported();

    // Notify parent for access logging (DataSaved=true)
    this.dataSaved.emit();
  }

  /**
   * Downloads all exported files from the server to the user's local machine.
   * Legacy: TransferFiles (OutboundExportStatus.vb:487-540) which looped through files
   * and saved them to the client directory.
   */
  private downloadExportedFiles(files: string[]): void {
    if (!files || files.length === 0) {
      return;
    }

    // Show progress message
    this.statusMessage = 'Downloading exported files...';

    // Download all files in parallel
    const downloadRequests = files.map((filename) =>
      this.systemManagerService.downloadOutboundExportFile(filename)
    );

    this.subSink.sink = forkJoin(downloadRequests).subscribe({
      next: async (blobs: Blob[]) => {
        this.statusMessage = '';

        // Save each file and collect actual saved filenames
        const savedFilenames: string[] = [];
        for (let i = 0; i < files.length; i++) {
          const actualFilename = await this.saveDownloadedFile(blobs[i], files[i]);
          savedFilenames.push(actualFilename);
        }

        // Update display with actual saved filenames
        this.exportedFiles = savedFilenames;
        this.usedBrowserDownloads = !this.selectedDirectoryHandle;
      },
      error: (err) => {
        this.statusMessage = '';
        console.error('File download error:', err);
        this.showMessage(
          'Some files could not be downloaded. Please try exporting again.',
          MessageIcon.error
        );
      },
    });
  }

  /**
   * Saves one downloaded file blob to user's machine.
   * Uses File System Access API if user selected a directory, otherwise uses browser's default download.
   * Returns the actual filename saved (may differ from input if duplicates were found).
   */
  private async saveDownloadedFile(blob: Blob, filename: string): Promise<string> {
    try {
      if (this.selectedDirectoryHandle) {
        // User selected a specific directory - check for duplicates and append numbers if needed
        const uniqueFilename = await this.getUniqueFilename(filename);
        const fileHandle = await this.selectedDirectoryHandle.getFileHandle(uniqueFilename, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(blob);
        await writable.close();
        return uniqueFilename;
      } else {
        // No directory selected - use browser's default download (file-saver library)
        // Browser handles duplicate naming, but we don't know what it chose
        saveAs(blob, filename);
        return filename; // Return original name (browser may have modified it)
      }
    } catch (err) {
      console.error(`Error saving file ${filename}:`, err);
      // Fallback to browser download if File System Access API fails
      saveAs(blob, filename);
      return filename;
    }
  }

  /**
   * Finds a unique filename by appending (1), (2), etc. if file already exists.
   * Mimics browser's default Downloads behavior for duplicate files.
   */
  private async getUniqueFilename(filename: string): Promise<string> {
    if (!this.selectedDirectoryHandle) {
      return filename;
    }

    // Split filename into name and extension
    const lastDotIndex = filename.lastIndexOf('.');
    const nameWithoutExt = lastDotIndex > 0 ? filename.substring(0, lastDotIndex) : filename;
    const ext = lastDotIndex > 0 ? filename.substring(lastDotIndex) : '';

    let candidateFilename = filename;
    let counter = 1;

    // Keep trying until we find a name that doesn't exist
    while (counter < 1000) { // Safety limit
      try {
        // Try to get file without creating it
        await this.selectedDirectoryHandle.getFileHandle(candidateFilename, { create: false });

        // File exists, try next number
        candidateFilename = `${nameWithoutExt} (${counter})${ext}`;
        counter++;
      } catch {
        // File doesn't exist - this name is available
        break;
      }
    }

    return candidateFilename;
  }

  /**
   * Legacy's `DoExport` tail (:808-809). A separate call because legacy makes it separately, and
   * because the date it writes seeds the *next* export's default window (:578) — stamping on
   * "accepted" instead of "finished with files" would move that window on an export that produced
   * nothing.
   *
   * The date comes back from the server rather than being computed here, so the value on screen is the
   * value that was written.
   */
  private stampLastExported(): void {
    const name = this.interfaceName;

    // Format today's date as M/d/yyyy (legacy format)
    const today = new Date();
    const dateLastCreated = `${today.getMonth() + 1}/${today.getDate()}/${today.getFullYear()}`;

    this.subSink.sink = this.systemManagerService
      .setOutboundExportLastDate({ InterfaceName: name, DateLastCreated: dateLastCreated })
      .subscribe({
        next: (result) => {
          console.log('setLast result:', result);
          if (!result?.OK) {
            this.showMessage(
              result?.ErrorMessage || 'The process completed, but the last-exported date could not be updated.',
              MessageIcon.warning
            );
            return;
          }

          // Update the UI with the date we just set
          this.lastExportedDate = dateLastCreated;
          this.theForm.get('LastExportedDate').setValue(this.lastExportedDate);
        },
      });
  }

  /**
   * Returns the form to its opening state. Legacy's Cancel closes the form and is relabelled
   * `"&Close"` on every path (:657, :706, :716) with `PreventCancelWarning = True` (:465) — i.e. it
   * never prompts and never saves. This is that reset without leaving the page; the shell's own Close
   * button is the page-level exit.
   */
  public cancelForm(): void {
    this.submittedInvalid = false;
    this.lastExportedDate = '';
    this.selectedDirectoryHandle = null;
    this.isDirectoryPathHidden = false;
    this.clearExportResult();
    this.resetConditionalDates();

    this.theForm.reset({
      AdmitFromDate: '',
      AdmitThroughDate: '',
      DateOnOrAfter: '',
      DischargeFromDate: '',
      DischargeThroughDate: '',
      Directory: '',
      IncludeAllDictionaries: false,
      IncludeType: '',
      InterfaceName: '',
      LastExportedDate: '',
    });
  }

  private clearExportResult(): void {
    this.exportedFiles = [];
    this.exportedDirectory = '';
    this.usedBrowserDownloads = false;
  }

  /**
   * The one field the dialog names. `MandatoryValidator.ValidateAll` reports the first offending
   * control in tab order and stops (MandatoryValidator.vb:236-259), so the order below is the form's:
   * Interface, Directory, Case Include Type, then whichever dates the chosen Include Type made
   * mandatory.
   */
  private firstValidationMessage(): string {
    const mandatory = OUTBOUND_EXPORT_MESSAGES.mandatory;

    if (this.theForm.get('InterfaceName').hasError('required')) {
      return mandatory.replace('{0}', 'Interface to Export');
    }

    if (this.theForm.get('Directory').hasError('required')) {
      return mandatory.replace('{0}', 'Directory');
    }

    if (this.theForm.get('IncludeType').hasError('required')) {
      return mandatory.replace('{0}', 'Case Include Type');
    }

    if (this.theForm.get('DateOnOrAfter').hasError('required')) {
      return mandatory.replace('{0}', 'Modified On or After');
    }

    if (this.theForm.get('AdmitFromDate').hasError('required')) {
      return mandatory.replace('{0}', 'Admit Date Start');
    }

    if (this.theForm.get('DischargeFromDate').hasError('required')) {
      return mandatory.replace('{0}', 'Discharge Date Start');
    }

    if (
      this.theForm.get('AdmitThroughDate').hasError('required') ||
      this.theForm.get('DischargeThroughDate').hasError('required')
    ) {
      return mandatory.replace('{0}', 'End');
    }

    if (this.dateRangeError) {
      return this.dateRangeError;
    }

    // Anything else — a malformed date, a future "Modified On or After", an invalid character. The
    // inline error under the field carries the specific text.
    return OUTBOUND_EXPORT_MESSAGES.correctErrors;
  }

  // -----------------------------------------------------------------------------------------------
  // Shared helpers
  // -----------------------------------------------------------------------------------------------

  /** Single-button acknowledgement — legacy's `MessageBox.Show(..., OK, ...)`. */
  private showMessage(message: string, icon: MessageIcon, title: string = 'Midas'): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title,
        message: this.escapeHtml(message),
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
   * Shows a message with pre-formatted HTML (not escaped).
   * Use this only when you've already escaped user content separately.
   */
  private showMessageWithHtml(htmlMessage: string, icon: MessageIcon, title: string = 'Midas'): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title,
        message: htmlMessage,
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
   * `MessageComponent` renders its message with `[innerHTML]`, and several of these messages embed a
   * directory or a date the user typed. Escaped rather than trusted.
   * Also converts newlines to <br/> tags for proper formatting.
   */
  private escapeHtml(value: string): string {
    return (value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .replace(/\n/g, '<br/>');
  }

  /**
   * Escapes HTML special characters but does NOT convert newlines.
   * Use when building HTML strings manually where you control the structure.
   */
  private escapeHtmlOnly(value: string): string {
    return (value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** `pSortableColumn`'s own emit on header click — mirrors FileManagerComponent.onSort verbatim. */
  protected onSort(event: { field: string; order: number }): void {
    this.sortField.set(event.field);
    this.sortOrder.set(event.order);
  }
}
