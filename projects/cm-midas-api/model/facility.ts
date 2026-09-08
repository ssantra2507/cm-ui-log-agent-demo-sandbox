export interface Facility {
    OID?: number;
    LockID?: number;
    LockMessage?: string;
    Code?: string;
    Name?: string;
    Description?: string;
    Phone?: string;
    Fax?: string;
    FacilityType?: string;
    Beds?: number;
    Services?: Array<any>;
    [key: string]: any;
}
