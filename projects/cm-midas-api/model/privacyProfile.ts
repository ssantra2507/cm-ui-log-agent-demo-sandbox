export interface PrivacyProfile {
    OID?: number;
    LockID?: number;
    LockMessage?: string;
    Code?: string;
    Name?: string;
    Description?: string;
    ProfileType?: string;
    SystemSecurity?: Array<any>;
    RestrictedAccess?: boolean;
    [key: string]: any;
}
