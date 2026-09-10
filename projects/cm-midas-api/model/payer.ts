export interface Payer {
    OID?: number;
    LockID?: number;
    LockMessage?: string;
    Code?: string;
    Name?: string;
    Description?: string;
    Phone?: string;
    Fax?: string;
    ContactPerson?: string;
    [key: string]: any;
}
