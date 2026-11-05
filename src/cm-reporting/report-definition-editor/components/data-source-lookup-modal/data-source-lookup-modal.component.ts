import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  EventEmitter,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DictTerm } from 'projects/cm-midas-api/model/dictTerm';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { DataSourceLookupModalTestIds } from './data-source-lookup-modal.testids';

/** What the dialog hands back: the chosen source (with its full subtable tree) and the checkbox state to keep. */
export interface DataSourceLookupResult {
  dataSource: ReporTrackDataSource;
  includeModules: boolean;
  includeDictionaries: boolean;
}

/**
 * "Add data source" — legacy's Modules/Dicts tab (`SQLReporting/ReporTrack.vb:1907-2080`, `:5494-5528`):
 *  - "Modules" / "Dictionaries" checkboxes (defaults Modules on, Dictionaries off — `:1996-2012`); every change re-primes
 *    the session dictionary with `ReporTrackDataSourceDictCreate(chkModules, chkDictionaries)` (`:5494-5501`);
 *  - the "Data Source:" lookup over `Dictionary.ReporTrackDataSources` — the session-built "RPTRK DATASOURCES" set,
 *    single-select (`lvwDataSources.MultiSelect = False`, `:1938`; the `DictLookup` has no multi-select);
 *  - the chosen term resolves through `ReporTrackDataSourceGetFromDictLU(OID)` (`:5517`), which returns the source WITH
 *    its recursive `ChildDataSources`.
 *
 * The lookup UI is the shared `cm-dictionary` control — no new lookup is built.
 *
 * CF-008 — `added` fires only once a source has actually resolved; Cancel, the X and a backdrop dismiss emit nothing.
 */
@Component({
  selector: 'cm-app-rde-data-source-lookup-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './data-source-lookup-modal.component.html',
  styleUrl: './data-source-lookup-modal.component.scss',
})
export class DataSourceLookupModalComponent implements OnInit, OnDestroy {
  private reportingService = inject(ReportingService);
  private destroyRef = inject(DestroyRef);

  readonly testIds = DataSourceLookupModalTestIds;

  // ---- initialState
  includeModules = true;
  includeDictionaries = false;
  /** Report whose SQL type (KB vs CSQL) the server primes the list for; empty for a new/unsaved report. */
  reportName = '';

  readonly added = new EventEmitter<DataSourceLookupResult>();

  readonly dataSource = new FormControl<DictTerm>({ OID: 0, Code: '', Name: '' });
  readonly modules = signal(true);
  readonly dictionaries = signal(false);
  readonly priming = signal(false);
  readonly resolving = signal(false);
  readonly errorMessage = signal('');
  readonly submitted = signal(false);

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    this.modules.set(!!this.includeModules);
    this.dictionaries.set(!!this.includeDictionaries);
    this.prime();
  }

  ngOnDestroy(): void {
    this.added.complete();
  }

  /** `sympl-check-box` emits its boolean on `symplvalue`. */
  onModulesChanged(event: Event): void {
    this.modules.set(!!(event as CustomEvent<boolean>).detail);
    this.prime();
  }

  onDictionariesChanged(event: Event): void {
    this.dictionaries.set(!!(event as CustomEvent<boolean>).detail);
    this.prime();
  }

  /** Re-prime and clear the pick — a term from the previous set may not exist in the new one. */
  private prime(): void {
    this.priming.set(true);
    this.errorMessage.set('');
    this.dataSource.setValue({ OID: 0, Code: '', Name: '' });
    this.reportingService
      .primeDataSourceLookup(this.modules(), this.dictionaries(), this.reportName)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.priming.set(false),
        error: () => {
          this.priming.set(false);
          this.errorMessage.set('Unable to load the data source list.');
        },
      });
  }

  /** CF-001 — a missing pick is reported, not silently ignored. */
  pickError(): string {
    return this.submitted() && !(Number(this.dataSource.value?.OID ?? 0) > 0) ? 'Required' : '';
  }

  add(): void {
    this.submitted.set(true);
    const oid = Number(this.dataSource.value?.OID ?? 0);
    if (!(oid > 0) || this.resolving() || this.priming()) {
      return;
    }
    this.resolving.set(true);
    this.errorMessage.set('');
    this.reportingService
      .getDataSourceFromLookup(oid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (ds) => {
          this.resolving.set(false);
          if (!ds?.SQLTableName) {
            this.errorMessage.set('The selected data source could not be loaded.');
            return;
          }
          this.added.emit({ dataSource: ds, includeModules: this.modules(), includeDictionaries: this.dictionaries() });
          this.bsModalRef.hide();
        },
        error: () => {
          this.resolving.set(false);
          this.errorMessage.set('The selected data source could not be loaded.');
        },
      });
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
