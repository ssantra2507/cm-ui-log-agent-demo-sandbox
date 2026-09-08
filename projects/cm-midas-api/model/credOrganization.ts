export interface CredOrganization {
    OID?: number;
    LockID?: number;
    LockMessage?: string;
    Code?: string;
    Name?: string;
    Description?: string;
    OrganizationType?: string;
    Phone?: string;
    Fax?: string;
    [key: string]: any;
}
