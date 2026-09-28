import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, OnInit, signal } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TableModule } from 'primeng/table';
import { MidasFunctions } from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { AuthenticationService } from 'src/cm-services/public-api';

/** Legacy message shown when sub-level security blocks opening the selected case
 *  (PtLookup/EpisodeLookup.vb:347). */
export const SECURED_CASE_MESSAGE = 'You do not have security to open this episode.';

/** A single existing case row rendered in the Select Case grid (Workers Comp). Mirrors the shape
 *  produced by the EmployeeLookup modal's episode mapping (Date / File No. / Injury-Illness).
 *  IsSecured carries the server's sub-level-security flag through so the row can be gated — it must
 *  never be dropped during mapping (AB#1707222). */
export interface SelectCaseRow {
  OID: number;
  Date: string;
  FileNo: string;
  InjuryIllness: string;
  IsSecured: boolean;
}

/** The action the user took in the Select Case popup, read by the caller on modal close. */
export type SelectCaseAction = 'select' | 'add' | 'cancel';

/** The result surfaced back to the EmployeeLookup modal (mirrors EpisodeselectComponent.formResult). */
export interface SelectCaseResult {
  action: SelectCaseAction;
  /** The chosen case (episode) OID when action === 'select'. */
  caseOID?: number;
  /** True when the chosen case is secured by sub-level security but the user may still view it
   *  read-only — the caller must open it with the INQUIRY function code
   *  (EpisodeselectComponent.openEpisode's getViewFromEdit over-ride). */
  useInquiryFunction?: boolean;
}

/**
 * SelectCaseComponent is the dedicated "Select Case" popup for Workers Compensation. It opens AFTER
 * the EmployeeLookup modal resolves an employee that has MORE THAN ONE existing case (a single case
 * lands directly; zero cases opens a blank form — both handled by the caller without this popup).
 *
 * It is a first-class core modal (standalone, OnPush) that mirrors EpisodeselectComponent's
 * launch/result contract: the caller reads `result` on `modalService.onHidden`.
 *   - Confirm  → { action: 'select', caseOID } — open the selected case.
 *   - + Add    → { action: 'add' }             — open a new blank case.
 *   - Cancel/X → { action: 'cancel' }          — abort the flow (no navigation).
 */
@Component({
  selector: 'cm-core-selectcase',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, TableModule, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './selectcase.component.html',
  styleUrls: ['./selectcase.component.scss'],
})
export class SelectCaseComponent implements OnInit {
  /** Existing cases to choose from — REQUIRED input parameter (set via modal initialState). */
  cases: SelectCaseRow[] = [];
  /** Employee display name shown in the subheader line — set via modal initialState. */
  employeeName = '';
  /** The function code the target form will be opened with — set via modal initialState. Drives the
   *  sub-level-security gate below (which secured cases, if any, the user may still open read-only). */
  functionCode: MidasFunctions;

  /** The result the caller reads on close. Defaults to a cancel so a dismissed modal aborts safely. */
  result: SelectCaseResult = { action: 'cancel' };

  /** Currently-selected case row. */
  readonly selectedCase = signal<SelectCaseRow | null>(null);

  /** Whether a case secured by sub-level security may still be opened (read-only). False means the
   *  row is blocked outright, mirroring EpisodeselectComponent.allowLookup. */
  allowLookup = false;

  constructor(
    public modalRef: BsModalRef,
    private helpService: HelpService,
    private authenticationService: AuthenticationService
  ) {}

  ngOnInit(): void {
    // Determine whether the user may launch a secured case read-only (EpisodeselectComponent:79-80).
    this.allowLookup = this.authenticationService.allowLookupForSecuredEntry(this.functionCode);
    // Pre-select the first case the user is actually allowed to open (episodeselect precedent), so a
    // secured row is never the default selection.
    this.selectedCase.set(this.cases?.find((row) => !this.isBlocked(row)) ?? null);
  }

  /** p-table [(selection)] bridges to the signal above. */
  get selectedCaseModel(): SelectCaseRow | null {
    return this.selectedCase();
  }
  set selectedCaseModel(value: SelectCaseRow | null) {
    this.selectedCase.set(value);
  }

  /** Confirm is disabled until an openable row is selected. */
  get confirmDisabled(): boolean {
    const selected = this.selectedCase();
    return !selected || this.isBlocked(selected);
  }

  /** A case is blocked when it is secured by sub-level security and the user has no read-only path
   *  into it (legacy: EpisodeLookup.vb:345-350 refuses the selection outright). */
  isBlocked(row: SelectCaseRow): boolean {
    return !!row?.IsSecured && !this.allowLookup;
  }

  /** Row style — greys out a case the user may not open (episodeselect's returnEpisodeStyle). */
  rowStyle(row: SelectCaseRow): string {
    return this.isBlocked(row) ? 'secured-case' : '';
  }

  /** Tooltip explaining why a row can't be selected (empty for selectable rows). */
  rowTooltip(row: SelectCaseRow): string {
    return this.isBlocked(row) ? SECURED_CASE_MESSAGE : '';
  }

  selectCase(row: SelectCaseRow): void {
    // Never select a case the user has no security for (the row is also pSelectableRowDisabled).
    if (this.isBlocked(row)) {
      return;
    }
    this.selectedCase.set(row);
  }

  /** Confirm → open the selected case. A secured-but-viewable case opens with the inquiry function
   *  code (EpisodeselectComponent.openEpisode's getViewFromEdit over-ride). */
  confirm(): void {
    const selected = this.selectedCase();
    if (!selected || this.isBlocked(selected)) {
      return;
    }
    this.result = {
      action: 'select',
      caseOID: selected.OID ?? 0,
      useInquiryFunction: !!selected.IsSecured && this.allowLookup,
    };
    this.modalRef.hide();
  }

  /** + Add → open a new blank case (case OID 0). */
  addCase(): void {
    this.result = { action: 'add' };
    this.modalRef.hide();
  }

  /** Cancel / X → abort the flow (no navigation). */
  cancel(): void {
    this.result = { action: 'cancel' };
    this.modalRef.hide();
  }

  loadHelp(): void {
    this.helpService.loadHelpDocument('RiskManagement_WorkersComp');
  }
}
