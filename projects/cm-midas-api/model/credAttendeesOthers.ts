export interface CredAttendeesOthers {
    OID?: number;
    LockID?: number;
    LockMessage?: string;
    Code?: string;
    Name?: string;
    Description?: string;
    AttendeeType?: string;
    DateAttended?: string;
    Hours?: number;
    [key: string]: any;
}
