import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectorRef, Component, OnDestroy, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DictLookupParameters, DictLookupResults, DictTerm, Dictionary } from 'projects/cm-midas-api';
import { Subject, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { DictionaryService } from 'src/cm-services/public-api';
import { SubSink } from 'subsink';

/** One step of the wizard: an assignment level and the dictionary its values are picked from. */
export interface WorkAssignmentAddLevel {
  /** 1-based Assign1..Assign4 position the step fills. */
  level: number;
  prompt: string;
  /** Null when the level reports no dictionary, which leaves the step with nothing to list. */
  dictionary: Dictionary | null;
}

/** Rows are read a page at a time; a dictionary too large for one page has to be searched instead. */
const PAGE_SIZE = 100;

/**
 * Cascading picker for a rule's assignment values. It walks one step per assignment level — pick an
 * Encounter Type, then an Admit Route beneath it — and hands the finished chain back on `selectedChain`.
 * Opened from the Work Assignment drawer; the caller decides where in the tree the chain is grafted.
 */
@Component({
  selector: 'cm-app-work-assignment-add-values',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CommonModule, FormsModule],
  templateUrl: './work-assignment-add-values.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './work-assignment-add-values.component.scss',
})
export class WorkAssignmentAddValuesComponent implements OnInit, OnDestroy {
  /** Steps to walk, outermost first. Set by the caller through the modal's initial state. */
  public levels: WorkAssignmentAddLevel[] = [];

  /** Values already held at the first step's level, under the same parent — left out of that list. */
  public excludeOIDs: number[] = [];

  /** The chain the caller reads once the modal closes. Empty when it was cancelled. */
  public selectedChain: DictTerm[] = [];

  public stepIndex: number = 0;
  public rows: DictTerm[] = [];
  public searchText: string = '';
  public loading: boolean = true;
  public failed: boolean = false;
  /** How many values the dictionary holds for the current search, which can exceed one page. */
  public totalResults: number = 0;
  /** Null keeps the dictionary's own order; the header toggles between ascending and descending. */
  public sortAscending: boolean | null = null;

  private selections: (DictTerm | null)[] = [];
  private readonly searchInput = new Subject<string>();
  private readonly subSink = new SubSink();
  private readonly dictionaryService = inject(DictionaryService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly modalRef = inject(BsModalRef);

  ngOnInit(): void {
    this.selections = this.levels.map(() => null);
    // Typing narrows the list server-side, so the keystrokes are collapsed into one read.
    this.subSink.sink = this.searchInput
      .pipe(debounceTime(400), distinctUntilChanged())
      .subscribe(() => this.loadCurrentStep());
    this.loadCurrentStep();
  }

  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }

  /** 'Add Encounter Type' — the modal is named after the level it was opened for. */
  get title(): string {
    return `Add ${this.levels[0]?.prompt ?? 'value'}`;
  }

  get currentPrompt(): string {
    return this.levels[this.stepIndex]?.prompt ?? '';
  }

  get hasDictionary(): boolean {
    return !!this.levels[this.stepIndex]?.dictionary;
  }

  get isLastStep(): boolean {
    return this.stepIndex >= this.levels.length - 1;
  }

  get currentSelection(): DictTerm | null {
    return this.selections[this.stepIndex] ?? null;
  }

  /** The steps already answered, shown above the list so the chain being built stays visible. */
  get contextSteps(): { prompt: string; name: string }[] {
    return this.levels.slice(0, this.stepIndex).map((level, index) => ({
      prompt: level.prompt,
      name: this.selections[index]?.Name ?? this.selections[index]?.Code ?? '',
    }));
  }

  get displayRows(): DictTerm[] {
    if (this.sortAscending === null) {
      return this.rows;
    }
    const sorted = [...this.rows].sort((left, right) => (left.Name ?? '').localeCompare(right.Name ?? ''));
    return this.sortAscending ? sorted : sorted.reverse();
  }

  /** The dictionary has more values than the page held, so the list on screen is not the whole of it. */
  get truncated(): boolean {
    return this.totalResults > this.rows.length;
  }

  isSelected(row: DictTerm): boolean {
    return this.currentSelection?.OID === row.OID;
  }

  selectRow(row: DictTerm): void {
    this.selections[this.stepIndex] = row;
  }

  onSearchChange(value: string): void {
    this.searchText = value;
    this.searchInput.next(value ?? '');
  }

  toggleSort(): void {
    this.sortAscending = this.sortAscending !== true;
  }

  /** Back on the first step is a cancel — there is no earlier step to return to. */
  back(): void {
    if (this.stepIndex === 0) {
      this.close();
      return;
    }
    this.stepIndex -= 1;
    this.searchText = '';
    this.loadCurrentStep();
  }

  next(): void {
    if (!this.currentSelection || this.isLastStep) {
      return;
    }
    this.stepIndex += 1;
    // Reopening a deeper step starts clean, so a changed parent cannot keep the old child.
    this.selections[this.stepIndex] = null;
    this.searchText = '';
    this.loadCurrentStep();
  }

  /**
   * Closes with everything picked so far. Stopping short of the last level is allowed: the API reads a
   * level with no values as "every value", and the tree offers an Add button per row to deepen it later.
   */
  add(): void {
    if (!this.currentSelection) {
      return;
    }
    this.selectedChain = this.selections.slice(0, this.stepIndex + 1).filter((term): term is DictTerm => !!term);
    this.modalRef.hide();
  }

  close(): void {
    this.selectedChain = [];
    this.modalRef.hide();
  }

  /** Reads the current step's dictionary, narrowed by the search box and by what is already held. */
  private loadCurrentStep(): void {
    const dictionary = this.levels[this.stepIndex]?.dictionary;
    if (!dictionary) {
      this.rows = [];
      this.totalResults = 0;
      this.loading = false;
      this.failed = false;
      return;
    }

    this.loading = true;
    this.failed = false;
    const parameters: DictLookupParameters = { PageSize: PAGE_SIZE, SearchColumn: 'Description' };
    const term = this.searchText?.trim();
    if (term) {
      // A leading '[' is how the dictionary read is asked for a contains match rather than begins-with.
      parameters.Input = `[${term}`;
    }

    this.subSink.sink = this.dictionaryService
      .getDictionary(dictionary, parameters)
      .pipe(
        catchError(() => {
          this.failed = true;
          return of(null as DictLookupResults);
        })
      )
      .subscribe((response: DictLookupResults | null) => {
        const terms = this.parseTerms(response);
        // Only the first step can collide with what the parent already holds; deeper steps are new ground.
        const skip = new Set(this.stepIndex === 0 ? this.excludeOIDs ?? [] : []);
        this.rows = skip.size ? terms.filter((row) => !skip.has(row.OID)) : terms;
        this.totalResults = Number(response?.NumResults) || this.rows.length;
        this.loading = false;
        this.cdr.markForCheck();
      });
  }

  private parseTerms(response: DictLookupResults | null): DictTerm[] {
    const results = response?.Results as { Dict?: Record<string, string>[] } | undefined;
    return (results?.Dict ?? []).map((entry) => ({
      OID: Number(entry?.OID) || 0,
      Code: this.clean(entry?.Code),
      Name: this.clean(entry?.Description ?? entry?.Name),
    }));
  }

  /** The dictionary read can carry quotes and control characters that have no place in the list. */
  private clean(value: string): string {
    return (value ?? '')
      .replace(/[^\x20-\x7E]+/g, '')
      .replace(/"/g, '')
      .trim();
  }
}
