import { Injectable } from '@angular/core';
import {
  Focus,
  FocusFieldValidateResult,
  FocusService as ApiFocusService,
  FocusSetResult,
  MidasFunctions,
} from 'projects/cm-midas-api';
import { Observable } from 'rxjs';
import { LockingService } from '../core/locking.service';

/** injectable declaration for the Medical Records service */
@Injectable({
  providedIn: 'root',
})
/**
 * Medical Records service — wraps the Focus **record** endpoints on `api/Focus`
 * (`record/{pat}/{enc}/{ep}/{foc}`, `record/set`, `record/fieldvalidate`) plus the shared Focus
 * helpers this form reuses (`ids/IDAutoAssign`, `ids/duplicateIDCheck`, `FocusQualifyingCriteria`),
 * so the component never talks to the generated client directly.
 *
 * **Why not the modern UserForm path** (the one `focus-entry.component.ts` uses): legacy
 * `Quality/MedRecQA.vb FormDataSave` persists through
 * `MidasObj.Server.FocusSet(mFoc, True, False, 0)` — MRQA = True. That MRQA discriminator exists
 * only on `FocusSet`; neither `UserForm_GetParams` nor `UserFormDataSet(Form, UpdateOnly, SaveOnly)`
 * has any equivalent field (Midas.Models/Server/ServerFactory.vb:5108 / :7846). A MedicalRecords save
 * routed through UserForm would therefore be filed as the wrong focus type — a *successful* save the
 * legacy WinForms client cannot see (CF-027). Hence the dedicated `record/*` endpoints.
 *
 * Lives in `src/cm-services/qm/` (the repo's actual QM service folder, alongside `surgery.service.ts`
 * and `neonatal.service.ts`) rather than the `src/cm-services/core/` path the engg-task names —
 * folder convention wins.
 */
export class MedicalRecordsService {
  /** Medical Records service constructor */
  constructor(private apiFocusService: ApiFocusService, private lockingService: LockingService) {}

  /** getMedicalRecords loads the focus record and its dynamic criteria array (`Focus.Fields`).
   *  Called twice in the legacy flow: once on launch with the record OID, and once from
   *  `dicFocus_Validated` with `epOID = 0` to pull a NEW record's criteria for the chosen structure.
   *  The function code owns the inquiry decision — the caller passes the code, not a boolean, so a
   *  read-only code can never accidentally take a `^MIDFOC` lock.
   * @param patientOID the patient OID
   * @param encounterOID the encounter OID
   * @param episodeOID the focus RECORD OID (0 for a new record)
   * @param focusOID the focus DEFINITION OID (the "Structure")
   * @param functionCode MRE for entry, MRI for inquiry
   */
  public getMedicalRecords(
    patientOID: number,
    encounterOID: number,
    episodeOID: number,
    focusOID: number,
    functionCode: MidasFunctions
  ): Observable<Focus> {
    return this.apiFocusService.focusGet(
      patientOID,
      encounterOID,
      episodeOID,
      focusOID,
      functionCode === MidasFunctions.MRI
    );
  }

  /** saveMedicalRecords persists the focus record.
   *  `MRQA: true, CMASMT: false, CMOID: 0` are fixed for this form and match
   *  `MedRecQA.vb FormDataSave` exactly — they are NOT caller options, so they are pinned here rather
   *  than exposed as parameters. `SaveOnly` mirrors the `SetHCMCert`/`SetMicroResult` convention
   *  (1 = Save, keep the lock; 0 = Save & close, release it) but is a modern-only addition to
   *  `FocusSet` — the legacy WinForms client's `ServerFactory.vb FocusSet` call has no such parameter,
   *  so whether `^FocusSet` actually honors it is unconfirmed. `cleanupPage(lockId)` in the component
   *  remains the authoritative release path regardless (CF-024).
   * @param data the Focus payload built from the form (criteria responses on `Fields[i].Field.Values`)
   * @param saveOnly 1 to keep the lock (plain Save), 0 to signal Save & close
   */
  public saveMedicalRecords(data: Focus, saveOnly: 0 | 1 = 1): Observable<FocusSetResult> {
    return this.apiFocusService.focusSet({
      Focus: data,
      MRQA: true,
      CMASMT: false,
      CMOID: 0,
      SaveOnly: saveOnly,
    });
  }

  /** validateField runs a criterion's server-side special validation.
   *  Legacy fires this on BLUR only (never at save time), and only when
   *  `Focus.Fields(i).FieldValidation` is true and the control is non-empty — both gates belong to
   *  the caller.
   * @param workID the server work id carried on the loaded `Focus.WorkID`
   * @param fieldID `BaseField.FieldID` (a Single in legacy) truncated to an integer
   * @param value the entered value
   */
  public validateField(workID: number, fieldID: number, value: string): Observable<FocusFieldValidateResult> {
    return this.apiFocusService.focusFieldValidate(workID, Math.trunc(fieldID), value);
  }

  /** autoAssignFocusID asks the server for the next focus ID for a date.
   *  Legacy only calls this on date blur when the ID box is still empty.
   * @param focusDate the date of focus, as displayed
   */
  public autoAssignFocusID(focusDate: string): Observable<string> {
    return this.apiFocusService.focusIDAutoAssign(focusDate);
  }

  /** checkForDuplicateFocusID returns true when the ID is already taken.
   *
   *  DIVERGENCE (deliberate): `MedRecQA.vb:935` calls
   *  `FocusDuplicateIDCheck(sText, mFoc.FocusOID, mFoc.FocusOID)` — it passes the focus OID for BOTH
   *  the `focusId` and the `episodeOID` argument. That is a legacy defect (it compares the record
   *  against the wrong scope), so it is NOT replicated: the arguments are passed as their names mean,
   *  matching `FocusService.checkForDuplicateFocusID` in `src/cm-services/core/`.
   * @param focusID the entered ID
   * @param formOID the focus DEFINITION OID
   * @param episodeOID the focus RECORD OID (0 for a new record)
   */
  public checkForDuplicateFocusID(focusID: string, formOID: number, episodeOID: number): Observable<boolean> {
    return this.apiFocusService.duplicateIDCheck(formOID, episodeOID, focusID);
  }

  /** getQualifyingCriteria returns the definition's qualifying-criteria text (empty when there is
   *  none — legacy disables the button on exactly that condition).
   * @param focusOID the focus DEFINITION OID
   */
  public getQualifyingCriteria(focusOID: number): Observable<string> {
    return this.apiFocusService.focusQualifyingCriteria(focusOID);
  }

  /** removeLock releases the `^MIDFOC` record lock. `FocusSet` has no `SaveOnly` parameter, so the
   *  server never releases it — this must run on EVERY exit path (save & close, cancel, pill close,
   *  navigation away). See CF-024.
   * @param lockID the lock to release (no-op when falsy)
   */
  public removeLock(lockID: number): void {
    if (lockID) {
      this.lockingService.removeLock(lockID);
    }
  }
}
