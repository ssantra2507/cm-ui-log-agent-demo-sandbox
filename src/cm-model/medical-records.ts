import { Focus, MidasFunctions } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

/**
 * Pill/session-storage shape for Medical Records (MRE / MRI — legacy Quality/MedRecQA.vb).
 *
 * `theData` is a `Focus` record, NOT a `UserFormForm`: MedicalRecords persists through
 * `FocusSet(Focus, MRQA:=True, …)`, and the MRQA discriminator exists ONLY on that setter — the
 * modern `UserFormDataSet` path used by Focus Study Entry cannot carry it, so routing a MedicalRecords
 * save through UserForm would file the record as the wrong focus type (a save the legacy WinForms
 * client cannot see — CF-027).
 *
 * The dynamic criteria live on `theData.Fields[i].Field.Values` (per-response) and
 * `theData.Fields[i].Provider` (the per-criterion provider), so there is no FormArray to persist
 * separately — the whole `Focus` snapshot round-trips.
 */
export interface MedicalRecordsStorageEntity extends PillEntity {
  theData: Focus;
  patient: Patient;
  functionCode: MidasFunctions;
  isInquiryMode: boolean;
  patientOID: number;
  encounterOID: number;
  /** Focus *definition* OID (the "Structure" the user picked). Part of the pill key. */
  formOID: number;
  /** Focus *record* OID. 0 until the first save; adopted from Focus_SetResult.EpisodeOID after. */
  episodeOID: number;
  /** Focus ID as loaded, so the duplicate-ID check can skip an unchanged value. */
  originalFocusID: string;
  /** server verdict for the current Focus ID, so the "ID already assigned." error survives a pill switch. */
  duplicateFocusID: boolean;
  focusName: string;
  qualifyingCriteria: string;
  isDirty: boolean;
  submittedInvalid: boolean;
  accessLogID: number;
  /** ESCM-derived secure-comment flags for MEDRECQAFOCUS.COMMENTS. */
  secureComments: boolean;
  secureOverride: boolean;
}

/** MedicalRecordsTabs — a single-tab enum for `processInvalidSave`.
 *
 * MedicalRecords has no tabset, but the base class's invalid-save path is tab-shaped: it indexes
 * `tabsEnum[invalidTabIndex]` to build the "Cannot Save Form" message and dereferences
 * `getTabReferences().ByField[controlName]` to find which tab a bad control lives on. Passing `null`
 * throws before the message is ever built, so the form silently refuses to save with no feedback
 * (AC 6.1). One member, index 0, is all the base class needs. */
export enum MedicalRecordsTabs {
  MedicalRecords,
}
