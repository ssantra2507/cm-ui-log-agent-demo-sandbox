// models/hcop.models.ts

import { DictTerm } from "./dictTerm";

export interface ReferralInfo {
    RefToEmployee: string;
    RefFromEmployee: string;
    DateReferred: string;
}

export interface HCOPPayload {
    patientName: string;
    patientEncFacility: string;
    EventType: string;
    EventDate: string;
    Location: string;
    Comments: string;
    Facility?: DictTerm;
    EventNo?: string;
    EnteredBy?: DictTerm;
    InfoSource?: DictTerm;
    Time?: string;
    Significance?: DictTerm;
    Room?: string;
    Quantity?: string;
    Status?: DictTerm;
    NotifiedPhysician?: DictTerm;
}

export interface HCOPRequest {
    eventName: string;
    tenantId: string;
    productName: string;
    environment: string;
    uri: string;
    correlationId: string;
    counter: number;
    timestamp: string;
    payload: HCOPPayload[];
}