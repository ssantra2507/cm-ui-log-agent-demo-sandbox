import { MidasFunctions, Obstetrics, UserFormForm } from 'projects/cm-midas-api';
import { Patient, PillEntity } from 'src/cm-model/public-api';

/**
 * Session-storage shape for the Obstetrics pill (the `S` in ModuleComponent<Obstetrics, ObstetricsStorageEntity>).
 * Mirrors QMEventStorageEntity's reusable core (OIDs, patient, entity, secure flags, User-Fields flag) minus
 * the QM-specific fields. Extends PillEntity so the base class's storage round-trip
 * (`assignDataFromStorage`) works unchanged.
 */
export interface ObstetricsStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  encounterOID: number;
  patientOID: number;
  episodeOID: number;
  patient: Patient;
  obstetrics: Obstetrics;
  obstetricsOID: number;
  isInquiryMode: boolean;
  extScreenData: UserFormForm;
  /** secure-comment flag for OBSTETRICS.COMMENTS */
  secureCommentsField: boolean;
  /** whether the record already carries a comment */
  hasOldComments: boolean;
  /** User Fields tab has been rendered/clicked (user-fields-pattern.md) */
  userfieldsClicked: boolean;
  /** save-gate state, persisted so a blocked save survives a pill switch (mirrors QMEventStorageEntity) */
  hasMandatoryField?: boolean;
  isInvalidUf?: boolean;
  hasMandatoryUserFieldsRules?: boolean;
  /** previously active tab name for tab retention across pill navigation */
  selectedTab?: string;
}
