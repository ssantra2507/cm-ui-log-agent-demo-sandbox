import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  HostBinding,
  Input,
  input,
  OnDestroy,
  OnInit,
  Output,
} from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DictDisplayFields, DictFilter, DictLookupParameters, DictLookupResults, DictSearchIndices, DictTerm, MidasFunctions, SortColumnDirection } from 'projects/cm-midas-api';
import { defer, Observable, of } from 'rxjs';
import { catchError, defaultIfEmpty, map, switchMap, take } from 'rxjs/operators';
import { DictionaryService } from 'src/cm-services/public-api';
import { Dictionaries, DictionaryEnum, DictionaryConfigs } from '../classes/dictionaries';
import { getStyledText, Utilities } from '../classes/utilities';

export interface DictTermItem extends DictTerm {
  label?: string;
  NonPatientName?: string;
  DisplayValue?: string;
}

@Component({
  standalone: false,
  selector: 'common-dictionary-component',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export abstract class CommonDictionaryComponent implements OnInit, OnDestroy {
  /** bsModalRef is a pointer to the modal dialog which will be used as a popup search form for dictioary values */
  protected bsModalRef: BsModalRef;
  /** dictData holds the observable that subscribes to async dictionary calls to Cache dictionary */
  public dictData: Observable<DictTerm[]>;
  /** dictionary list is the object version of the dictionary enumeration */
  protected dictionaryList = DictionaryEnum;
  /** column Headers used for identifying the columns to display */
  protected columnHeaders: string[] = null;

  /** column widths in px used for identifying the columns to display */
  protected columnWidths: number[] = null;

  /** hasDetailedDictionary determines if we display the extra dictionary fields in the typeahead */
  protected hasDetailedDictionary = false;

  protected searching = false;
  /** value name is the identifier which denotes what type of control value this control holds */
  public valueName = null;

  /** noResult determines if there is a result */
  public noResult = false;

  /** displayFields is used to compose the selected dictionary item before displaying it on input */
  @Input() public displayFields = ['Name'];

  /** when true, prefer the dictionary entry's `DisplayValue` field over `Name` when composing the
   *  display name - matches `cm-dictionarylocal`'s `preferDisplayValue`, for consumers of this
   *  server-searched dictionary control that need the same precedence. */
  @Input() public preferDisplayValue = false;

  /** when false, the deep-search modal drops the Actions column holding the indicator-details button.
   *  That column is keyed off the SmarTrackRules dictionary, which also backs non-indicator rules
   *  (SmarTrack worklist / patient-tracking rules) where the overlay has nothing to show. Defaults to
   *  `true` so existing lookups are unchanged. */
  @Input() public showIndicatorDetails = true;

  @Input() fetch; /** Fetch all data rather then search column code/description */
  @Input() IndexExactMatch;
  /** Extra, locally-sourced terms merged into the server typeahead results, filtered by the typed term and
   * de-duplicated against the server rows (server row wins on an OID *or* Name match, so only terms the
   * server does not already return are appended).
   *
   * Opt-in and empty by default — no existing consumer changes. The Rules-tab `Field name` picker
   * (`FocusDefnConditions`) uses it to surface fields added on the Fields tab in the current, unsaved
   * session: that on-the-fly dictionary is staged server-side from the *saved* definition, so a
   * live-added field is absent from the lookup until the definition is saved and re-staged. */
  @Input() public extraLocalTerms: DictTerm[] = [];

  /** Terms pinned to the top ({@link leadingTerms}) and bottom ({@link trailingTerms}) of the server results,
   * filtered by the typed term. A server row with the same OID or Name is moved, not repeated.
   *
   * Opt-in and empty by default, so no existing consumer changes. The Rules-tab condition Value picker uses
   * it for a Select field whose Customize row uses `Begin/End` terms: its `Begin With` terms lead the list and
   * its `End With` terms close it, with the rest of the dictionary in between. */
  @Input() public leadingTerms: DictTerm[] = [];
  @Input() public trailingTerms: DictTerm[] = [];

  /** Awaited (first emission, errors swallowed) before every server lookup — typeahead and search modal.
   * Opt-in, `null` by default so no existing consumer changes. For session-staged dictionaries that must be
   * built first, e.g. User Report Definition's SQL Column Name (legacy `grdQuestions_BeforeDictionaryLookup`). */
  @Input() public beforeLookup: (() => Observable<unknown>) | null = null;

  /** Placeholder text for the typeahead input, e.g. "Search employee...". Empty by default so a
   *  consumer that doesn't set one keeps today's blank-input look. */
  @Input() public placeholder = '';
  /**
   * requestDisplayFields sets DictLookupParameters.DisplayFields on the lookup request itself
   * (distinct from displayFields above, which only composes the display label). getDictionary
   * otherwise hardcodes DisplayFields=DefaultValue. Needed for the provider lookup, where
   * DisplayFields=ProviderLookup makes the OID come back as the ProvOID.
   */
  @Input() public requestDisplayFields: DictDisplayFields = null;

  /** getStyledText function to be local so that template can use it */
  protected getStyledText = getStyledText;

  /** Mapped function to calculate width of typeahead drop down */
  protected typeAheadWidth = Utilities.typeAheadWidth;

  /** changed event emitter used to ensure that the control manages changed state events. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  @Output() public changed: EventEmitter<any> = new EventEmitter();

  /** blurred event emitter used to ensure that the control manages blurred state events. */
  @Output() public blurred: EventEmitter<void> = new EventEmitter();

  protected setValueAfterSearch = false;

  /** View Child for the control which refers to the typeahead component which is the main part of this control.
   * It allows for undocumented events to be directly applied to this control element.
   */

  @Input() public fieldLabelText: string;

  /** dictionary title */
  @Input() public lookuptitle: string;

  /** contextdate attribute declaration used for DRG filtering */
  @HostBinding('attr.contextdate') protected _contextDate: string = null;

  /** contextdate setter */
  @Input()
  public set contextdate(value: string) {
    this._contextDate = value;
  }

  /** contextdate getter */
  public get contextdate(): string {
    return this._contextDate;
  }

  /** payer attribute declaration used for DRG filtering */
  @HostBinding('attr.payer') protected _payer: number = null;

  /** payer setter */
  @Input()
  public set payer(value: number) {
    this._payer = value;
  }

  /** payer getter */
  public get payer(): number {
    return this._payer;
  }
  /** maxToReturn attribute declaration */
  readonly maxToReturn = input<number>(null);
  @HostBinding('attr.maxToReturn')
  protected get _maxToReturn() {
    return this.maxToReturn();
  }

  /** dictionary attribute declaration */
  @HostBinding('attr.dictionary') protected _dictionary: string = null;

  /** dictionary setter */
  @Input()
  public set dictionary(value: string) {
    this._dictionary = value;
  }

  /** dictionary getter */
  public get dictionary(): string {
    return this._dictionary;
  }

  /** dictLookupID attribute declaration */
  @HostBinding('attr.dictLookupID') protected _dictLookupID: string = '';

  /** dictLookupID setter */
  @Input()
  public set dictLookupID(value: string) {
    this._dictLookupID = value;
  }

  /** dictLookupID getter */
  public get dictLookupID(): string {
    return this._dictLookupID;
  }

  /** dictDisplayFields attribute declaration — opt-in override for the payload's `DisplayFields`.
   * The `displayFields` array input above only composes the *client-side* display text; the server
   * `DisplayFields` is otherwise always sent as `DefaultValue` (see `DictionaryService.getDictionary`).
   * Some on-the-fly dictionaries (e.g. `FocusDefnConditions`, legacy `dicCondField.DisplayFields = "Name"`)
   * return nothing under `DefaultValue` and must ask for a specific display column. Left unset, behavior
   * is unchanged. */
  @HostBinding('attr.dictDisplayFields') protected _dictDisplayFields: DictDisplayFields = null;

  /** dictDisplayFields setter */
  @Input()
  public set dictDisplayFields(value: DictDisplayFields) {
    this._dictDisplayFields = value;
  }

  /** dictDisplayFields getter */
  public get dictDisplayFields(): DictDisplayFields {
    return this._dictDisplayFields;
  }

  /** dictEncounterOID attribute declaration */
  @HostBinding('attr.dictEncounterOID') protected _dictEncounterOID: number = 0;

  /** dictEncounterOID setter */
  @Input()
  public set dictEncounterOID(value: number) {
    this._dictEncounterOID = value;
  }

  /** dictEncounterOID getter */
  public get dictEncounterOID(): number {
    return this._dictEncounterOID;
  }

  /** dictEncounterOID attribute declaration */
  @HostBinding('attr.UserOID') protected _dictUserOID: number = 0;

  /** dictEncounterOID setter */
  @Input()
  public set dictUserOID(value: number) {
    this._dictUserOID = value;
  }

  /** dictEncounterOID getter */
  public get dictUserOID(): number {
    return this._dictUserOID;
  }

  /** dictSortID attribute declaration */
  @HostBinding('attr.dictSortID') protected _dictSortID: string = '';

  /** dictSortID  setter */
  @Input()
  public set dictSortID(value: string) {
    this._dictSortID = value;
  }

  /** dictSortID  getter */
  public get dictSortID(): string {
    return this._dictSortID;
  }

  /** dictionaryFilter attribute declaration */
  @HostBinding('attr.dictionaryFilter') protected _dictionaryFilter: [] = [];

  /** dictionaryFilter setter */
  @Input()
  public set dictionaryFilter(value: []) {
    this._dictionaryFilter = value;
  }

  /** dictionaryFilter getter */
  public get dictionaryFilter() {
    return this._dictionaryFilter;
  }

  /** tab index attribute */
  @HostBinding('attr.tabIDX') protected _tabindex: number = null;

  /** tab index setter */
  @Input()
  public set tabIDX(value: number) {
    this._tabindex = value;
  }

  /** tab index getter */
  public get tabIDX() {
    return this._tabindex;
  }

  /** disabled attribute declaration used for DRG filtering */
  @HostBinding('attr.disabled') protected _disabled = false;
  /** disabled setter */
  @Input()
  public set disabled(value: boolean) {
    this._disabled = value;
  }
  /** disabled getter */
  public get disabled() {
    return this._disabled;
  }

  /** OidIgnoreList contains all the open items worklist oids we need to filter out */
  @HostBinding('attr.oidIgnoreList') protected _oidIgnoreList: number[] = null;
  /** OidIgnoreList setter */
  @Input()
  public set oidIgnoreList(value) {
    this._oidIgnoreList = value;
  }

  /** OidIgnoreList getter */
  public get oidIgnoreList() {
    return this._oidIgnoreList;
  }

  /** filter attribute declaration */
  @HostBinding('attr.filter') protected _filter: DictFilter = null;
  /** filter setter */
  @Input()
  public set filter(value: DictFilter) {
    this._filter = value;
  }

  /** filter getter */
  public get filter(): DictFilter {
    return this._filter;
  }
  @HostBinding('attr.dictInput') protected _dictInput: string = '';
  @Input()
  public set dictInput(value: string) {
    this._dictInput = value;
  }

  /** dictEncounterOID getter */
  public get dictInput(): string {
    return this._dictInput;
  }
  /** filterParameter attribute declaration */
  @HostBinding('attr.filterParameter') protected _filterParameter: string = null;
  /** Show deactivate attribute declaration */
  @HostBinding('attr.showDeactivate') protected _showDeactivate: boolean = false;

  /** filterParameter setter */
  @Input()
  public set filterParameter(value: string) {
    this._filterParameter = value;
  }

  /** filterParameter getter */
  public get filterParameter(): string {
    return this._filterParameter;
  }

  /** show deactivate setter */
  @Input()
  public set showDeactivate(value: boolean) {
    this._showDeactivate = value;
  }

  /** show deactivate getter */
  public get showDeactivate(): boolean {
    return this._showDeactivate;
  }
  /** functionCode attribute declaration */
  @HostBinding('attr.functionCode') protected _functionCode: MidasFunctions = null;

  /** functionCode setter */
  @Input()
  public set functionCode(value: MidasFunctions) {
    this._functionCode = value;
  }

  /** functionCode getter */
  public get functionCode(): MidasFunctions {
    return this._functionCode;
  }

  /** searchIndices attribute declaration */
  @HostBinding('attr.searchIndices') protected _searchIndices: DictSearchIndices = null;

  /** searchIndices setter */
  @Input()
  public set searchIndices(value: DictSearchIndices) {
    this._searchIndices = value;
  }

  /** searchIndices getter */
  public get searchIndices(): DictSearchIndices {
    return this._searchIndices;
  }

  /** sortColumnDirection attribute declaration */
  @HostBinding('attr.sortColumnDirection') protected _sortColumnDirection: SortColumnDirection = null;

  /** sortColumnDirection setter */
  @Input()
  public set sortColumnDirection(value: SortColumnDirection) {
    this._sortColumnDirection = value;
  }

  /** sortColumnDirection getter */
  public get sortColumnDirection(): SortColumnDirection {
    return this._sortColumnDirection;
  }

  /** cmClass attribute declaration */
  @HostBinding('attr.cmclass') protected _cmclass: string = null;

  /** cmClass setter */
  @Input()
  public set cmclass(value: string) {
    this._cmclass = value;
  }

  /** cmclass getter */
  public get cmclass(): string {
    return this._cmclass;
  }

  /** constructor for the dictionary component
   * @param dictionaryService is the service used to get dictionary information
   * @param modalService is the service used to manage the modal dialog
   */
  constructor(private dictionaryService: DictionaryService) {
    this.dictData = new Observable((observer) => {
      if (this.valueName === '') {
        observer.next([]);
      } else {
        this.searching = true;
        this.setValueAfterSearch = false;
        let latestSearch = this.valueName;
        // AB#1777995 (reopened). Gated on the resolved `UserFunctions` dictionary, not the
        // `'Favorites'` key specifically — any other consumer of this control searching the same
        // dictionary hits the identical legacy-caption mismatch and needs the same fallback (see
        // `DictLookupComponent.loadDictionaryData`'s own copy of this check for the modal path).
        const isUserFunctionsSearch = this.dictionaryList[this.dictionary] === DictionaryEnum.Favorites;
        const searchTerm = this.dictionary === 'Favorites' ? this.resolveFavoritesSearchTerm(this.valueName) : this.valueName;
        this.runBeforeLookup().pipe(switchMap(() => this.getDictionaryAsObservable(searchTerm))).subscribe(
          (result: DictTerm[]) => {
            this.searching = false;
            if (result) {
              /**
               * AB#1774799. The "Favorites" search runs server-side against Cache's own, often
               * pre-rename FunctionList caption — a search for a function's *new* label (e.g.
               * 'Record Delete') can come back empty even though the function is favoritable,
               * because the server only ever matched the old caption. Re-searches once with the
               * known legacy term and merges, deduped by `Code`, before the rename below relabels
               * everything for display. See `DictionaryService.getFavoritesSearchFallbackTerm`.
               */
              if (isUserFunctionsSearch) {
                const fallbackTerm = this.dictionaryService.getFavoritesSearchFallbackTerm(latestSearch);
                if (fallbackTerm) {
                  this.getDictionaryAsObservable(fallbackTerm).subscribe(
                    (fallbackResult: DictTerm[]) => {
                      const merged = [...result];
                      (fallbackResult ?? []).forEach((item) => {
                        if (!merged.some((existing) => existing.Code === item.Code)) {
                          merged.push(item);
                        }
                      });
                      this.emitFavoritesResult(merged, latestSearch, observer);
                    },
                    () => {
                      // The fallback re-search is a bonus, not the primary result — if it fails,
                      // fall back to what the primary search already found instead of hanging.
                      this.searching = false;
                      this.emitFavoritesResult(result, latestSearch, observer);
                    }
                  );
                  return;
                }
              }
              this.emitFavoritesResult(result, latestSearch, observer);
            } else {
              observer.next([]);
            }
          },
          (error) => {
            this.searching = false;
            throw error;
          }
        );
      }
    });
  }

  /**
   * The rest of the "Favorites" dictionary search's result handling — the `CareManagementDocFunctions`
   * rename, the single-result auto-select, and the final emit — shared between the plain-result path
   * and the AB#1774799 fallback-merged path above, so neither duplicates it.
   */
  private emitFavoritesResult(
    result: DictTerm[],
    latestSearch: string,
    observer: { next: (value: DictTerm[]) => void }
  ): void {
    let finalResult = result;
    if (this.dictionary === 'Favorites') {
      finalResult = this.dictionaryService.updateFavoriteList(finalResult, 'Code', 'Name');
    }
    if (this.dictionary === DictionaryEnum.CareManagementDocFunctions) {
      finalResult = finalResult.map((item) => ({
        ...item,
        OriginalName: item.Name,
        Name: item.Name?.replace(/\s+(Entry|Inquiry)$/i, '')?.trim(),
      }));
    }
    if (this.setValueAfterSearch) {
      if (finalResult.length === 1) {
        this.onSelect({ item: finalResult[0] });
        throw new Error();
      } else {
        this.openDictionarySearch(null, null, latestSearch);
      }
    } else {
      observer.next(finalResult);
    }
  }

  public abstract onSelect(event: { item: DictTerm }, control?: AbstractControl): void;

  public abstract openDictionarySearch(index?, item?, seed?): void;

  /** Destroy method clears anything that needs to go away when the page closes */
  public ngOnDestroy() {
    if (this.bsModalRef) {
      this.bsModalRef.hide();
    }
  }

  /** Initializes control, loads the state for the detailed dictionary setting */
  public ngOnInit() {}

  /** registerOnTouched event registers the on touched event for the control accessor
   * @param fn is the function that is being registered
   */
  public registerOnTouched(fn) {
    this.onTouchedFn = fn;
  }

  /** register the on touched function */
  public onTouchedFn = () => {};

  /** register the on change function */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public onChangeFn = (value) => {};

  /** registerOnChange event registers the on change event for the control accessor
   * @param fn is the function that is being registered
   */
  public registerOnChange(fn) {
    this.onChangeFn = fn;
  }

  /** logicalName takes a string and returns its logical name back.
   * @param logicalString a the column header to be transposed
   * @return the logical name for the header
   */
  private logicalName(logicalString: string): string {
    return logicalString === 'Description' ? 'Name' : logicalString;
  }

  /** sets disabled state when using reactive forms
   * @param isDisabled boolean
   */
  public setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }
  /** parse dictionary takes the dictionary response and parses it out into a valid dictionary object.
   * @param dictionaryResponse is the dictionary response being parsed
   * @return an array object which represents the array of dictionary entries from the response object
   */
  protected parseDictionary(dictionaryResponse: DictLookupResults): DictTerm[] {
    const columnHeaders = dictionaryResponse.ColumnHeaders;
    for (let i = 0; i < columnHeaders.length; i++) {
      columnHeaders[i] = this.logicalName(columnHeaders[i].replace(/[^A-Za-z0-9_]/g, ''));
    }
    this.columnHeaders = columnHeaders;

    this.columnWidths = dictionaryResponse.ColumnWidths;

    let array = Dictionaries.parseDictionary(dictionaryResponse, undefined, this.preferDisplayValue);

    if (this.oidIgnoreList?.length > 0) {
      // Compare numerically - some dictionaries (e.g. MsgBoardRecipients) return OID as a string,
      // and strict indexOf would silently never match against a numeric oidIgnoreList.
      const ignoreList = this.oidIgnoreList.map(Number);
      array = array.filter((oid) => ignoreList.indexOf(Number(oid.OID)) < 0);
    }

    return array;
  }

  /** addPayerAndContext adds the contextdate and the payer if needed.
   * @param addlParams is the additional parameters object
   * @return the changed addlParams variable.
   */
  protected addPayerAndContext(addlParams: DictLookupParameters): DictLookupParameters {
    if (this.contextdate) {
      addlParams.ContextDate = this.contextdate;
    }
    if (this.payer) {
      addlParams.LookupPayerOID = this.payer;
    }
    if (this.dictLookupID) {
      addlParams.LookupID = this.dictLookupID;
    }
    if (this.dictSortID) {
      addlParams.SortID = this.dictSortID;
    }
    if (this.dictEncounterOID) {
      addlParams.EncounterOID = this.dictEncounterOID;
    }
    if (this.dictUserOID) {
      addlParams.UserOID = this.dictUserOID;
    }
    if (this.dictInput) {
      addlParams.Input = this.dictInput;
    }
    if (this.searchIndices) {
      addlParams.SearchIndices = this.searchIndices;
    }
    if (this.sortColumnDirection) {
      addlParams.SortColumnDirection = this.sortColumnDirection;
    }
    if (this.fetch) {
      addlParams.Fetch = this.fetch;
    }
    if (this.IndexExactMatch) {
      addlParams.IndexExactMatch = this.IndexExactMatch;
    }
    if (this.dictDisplayFields) {
      addlParams.DisplayFields = this.dictDisplayFields;
    }

    const maxToReturn = this.maxToReturn();
    if (maxToReturn != null) {
      addlParams.MaxToReturn = maxToReturn;
    }

    return addlParams;
  }

  /** getDictionaryParameters is a support function that collates the parameters into a JSON object using spread
   * @param term - The search term to be included with the input. Optional.
   */
  private getDictionaryParameters(term: string, searchBy: string = 'Description'): DictLookupParameters {
    const inputs = term ? { Input: '[' + term.trim() } : {};
    const filter = this.filter ? { Filter: this.filter, FilterParameter: this.filterParameter } : {};
    const displayFields = this.requestDisplayFields ? { DisplayFields: this.requestDisplayFields } : {};
    const functionCode = this.functionCode ? { FunctionCode: this.functionCode } : {};
    const searchIndices = this.searchIndices ? { SearchIndices: this.searchIndices } : {};
    const sortColumnDirection = this.sortColumnDirection ? { SortColumnDirection: this.sortColumnDirection } : {};
    let searchColumn = { SearchColumn: searchBy };
    return {
      ...inputs,
      ...filter,
      ...displayFields,
      ...functionCode,
      ...searchIndices,
      ...sortColumnDirection,
      ...searchColumn,
      MaxToReturn: DictionaryConfigs?.MaxToReturn,
      ShowDeactivatedTerms: this.showDeactivate,
    };
  }

  /** {@link beforeLookup}, normalised to one emission. Synchronous `of(null)` when unset — behaviour unchanged. */
  protected runBeforeLookup(): Observable<unknown> {
    // `defer` so a hook that throws synchronously lands in `catchError` instead of escaping before subscription.
    return this.beforeLookup ? defer(() => this.beforeLookup()).pipe(take(1), defaultIfEmpty(null), catchError(() => of(null))) : of(null);
  }

  /** getDictionary calls the dictionary service and subscribes to the result from the service to populate the list
   * of dictionary responses for the typeahead.
   */
  protected getDictionaryAsObservable(term: string) {
    const CODE_FIRST = new Set(['Code', 'CodeName']);
    const NAME_FIRST = new Set(['Name', 'NameCode', 'NameCodeExternalCode']);
    const searchBy = CODE_FIRST.has(this.searchIndices as string)
      ? 'Code'
      : NAME_FIRST.has(this.searchIndices as string)
      ? 'Description'
      : 'Both';
    const addlParams = this.addPayerAndContext(this.getDictionaryParameters(term, searchBy));
    return this.dictionaryService
      .getDictionary(this.dictionaryList[this.dictionary], addlParams, false)
      .pipe(
        map((dict) => this.parseDictionary(dict)),
        map((results) => this.mergeExtraLocalTerms(results, term)),
        map((results) => this.pinTerms(results, term))
      );
  }

  /** Moves {@link leadingTerms} to the top and {@link trailingTerms} to the bottom of the results. Each pinned
   * term must match the typed term (same `includes` test as {@link mergeExtraLocalTerms}), and any server row
   * with the same OID or Name is dropped so the term shows once. A no-op when neither list is supplied. */
  protected pinTerms(results: DictTerm[], term: string): DictTerm[] {
    const leading = this.leadingTerms ?? [];
    const trailing = this.trailingTerms ?? [];
    if (!leading.length && !trailing.length) {
      return results;
    }
    const needle = (term ?? '').trim().toLowerCase();
    const nameOf = (t: DictTerm) => (t?.Name ?? '').trim().toLowerCase();
    const matches = (t: DictTerm) => !!nameOf(t) && (!needle || nameOf(t).includes(needle));
    const pinned = [...leading, ...trailing];
    const pinnedOids = new Set(pinned.map((t) => Number(t?.OID)).filter(Boolean));
    const pinnedNames = new Set(pinned.map(nameOf).filter(Boolean));
    const middle = (results ?? []).filter(
      (r) => !(Number(r?.OID) && pinnedOids.has(Number(r.OID))) && !pinnedNames.has(nameOf(r))
    );
    const leadingNames = new Set(leading.map(nameOf));
    return [
      ...leading.filter(matches),
      ...middle,
      ...trailing.filter((t) => matches(t) && !leadingNames.has(nameOf(t))),
    ];
  }

  /** Appends {@link extraLocalTerms} that the server results don't already contain — filtered by the typed
   * term (same as the server filters) and de-duplicated by OID or Name so the server row always wins.
   * A no-op when no extra terms are supplied. */
  protected mergeExtraLocalTerms(results: DictTerm[], term: string): DictTerm[] {
    const extras = this.extraLocalTerms ?? [];
    if (!extras.length) {
      return results;
    }
    const needle = (term ?? '').trim().toLowerCase();
    const serverOids = new Set((results ?? []).map((r) => Number(r?.OID)).filter(Boolean));
    const serverNames = new Set(
      (results ?? []).map((r) => (r?.Name ?? '').trim().toLowerCase()).filter(Boolean)
    );
    const additions = extras.filter((t) => {
      const name = (t?.Name ?? '').trim().toLowerCase();
      if (!name || (needle && !name.includes(needle))) {
        return false;
      }
      if (Number(t?.OID) && serverOids.has(Number(t.OID))) {
        return false;
      }
      return !serverNames.has(name);
    });
    return [...(results ?? []), ...additions];
  }

  /**
   * Favorites search is a server-side starts-with match against Cache's stored captions. Rule & Indicator
   * Processing (task 14.5) merges the legacy STP ("Indicator Processing") and STPW ("Worklist/Rule
   * Processing") favorites into one page — `DictionaryService.updateFavoriteList()` already relabels
   * either stored row to "Rule & Indicator Processing" once a search returns one — but "Rule & Indicator
   * Processing" itself was never a stored caption, so typing it found nothing (user feedback; typing
   * either legacy caption already worked). This substitutes the term sent to the server with the STP
   * caption once the typed text has unambiguously committed to this item, so the existing STP row (and
   * `updateFavoriteList()`'s relabel/recode of it) comes back exactly as a literal "Indicator Processing"
   * search already does today.
   *
   * The length-6 ("rule &") guard is load-bearing, not cosmetic: `care-management-functions.ts` also has a
   * "Rule Function Definition" Favorite, which shares the first five characters ("Rule ") with "Rule &
   * Indicator Processing" — rewriting on a shorter, still-ambiguous prefix (e.g. a bare "r" or "rule")
   * would silently hijack every other Favorite starting with "R", including that one. Once 6 characters
   * are typed, `startsWith` below only continues to match if the 6th was "&", which is already enough to
   * distinguish the two.
   */
  private resolveFavoritesSearchTerm(term: string): string {
    const RULE_INDICATOR_PROCESSING_SEARCH = 'rule & indicator processing';
    const RULE_INDICATOR_PROCESSING_ALIAS = 'Indicator Processing';
    const normalized = (term ?? '').trim().toLowerCase();
    const isRuleIndicatorProcessingSearch =
      normalized.length >= 'rule &'.length && RULE_INDICATOR_PROCESSING_SEARCH.startsWith(normalized);
    return isRuleIndicatorProcessingSearch ? RULE_INDICATOR_PROCESSING_ALIAS : term;
  }
}
