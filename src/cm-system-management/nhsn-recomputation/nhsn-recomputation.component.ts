import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ISymplRadioGroupOption } from '@symplr-ux/alloy-components';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { finalize } from 'rxjs/operators';
import { MidasFunctions } from 'projects/cm-midas-api';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FormHeaderComponent } from 'src/cm-core/layout/form-header/form-header.component';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { GetDefaultAccessLog, PillEntity } from 'src/cm-model/public-api';
import { AuthenticationService, OpenitemsService, PatientService } from 'src/cm-services/public-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  isNhsnMode,
  NHSN_MODES,
  NhsnMode,
  NhsnRecomputationService,
} from 'src/cm-services/system-management/nhsn-recomputation.service';
import { NhsnRecomputationTestIds } from './nhsn-recomputation.testids';

/** Pill state. Only the chosen mode survives a pill switch; there is no record and nothing dirty. */
export interface NhsnRecomputationStorageEntity extends PillEntity {
  Mode: NhsnMode;
}

/**
 * Help topic, `FunctionName_FormName` as in the legacy help map (System Management Manual
 * `wwhdata/xml/files.xml`: `NHSNRecomputation_NNISRecompute` → `SysMgr_3_PtDataMgt.03.15.html`).
 * The WebAPI resolves it through `wwwroot/help/CareMgmt.h`; until that file carries the entry,
 * `getTopicMapID` returns 0 and the help root opens — same as Workers' Comp's unmapped key.
 */
const HELP_DOCUMENT_KEY = 'NHSNRecomputation_NNISRecompute';

/** Legacy `NNISRecompute.vb` success text, verbatim (two lines), shown in a `Midas` message box. */
export const NHSN_RECOMPUTE_STARTED_MESSAGE =
  'NHSN recompute started in background.\nCheck Surgery NHSN update in high priority message queue for status.';

/** Error toast when the job could not be started, as Display Jobs does for its failed actions. */
export const NHSN_RECOMPUTE_FAILED_MESSAGE = 'The NHSN recomputation could not be started.';

/**
 * NHSN Recomputation (18.31) — legacy `SystemManager/NNISRecompute.vb`, function code `NHSN`.
 *
 * A system-level utility with no patient, no record and no lock: one radio pair picks the mode and
 * Compute starts the IRIS background rescoring job (`ServerFactory.NNISCompute`). The job's progress is
 * posted to the high-priority message queue, not to this screen, so the form stays open after Compute
 * (legacy `RecurseOnSave = False`) and shows legacy's acknowledgement message.
 *
 * `OpenComponent`, not `ModuleComponent`: there is no `theData`, no save/validation pipeline and no
 * lock, exactly like Display Jobs — the shell reference for this screen.
 *
 * The mode is the one thing that must never be wrong: All Scores overwrites every existing Surgery NHSN
 * score. So the radio keys, the form control type and the request literal all come from
 * {@link NHSN_MODES}, a pill restore only applies a value in that set, and `compute()` sends nothing
 * for any other value — there is no fallback to `AllScores` anywhere in the call path.
 */
@Component({
  selector: 'cm-nhsn-recomputation',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, AlloyFormsModule, FormHeaderComponent],
  templateUrl: './nhsn-recomputation.component.html',
  styleUrl: './nhsn-recomputation.component.scss',
})
export class NhsnRecomputationComponent extends OpenComponent<NhsnRecomputationStorageEntity> implements OnInit {
  readonly title = 'NHSN Recomputation';

  functionCode: MidasFunctions = MidasFunctions.NHSN;

  /** Keys come from {@link NHSN_MODES} (typed), so a typo here is a compile error rather than a bad request. */
  protected readonly modeOptions: ISymplRadioGroupOption[] = [
    { key: NHSN_MODES[0], text: 'All Scores' },
    { key: NHSN_MODES[1], text: 'Missing Scores Only' },
  ] satisfies (ISymplRadioGroupOption & { key: NhsnMode })[];

  /** Legacy default: `radAllScores.Checked = True`. */
  protected readonly form = new FormGroup({
    mode: new FormControl<NhsnMode>('AllScores', { nonNullable: true }),
  });

  /** D-8: one background job per click — Compute is disabled while the POST is in flight. */
  protected readonly computing = signal(false);

  protected readonly testIds = NhsnRecomputationTestIds;

  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly authenticationService = inject(AuthenticationService);
  private readonly patientService = inject(PatientService);
  private readonly helpService = inject(HelpService);
  private readonly accessLogService = inject(AccessLogService);
  private readonly nhsnService = inject(NhsnRecomputationService);
  private readonly toastService = inject(ToastNotificationService);

  private accessLogId = 0;

  /** AB#1778958: the page is gone - an entry id that lands later is closed at once. */
  private accessLogDestroyed = false;

  /** Legacy's exit log carries `DataSaved = true` once Compute has succeeded (`ModuleBaseForm.FormClose`). */
  private computeSucceeded = false;

  constructor() {
    super(
      inject(OpenitemsService),
      inject(BsModalService),
      inject(Router),
      inject(FieldRulesService),
      inject(SessionStorageService)
    );
  }

  ngOnInit(): void {
    this.functionCode = (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) ?? MidasFunctions.NHSN;

    // OpenComponent does not get ModuleComponent.beforeOnInit's routeReuseStrategy override for free.
    // Without it a re-navigation here (Favorite while the pill is already open) updates the URL but
    // never re-runs ngOnInit. Same line, same reason, as display-jobs.component.ts.
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;

    // CF-030: no <app-patheader> on this screen, so a patient the previous pill left in the service
    // would keep rendering a banner this form has no context for. First, before anything else.
    this.patientService.clearPatient();

    const foundPill = this.getOrInitializePill({
      Name: this.title,
      // Description is the pill's second line; no record here, so it stays empty (as Message Board).
      Description: '',
      Route: `/nhsn-recomputation/${this.functionCode}`,
      componentKey: this.functionCode,
    });

    if (foundPill) {
      // Apply the stored mode only if it is one the server accepts. A stale or corrupt value keeps the
      // legacy default rather than reaching the control — and from there the request.
      const storedMode = this.getStoredData()?.Mode;
      if (isNhsnMode(storedMode)) {
        this.form.controls.mode.setValue(storedMode);
      }
    }

    this.updateMyFooter({ description: '' });

    // CF-005: the footer only *emits* pillCloseEvent — without this subscription the pill's ✕ does
    // nothing. Subscribed on both the found-pill and new-pill paths.
    this.openItemsService.pillCloseEvent.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });

    // CF-034, Access-on-load half: legacy `ModuleBaseForm` posts an entry log on open. Once per pill,
    // exactly like Display Jobs — a pill restore is the same visit, not a new one.
    if (!foundPill) {
      this.logEntry();
    }

    // Every exit path (footer Close, pill ✕, navigating to another pill, app close) converges here.
    this.destroyRef.onDestroy(() => {
      this.accessLogDestroyed = true;
      this.logExit();
      this.saveDataToSessionStorage();
    });
  }

  /**
   * Starts the recomputation job. The Boolean result is not branched on: legacy ignores it
   * (`NNISRecompute.vb`) and the server documents it as "always true", so any 2xx shows the message.
   * On error (including a 403 for a user without `NHSN`) an error toast is shown, no success message
   * opens, and the form stays open with the choice intact.
   */
  protected compute(): void {
    if (this.computing()) {
      return;
    }

    const mode = this.form.controls.mode.value;
    // Never send an unknown value; there is deliberately no fallback to AllScores.
    if (!isNhsnMode(mode)) {
      return;
    }

    this.computing.set(true);
    this.nhsnService
      .compute(mode)
      .pipe(
        finalize(() => this.computing.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          this.computeSucceeded = true;
          this.showMessage(NHSN_RECOMPUTE_STARTED_MESSAGE);
        },
        error: () => {
          this.toastService.genericToast(NHSN_RECOMPUTE_FAILED_MESSAGE, '', 'error');
        },
      });
  }

  protected onHelp(): void {
    this.helpService.loadHelpDocument(HELP_DOCUMENT_KEY);
  }

  /** No save, no dirty state, no unsaved-changes gate — legacy Cancel just closes. Same path as the pill ✕. */
  cancelForm(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  protected getDataToStore(): NhsnRecomputationStorageEntity {
    return {
      Mode: this.form.controls.mode.value,
    };
  }

  /** D-9: legacy's `MessageBox.Show(..., "Midas", OK, Information)` as the codebase's single-Ok modal. */
  private showMessage(message: string): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Midas',
        // MessageComponent renders via [innerHTML]; the text is a constant, so only the newline needs mapping.
        message: message.replace(/\n/g, '<br/>'),
        icon: MessageIcon.info,
        responseButtons: [
          { text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );

    this.modalService.show(MessageComponent, modalOptions);
  }

  /**
   * Entry access log. `GenericID` carries the function code so the row is identifiable in the audit
   * trail; every patient/encounter/employee OID is zeroed because this is a system-level function.
   * `Action` stays null, matching legacy — `General.SetAccessLogAction` is only invoked for
   * Patient/Encounter-level functions. Mirrors DisplayJobsComponent.logEntry.
   */
  private logEntry(): void {
    const accessLog = GetDefaultAccessLog();

    accessLog.FunctionCode = this.functionCode;
    accessLog.Action = null;
    accessLog.DataSaved = false;
    accessLog.EntryLog = true;
    accessLog.OID = 0;
    accessLog.GenericID = this.functionCode;
    accessLog.EncounterOID = 0;
    accessLog.PatientOID = 0;
    accessLog.EmployeeOID = 0;
    accessLog.IncorrectPatientOID = 0;
    accessLog.NonPatientName = null;

    // AB#1778958: not tied to the destroy signal - a quick close cancelled it after the row was written, so its id
    // (and exit) was lost; an id that lands after teardown is closed at once
    this.accessLogService.addAuditLog(accessLog).subscribe({
      next: (logId: number) => {
        this.accessLogId = logId;
        if (this.accessLogDestroyed) {
          this.logExit();
        }
      },
      error: (err) => {
        console.error('Failed to create entry access log:', err);
      },
    });
  }

  /**
   * Exit access log. CF-034: fire-and-forget, deliberately NOT piped through `takeUntilDestroyed` —
   * it runs during teardown, and tying it to the destroy signal would cancel it before it is sent.
   */
  private logExit(): void {
    if (!this.accessLogId) {
      return;
    }

    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }

    const accessLog = GetDefaultAccessLog();

    accessLog.FunctionCode = this.functionCode;
    accessLog.Action = null;
    accessLog.DataSaved = this.computeSucceeded;
    accessLog.EntryLog = false;
    accessLog.OID = this.accessLogId;
    this.accessLogId = 0;
    accessLog.GenericID = this.functionCode;
    accessLog.EncounterOID = 0;
    accessLog.PatientOID = 0;
    accessLog.EmployeeOID = 0;
    accessLog.IncorrectPatientOID = 0;
    accessLog.NonPatientName = null;

    this.accessLogService.addAuditLog(accessLog).subscribe({
      error: (err) => {
        console.error('Failed to create exit access log:', err);
      },
    });
  }
}
