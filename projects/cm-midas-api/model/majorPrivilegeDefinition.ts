export interface MajorPrivilegeDefinition {
    OID?: number;
    LockID?: number;
    LockMessage?: string;
    Code?: string;
    Name?: string;
    Description?: string;
    PrivilegeCategory?: string;
    [key: string]: any;
}
