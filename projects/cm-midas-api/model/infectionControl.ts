import { DictTerm } from './dictTerm';

export interface InfectionControl {
    OID?: number;
    PatientOID?: number;
    EncounterOID?: number;
    ExtScreenID?: string;
    LockID?: number;
    LockMessage?: string;
}
