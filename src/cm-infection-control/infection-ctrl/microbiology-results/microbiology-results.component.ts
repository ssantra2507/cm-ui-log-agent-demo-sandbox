import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  Injector,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  SimpleChanges,
  afterNextRender,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormControl, FormGroup, NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import moment from 'moment';
import { DictTerm, InfectionControl, InfectionControlResult, MidasFunctions } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { AuthenticationService } from 'src/cm-services/public-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { DateTimeOrDashPipe } from 'src/cm-core/pipes/date-time-or-dash.pipe';
import { InfectionMicrobiologyResultsTestIds } from './microbiology-results.testids';

/** Typed reactive shape of the grid's single editable cell. */
export interface MicroResultAttachForm {
  Attached: FormControl<boolean>;
}

/** One rendered grid row: the read-only association record plus a LOCAL (not `theForm`-backed) typed
 *  control for `Attach`. The local control keeps the checkbox reactive-forms-clean (CF-003 —
 *  `AlloyFormsModule` requires `formControlName`) without dragging the read-only-in `Results`
 *  collection into the host's save payload (D-11 / legacy round-trip contract). */
export interface MicroResultRowVM {
  result: InfectionControlResult;
  group: FormGroup<MicroResultAttachForm>;
}

/** Host `Microbiology Results` tab (task 8.2 track A) — sibling of `organisms/`, `physician/`, etc.
 *  9-column grid sourced from `theModel.Results` (`InfectionControl.Results`, read-only-in). `Attach` is
 *  the only editable cell; `More…` navigates to the `infection-result-entry` editor (task 8.2 track B).
 *
 *  This tab intentionally does NOT use `cm-app-grid`: that grid family renders `customTable.isCheckbox`
 *  as a permanently `disabled` `sympl-check-box` (see `grid.component.html`), and its per-row action
 *  strip (`rowActionsTemplateRef`) only renders inside an EXPANDED row — this grid has no detail to
 *  expand (the "detail" is the separate editor page) and needs a genuinely editable Attach cell plus a
 *  same-row `More…` affordance. A `p-table` (already an approved grid family per
 *  `common-components.md`) models the legacy `grdResults` shape directly.
 *
 *  Net-new component, so it is written with the current Angular idioms (signals, `input()`/`output()`,
 *  `inject()`, `OnPush`, typed forms) rather than the sibling tabs' older decorator style — those tabs
 *  are pre-existing files this task does not otherwise touch, and are not rewritten here.
 */
@Component({
  standalone: true,
  selector: 'cm-infection-microbiology-results',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    CmCoreModule,
    AlloyFormsModule,
    TableModule,
    TooltipModule,
    DatePipe,
    DateTimeOrDashPipe,
  ],
  providers: [DatePipe],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './microbiology-results.component.html',
  styleUrls: ['./microbiology-results.component.scss'],
})
export class InfectionMicrobiologyResultsComponent
  extends MidasTabComponent<InfectionControl>
  implements OnInit, OnChanges, OnDestroy
{
  /** Test IDs for e2e testing */
  public readonly testIds = InfectionMicrobiologyResultsTestIds;

  private readonly fb = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);
  private readonly authenticationService = inject(AuthenticationService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  /** identity needed to build the `More…` route (F2) — the host already holds both */
  public readonly encounterOID = input(0);
  public readonly patientOID = input(0);
  /** Bumped by the host whenever it has mutated `theModel.Results` itself rather than replacing the model
   *  — today only `applyMicrobiologyPrefill()` (Microbiology's "Create Infection Episode" auto-attach and
   *  import). Those mutations happen IN PLACE on the array/records this tab is already holding, so the
   *  `theModel` reference never changes and nothing would otherwise tell this tab to rebuild: the Attach
   *  checkbox controls were seeded from the pre-prefill `Attached` values, a row pushed by the host would
   *  be missing entirely, and the attached-first sort would not re-run. */
  public readonly resultsRevision = input(0);
  /** The host's FULL unsaved-changes state for the save-before-traverse guard in `onMoreClick`. Needed
   *  because `theForm` — which this tab is handed — does NOT cover the User Fields tab: those controls
   *  belong to the host's deferred `UserFieldsComponent` and its own form, so a user-field-only edit
   *  leaves `theForm` pristine and the guard would wave the traverse through with unsaved data. */
  public readonly hasUnsavedChanges = input(false);
  /** Inquiry mode flag - explicitly declared to override inherited property from MidasTabComponent */
  @Input() override isInquiry: boolean = false;

  /** Host-owned mutations this tab cannot perform itself: Organisms / Diagnostics / CultSource /
   *  CultureSite / DateOfOnset live in sibling tab groups of the host's `theForm` (F5 Import; F4
   *  un-attach). */
  public readonly importResult = output<InfectionControlResult>();
  public readonly unattachResult = output<InfectionControlResult>();

  public readonly rows = signal<MicroResultRowVM[]>([]);
  /** The grid's "current row" — legacy's `Import` button acts on `grdResults`'s current row, and this
   *  grid family has no built-in single-select notion, so it is tracked explicitly (F5 note). */
  public readonly selectedRow = signal<MicroResultRowVM | null>(null);
  /** Deliberately NOT a `computed()`: it would read `row.group.controls.Attached.value` — a reactive-forms
   *  value, not a signal — through `selectedRow()`. Re-checking the ALREADY-selected row's Attach box changes
   *  that value but not the `selectedRow` signal's reference, so a memoized `computed` would miss the update
   *  (it only re-runs when a signal it read actually changes). The checkbox's native event originates inside
   *  this OnPush component's own template, so Angular already re-checks the view on every toggle — a plain
   *  method just re-evaluates fresh each time, same as `canImportRow` already does for the click handler. */
  public canImportSelected(): boolean {
    return this.canImportRow(this.selectedRow());
  }
  public readonly emptyMessage = 'No reports have been added.';

  constructor() {
    super(inject(BsModalService));
  }

  ngOnInit(): void {
    this.buildRows();
  }

  ngOnChanges(changes: SimpleChanges): void {
    // `ngOnInit` already built the first set of rows, so only SUBSEQUENT changes are of interest.
    const changed = (key: string): boolean => !!changes[key] && !changes[key].firstChange;
    if (changed('isInquiry') || changed('theModel') || changed('resultsRevision')) {
      this.buildRows();
    }
  }

  ngOnDestroy(): void {
    super.ngOnDestroy();
  }

  /** buildRows (re)creates the row view-models from `theModel.Results` — F1 load. */
  private buildRows(): void {
    const data = this.theModel?.Results ?? [];
    this.rows.set(data.map((result) => this.buildRow(result)));
    this.selectedRow.set(null);
    this.sortRows();
  }

  private buildRow(result: InfectionControlResult): MicroResultRowVM {
    const group = this.fb.group<MicroResultAttachForm>({
      Attached: this.fb.control({ value: !!result.Attached, disabled: this.isInquiry }),
    });
    // The handler takes the row VM, not the bare result: attaching re-sorts the grid, and following the
    // row to its new position needs the VM's identity to locate it in `rows()`.
    const row: MicroResultRowVM = { result, group };
    this.subSink.sink = group.controls.Attached.valueChanges.subscribe((value) => this.onAttachChange(row, value));
    return row;
  }

  /** sortRows — F1/ResetResults: attached rows first, then LastUpdateDate descending (matches legacy
   *  `grdResults` ordering). Row IDENTITY (the row view-model object) is what the grid keys off, not a
   *  DOM/array index, so selection survives the re-order for free. The VIEWPORT does not — see
   *  `scrollRowIntoView`, which stands in for legacy `ResetResults`'s trailing `GoToCell`. */
  private sortRows(): void {
    this.rows.update((rows) =>
      [...rows].sort((a, b) => {
        const aAttached = !!a.result.Attached;
        const bAttached = !!b.result.Attached;
        if (aAttached !== bAttached) {
          return aAttached ? -1 : 1;
        }
        return this.lastUpdateTimestamp(b.result) - this.lastUpdateTimestamp(a.result);
      })
    );
  }

  /** lastUpdateTimestamp — `LastUpdateDate`/`LastUpdateTime` are stored as separate legacy strings
   *  (mirrors `LastImportDate`/`LastImportTime`, see `onImportClick`), so they are combined before
   *  parsing to get a comparable instant for the sort. */
  private lastUpdateTimestamp(result: InfectionControlResult): number {
    const date = result.Result?.LastUpdateDate;
    if (!date) {
      return 0;
    }
    const time = result.Result?.LastUpdateTime;
    const parsed = new Date(time ? `${date} ${time}` : date).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  /** scrollRowIntoView — legacy `ResetResults` ended with `grdResults.GoToCell(col, NewRow)`: it tracked
   *  the row the user was on and moved the grid cursor to wherever the re-sort had put it, which scrolled
   *  the grid to follow. `p-table` has no cursor, so the equivalent is done here — attaching lifts a row
   *  into the attached group at the top and un-attaching drops it back into the date-ordered tail, so a
   *  user who scrolled down to reach the checkbox would otherwise be left staring at unrelated rows.
   *
   *  Runs after the NEXT render because `sortRows()` has only just updated the `rows()` signal — the
   *  reordered `<tr>`s do not exist yet at this point. `scroll-margin-top` is set from the live `<thead>`
   *  height so `block: 'nearest'` parks the row clear of the sticky header instead of underneath it. */
  private scrollRowIntoView(row: MicroResultRowVM): void {
    afterNextRender(() => this.followRow(row), { injector: this.injector });
  }

  /** followRow — the DOM half of `scrollRowIntoView`, split out so the row lookup and the sticky-header
   *  offset are unit-testable without a rendered `p-table`. */
  private followRow(row: MicroResultRowVM): void {
    const index = this.rows().indexOf(row);
    if (index < 0) {
      return;
    }
    const tr = this.host.nativeElement.querySelectorAll<HTMLTableRowElement>('tbody > tr')[index];
    if (!tr) {
      return;
    }
    const header = this.host.nativeElement.querySelector<HTMLElement>('thead');
    tr.style.scrollMarginTop = `${header?.offsetHeight ?? 0}px`;
    tr.scrollIntoView({ block: 'nearest' });
  }

  /** isImported — has this association actually been imported? `LastImportDate` is the import stamp:
   *  written by BOTH import paths (`onImportClick` here and the host's `applyMicrobiologyPrefill`) and
   *  cleared again on un-attach, so it is the single source of truth for "imported". */
  private isImported(result: InfectionControlResult): boolean {
    return !!result?.LastImportDate;
  }

  /** onAttachChange — F3 (check) / F4 (uncheck). The uncheck confirmation warns that imported data is
   *  left behind, so it only makes sense once the result HAS been imported: attaching and then
   *  un-attaching without ever importing has nothing to leave behind, and un-attaches silently.
   *
   *  Every path that actually flips `Attached` also marks `theForm` dirty. `Attached` lives on
   *  `theModel.Results[i]` rather than on a form control, so nothing else would register the edit — the
   *  host derives its unsaved-changes / pill `isDirty` state from `theForm.dirty`, and without this an
   *  attach-only change could be navigated away from with no "unsaved changes" prompt and silently lost.
   *
   *  Each path also follows the row to its new sorted position (legacy `ResetResults`'s trailing
   *  `grdResults.GoToCell(col, NewRow)`), so the toggled row does not scroll out of view. */
  private onAttachChange(row: MicroResultRowVM, checked: boolean): void {
    const result = row.result;
    if (checked) {
      result.Attached = true;
      this.theForm.markAsDirty();
      // Attaching makes this row the Import target regardless of whatever was selected before — needed
      // because the Attach `<td>` now stops the click from reaching `p-table`'s row-click handler (see the
      // template), so re-checking the box no longer relies on that click also (re)selecting the row.
      this.selectedRow.set(row);
      this.sortRows();
      this.scrollRowIntoView(row);
      return;
    }
    if (!this.isImported(result)) {
      result.Attached = false;
      this.theForm.markAsDirty();
      this.sortRows();
      this.scrollRowIntoView(row);
      return;
    }
    const finished = this.openMessage(
      'Midas',
      'This result has been imported into the current infection control event.\n\n' +
        'Removing the result will remove the association but will not remove the information that has been imported.\n\n' +
        'Continue?',
      MessageIcon.warning,
      [
        { text: 'No', value: 'No', buttonType: MessageButtonType.primary, action: MessageAction.close },
        { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.secondary, action: MessageAction.save },
      ]
    );
    const sub = finished.subscribe(() => {
      sub.unsubscribe();
      if (this.messageRef?.content?.value === 'Yes') {
        result.Attached = false;
        result.LastImportDate = '';
        result.LastImportTime = '';
        result.LastImportUser = null;
        this.theForm.markAsDirty();
        this.unattachResult.emit(result);
        this.sortRows();
        this.scrollRowIntoView(row);
      } else {
        // Default No — do not let the control and the model diverge (CF-008): re-check the box.
        // `emitEvent: false` means `onAttachChange` won't re-run for this, so the row is selected here too.
        row.group.controls.Attached.setValue(true, { emitEvent: false });
        this.selectedRow.set(row);
      }
    });
    // `finished` (modalService.onHide) is a long-lived, shared EventEmitter — register with subSink so a
    // component destroyed while the confirmation modal is still open does not leave this subscription
    // firing against detached state.
    this.subSink.sink = sub;
  }

  /** canImportRow — Import is enabled only for the row whose Attach is checked, entry mode only (F5). */
  public canImportRow(row: MicroResultRowVM | null): boolean {
    return !this.isInquiry && !!row?.group.controls.Attached.value;
  }

  /** onImportClick — F5. Stamps the association's Last Import fields directly onto `theModel.Results[i]`
   *  (the SAME object the host's `buildData()` reads at save time — CF-018), then asks the host to copy
   *  Organisms / DiagnosticTest / CultSource / CultureSite / DateOfOnset onto its own form controls. */
  public onImportClick(row: MicroResultRowVM | null): void {
    if (!this.canImportRow(row)) {
      return;
    }
    const result = row.result;
    const user = this.authenticationService.getUser();
    result.LastImportDate = moment().format('MM/DD/YYYY');
    result.LastImportTime = moment().format('h:mm A');
    result.LastImportUser = { OID: user?.OID ?? 0, Code: '', Name: user?.Name ?? '' } as DictTerm;
    this.importResult.emit(result);
    this.sortRows();
  }

  /** onMoreClick — F2. A user with Infection Control (IE/II) access sees and can open this row even
   *  without Microbiology (MICE/MICI) access — the target screen opens read-only in that case, matching
   *  legacy, instead of hiding the icon (stakeholder decision 2026-08-21; mirrors the Risk Event -> QM
   *  `REXQM` read-only pattern in `FeatureAccessGuard`). Gate here is only the CF-026 save-before-traverse
   *  guard, then navigate carrying the REAL `MicrobiologyResults.OID` in the `EpisodeOID` slot (CF-024). */
  public onMoreClick(row: MicroResultRowVM): void {
    // Don't trust the host tab's own inquiry state alone: a user with Infection Control Entry (IE) but
    // NEITHER Microbiology Entry (MICE) NOR Inquiry (MICI) access must still land read-only, not just a
    // user viewing Infection Control read-only. Check the real MICE access directly rather than relying
    // on the target screen's own LockID-based fallback (InfectionResultEntryComponent.initializeDetailView),
    // which only forces read-only AFTER the initial (entry-mode) render.
    const hasMicrobiologyEntryAccess = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      MidasFunctions.MICE,
      true,
      false
    );
    const targetCode = this.isInquiry || !hasMicrobiologyEntryAccess ? MidasFunctions.MICI : MidasFunctions.MICE;
    // `theForm.dirty` is kept alongside `hasUnsavedChanges()` (which already subsumes it) so the guard
    // still holds if a host ever renders this tab without binding the input.
    if (!this.isInquiry && (this.theForm?.dirty || this.hasUnsavedChanges() || !this.theModel?.OID)) {
      this.toastService.genericToast('Save Required', 'Save the form before opening the microbiology result.', 'warning');
      return;
    }
    const resultOID = row.result?.OID ?? row.result?.Result?.OID ?? 0;
    this.router.navigate(['/microbiology/microresult', targetCode, this.encounterOID(), this.patientOID(), resultOID], {
      queryParams: { host: this.functionCode },
    });
  }

  /** onRowSelect tracks the grid's "current row" for the header-level Import button. */
  public onRowSelect(row: MicroResultRowVM): void {
    this.selectedRow.set(row);
  }

  /** displayValue — the rendered text for a read-only column, used both by the template and its tooltip. */
  public displayValue(row: MicroResultRowVM, column: 'Test' | 'Source' | 'ReviewStatus'): string {
    const result = row.result?.Result;
    switch (column) {
      case 'Test':
        return result?.DiagnosticTest?.Name || '—';
      case 'Source':
        return result?.CultureSource?.Name || '—';
      case 'ReviewStatus':
        return result?.ResultReviewStatus?.Name || '—';
      default:
        return '—';
    }
  }
}
