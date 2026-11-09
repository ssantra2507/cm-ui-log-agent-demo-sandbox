import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, HostListener, OnInit, Output, ChangeDetectionStrategy } from '@angular/core';
import {
  AbstractControl,
  FormsModule,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormControl,
  UntypedFormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { TableModule } from 'primeng/table';
import { Subscription } from 'rxjs';
import { take } from 'rxjs/operators';
import { Dictionary, MultipleDictLookupResults } from 'projects/cm-midas-api';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { DictLookupAndLookupResults, DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { updateFormValidity, Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictTermItem } from 'src/cm-core/controls/commondictionary.component';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DictionaryService } from 'src/cm-services/public-api';
import {
  InterfaceDictMappingList,
  InterfaceDictMappingRow,
  SystemManagerService,
} from 'src/cm-services/system-manager/system-manager.service';

/** One facility's loaded/edited pair state, snapshotted before switching facilities in the left panel. */
interface FacilityMappingSnapshot {
  Directory: DictTermItem;
  DictionaryNumber: string;
  DefaultUnmappedCodes: boolean;
  Rows: InterfaceDictMappingRow[];
  MidasCodeDictData: DictLookupAndLookupResults;
  MidasCodeDictionaryMissing: boolean;
  LoadedMidicNum: number;
  /** Whether this pair's last Save attempt was rejected, so inline errors reappear on restore. */
  SubmittedInvalid: boolean;
  /** Whether this pair had unsaved edits when snapshotted — see {@link InterfaceMappingComponent.hasUnsavedWork}. */
  Dirty: boolean;
}

/** The Facility + Dictionary pair to restore on the next fresh instantiation of this component. */
interface LastInterfaceMappingPair {
  FacilityOID: number;
  Directory: DictTermItem;
}

/** sessionStorage key for {@link LastInterfaceMappingPair}. */
const LAST_PAIR_STORAGE_KEY = 'InterfaceMapping.LastPair';

/** sessionStorage key for the serialized {@link FacilityMappingSnapshot} cache (stored as Map entries). */
const FACILITY_STATE_CACHE_STORAGE_KEY = 'InterfaceMapping.FacilityStateCache';

/** sessionStorage key for the serialized facility -> last-visited-directory lookup (Map entries). */
const FACILITY_LAST_DIRECTORY_STORAGE_KEY = 'InterfaceMapping.FacilityLastDirectory';

/**
 * The value a `cm-dictionary` / `cm-dictionarylocal` control holds when nothing is selected. Matches
 * what those controls themselves normalise an empty value to (`dictionarylocal.component.ts:307`), and
 * what `CMValidators.dictionaryRequiredValidator` tests for.
 */
const EMPTY_DICT_TERM: DictTermItem = { OID: 0, Name: '', Code: '' } as DictTermItem;

/**
 * Legacy message strings, verbatim so a user moving between this tab and the WinForms client reads the
 * same words. The two mandatory-column messages and the duplicate message come from **different**
 * legacy helpers and use **different** names for the same column, which is why they are not shared:
 *
 * - `MGrid.CheckMandatoryColumns` builds its message from the column's `MappingName`
 *   (MGrid/MGrid.vb:4323-4325), which for column 1 is `MIDAS Code` (InterfaceDictMapping.vb:286).
 * - `Utilities.DuplicateColumnValueCheck` builds its message from the column's `Caption`
 *   (Utilities/Utilities.vb:827), which for column 0 is `HIS Code` (:277).
 *
 * The same server-side constants exist in `SaveInterfaceDictMappingsCommand`; both clients have to
 * enforce these gates, because legacy enforces the duplicate rule on cell edit rather than at save.
 */
const INTERFACE_MAPPING_MESSAGES = {
  /** Utilities/Utilities.vb:827, with the offending value substituted. */
  duplicateHisCode: 'You may only enter one {0} in the HIS Code column.',
  /** No pair selected yet. Legacy cannot reach its save at all in this state (:637, :654). */
  selectPair: 'Select a facility and a dictionary before saving.',
  /** The pair's Dictionary No. is missing or not numeric, so there is no key to load or save with. */
  noDictionaryNumber:
    'This dictionary has no numeric Dictionary No., so its mappings cannot be loaded or saved.',
  /**
   * `DictionaryMIDICNumToEnum` resolved to `Dictionary.None`
   * (Midas.Models/Server/ServerFactory.vb:2203) — the Midas Code column has no dictionary to look up,
   * so no mapping can be entered. Announced rather than leaving a dead lookup on screen (CF-021).
   */
  noMidasCodeDictionary:
    'No MIDAS dictionary is configured for this dictionary number, so codes cannot be mapped to it.',
  loadFailed: 'The mappings could not be loaded.',
  saveFailed: 'The mappings could not be saved.',
  /** Blocks the Directory picker — see {@link InterfaceMappingComponent.hasBlockingRowError}. */
  blockingRowErrorDictionary: 'Fix mapping issues for {0} before switching dictionaries.',
} as const;

/**
 * Duplicate HIS Code guard, as a row-control validator.
 *
 * Legacy runs this in `grdDictMap_BeforeColUpdate` (InterfaceDictMapping.vb:729-739) and again for
 * `Paste Row` (:741-757), calling `Utilities.DuplicateColumnValueCheck(grid, col, row, newText)` — the
 * 4-argument String overload, i.e. **without** `bIgnoreCase` (Utilities/Utilities.vb:819-837). So the
 * comparison is case sensitive: `ABC` and `abc` are two different HIS codes, in both clients.
 *
 * ## Authority note (common-validator-pattern.md §0)
 *
 * | Rule | Authority |
 * | --- | --- |
 * | HIS Code mandatory | **Legacy-verified**, but only once the row is started — column 0
 *   `<Mandatory>true</Mandatory>` (:267), narrowed by `hisCodeRequiredIfRowStarted` below. |
 * | MIDAS Code mandatory | **Legacy-verified**, but only once the row is started — column 1
 *   `<Mandatory>true</Mandatory>` (:288), narrowed by `midasTermRequiredIfRowStarted` below. |
 * | HIS Code max length 40 | **Legacy-verified** — column 0 `<MaxLength>40</MaxLength>` (:266) |
 * | HIS Code unique, case sensitive | **Legacy-verified** — :735 via Utilities.vb:819-837 |
 * | Facility mandatory | **Legacy-verified** — `dicFacility.SetMandatory(True)` (:189) |
 * | Dictionary mandatory | **Legacy-verified** — `dicDictionary.SetMandatory(True)` (:219) |
 * | HIS Code rejects `^ ~ \` | **Codebase standard** — `noInvalidCacheCharacters()`. Legacy has no such
 *   check on this column; it is added because the value is stored in a Cache globref where those
 *   characters are structural. Recorded as a divergence, not a legacy rule. |
 * | Mandatory gated on row being started | **Codebase standard** — legacy's grid has no concept of a
 *   row surviving in a genuinely blank state; the Angular grid lets a user `Add Mapping` and walk away
 *   from it, and `collectRows` already drops a fully-blank row rather than saving it, so it must not be
 *   flagged mandatory either. Only a row with one side filled and the other still blank is a real
 *   incomplete mapping. |
 *
 * MIDAS Code carries **no** length validator: column 1's `MaxLength` is 32767 (:287), i.e. unbounded,
 * and the value is chosen from a lookup rather than typed.
 */
/**
 * True when a Midas Code term is an actual pick, not the untouched {@link EMPTY_DICT_TERM} default.
 * Shared by both row validators below so "filled" means the same thing on either side of the row.
 * AB#1795789: Check BOTH OID and Code string - data loaded from server can have OID != 0 but
 * Code = "" (empty string), which should be treated as incomplete/invalid.
 */
const isMidasTermFilled = (term: DictTermItem | null | undefined): boolean =>
  !!term && +term.OID !== 0 && (term.Code ?? '').trim() !== '';

/**
 * HIS Code is mandatory only once the row has been **started** — i.e. the Midas Code side already has
 * a real pick. A row where both sides are still untouched is not an incomplete mapping, it is a row the
 * user added and hasn't gotten to yet (or decided not to fill in): `collectRows` already drops a row
 * that is empty on every column rather than saving it, so flagging it mandatory before that would block
 * Save over a row that was never going to be persisted in the first place.
 */
const hisCodeRequiredIfRowStarted = (): ((control: AbstractControl) => ValidationErrors | null) => {
  return (control: AbstractControl): ValidationErrors | null => {
    if (((control?.value ?? '') as string) !== '') {
      return null;
    }
    const midasTerm = control?.parent?.get('MidasTerm')?.value as DictTermItem;
    return isMidasTermFilled(midasTerm) ? { required: true } : null;
  };
};

/** Midas Code's half of {@link hisCodeRequiredIfRowStarted} — mandatory only once HIS Code is filled. */
const midasTermRequiredIfRowStarted = (): ((control: AbstractControl) => ValidationErrors | null) => {
  return (control: AbstractControl): ValidationErrors | null => {
    if (isMidasTermFilled(control?.value as DictTermItem)) {
      return null;
    }
    const hisCode = (control?.parent?.get('HISCode')?.value ?? '') as string;
    return hisCode !== '' ? { required: true } : null;
  };
};

const duplicateHisCodeValidator = (): ((control: AbstractControl) => ValidationErrors | null) => {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = (control?.value ?? '') as string;

    if (value === '') {
      return null;
    }

    const rows = control?.parent?.parent as UntypedFormArray;

    if (!rows?.controls) {
      return null;
    }

    const ownGroup = control.parent;
    const duplicated = rows.controls.some(
      (row) => row !== ownGroup && ((row.get('HISCode')?.value ?? '') as string) === value
    );

    if (!duplicated) {
      return null;
    }

    // `message` is the key `Utilities.validationError` falls through to for a custom message
    // (utilities.ts:324), so the legacy wording reaches the inline error without a second mapping.
    return {
      duplicateHisCode: true,
      message: INTERFACE_MAPPING_MESSAGES.duplicateHisCode.replace('{0}', value),
    };
  };
}

/**
 * Tab 4 — Interface Mapping (legacy `SystemManager/InterfaceDictMapping.vb`, function code `IFDM`).
 *
 * Maps incoming HIS/foreign codes onto MIDAS dictionary codes, one set per Facility + MIDAS dictionary
 * pair. The two pickers choose the pair; everything below them is that pair's mapping set.
 *
 * ## The key is the Dictionary **No.**, not the dictionary term's OID
 *
 * Legacy keys every server call off `CType(txtDictionaryNo.Text, Integer)` (:583, :540) — the
 * `MidsDictDirectory_0` term's **Code**, read back with `DictPropertyGet(..., DictProperty.Code)`
 * (:651). It is not the term's OID and it is not derivable in the browser, so
 * `getInterfaceMappingCodes` resolves it server-side and this component echoes it back unchanged.
 *
 * ## Why the Midas Code column is `cm-dictionarylocal` and not `cm-dictionary`
 *
 * The dictionary that column looks up is only knowable at runtime: legacy sets it after loading, with
 * `grdDictMap.Columns(1).DictLookup.Dictionary =
 * MidasObj.Server.DictionaryMIDICNumToEnum(CType(txtDictionaryNo.Text, Integer))` (:608), and
 * `DictionaryMIDICNumToEnum` is a Cache round-trip (Midas.Models/Server/ServerFactory.vb:2203).
 * `cm-dictionary` cannot express that — it resolves `[dictionary]` through `DictionaryEnum`, a curated
 * partial TS enum with no reverse lookup (commondictionary.component.ts:38). So the server returns the
 * resolved VB enum **name** (`InterfaceDictMappingList.MidasCodeDictionary`) and the terms are fetched
 * once with the existing `DictionaryService.getDictionaries`, then handed to `cm-dictionarylocal` as
 * `[dictdata]` — the same wiring `discharge-planning.component.ts:272-298` uses for its grid lookups.
 * The control falls back to the server-side lookup modal by itself when the term count exceeds
 * `DictLookupMaxToReturn` (dictionarylocal.component.ts:549-556), so a large dictionary still works.
 *
 * ## Grid shape (common-grid-pattern.md)
 *
 * All editable columns are inline, with no expandable row. That is within §2's allowance rather than
 * against it: only **two** of legacy's four columns are editable — HIS Code (`Style Edit`, :268) and
 * Midas Code (`Style DictionaryLookup`, :289) — while Description is `<ReadOnly>true</ReadOnly>` (:317)
 * and Midas Code OID is `<Visible>false</Visible>` (:339). §2's own smell test for needing an
 * expandable row is "more than one or two columns inline".
 *
 * There is no row delete, because legacy has none: `grdDictMap.AllowDelete = False` (:234). A mapping
 * is removed by being absent from the next whole-set save, which is also what the server contract is —
 * one `InterfaceDictMappingSet` carrying the entire grid (:533-540).
 *
 * ## Not applicable
 *
 * - **User Fields.** `btnUsrFld` on this form receives only `.Name` and `.TabIndex` (:68-71) — no
 *   `ExtScreenID` — and `ServerClasses.InterfaceDictMappings` has no `ExtScreen` member, so there is
 *   no extended screen to coordinate.
 * - **Secure comments.** The form has no comment field.
 * - **Record lock.** Legacy never locks this form (config form), and the web app carries that
 *   forward unchanged — no tab-scoped lock is taken.
 */
@Component({
  selector: 'cm-interface-mapping',
  templateUrl: './interface-mapping.component.html',
  styleUrls: ['./interface-mapping.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    TableModule,
    TooltipModule,
    AlloyFormsModule,
    CmCoreModule,
    SelectFirstInvalidDirective,
    NgxSpinnerModule,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class InterfaceMappingComponent extends CleanUpComponent implements OnInit {
  /** Family convention: instantiated, not injected — `CMValidators` is `@Injectable()` but is used
   * directly wherever a component needs it (`tab-component.ts:70`, `referrals.component.ts:79`). */
  public customValidators = new CMValidators();

  /**
   * Fired on a successful save, mirroring `dictionary-data-load.component.ts` and
   * `outbound-interface-export.component.ts`. The parent shell's `logInterfaceMappingSave()` is the
   * only place that posts this tab's (IFDM) save audit log and flips `DataSaved` on its exit access
   * log — this component does not talk to `AccessLogService` itself; see that method's doc.
   */
  @Output() dataSaved = new EventEmitter<void>();

  /** Fired when {@link saveForm} refuses or fails to save; the shell's tab-switch gate uses this to keep the user on this tab. */
  @Output() saveFailed = new EventEmitter<void>();

  public theForm: UntypedFormGroup;

  /**
   * `DictionaryEnum` keys for the two pickers. Held as properties rather than string literals in the
   * template so a rename of either enum member breaks the TypeScript build instead of silently
   * yielding an unresolvable dictionary.
   *
   * `Facility` is legacy's `Dictionary.Facility_501` (:179); `MidsDictDirectory` is
   * `Dictionary.MidsDictDirectory_0` (:209). Neither is filtered: both legacy controls set
   * `FilterParameter = Nothing` (:185, :215).
   *
   * Note: MidsDictDirectory_0 is a meta-dictionary containing the list of all dictionaries. The standard
   * DictLookupExecute doesn't handle it properly, so the backend CoreController has special-case handling
   * that uses DictGetByEnum instead.
   */
  public readonly facilityDictionary = DictionaryEnum.Facility;

  /**
   * "Search By" options offered by the Midas Code lookup modal. Defined here rather than inline in the
   * template, per common-components.md: the control's default is `['Code', 'Description']`
   * (dictionarylocal.component.ts:92) and these dictionaries expose `Code` and `Name`. `Code` leads
   * because legacy's column fetches the code (`<DictFetch>Code</DictFetch>`, :291).
   */
  public readonly midasCodeSearchSelectors: string[] = ['Code', 'Name'];

  /** Terms for the Midas Code column, once the pair's dictionary is known. */
  public midasCodeDictData: DictLookupAndLookupResults = null;

  /** True once a Facility + Dictionary pair has been loaded (legacy `LoadFormData`, :604-605). */
  public pairLoaded: boolean = false;

  /** Set when the pair resolved to `Dictionary.None`, i.e. nothing can be mapped (see :608). */
  public midasCodeDictionaryMissing: boolean = false;

  public isLoading: boolean = false;
  public isSaving: boolean = false;

  /**
   * Gates the `required` inline messages, exactly as `Utilities.validationError` expects
   * (utilities.ts:225). False until a save is attempted, so an untouched new row is not pre-reddened.
   */
  public submittedInvalid: boolean = false;
  public focusInvalidField: boolean = false;

  /** The MIDICNum the loaded set is keyed by — the value that must go back out on save. */
  private loadedMidicNum: number = 0;

  /** Directory OID of the currently-loaded pair — the outgoing pair, once `Directory` holds the new pick. */
  private loadedDirectoryOID: number = 0;

  /** Directory dictionary object for the currently-loaded pair — companion to {@link loadedDirectoryOID}. */
  private loadedDirectoryValue: DictTermItem | null = null;

  /** Snapshots keyed by Facility+Directory pair, so switching dictionaries is protected too, not just facilities. */
  private facilityStateCache = new Map<string, FacilityMappingSnapshot>();

  /** Most-recently-loaded Directory OID per Facility OID, to find the right {@link facilityStateCache} entry. */
  private facilityLastDirectory = new Map<number, number>();

  /** Composite key for {@link facilityStateCache}. */
  private snapshotKey(facilityOID: number, directoryOID: number): string {
    return `${facilityOID}:${directoryOID}`;
  }

  /** True while replaying a snapshot, so {@link onDirectoryChanged} doesn't treat it as a real pair change. */
  private restoringSnapshot = false;

  constructor(
    private systemManagerService: SystemManagerService,
    private dictionaryService: DictionaryService,
    private modalService: BsModalService,
    private sessionStorage: SessionStorageService,
    private toastService: ToastNotificationService,
    private spinnerService: NgxSpinnerService
  ) {
    super();
  }

  ngOnInit(): void {
    this.buildForm();

    // `cm-dictionary` has no reliable `ngModelChange` — `valueChanges` is the one path every pick
    // mechanism funnels through.
    this.subSink.sink = this.theForm.get('Directory').valueChanges.subscribe(() => this.onDirectoryChanged());

    this.restoreFacilityStateCache();
    this.loadFacilities();
  }

  /** Set via {@link markPillClosing} — distinguishes a real pill close from a plain pill switch. */
  private pillClosing = false;

  /** See {@link pillClosing}. */
  public markPillClosing(): void {
    this.pillClosing = true;
  }

  /** Persists on-screen state for a pill switch to restore; clears it instead on a real close. */
  override ngOnDestroy(): void {
    // AB#1770867: guards against a stuck full-screen overlay if the tab is navigated away from mid-load.
    this.spinnerService?.hide();

    if (this.pillClosing) {
      this.sessionStorage.removeItem(LAST_PAIR_STORAGE_KEY);
      this.sessionStorage.removeItem(FACILITY_STATE_CACHE_STORAGE_KEY);
      this.sessionStorage.removeItem(FACILITY_LAST_DIRECTORY_STORAGE_KEY);
    } else {
      this.persistFacilityStateCache();
    }
    super.ngOnDestroy();
  }

  /** `pagehide` (refresh/tab close) never runs `ngOnDestroy` — clear the selection here too. */
  @HostListener('window:pagehide')
  onPageHide(): void {
    this.sessionStorage.removeItem(LAST_PAIR_STORAGE_KEY);
    this.sessionStorage.removeItem(FACILITY_STATE_CACHE_STORAGE_KEY);
    this.sessionStorage.removeItem(FACILITY_LAST_DIRECTORY_STORAGE_KEY);
  }

  /** All facilities from Facility_501 dictionary, for the left-panel list. */
  public facilities: DictTermItem[] = [];

  /** Currently selected facility OID from the left panel. */
  public selectedFacilityOID: number = 0;

  /** Search filter for the facility list, same case-insensitive substring match as Dictionary Data Load's searchFilter. */
  public facilitySearchFilter: string = '';

  /** Facilities matching {@link facilitySearchFilter}, or all facilities when it's empty. */
  public get filteredFacilities(): DictTermItem[] {
    if (!this.facilitySearchFilter?.trim()) {
      return this.facilities;
    }
    const search = this.facilitySearchFilter.toLowerCase();
    return this.facilities.filter((facility) => facility.Name?.toLowerCase().includes(search));
  }

  // -----------------------------------------------------------------------------------------------
  // Form
  // -----------------------------------------------------------------------------------------------

  private buildForm(): void {
    this.theForm = new UntypedFormGroup({
      Facility: new UntypedFormControl(EMPTY_DICT_TERM, [
        Validators.required,
        this.customValidators.dictionaryRequiredValidator(),
      ]),
      // Read-only mirrors of the two codes legacy shows (:634, :651). Kept in the form rather than as
      // bare properties so the whole pair travels as one value.
      FacilityCode: new UntypedFormControl(''),
      Directory: new UntypedFormControl(EMPTY_DICT_TERM, [
        Validators.required,
        this.customValidators.dictionaryRequiredValidator(),
      ]),
      DictionaryNumber: new UntypedFormControl(''),
      DefaultUnmappedCodes: new UntypedFormControl(false),
      Mappings: new UntypedFormArray([]),
    });
  }

  public get mappings(): UntypedFormArray {
    return this.theForm?.get('Mappings') as UntypedFormArray;
  }

  /**
   * One grid row. Four controls for four legacy columns, plus the lookup control itself:
   *
   * - `HISCode` — column 0, the value the user types.
   * - `MidasTerm` — the `cm-dictionarylocal` control. **Not persisted**: it holds the whole term
   *   object, and exists so the mandatory check and the error message sit on the control the user can
   *   actually see.
   * - `MidasCode`, `MidasDescription`, `MidasOID` — columns 1-3, the three members that are persisted.
   *   All three are `setValue`'d from the chosen term (CF-018): legacy fills the last two from the
   *   lookup in `FillOutGrid` (:684-694) and **persists and re-reads both** (:594, :688-689), so a
   *   `Description` that only existed as a display expression would save blank and a dropped OID would
   *   be lost outright.
   */
  private buildRow(row: InterfaceDictMappingRow): UntypedFormGroup {
    return new UntypedFormGroup({
      HISCode: new UntypedFormControl(row?.HISCode ?? '', [
        hisCodeRequiredIfRowStarted(),
        this.customValidators.noInvalidCacheCharacters(),
        duplicateHisCodeValidator(),
      ]),
      MidasTerm: new UntypedFormControl(
        row?.MidasOID
          ? ({ OID: row.MidasOID, Code: row.MidasCode ?? '', Name: row.MidasDescription ?? '' } as DictTermItem)
          : EMPTY_DICT_TERM,
        [midasTermRequiredIfRowStarted()]
      ),
      MidasCode: new UntypedFormControl(row?.MidasCode ?? ''),
      MidasDescription: new UntypedFormControl(row?.MidasDescription ?? ''),
      MidasOID: new UntypedFormControl(row?.MidasOID ?? 0),
    });
  }

  // -----------------------------------------------------------------------------------------------
  // Facility list (left panel)
  // -----------------------------------------------------------------------------------------------

  /** Load all facilities from Facility_501 dictionary for the left-panel list. */
  private loadFacilities(): void {
    this.isLoading = true;
    // AB#1770867: the app-wide loading indicator (ngx-spinner / NgxSpinnerService).
    this.spinnerService?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    // Use the facilityDictionary property which is already set to DictionaryEnum.Facility ('Facility_501')
    const facilityDict = this.facilityDictionary as Dictionary;

    this.subSink.sink = this.dictionaryService.getDictionaries([facilityDict]).subscribe({
      next: (results) => {
        this.isLoading = false;
        this.spinnerService?.hide();
        const facilityData = results?.[0];
        const dictResults = facilityData?.Results?.Results;
        const dictArray = dictResults?.Dict;
        const dictEntries: unknown[] = Array.isArray(dictArray)
          ? dictArray
          : Array.isArray(dictResults)
            ? dictResults
            : [];
        this.facilities = dictEntries.map((item: unknown) => ({
          // Coerced to number: facilityStateCache/selectedFacilityOID compare/key as numbers.
          OID: +((item as Record<string, unknown>)?.OID ?? 0),
          Name: (item as Record<string, unknown>)?.Name ?? (item as Record<string, unknown>)?.Description ?? '',
          Code: (item as Record<string, unknown>)?.Code ?? '',
        } as DictTermItem));

        if (this.facilities.length > 0) {
          this.selectInitialFacility();
        }
      },
      error: () => {
        this.isLoading = false;
        this.spinnerService?.hide();
        this.facilities = [];
      },
    });
  }

  /** Restores the last Facility + Dictionary pair on a fresh instantiation; else picks the first. */
  private selectInitialFacility(): void {
    const lastPair = this.sessionStorage.getItemAsValue<LastInterfaceMappingPair>(LAST_PAIR_STORAGE_KEY);
    // `+` on both sides: an unrounded numeric-string OID would fail a strict `===` here.
    const matchedFacility = lastPair?.FacilityOID
      ? this.facilities.find((facility) => +facility.OID === +lastPair.FacilityOID)
      : null;

    if (!matchedFacility) {
      this.selectFacility(this.facilities[0]);
      return;
    }

    this.selectedFacilityOID = matchedFacility.OID;
    this.theForm.get('Facility').setValue(matchedFacility);
    this.theForm.get('FacilityCode').setValue(matchedFacility.Code ?? '');

    // Restores unsaved edits from a cached snapshot instead of an edits-discarding server reload.
    const lastDirectoryOID = this.facilityLastDirectory.get(matchedFacility.OID);
    const cachedSnapshot =
      lastDirectoryOID != null
        ? this.facilityStateCache.get(this.snapshotKey(matchedFacility.OID, lastDirectoryOID))
        : undefined;
    if (cachedSnapshot) {
      this.restoreFacilitySnapshot(cachedSnapshot);
      return;
    }

    // The valueChanges subscription (ngOnInit) picks this up — no explicit call needed.
    this.theForm.get('Directory').setValue(lastPair.Directory);
  }

  /** Records the currently loaded pair as the one to restore next time — see {@link selectInitialFacility}. */
  private persistLastPair(): void {
    this.sessionStorage.setItem<LastInterfaceMappingPair>(LAST_PAIR_STORAGE_KEY, {
      FacilityOID: this.facilityOID,
      Directory: this.theForm.get('Directory').value as DictTermItem,
    });
  }

  /** Loads per-pair snapshots that survived the previous instance — see storage key above. */
  private restoreFacilityStateCache(): void {
    const stored = this.sessionStorage.getItemAsValue<Array<[string, FacilityMappingSnapshot]>>(
      FACILITY_STATE_CACHE_STORAGE_KEY
    );

    if (Array.isArray(stored)) {
      this.facilityStateCache = new Map(stored);
    }

    const storedLastDirectory = this.sessionStorage.getItemAsValue<Array<[number, number]>>(
      FACILITY_LAST_DIRECTORY_STORAGE_KEY
    );

    if (Array.isArray(storedLastDirectory)) {
      this.facilityLastDirectory = new Map(storedLastDirectory);
    }
  }

  /** Snapshots the current screen into {@link facilityStateCache} and writes it to sessionStorage. */
  private persistFacilityStateCache(): void {
    if (this.selectedFacilityOID) {
      this.captureFacilitySnapshot(this.selectedFacilityOID, this.loadedDirectoryOID);
    }

    if (this.facilityStateCache.size === 0) {
      this.sessionStorage.removeItem(FACILITY_STATE_CACHE_STORAGE_KEY);
    } else {
      this.sessionStorage.setItem<Array<[string, FacilityMappingSnapshot]>>(
        FACILITY_STATE_CACHE_STORAGE_KEY,
        Array.from(this.facilityStateCache.entries())
      );
    }

    if (this.facilityLastDirectory.size === 0) {
      this.sessionStorage.removeItem(FACILITY_LAST_DIRECTORY_STORAGE_KEY);
    } else {
      this.sessionStorage.setItem<Array<[number, number]>>(
        FACILITY_LAST_DIRECTORY_STORAGE_KEY,
        Array.from(this.facilityLastDirectory.entries())
      );
    }
  }

  /**
   * True once a Save attempt has been rejected, **or** a row already shows a real (non-`required`-only)
   * inline error — gates the Directory picker only (facility switching instead falls through to the
   * ordinary dirty-form discard-changes modal, see {@link selectFacility}). Mirrors exactly what
   * {@link rowError}/{@link suppressUngatedRequired} already choose to display: a freshly-added empty row
   * stays silent (and non-blocking) pre-Save, but a row with actual invalid content — e.g. a HIS Code
   * rejected by {@link CMValidators.noInvalidCacheCharacters} — is visibly wrong regardless of
   * `submittedInvalid`, so the Directory picker must not let the user switch away from it either.
   *
   * Requires {@link pairLoaded}: `guardMissingPair` also sets `submittedInvalid` for the "no pair picked
   * yet" case, where the Directory field's own `required` error is the thing that should be visible on
   * the field itself — this must not disable it.
   */
  public get hasBlockingRowError(): boolean {
    if (!this.pairLoaded) {
      return false;
    }

    if (!this.theForm?.invalid) {
      return false;
    }

    if (this.submittedInvalid) {
      return true;
    }

    return this.mappings.controls.some(
      (row) =>
        this.hasVisibleRowError(row.get('HISCode')) || this.hasVisibleRowError(row.get('MidasTerm'))
    );
  }

  /** True when `field` is invalid with more than just an untouched, pre-Save `required` error. */
  private hasVisibleRowError(field: AbstractControl | null | undefined): boolean {
    return !!field?.invalid && this.suppressUngatedRequired(field) === false;
  }

  /** The currently loaded facility's name, for the `{0}` in the blocking-row-error messages. */
  private get loadedFacilityName(): string {
    return (this.theForm?.get('Facility')?.value?.Name ?? '') as string;
  }

  /** Message for the Directory picker — see {@link hasBlockingRowError}. */
  public get blockingRowErrorDictionaryMessage(): string {
    return INTERFACE_MAPPING_MESSAGES.blockingRowErrorDictionary.replace('{0}', this.loadedFacilityName);
  }

  /**
   * Handle facility selection from the left panel; snapshots the outgoing facility first.
   * An unresolved {@link hasBlockingRowError} no longer blocks the switch outright — it falls through to
   * the same dirty-form discard-changes modal as any other unsaved edit.
   */
  public selectFacility(facility: DictTermItem): void {
    if (!facility?.OID || facility.OID === this.selectedFacilityOID) {
      return;
    }

    // Check for unsaved changes before switching. `hasUnsavedWork`, not raw `theForm.dirty` — the latter
    // also flips true from merely picking a dictionary (see {@link pairFormDirty}), which would pop this
    // modal on every facility switch after the first dictionary pick, edits or not.
    if (this.hasUnsavedWork) {
      this.confirmDiscardChangesBeforeFacilitySwitch(facility);
      return;
    }

    // Proceed with facility switch
    this.performFacilitySwitch(facility);
  }

  /**
   * Shows unsaved changes modal when switching facilities with a dirty form.
   */
  private confirmDiscardChangesBeforeFacilitySwitch(targetFacility: DictTermItem): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Unsaved Changes',
        message: 'You have unsaved changes. What would you like to do?',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
          {
            text: 'Discard Changes',
            value: 'Discard',
            buttonType: MessageButtonType.secondary,
            action: MessageAction.save,
          },
          { text: 'Save Changes', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );

    const modalRef = this.modalService.show(MessageComponent, modalOptions);
    const hideSub = modalRef.onHide.subscribe(() => {
      hideSub.unsubscribe();

      const choice = modalRef.content?.value;

      if (choice === 'Discard') {
        // Discard changes - reload from server and switch to new facility
        this.discardChanges();
        this.performFacilitySwitch(targetFacility);
        return;
      }

      if (choice === 'Save') {
        // Save then switch
        let successSub: Subscription;
        let failureSub: Subscription;

        successSub = this.dataSaved.pipe(take(1)).subscribe(() => {
          successSub?.unsubscribe();
          failureSub?.unsubscribe();
          this.performFacilitySwitch(targetFacility);
        });

        failureSub = this.saveFailed.pipe(take(1)).subscribe(() => {
          successSub?.unsubscribe();
          failureSub?.unsubscribe();
          // Save failed, stay on current facility
        });

        this.saveForm();
        return;
      }

      // 'Cancel' or dismissed — stay on current facility
    });
  }

  /**
   * Actually performs the facility switch. Extracted from selectFacility to allow confirmation flow.
   * Always marks form pristine after switch since facility selection is navigation, not data editing.
   * @param facility The facility to switch to
   */
  private performFacilitySwitch(facility: DictTermItem): void {
    // Switch to new facility with no dictionary selected (user will pick one)
    this.selectedFacilityOID = facility.OID;
    this.theForm.get('Facility').setValue(facility);
    this.theForm.get('FacilityCode').setValue(facility.Code ?? '');

    // Reset to unselected-pair state - no dictionary loaded yet
    this.clearLoadedPair();
    this.theForm.get('Directory').setValue(EMPTY_DICT_TERM);

    // Always mark pristine - facility switching is navigation, not editing
    this.theForm.markAsPristine();
  }

  /**
   * Resets everything about the currently-loaded pair back to the unselected state (grid hidden,
   * `pairLoaded = false`) — shared by {@link performFacilitySwitch} and {@link onDirectoryChanged}'s
   * clear-the-Directory-value path. Deliberately leaves the `Directory` control itself untouched: a
   * facility switch also resets the picker to {@link EMPTY_DICT_TERM}, while a user-initiated Directory
   * clear has already set it there by the time this runs.
   */
  private clearLoadedPair(): void {
    this.pairLoaded = false;
    this.mappings.clear();
    this.theForm.get('DictionaryNumber').setValue('');
    this.theForm.get('DefaultUnmappedCodes').setValue(false);
    this.midasCodeDictData = null;
    this.midasCodeDictionaryMissing = false;
    this.loadedMidicNum = 0;
    this.loadedDirectoryOID = 0;
    this.loadedDirectoryValue = null;
    this.submittedInvalid = false;
  }

  /** Saves the outgoing pair's state into {@link facilityStateCache}; `directoryOID` is the pair being left. */
  private captureFacilitySnapshot(facilityOID: number, directoryOID: number): void {
    const key = this.snapshotKey(facilityOID, directoryOID);

    if (!this.pairLoaded) {
      this.facilityStateCache.delete(key);
      return;
    }

    this.facilityStateCache.set(key, {
      Directory: this.loadedDirectoryValue,
      DictionaryNumber: this.theForm.get('DictionaryNumber').value,
      DefaultUnmappedCodes: this.theForm.get('DefaultUnmappedCodes').value === true,
      Rows: this.collectAllRows(),
      MidasCodeDictData: this.midasCodeDictData,
      MidasCodeDictionaryMissing: this.midasCodeDictionaryMissing,
      LoadedMidicNum: this.loadedMidicNum,
      SubmittedInvalid: this.submittedInvalid,
      Dirty: this.pairFormDirty,
    });
    this.facilityLastDirectory.set(facilityOID, directoryOID);
  }

  /** Rebuilds the grid and pair state from a previously captured snapshot, without a server call. */
  private restoreFacilitySnapshot(snapshot: FacilityMappingSnapshot): void {
    // See {@link restoringSnapshot} — else the Directory setValue below triggers a real reload.
    this.restoringSnapshot = true;

    this.pairLoaded = true;

    this.theForm.get('Directory').setValue(snapshot.Directory);
    this.theForm.get('DictionaryNumber').setValue(snapshot.DictionaryNumber);
    this.theForm.get('DefaultUnmappedCodes').setValue(snapshot.DefaultUnmappedCodes);
    this.loadedDirectoryOID = +(snapshot.Directory?.OID ?? 0);
    this.loadedDirectoryValue = snapshot.Directory ?? null;

    const rows = this.mappings;
    rows.clear();
    snapshot.Rows.forEach((row) => rows.push(this.buildRow(row)));

    this.midasCodeDictData = snapshot.MidasCodeDictData;
    this.midasCodeDictionaryMissing = snapshot.MidasCodeDictionaryMissing;
    this.loadedMidicNum = snapshot.LoadedMidicNum;
    // Carried over rather than reset, so a previously-rejected pair shows its errors immediately.
    this.submittedInvalid = snapshot.SubmittedInvalid;
    this.persistLastPair();

    this.restoringSnapshot = false;

    // `push`/`clear()` above don't themselves dirty the FormArray — restore the snapshot's own dirty
    // state (not just its value), scoped to `mappings` so a later re-capture of this pair (see
    // {@link pairFormDirty}) still reports it correctly if the user leaves without touching it again.
    if (snapshot.Dirty) {
      this.mappings.markAsDirty();
    }
  }

  /**
   * True when the pair currently on screen has actual data edits. Deliberately excludes the
   * Facility/Directory pickers' own dirty state — Angular marks a `formControlName`-bound control dirty
   * on any value change, but *picking* a pair is navigation, not an edit, and must never by itself read
   * as unsaved work.
   */
  private get pairFormDirty(): boolean {
    return this.mappings.dirty || (this.theForm?.get('DefaultUnmappedCodes')?.dirty ?? false);
  }

  /**
   * True when there is unsaved work anywhere in this component's session — either the pair currently on
   * screen ({@link pairFormDirty}), or a different pair sitting dirty in {@link facilityStateCache} (e.g.
   * the user added a mapping to Dictionary A, then switched to Dictionary B without saving). Drives the
   * pill/tab dirty icon and the discard-changes gates (`files-and-interfaces.component.ts`) instead of
   * `theForm.dirty`, which bundles in the pickers and only ever reflects whichever pair is displayed now.
   */
  public get hasUnsavedWork(): boolean {
    if (this.pairFormDirty) {
      return true;
    }
    for (const snapshot of this.facilityStateCache.values()) {
      if (snapshot.Dirty) {
        return true;
      }
    }
    return false;
  }

  // -----------------------------------------------------------------------------------------------
  // Pair selection — legacy dicFacility_Validated (:625-640) and dicDictionary_Validated (:642-657)
  // -----------------------------------------------------------------------------------------------

  /**
   * Legacy's guard is `If dicFacility.ReadOnly OrElse dicFacility.OID = 0 Then Exit Sub` (:630) — a
   * cleared or locked picker does nothing at all, it does not clear the loaded set.
   */
  public onFacilityChanged(): void {
    if (this.pairLoaded || !this.facilityOID) {
      return;
    }

    this.readCodes();
  }

  /**
   * Directory picker stays editable; snapshots the outgoing pair first and restores the incoming
   * pair's snapshot if one exists. Blocked while {@link hasBlockingRowError} is true, same as {@link selectFacility}.
   *
   * A cleared Directory (`!this.directoryOID`) is **not** the same as "nothing picked yet" when a pair
   * was already loaded — the Angular port deliberately keeps this picker editable after load (unlike
   * legacy, which makes it read-only — see the class doc comment), so "user clears an already-loaded
   * Dictionary" is a reachable state legacy never had to handle. That case must reset to the
   * unselected-pair state (grid hidden, `pairLoaded = false`), same as switching facilities; only a
   * genuinely-empty picker with nothing loaded should just return.
   */
  public onDirectoryChanged(): void {
    if (this.restoringSnapshot) {
      return;
    }

    if (!this.directoryOID) {
      if (this.pairLoaded) {
        const outgoingFacilityOID = this.facilityOID;
        if (outgoingFacilityOID) {
          // Capture before clearing, so a dirty pair isn't lost if the user picks it again later.
          this.captureFacilitySnapshot(outgoingFacilityOID, this.loadedDirectoryOID);
        }
        this.clearLoadedPair();
        // The now-empty grid must not itself read as dirty — clearing the Directory value is
        // navigation, same reasoning as {@link performFacilitySwitch}; the outgoing pair's own dirty
        // state was already preserved in the snapshot above.
        this.theForm.markAsPristine();
      }
      return;
    }

    if (this.hasBlockingRowError) {
      // Revert the picker to the pair still loaded — the switch itself must not go through.
      this.restoringSnapshot = true;
      this.theForm.get('Directory').setValue(this.loadedDirectoryValue);
      this.restoringSnapshot = false;
      return;
    }

    const facilityOID = this.facilityOID;
    const newDirectoryOID = this.directoryOID;

    if (this.pairLoaded) {
      if (facilityOID) {
        this.captureFacilitySnapshot(facilityOID, this.loadedDirectoryOID);
      }
      this.pairLoaded = false;
    }

    const snapshot = facilityOID
      ? this.facilityStateCache.get(this.snapshotKey(facilityOID, newDirectoryOID))
      : undefined;

    if (snapshot) {
      this.restoreFacilitySnapshot(snapshot);
      return;
    }

    this.readCodes();
  }

  private get facilityOID(): number {
    return +(this.theForm?.get('Facility')?.value?.OID ?? 0);
  }

  private get directoryOID(): number {
    return +(this.theForm?.get('Directory')?.value?.OID ?? 0);
  }

  /**
   * Fills the two read-only code boxes, then loads mappings once both OIDs are non-zero (:637, :654).
   * `facilityOID`/`directoryOID` are re-checked against the live pickers on response, so a superseded
   * in-flight request can't overwrite a newer pick's result.
   */
  private readCodes(): void {
    const facilityOID = this.facilityOID;
    const directoryOID = this.directoryOID;

    this.isLoading = true;
    // AB#1770867: the app-wide loading indicator (ngx-spinner / NgxSpinnerService).
    this.spinnerService?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    this.subSink.sink = this.systemManagerService.getInterfaceMappingCodes(facilityOID, directoryOID).subscribe({
      next: (codes) => {
        this.isLoading = false;
        this.spinnerService?.hide();

        if (facilityOID !== this.facilityOID || directoryOID !== this.directoryOID) {
          return;
        }

        this.theForm.get('FacilityCode').setValue(codes?.FacilityCode ?? '');
        this.theForm.get('DictionaryNumber').setValue(codes?.DictionaryNumber ?? '');

        if (!facilityOID || !directoryOID) {
          return;
        }

        // Legacy's `CType(txtDictionaryNo.Text, Integer)` throws here; the server parses defensively
        // and returns 0, which is a state the user has to be told about rather than left in.
        if (!codes?.MIDICNum) {
          this.showMessage(INTERFACE_MAPPING_MESSAGES.noDictionaryNumber, MessageIcon.warning);
          return;
        }

        this.loadMappings(facilityOID, directoryOID, codes.MIDICNum);
      },
      error: () => {
        this.isLoading = false;
        this.spinnerService?.hide();
        this.showMessage(INTERFACE_MAPPING_MESSAGES.loadFailed, MessageIcon.error);
      },
    });
  }

  /**
   * Legacy's `LoadFormData` (:578-619). Same staleness guard as {@link readCodes}.
   * `silent` skips the `isLoading` toggle, so a background re-read doesn't flash the picker readonly.
   */
  private loadMappings(facilityOID: number, directoryOID: number, midicNum: number, silent = false): void {
    if (!silent) {
      this.isLoading = true;
      // AB#1770867: the app-wide loading indicator (ngx-spinner / NgxSpinnerService).
      this.spinnerService?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    }

    this.subSink.sink = this.systemManagerService.getInterfaceDictMappings(facilityOID, midicNum).subscribe({
      next: (list) => {
        if (!silent) {
          this.isLoading = false;
          this.spinnerService?.hide();
        }

        if (facilityOID !== this.facilityOID || directoryOID !== this.directoryOID) {
          return;
        }

        this.applyLoadedSet(list, directoryOID, midicNum, silent);
      },
      error: () => {
        if (!silent) {
          this.isLoading = false;
          this.spinnerService?.hide();
        }
        // Only show error modal if not a background reload
        if (!silent) {
          this.showMessage(INTERFACE_MAPPING_MESSAGES.loadFailed, MessageIcon.error);
        }
      },
    });
  }

  private applyLoadedSet(list: InterfaceDictMappingList, directoryOID: number, midicNum: number, silent = false): void {
    this.loadedMidicNum = midicNum;
    // The directory requested, not necessarily `this.directoryOID` now — see {@link readCodes}.
    this.loadedDirectoryOID = directoryOID;
    this.loadedDirectoryValue = this.theForm.get('Directory').value ?? null;

    const rows = this.mappings;
    rows.clear();
    (list?.Mappings ?? []).forEach((row) => rows.push(this.buildRow(row)));

    // Legacy: `If iRowCount = 0 Then chkUnmapped.Checked = True` (:598). A default applied once, on
    // load, for a pair that has never been mapped — not a derived value, so it is written onto the
    // control the save payload reads.
    const defaultUnmapped = (list?.ExistingMappingCount ?? 0) === 0 ? true : list?.DefaultUnmappedCodes === true;
    this.theForm.get('DefaultUnmappedCodes').setValue(defaultUnmapped);

    // Legacy locks the two pickers and opens the grid and checkbox (:602-605).
    this.pairLoaded = true;
    this.submittedInvalid = false;
    this.theForm.markAsPristine();
    this.persistLastPair();

    this.loadMidasCodeDictionary(list?.MidasCodeDictionary ?? '', silent);
  }

  /**
   * Fetches the terms for the Midas Code column. Legacy's equivalent is one line (:608) because its
   * grid column takes the dictionary enum directly; here the terms themselves are fetched, because
   * `cm-dictionarylocal` is a local-data control.
   *
   * @param dictionaryName The dictionary enum name to load
   * @param silent If true, suppresses modal popups (for background reloads after save)
   */
  private loadMidasCodeDictionary(dictionaryName: string, silent = false): void {
    this.midasCodeDictData = null;
    this.midasCodeDictionaryMissing = !dictionaryName;

    if (!dictionaryName) {
      // `Dictionary.None` — legacy leaves a lookup that can never resolve. Announced instead (CF-021).
      // Only show modal if not a silent/background reload
      if (!silent) {
        this.showMessage(INTERFACE_MAPPING_MESSAGES.noMidasCodeDictionary, MessageIcon.warning);
      }
      return;
    }

    // The server returns the VB enum member NAME, which is exactly what the generated `Dictionary`
    // string-union type is (projects/cm-midas-api/model/dictionary.ts).
    const dictionary = dictionaryName as Dictionary;

    this.subSink.sink = this.dictionaryService.getDictionaries([dictionary]).subscribe({
      next: (results: MultipleDictLookupResults[]) => {
        const match = (results ?? []).find((result) => result?.DictNum === dictionary);
        this.midasCodeDictData = (match ?? null) as DictLookupAndLookupResults;
        this.midasCodeDictionaryMissing = !this.midasCodeDictData;

        // Only show modal if not a silent/background reload
        if (this.midasCodeDictionaryMissing && !silent) {
          this.showMessage(INTERFACE_MAPPING_MESSAGES.noMidasCodeDictionary, MessageIcon.warning);
        }
      },
      error: () => {
        this.midasCodeDictionaryMissing = true;
        // Only show modal if not a silent/background reload
        if (!silent) {
          this.showMessage(INTERFACE_MAPPING_MESSAGES.noMidasCodeDictionary, MessageIcon.error);
        }
      },
    });
  }

  // -----------------------------------------------------------------------------------------------
  // Grid — legacy grdDictMap (AllowAddNew = True :232, AllowDelete = False :234)
  // -----------------------------------------------------------------------------------------------

  /**
   * Adds an empty row. Disabled while a row has a real (non-`required`-only) error, per
   * common-grid-pattern.md §3 — the button carries a tooltip saying so, so the block is visible rather
   * than silent. A freshly-added row's own not-yet-filled `required` fields must not count here — same
   * "empty ≠ invalid input" reasoning as {@link hasBlockingRowError} — otherwise every add after the
   * first would immediately disable the button again.
   */
  public addRow(): void {
    if (!this.canAddRow) {
      return;
    }

    this.mappings.push(this.buildRow(null));
    this.mappings.markAsDirty();
  }

  public get canAddRow(): boolean {
    if (!this.pairLoaded || this.midasCodeDictionaryMissing) {
      return false;
    }

    return !this.mappings.controls.some(
      (row) => this.hasVisibleRowError(row.get('HISCode')) || this.hasVisibleRowError(row.get('MidasTerm'))
    );
  }

  /**
   * Deletes a mapping row. Unlike legacy (which has AllowDelete = False), this allows explicit row
   * deletion — removed rows are simply absent from the next save.
   */
  public deleteRow(index: number): void {
    if (index < 0 || index >= this.mappings.length) {
      return;
    }
    this.mappings.removeAt(index);
    this.mappings.markAsDirty();
    this.onHisCodeChanged(); // Re-validate duplicates
  }

  /**
   * Legacy's `FillOutGrid` (:684-694), reached from `AfterAddDictTerm` (:701), `AfterColUpdate` (:712)
   * and `AfterContextMenuAction` (:723) — every path that changes column 1.
   *
   * All three persisted members are written onto their own controls (CF-018). `MidasCode` is the term's
   * **Code**, not its name: column 1 declares `<DictFetch>Code</DictFetch>` (:291).
   */
  public onMidasTermChanged(row: AbstractControl): void {
    const term = row?.get('MidasTerm')?.value as DictTermItem;

    row?.get('MidasCode')?.setValue(term?.Code ?? '');
    row?.get('MidasDescription')?.setValue(term?.Name ?? '');
    row?.get('MidasOID')?.setValue(+(term?.OID ?? 0));

    // HIS Code's `hisCodeRequiredIfRowStarted` reads this row's Midas Code, so it must be re-run too —
    // this is what turns "required" on/off as the row goes from fully empty to started, or back.
    row?.get('HISCode')?.updateValueAndValidity({ emitEvent: false });
  }

  /**
   * A HIS Code edit can make another row's duplicate error appear or disappear, so every row's
   * `HISCode` is revalidated rather than only the one that changed. Each row's own `MidasTerm` is
   * revalidated alongside it, since `midasTermRequiredIfRowStarted` reads that row's HIS Code.
   */
  public onHisCodeChanged(): void {
    this.mappings.controls.forEach((row) => {
      row.get('HISCode')?.updateValueAndValidity({ emitEvent: false });
      row.get('MidasTerm')?.updateValueAndValidity({ emitEvent: false });
    });
  }

  /** Suppresses the bare `required` fallback, which `Utilities.validationError` never gates on submit. */
  private suppressUngatedRequired(field: AbstractControl | null | undefined): string | boolean {
    if (!this.submittedInvalid && field?.hasError('required') && Object.keys(field.errors ?? {}).length === 1) {
      return '';
    }
    return false;
  }

  public rowError(row: AbstractControl, controlName: string, label: string): string | boolean {
    const field = row?.get(controlName);
    const suppressed = this.suppressUngatedRequired(field);
    if (suppressed !== false) {
      return suppressed;
    }
    return Utilities.validationError(field, label, this.submittedInvalid);
  }

  /** Row index whose HIS Code field was focused most recently — see {@link duplicateHisCodeMessageRowIndex}. */
  private focusedHisCodeRowIndex = -1;

  public onHisCodeFocus(rowIndex: number): void {
    this.focusedHisCodeRowIndex = rowIndex;
  }

  /**
   * The one row index that should visibly flag the duplicate-HIS-Code error (red border + message) when
   * several rows share the same value — preferring the row the user is currently on, falling back to the
   * first duplicate so a row is always flagged once Save has been attempted, even before any offending
   * row has been focused.
   */
  private get duplicateHisCodeMessageRowIndex(): number {
    const duplicateIndexes = this.mappings.controls
      .map((row, index) => (row.get('HISCode')?.hasError('duplicateHisCode') ? index : -1))
      .filter((index) => index !== -1);
    return duplicateIndexes.includes(this.focusedHisCodeRowIndex)
      ? this.focusedHisCodeRowIndex
      : duplicateIndexes[0] ?? -1;
  }

  /** Gates both the invalid border (`cmclass`) and the message text for this row — see {@link duplicateHisCodeMessageRowIndex}. */
  public showRowErrorMessage(row: AbstractControl, controlName: string, rowIndex: number): boolean {
    if (controlName !== 'HISCode' || !row?.get(controlName)?.hasError('duplicateHisCode')) {
      return true;
    }
    return rowIndex === this.duplicateHisCodeMessageRowIndex;
  }

  public fieldError(controlName: string, label: string): string | boolean {
    const field = this.theForm?.get(controlName);
    const suppressed = this.suppressUngatedRequired(field);
    if (suppressed !== false) {
      return suppressed;
    }
    return Utilities.validationError(field, label, this.submittedInvalid);
  }

  // -----------------------------------------------------------------------------------------------
  // Save / Cancel — legacy FormDataSave (:523-551)
  // -----------------------------------------------------------------------------------------------

  /**
   * Legacy's order is kept: mandatory columns first (`If Not grdDictMap.CheckMandatoryColumns Then
   * Return False`, :527), then the payload, then one `InterfaceDictMappingSet` (:540).
   *
   * Never a silent no-op (CF-021): every refusal below is announced with the wording legacy uses.
   */
  public saveForm(): void {
    if (this.isSaving) {
      return;
    }

    if (this.guardMissingPair()) {
      this.saveFailed.emit();
      return;
    }

    // Refreshed again: un-gates every row's inline message instead of a modal with nothing to point at.
    updateFormValidity(this.theForm);

    // AB#1795789: Force re-run of conditional validators on every row before checking validity.
    // updateFormValidity() alone doesn't re-trigger cross-field validators when control values
    // haven't changed, only the dependency (sibling HISCode <-> MidasTerm) needs re-evaluation.
    this.mappings.controls.forEach((row) => {
      row.get('HISCode')?.updateValueAndValidity({ emitEvent: false });
      row.get('MidasTerm')?.updateValueAndValidity({ emitEvent: false });
    });

    // AB#1795789: Explicitly check Mappings array validity in addition to theForm.invalid,
    // since FormArray invalid state doesn't always bubble up correctly.
    const hasInvalidRows = this.mappings.controls.some((row) => row.invalid);

    if (this.theForm.invalid || hasInvalidRows) {
      this.submittedInvalid = true;
      this.focusInvalidField = true;
      this.saveFailed.emit();
      return;
    }

    this.isSaving = true;
    // AB#1770867: the app-wide loading indicator (ngx-spinner / NgxSpinnerService).
    this.spinnerService?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    this.subSink.sink = this.systemManagerService
      .saveInterfaceDictMappings({
        DefaultUnmappedCodes: this.theForm.get('DefaultUnmappedCodes').value === true,
        FacilityOID: this.facilityOID,
        Mappings: this.collectRows(),
        MIDICNum: this.loadedMidicNum,
      })
      .subscribe({
        next: (result) => {
          this.isSaving = false;
          this.spinnerService?.hide();

          if (!result?.OK) {
            this.showMessage(result?.ErrorMessage || INTERFACE_MAPPING_MESSAGES.saveFailed, MessageIcon.error);
            this.saveFailed.emit();
            return;
          }

          // Captured before `dataSaved.emit()` below: a subscriber (the discard-changes modal's "Save
          // Changes" branch) can synchronously call `performFacilitySwitch`, which mutates the
          // Facility/Directory pickers this reload would otherwise read live and target the wrong pair.
          const savedFacilityOID = this.facilityOID;
          // `loadedDirectoryOID`, not the live `directoryOID` picker value — snapshots are stored keyed
          // by `loadedDirectoryOID` ({@link captureFacilitySnapshot} callers), so the deletion key must
          // match that, not whatever the picker happens to hold.
          const savedDirectoryOID = this.loadedDirectoryOID;
          const savedMidicNum = this.loadedMidicNum;

          // The pair just saved is no longer whatever a cached snapshot remembers — drop it so a later
          // revisit reloads fresh from the server instead of `onDirectoryChanged` replaying a stale
          // pre-fix `SubmittedInvalid: true` snapshot (see {@link restoreFacilitySnapshot}).
          this.facilityStateCache.delete(this.snapshotKey(savedFacilityOID, savedDirectoryOID));

          this.submittedInvalid = false;
          this.theForm.markAsPristine();
          this.toastService.successToast();
          this.dataSaved.emit();

          // Re-read: the server may have materialised its own rows via `DefaultUnmappedCodes`.
          // `silent` — background refresh, not a user pick.
          this.loadMappings(savedFacilityOID, savedDirectoryOID, savedMidicNum, true);
        },
        error: () => {
          this.isSaving = false;
          this.spinnerService?.hide();
          this.showMessage(INTERFACE_MAPPING_MESSAGES.saveFailed, MessageIcon.error);
          this.saveFailed.emit();
        },
      });
  }

  /** Save and Close — saves the form, then calls the shell's real close (not this component's own {@link cancelForm}). */
  public saveAndClose(onClosed: () => void): void {
    if (this.isSaving) {
      return;
    }

    if (this.guardMissingPair()) {
      return;
    }

    // Refreshed again: un-gates every row's inline message instead of a modal with nothing to point at.
    updateFormValidity(this.theForm);

    // AB#1795789: Force re-run of conditional validators on every row before checking validity.
    // updateFormValidity() alone doesn't re-trigger cross-field validators when control values
    // haven't changed, only the dependency (sibling HISCode <-> MidasTerm) needs re-evaluation.
    this.mappings.controls.forEach((row) => {
      row.get('HISCode')?.updateValueAndValidity({ emitEvent: false });
      row.get('MidasTerm')?.updateValueAndValidity({ emitEvent: false });
    });

    // AB#1795789: Explicitly check Mappings array validity in addition to theForm.invalid,
    // since FormArray invalid state doesn't always bubble up correctly.
    const hasInvalidRows = this.mappings.controls.some((row) => row.invalid);

    if (this.theForm.invalid || hasInvalidRows) {
      this.submittedInvalid = true;
      this.focusInvalidField = true;
      return;
    }

    this.isSaving = true;
    // AB#1770867: the app-wide loading indicator (ngx-spinner / NgxSpinnerService).
    this.spinnerService?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    this.subSink.sink = this.systemManagerService
      .saveInterfaceDictMappings({
        DefaultUnmappedCodes: this.theForm.get('DefaultUnmappedCodes').value === true,
        FacilityOID: this.facilityOID,
        Mappings: this.collectRows(),
        MIDICNum: this.loadedMidicNum,
      })
      .subscribe({
        next: (result) => {
          this.isSaving = false;
          this.spinnerService?.hide();

          if (!result?.OK) {
            this.showMessage(result?.ErrorMessage || INTERFACE_MAPPING_MESSAGES.saveFailed, MessageIcon.error);
            return;
          }

          this.toastService.successToast();
          this.dataSaved.emit();

          // Close the module itself, not this component's own cancelForm.
          onClosed();
        },
        error: () => {
          this.isSaving = false;
          this.spinnerService?.hide();
          this.showMessage(INTERFACE_MAPPING_MESSAGES.saveFailed, MessageIcon.error);
        },
      });
  }

  /**
   * Discards unsaved edits by re-reading the loaded pair from the server. Unlike
   * {@link cancelInterfaceMapping}, this leaves the Facility/Directory selection in place — only the
   * in-progress row edits are thrown away, since the user is switching tabs, not closing the pair.
   */
  public discardChanges(): void {
    if (!this.pairLoaded || !this.loadedMidicNum || !this.facilityOID) {
      this.theForm?.markAsPristine();
      return;
    }

    // Drop any cached snapshot of this pair too — otherwise the discarded (possibly invalid) rows are
    // still sitting in `facilityStateCache` and get replayed by {@link onDirectoryChanged} the next time
    // this facility+dictionary pair is revisited, instead of the fresh reload below. Keyed by
    // `loadedDirectoryOID`, matching how {@link captureFacilitySnapshot} callers store it — not the live
    // `directoryOID` picker value.
    this.facilityStateCache.delete(this.snapshotKey(this.facilityOID, this.loadedDirectoryOID));

    this.loadMappings(this.facilityOID, this.directoryOID, this.loadedMidicNum);
  }

  /**
   * Returns to the unselected state. Used only by the tab-switch discard flow
   * (`FilesAndInterfacesComponent.confirmDiscardInterfaceMappingChanges`) — the tab's own Cancel
   * button closes the module via `cancelForm()`, matching legacy's Cancel (which always closes).
   */
  public cancelInterfaceMapping(): void {
    this.pairLoaded = false;
    this.submittedInvalid = false;
    this.loadedMidicNum = 0;
    this.loadedDirectoryOID = 0;
    this.loadedDirectoryValue = null;
    this.midasCodeDictData = null;
    this.midasCodeDictionaryMissing = false;
    this.selectedFacilityOID = 0;
    this.facilityStateCache.clear();
    this.facilityLastDirectory.clear();
    this.sessionStorage.removeItem(LAST_PAIR_STORAGE_KEY);
    this.sessionStorage.removeItem(FACILITY_STATE_CACHE_STORAGE_KEY);
    this.sessionStorage.removeItem(FACILITY_LAST_DIRECTORY_STORAGE_KEY);
    this.mappings.clear();
    this.theForm.reset({
      DefaultUnmappedCodes: false,
      DictionaryNumber: '',
      Directory: EMPTY_DICT_TERM,
      Facility: EMPTY_DICT_TERM,
      FacilityCode: '',
    });
    if (this.facilities?.length) {
      this.performFacilitySwitch(this.facilities[0]);
    }
  }

  /**
   * The grid, minus rows that are empty in every column — legacy's `EmptyRowsIgnore = True` (:381).
   * `MidasTerm` is deliberately absent: it is the control, not a persisted member.
   */
  private collectRows(): InterfaceDictMappingRow[] {
    return this.collectAllRows().filter(
      (row) => row.HISCode !== '' || row.MidasCode !== '' || row.MidasDescription !== '' || row.MidasOID !== 0
    );
  }

  /** Every grid row, including empty ones — a snapshot must preserve an in-progress invalid row. */
  private collectAllRows(): InterfaceDictMappingRow[] {
    return this.mappings.controls.map((row) => ({
      HISCode: (row.get('HISCode')?.value ?? '') as string,
      MidasCode: (row.get('MidasCode')?.value ?? '') as string,
      MidasDescription: (row.get('MidasDescription')?.value ?? '') as string,
      MidasOID: +(row.get('MidasOID')?.value ?? 0),
    }));
  }

  /** @returns true when the pair isn't loaded and the caller should stop (inline error or modal). */
  private guardMissingPair(): boolean {
    if (this.pairLoaded && this.loadedMidicNum && this.facilityOID) {
      return false;
    }

    updateFormValidity(this.theForm);
    this.submittedInvalid = true;

    if (this.theForm.get('Facility')?.invalid || this.theForm.get('Directory')?.invalid) {
      return true;
    }

    this.showMessage(INTERFACE_MAPPING_MESSAGES.selectPair, MessageIcon.warning);
    return true;
  }

  // -----------------------------------------------------------------------------------------------
  // Shared helpers
  // -----------------------------------------------------------------------------------------------

  /** Single-button acknowledgement — legacy's `MessageBox.Show(..., OK, ...)`. */
  private showMessage(message: string, icon: MessageIcon): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Midas',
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
   * `MessageComponent` renders its message with `[innerHTML]`, and the duplicate message embeds a HIS
   * Code the user typed. Escaped rather than trusted.
   */
  private escapeHtml(value: string): string {
    return (value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}
