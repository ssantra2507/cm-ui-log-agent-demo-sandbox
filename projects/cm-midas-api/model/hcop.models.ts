// models/hcop.models.ts

export interface ReferralInfo {
    RefToEmployee: string;
    RefFromEmployee: string;
    DateReferred: string;
}

export interface HCOPPayload {
    patientName: string;
    patientDob: string;
    patientEncounterStartDate: string;
    patientEncounterEndDate: string;
    patientEncounterType: string;
    patientEncFacility: string;
    EventType: string;
    EventDate: string;
    Location: string;
    Physician: string[];
    Referral: ReferralInfo[];
    Comments: string;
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