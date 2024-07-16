import { AccessLog, AccessLogAction, AccessLogApplication } from 'projects/cm-midas-api';

/** GetDefaultAccessLog returns the JSON object containing values for accesslog */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetDefaultAccessLog(): AccessLog {
  const accessLog: AccessLog = {
    Action: AccessLogAction.Access,
    DataSaved: false,
    DictionaryOID: 0,
    EmployeeOID: 0,
    EmerAccessActivateorEnd: false,
    EmergencyAccessReason: '',
    EncounterOID: 0,
    EntryLog: false,
    FocusName: '',
    FunctionCode: null,
    NonPatientName: '',
    OID: 0,
    PatientOID: 0,
    ProfileName: '',
    RDEIPAddress: '',
    ReportName: '',
    UserDefinitionOID: 0,
    IncorrectEncounterOID: 0,
    IncorrectFacilityOID: 0,
    DeletedID: '',
    GenericID: '0',
    DataDeletedUsingFunction: false,
    Application: AccessLogApplication.Web,
  };
  return accessLog;
}
