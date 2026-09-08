export interface CredIndividualPriv {
    OID?: number;
    LockID?: number;
    LockMessage?: string;
    Code?: string;
    Name?: string;
    Description?: string;
    PrivilegeType?: string;
    [key: string]: any;
}
