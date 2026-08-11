import { DictTerm, UserFormForm } from 'projects/cm-midas-api';

/*
 * HAND-WRITTEN STAND-IN FOR THE GENERATED CLIENT TYPES - see the gap note in neonatal.service.ts.
 *
 * These three interfaces mirror, field for field, the server contracts:
 *   - Midas.Models/Server/ServerClasses.vb  Public Class Neonatal            (35 fields)
 *   - Midas.Models/Server/ServerClasses.vb  Public Class Neonatal_LookupMom  (6 fields)
 *   - Midas.WebAPI ExtendedScreenTuple<Neonatal>                             (Data/ExtScreenData/SaveOnly)
 *
 * They MUST be replaced by `projects/cm-midas-api` models (NeonatalExtendedScreenTuple, Neonatal,
 * NeonatalLookupMom) the next time the client is regenerated with
 *   cd projects/cm-midas-api && ./build.bat
 * against a running WebAPI. Nothing outside src/cm-services/qm/ should import from this file once
 * the generated models exist.
 */

/** Neonatal record - mirrors ServerClasses.vb `Public Class Neonatal`. */
export interface Neonatal {
  /** OID in ^MIDNEO. 0 for a new entry. */
  OID?: number;
  /** Record lock id issued by the server; released with cleanupPage(LockID). */
  LockID?: number;
  /** Populated when the record is locked by another user/session. */
  LockMessage?: string;
  /** Extended screen (User Fields) id; empty when the site defines no Neonatal user form. */
  ExtScreenID?: string;
  Apgar10Min?: string;
  Apgar1Min?: string;
  Apgar5Min?: string;
  Circumcision?: boolean;
  CongenitalAnomalies?: string;
  DateOfBirth?: string;
  Disposition?: DictTerm;
  EncID?: string;
  EncounterOID?: number;
  Extended?: DictTerm;
  FeedingMethod?: string;
  LastUpdate?: string;
  PatientOID?: number;
  Phototherapy?: boolean;
  Physician?: DictTerm;
  SpecialCareNursery?: boolean;
  TimeOfBirth?: string;
  Tracer?: string;
  TransportHospital?: DictTerm;
  UpdateBy?: DictTerm;
  Weight?: string;
  ErrorMessage?: string;
  MomPatientOID?: number;
  MomEncounterId?: string;
  MomEncounterOID?: number;
  MomObstetricsOID?: number;
  Gender?: string;
  MomEncounterIdName?: string;
  MomEncounterIdOID?: number;
  MomEncounterStartDate?: string;
  MomName?: string;
}

/** Result of resolving a looked-up mother into her Obstetrics entry. */
export interface NeonatalLookupMom {
  /** Non-empty means the selection was rejected; legacy clears the mother and aborts. */
  ErrorMessage?: string;
  MomObstetricsOID?: number;
  MomName?: string;
  MomEncounterIdName?: string;
  MomEncounterId?: string;
  MomEncounterIdOID?: number;
}

/** Neonatal + its extended screen payload, matching ExtendedScreenTuple&lt;Neonatal&gt;. */
export interface NeonatalExtendedScreenTuple {
  Data?: Neonatal;
  ExtScreenData?: UserFormForm;
  /** 1 => Save (keep the record lock), 0 => Save & close (release the ^MIDNEO lock). Forwarded through
   * SetNeonatal to NeonatalSet, mirroring the risk-event / QM save pattern. */
  SaveOnly?: number;
}
