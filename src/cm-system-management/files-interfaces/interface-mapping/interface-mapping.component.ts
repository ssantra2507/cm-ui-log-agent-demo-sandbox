import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit } from '@angular/core';
import {
  AbstractControl,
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
import { TableModule } from 'primeng/table';
import { Dictionary, MultipleDictLookupResults } from 'projects/cm-midas-api';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { DictLookupAndLookupResults, DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { updateFormValidity, Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictTermItem } from 'src/cm-core/controls/commondictionary.component';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { DictionaryService } from 'src/cm-services/public-api';
import {
  InterfaceDictMappingList,
  InterfaceDictMappingRow,
  SystemManagerService,
} from 'src/cm-services/system-manager/system-manager.service';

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
  /** MGrid/MGrid.vb:4323-4325, with the column's MappingName substituted. */
  mandatoryColumn: 'You must make an entry in the {0} field before data can be saved.',
  /** Utilities/Utilities.vb:827, with the offending value substituted. */
  duplicateHisCode: 'You may only enter one {0} in the HIS Code column.',
  /** Column 0's MappingName (InterfaceDictMapping.vb:265). */
  hisCodeMappingName: 'HIS Code',
  /** Column 1's MappingName (:286) — all caps, unlike the visible Caption "Midas Code" (:298). */
  midasCodeMappingName: 'MIDAS Code',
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
  saved: 'The mappings were saved.',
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
 * | HIS Code mandatory | **Legacy-verified** — column 0 `<Mandatory>true</Mandatory>` (:267) |
 * | MIDAS Code mandatory | **Legacy-verified** — column 1 `<Mandatory>true</Mandatory>` (:288) |
 * | HIS Code max length 40 | **Legacy-verified** — column 0 `<MaxLength>40</MaxLength>` (:266) |
 * | HIS Code unique, case sensitive | **Legacy-verified** — :735 via Utilities.vb:819-837 |
 * | Facility mandatory | **Legacy-verified** — `dicFacility.SetMandatory(True)` (:189) |
 * | Dictionary mandatory | **Legacy-verified** — `dicDictionary.SetMandatory(True)` (:219) |
 * | HIS Code rejects `^ ~ \` | **Codebase standard** — `noInvalidCacheCharacters()`. Legacy has no such
 *   check on this column; it is added because the value is stored in a Cache globref where those
 *   characters are structural. Recorded as a divergence, not a legacy rule. |
 *
 * MIDAS Code carries **no** length validator: column 1's `MaxLength` is 32767 (:287), i.e. unbounded,
 * and the value is chosen from a lookup rather than typed.
 */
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
 * - **Record lock.** Legacy never calls `HandleLockInfo` and never sets `LockID`; its
 *   `Me.LockRelease()` at :544 is a no-op. The parent shell documents this for all five tabs.
 */
@Component({
  selector: 'cm-interface-mapping',
  templateUrl: './interface-mapping.component.html',
  styleUrls: ['./interface-mapping.component.scss'],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, TableModule, TooltipModule, AlloyFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class InterfaceMappingComponent extends CleanUpComponent implements OnInit {
  /** Family convention: instantiated, not injected — `CMValidators` is `@Injectable()` but is used
   * directly wherever a component needs it (`tab-component.ts:70`, `referrals.component.ts:79`). */
  public customValidators = new CMValidators();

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
  public readonly directoryDictionary = DictionaryEnum.MidsDictDirectory;

  /**
   * "Search By" options offered by the Midas Code lookup modal. Defined here rather than inline in the
   * template, per common-components.md: the control's default is `['Code', 'Description']`
   * (dictionarylocal.component.ts:92) and these dictionaries expose `Code` and `Name`. `Code` leads
   * because legacy's column fetches the code (`<DictFetch>Code</DictFetch>`, :291).
   */
  public readonly midasCodeSearchSelectors: string[] = ['Code', 'Name'];

  /** Terms for the Midas Code column, once the pair's dictionary is known. */
  public midasCodeDictData: DictLookupAndLookupResults = null;

  /**
   * True once a Facility + Dictionary pair has been loaded. Legacy's grid and checkbox start read-only
   * (`Readonly = True`, :404) and are opened only at the end of `LoadFormData` (:604-605); the two
   * pickers go the other way and become read-only there (:602-603).
   */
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

  /** The MIDICNum the loaded set is keyed by — the value that must go back out on save. */
  private loadedMidicNum: number = 0;

  constructor(
    private systemManagerService: SystemManagerService,
    private dictionaryService: DictionaryService,
    private modalService: BsModalService
  ) {
    super();
  }

  ngOnInit(): void {
    this.buildForm();
    this.loadFacilities();
  }

  /** All facilities from Facility_501 dictionary, for the left-panel list. */
  public facilities: DictTermItem[] = [];

  /** Currently selected facility OID from the left panel. */
  public selectedFacilityOID: number = 0;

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
        Validators.required,
        this.customValidators.noInvalidCacheCharacters(),
        duplicateHisCodeValidator(),
      ]),
      MidasTerm: new UntypedFormControl(
        row?.MidasOID
          ? ({ OID: row.MidasOID, Code: row.MidasCode ?? '', Name: row.MidasDescription ?? '' } as DictTermItem)
          : EMPTY_DICT_TERM,
        [Validators.required, this.customValidators.dictionaryRequiredValidator()]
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

    // Use the facilityDictionary property which is already set to DictionaryEnum.Facility ('Facility_501')
    const facilityDict = this.facilityDictionary as Dictionary;

    this.subSink.sink = this.dictionaryService.getDictionaries([facilityDict]).subscribe({
      next: (results) => {
        this.isLoading = false;
        const facilityData = results?.[0];
        const dictResults = facilityData?.Results?.Results;
        const dictArray = dictResults?.Dict;
        const dictEntries: unknown[] = Array.isArray(dictArray)
          ? dictArray
          : Array.isArray(dictResults)
            ? dictResults
            : [];
        this.facilities = dictEntries.map((item: unknown) => ({
          OID: (item as Record<string, unknown>)?.OID ?? 0,
          Name: (item as Record<string, unknown>)?.Name ?? (item as Record<string, unknown>)?.Description ?? '',
          Code: (item as Record<string, unknown>)?.Code ?? '',
        } as DictTermItem));

        // Pre-select the first facility
        if (this.facilities.length > 0) {
          this.selectFacility(this.facilities[0]);
        }
      },
      error: () => {
        this.isLoading = false;
        this.facilities = [];
      },
    });
  }

  /** Handle facility selection from the left panel. */
  public selectFacility(facility: DictTermItem): void {
    if (!facility?.OID) {
      return;
    }

    this.selectedFacilityOID = facility.OID;
    this.theForm.get('Facility').setValue(facility);
    this.theForm.get('FacilityCode').setValue(facility.Code ?? '');

    // Reset the loaded state when switching facilities
    if (this.pairLoaded) {
      this.pairLoaded = false;
      this.mappings.clear();
      this.theForm.get('Directory').setValue(EMPTY_DICT_TERM);
      this.theForm.get('DictionaryNumber').setValue('');
    }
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

  /** Legacy's `dicDictionary_Validated` (:647), same shape. */
  public onDirectoryChanged(): void {
    if (this.pairLoaded || !this.directoryOID) {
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
   * Fills the two read-only code boxes. Legacy reads one code per handler and then loads the mappings
   * only once both OIDs are non-zero (:637, :654); this makes the same two decisions in one call
   * because both codes come back together.
   */
  private readCodes(): void {
    const facilityOID = this.facilityOID;
    const directoryOID = this.directoryOID;

    this.isLoading = true;

    this.subSink.sink = this.systemManagerService.getInterfaceMappingCodes(facilityOID, directoryOID).subscribe({
      next: (codes) => {
        this.isLoading = false;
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

        this.loadMappings(facilityOID, codes.MIDICNum);
      },
      error: () => {
        this.isLoading = false;
        this.showMessage(INTERFACE_MAPPING_MESSAGES.loadFailed, MessageIcon.error);
      },
    });
  }

  /** Legacy's `LoadFormData` (:578-619). */
  private loadMappings(facilityOID: number, midicNum: number): void {
    this.isLoading = true;

    this.subSink.sink = this.systemManagerService.getInterfaceDictMappings(facilityOID, midicNum).subscribe({
      next: (list) => {
        this.isLoading = false;
        this.applyLoadedSet(list, midicNum);
      },
      error: () => {
        this.isLoading = false;
        this.showMessage(INTERFACE_MAPPING_MESSAGES.loadFailed, MessageIcon.error);
      },
    });
  }

  private applyLoadedSet(list: InterfaceDictMappingList, midicNum: number): void {
    this.loadedMidicNum = midicNum;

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

    this.loadMidasCodeDictionary(list?.MidasCodeDictionary ?? '');
  }

  /**
   * Fetches the terms for the Midas Code column. Legacy's equivalent is one line (:608) because its
   * grid column takes the dictionary enum directly; here the terms themselves are fetched, because
   * `cm-dictionarylocal` is a local-data control.
   */
  private loadMidasCodeDictionary(dictionaryName: string): void {
    this.midasCodeDictData = null;
    this.midasCodeDictionaryMissing = !dictionaryName;

    if (!dictionaryName) {
      // `Dictionary.None` — legacy leaves a lookup that can never resolve. Announced instead (CF-021).
      this.showMessage(INTERFACE_MAPPING_MESSAGES.noMidasCodeDictionary, MessageIcon.warning);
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

        if (this.midasCodeDictionaryMissing) {
          this.showMessage(INTERFACE_MAPPING_MESSAGES.noMidasCodeDictionary, MessageIcon.warning);
        }
      },
      error: () => {
        this.midasCodeDictionaryMissing = true;
        this.showMessage(INTERFACE_MAPPING_MESSAGES.noMidasCodeDictionary, MessageIcon.error);
      },
    });
  }

  // -----------------------------------------------------------------------------------------------
  // Grid — legacy grdDictMap (AllowAddNew = True :232, AllowDelete = False :234)
  // -----------------------------------------------------------------------------------------------

  /**
   * Adds an empty row. Disabled while the form is invalid, per common-grid-pattern.md §3 — the button
   * carries a tooltip saying so, so the block is visible rather than silent.
   */
  public addRow(): void {
    if (!this.canAddRow) {
      return;
    }

    this.mappings.push(this.buildRow(null));
  }

  public get canAddRow(): boolean {
    return this.pairLoaded && !this.midasCodeDictionaryMissing && !this.isSaving && !this.theForm?.invalid;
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
  }

  /**
   * A HIS Code edit can make another row's duplicate error appear or disappear, so every row's
   * `HISCode` is revalidated rather than only the one that changed.
   */
  public onHisCodeChanged(): void {
    this.mappings.controls.forEach((row) => row.get('HISCode')?.updateValueAndValidity({ emitEvent: false }));
  }

  public rowError(row: AbstractControl, controlName: string, label: string): string | boolean {
    return Utilities.validationError(row?.get(controlName), label, this.submittedInvalid);
  }

  public fieldError(controlName: string, label: string): string | boolean {
    return Utilities.validationError(this.theForm?.get(controlName), label, this.submittedInvalid);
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

    if (!this.pairLoaded || !this.loadedMidicNum || !this.facilityOID) {
      this.showMessage(INTERFACE_MAPPING_MESSAGES.selectPair, MessageIcon.warning);
      return;
    }

    // common-validator-pattern.md §4 — validity is refreshed before it is read, then the messages are
    // un-gated so the inline `required` errors become visible.
    updateFormValidity(this.theForm);
    this.submittedInvalid = true;

    if (this.theForm.invalid) {
      this.showMessage(this.firstMandatoryMessage(), MessageIcon.warning);
      return;
    }

    this.isSaving = true;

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

          if (!result?.OK) {
            this.showMessage(result?.ErrorMessage || INTERFACE_MAPPING_MESSAGES.saveFailed, MessageIcon.error);
            return;
          }

          this.submittedInvalid = false;
          this.theForm.markAsPristine();
          this.showMessage(INTERFACE_MAPPING_MESSAGES.saved, MessageIcon.success);

          // Re-read rather than trusting the local rows: the save is whole-set and the server may have
          // materialised rows of its own when `DefaultUnmappedCodes` is on — that mapping-in is
          // MUMPS-side, so the only way to see its result is to load it back.
          this.loadMappings(this.facilityOID, this.loadedMidicNum);
        },
        error: () => {
          this.isSaving = false;
          this.showMessage(INTERFACE_MAPPING_MESSAGES.saveFailed, MessageIcon.error);
        },
      });
  }

  /**
   * Save and Close — saves the form and then returns to the unselected state.
   */
  public saveAndClose(): void {
    if (this.isSaving) {
      return;
    }

    if (!this.pairLoaded || !this.loadedMidicNum || !this.facilityOID) {
      this.showMessage(INTERFACE_MAPPING_MESSAGES.selectPair, MessageIcon.warning);
      return;
    }

    updateFormValidity(this.theForm);
    this.submittedInvalid = true;

    if (this.theForm.invalid) {
      this.showMessage(this.firstMandatoryMessage(), MessageIcon.warning);
      return;
    }

    this.isSaving = true;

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

          if (!result?.OK) {
            this.showMessage(result?.ErrorMessage || INTERFACE_MAPPING_MESSAGES.saveFailed, MessageIcon.error);
            return;
          }

          this.showMessage(INTERFACE_MAPPING_MESSAGES.saved, MessageIcon.success);

          // Close after successful save - return to unselected state
          this.cancelForm();
        },
        error: () => {
          this.isSaving = false;
          this.showMessage(INTERFACE_MAPPING_MESSAGES.saveFailed, MessageIcon.error);
        },
      });
  }

  /**
   * Returns to the unselected state. Legacy has no in-place equivalent — its Cancel closes the form,
   * and reopening it is the only way to pick a different pair, because `LoadFormData` makes both
   * pickers read-only (:602-603). This is that round trip without leaving the page; the shell's own
   * Close button is the page-level Cancel.
   */
  public cancelForm(): void {
    this.pairLoaded = false;
    this.submittedInvalid = false;
    this.loadedMidicNum = 0;
    this.midasCodeDictData = null;
    this.midasCodeDictionaryMissing = false;
    this.mappings.clear();
    this.theForm.reset({
      DefaultUnmappedCodes: false,
      DictionaryNumber: '',
      Directory: EMPTY_DICT_TERM,
      Facility: EMPTY_DICT_TERM,
      FacilityCode: '',
    });
  }

  /**
   * The grid, minus rows that are empty in every column — legacy's `EmptyRowsIgnore = True` (:381).
   * `MidasTerm` is deliberately absent: it is the control, not a persisted member.
   */
  private collectRows(): InterfaceDictMappingRow[] {
    return this.mappings.controls
      .map((row) => ({
        HISCode: (row.get('HISCode')?.value ?? '') as string,
        MidasCode: (row.get('MidasCode')?.value ?? '') as string,
        MidasDescription: (row.get('MidasDescription')?.value ?? '') as string,
        MidasOID: +(row.get('MidasOID')?.value ?? 0),
      }))
      .filter((row) => row.HISCode !== '' || row.MidasCode !== '' || row.MidasDescription !== '' || row.MidasOID !== 0);
  }

  /**
   * MGrid reports the first offending mandatory column and stops (MGrid.vb:4314-4348), so the dialog
   * names one field rather than listing all of them. Column order, HIS Code before MIDAS Code.
   */
  private firstMandatoryMessage(): string {
    for (const row of this.mappings.controls) {
      if (row.get('HISCode')?.hasError('duplicateHisCode')) {
        return INTERFACE_MAPPING_MESSAGES.duplicateHisCode.replace(
          '{0}',
          (row.get('HISCode')?.value ?? '') as string
        );
      }
    }

    for (const row of this.mappings.controls) {
      if (row.get('HISCode')?.hasError('required')) {
        return INTERFACE_MAPPING_MESSAGES.mandatoryColumn.replace(
          '{0}',
          INTERFACE_MAPPING_MESSAGES.hisCodeMappingName
        );
      }
    }

    for (const row of this.mappings.controls) {
      if (row.get('MidasTerm')?.hasError('required')) {
        return INTERFACE_MAPPING_MESSAGES.mandatoryColumn.replace(
          '{0}',
          INTERFACE_MAPPING_MESSAGES.midasCodeMappingName
        );
      }
    }

    // Anything else — e.g. an invalid Cache character, which legacy has no message for. The inline
    // error under the cell carries the specific text; the dialog only has to say a field is wrong.
    return 'Correct the highlighted entries before saving.';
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
