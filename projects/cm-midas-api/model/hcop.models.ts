// models/hcop.models.ts

import { DictTerm } from "./dictTerm";

export interface ReferralInfo {
    RefToEmployee: string;
    RefFromEmployee: string;
    DateReferred: string;
}

export interface HCOPPayload {
    patientName: string;
    AccountNumber: string;
    EventType: string;
    EventDate: string;
    Location: string;
    Comments: string;
    Facility?: string;
    EventNo?: string;
    EnteredBy?: string;
    InfoSource?: string;
    Time?: string;
    Significance?: string;
    Room?: string;
    Quantity?: string;
    Status?: string;
    NotifiedPhysician?: string;
}

export interface HCOPRequest {
    payload: HCOPPayload[];
}