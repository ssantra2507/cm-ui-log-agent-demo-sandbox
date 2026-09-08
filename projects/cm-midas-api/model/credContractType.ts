export interface CredContractType {
    OID?: number;
    LockID?: number;
    LockMessage?: string;
    Code?: string;
    Name?: string;
    Description?: string;
    ContractCategory?: string;
    TermLength?: number;
    [key: string]: any;
}
