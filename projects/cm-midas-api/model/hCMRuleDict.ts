export interface HCMRuleDict {
    OID?: number;
    LockID?: number;
    LockMessage?: string;
    Code?: string;
    Name?: string;
    Description?: string;
    RuleType?: string;
    AssignMethodCode?: string;
    [key: string]: any;
}
