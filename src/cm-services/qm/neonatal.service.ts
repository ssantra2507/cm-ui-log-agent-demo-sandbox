import { Injectable } from '@angular/core';
import {
  Neonatal,
  NeonatalExtendedScreenTuple,
  NeonatalLookupMom,
  NeonatalService as ApiNeonatalService,
  UIUXLockStatus,
} from 'projects/cm-midas-api';
import { BehaviorSubject, Observable } from 'rxjs';

/** injectable definition, provided in root */
@Injectable({
  providedIn: 'root',
})
/**
 * Neonatal service - wraps the /api/Neonatal endpoints on Midas.WebAPI NeonatalController via the
 * generated client (projects/cm-midas-api/api/neonatal.service.ts).
 */
export class NeonatalService {
  /**
   * Emits after a successful Neonatal save so a sibling Obstetrics form open on the same mother
   * can refresh its Newborns grid. Mirrors legacy FormDataSave(), which finds the open OB form via
   * FormsCollection.OpenFormsOfSameNameFind("OB") and calls UpdateNewborns(). Payload is the
   * mother's Obstetrics OID (0 when no mother is linked). Guards CF-026 (stale sibling data after
   * a cross-form save).
   */
  public newbornsChanged = new BehaviorSubject<number>(0);

  /** constructor method for the Neonatal Service
   * @param apiNeonatalService the generated Neonatal API service
   */
  constructor(private apiNeonatalService: ApiNeonatalService) {}

  /**
   * Retrieves the Neonatal record for the baby's encounter plus its User Fields payload.
   * @param encounterOID the baby's encounter OID
   * @param momObstetricsOID the linked mother's Obstetrics OID, 0 when none
   * @param inquiryMode true to read without taking a record lock
   */
  public getNeonatal(
    encounterOID: number,
    momObstetricsOID: number,
    inquiryMode?: boolean
  ): Observable<NeonatalExtendedScreenTuple> {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.apiNeonatalService.getNeonatal(encounterOID, momObstetricsOID, inquiryMode);
  }

  /**
   * Returns a non-empty message when the encounter already exists in Obstetrics, i.e. the patient
   * is a mother and must not be entered into Neonatal. Legacy Neonatal.vb FormDataLoad() aborts
   * the load in that case.
   * @param encounterOID the encounter being opened in Neonatal
   */
  public neonatalEncounterInOB(encounterOID: number): Observable<string> {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.apiNeonatalService.neonatalEncounterInOB(encounterOID);
  }

  /**
   * Checks the MIDNEO record lock for an encounter (LockingService.neonatalLockCheck delegates here).
   * The generic lockCheck cannot be used: the MIDNEO lock is keyed on the Neonatal record's own OID
   * (legacy Neonatal.vb:909-922 hands objNeo.LockID to HandleLockInfo), NOT the encounterOID that
   * navigation passes for FeatureLevel.Encounter forms — so the generic check queries the wrong node
   * and never finds the lock. The WebAPI GetNeonatalLockStatus endpoint resolves the record OID from
   * the encounter (inquiry-mode NeonatalGet, no lock taken) and checks the MIDNEO lock on that OID
   * server-side, returning the same UIUXLockStatus shape (mirrors GetObstetricsLockStatus).
   * @param encounterOID the encounter whose Neonatal record lock is being checked
   */
  public getNeonatalLockStatus(encounterOID: number): Observable<UIUXLockStatus> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.apiNeonatalService.getNeonatalLockStatus(encounterOID);
  }

  /**
   * Confirms the linked mother's Obstetrics entry still exists. Legacy re-checks this immediately
   * before saving, because the OB entry can be deleted while Neonatal is open.
   * @param obstetricsOID the linked mother's Obstetrics OID
   */
  public neonatalIsMom(obstetricsOID: number): Observable<boolean> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.apiNeonatalService.neonatalIsMom(obstetricsOID);
  }

  /**
   * Resolves a mother selected through patient lookup into her Obstetrics entry. A non-empty
   * ErrorMessage means the selection was rejected.
   * @param momEncounterOID the selected mother's encounter OID
   * @param babyPatientOID the baby's patient OID, so the server can reject self-linking
   */
  public neonatalLookupMom(momEncounterOID: number, babyPatientOID: number): Observable<NeonatalLookupMom> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.apiNeonatalService.neonatalLookupMom(momEncounterOID, babyPatientOID);
  }

  /**
   * Saves the Neonatal record and its User Fields data. Returns the ^MIDNEO OID, or a negative
   * value when the server rejected the save (legacy shows "There was a problem with the save.").
   * @param neonatal the record plus extended screen data
   */
  public setNeonatal(neonatal: NeonatalExtendedScreenTuple): Observable<number> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.apiNeonatalService.setNeonatal(neonatal);
  }

  /** Notifies an open sibling Obstetrics form that this mother's newborn list changed. */
  public notifyNewbornsChanged(momObstetricsOID: number): void {
    this.newbornsChanged.next(momObstetricsOID);
  }

  /** Convenience factory for an empty record. */
  public static emptyNeonatal(): Neonatal {
    return { OID: 0 };
  }
}
