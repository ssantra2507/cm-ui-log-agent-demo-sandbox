/* eslint-disable @typescript-eslint/no-for-in-array */

import { from } from 'linq-to-typescript';
import { EnvironmentType, MidasFunctions } from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';

export class PatientLookupOptions {
  LookupTitle?: string;
  FormLevel?: 'Encounter' | 'Patient';
  ReadOnly?: boolean;
  NonPatientDictionary?: DictionaryEnum;
  HideEventNumberField?: boolean;
  ShowFacilitySearch?: boolean;
  HideOptionOnlyFieldsWithData?: boolean;
  SearchByQMNumber?: boolean;
  EventLabel?: string;
  RequireEpisode?: boolean;
  /** Encounter OID to exclude from the lookup results — used by Merge Encounter to hide the
   *  already-selected duplicate encounter when opening the keeper lookup, matching legacy's
   *  `ptluparams.IncorrectEncounterOID` (`PatEncMerge.vb:1856`). */
  IncorrectEncounterOID?: number;
  /**
   * When set, the lookup auto-loads this patient's data and encounters on open — the search
   * form stays visible so the user can refine if needed, but the patient is already shown
   * in results with their encounters pre-populated.
   */
  AutoLoadPatientOID?: number;
  /** Pre-fills the Last Name search field when the lookup opens. */
  InitialLastName?: string;
  /** Pre-fills the First Name search field when the lookup opens. */
  InitialFirstName?: string;
  /** Full lookup title; replaces the built "Patient lookup - …" title when set. */
  Title?: string;
  /** With `Title`: re-titles "<Patient|Encounter|Episode> lookup - <TitleHost>" from the function definition once loaded. */
  TitleHost?: string;
  /**
   * For ClickAction 'reportEpisodeLookup': lets the lookup report the selected encounter straight back
   * (with no episode) instead of blocking with "No episode available" when the encounter has none.
   */
  AllowNoEpisode?: boolean;
}

export class CMFunction {
  FunctionCode: MidasFunctions;
  ClickAction?:
    | 'openPatientLookup'
    | 'openEmployeeLookup'
    | 'openFocusStudy'
    | 'openRdeDefinition'
    | 'openFormDefinitionLookup'
    | 'openDefaultRouteFunction'
    | 'openDataVisionNavigator'
    | 'openSmartReport'
    | 'routerLink'
    | 'reportEpisodeLookup'
    | 'reportEncounterLookup';
  ActionArgs?: string[];
  DisplayName?: string;
  SubMenus?: CMFunction[];
  LookupOptions?: PatientLookupOptions;
  icon?: string;
  inDevelopmentStatus?: EnvironmentType;
  columnSection?: number;
  /** When set, security check passes if the user has access to ANY of these codes instead of FunctionCode */
  accessFunctionCodes?: MidasFunctions[];
  AlternateFunctionCodes?: MidasFunctions[];
}

export enum FeatureLevel {
  Episode = 'EPI',
  Encounter = 'ENC',
  Patient = 'PAT',
  System = 'SM',
  Employee = 'EMP',
}

export class CMModuleFunction {
  IDEdit?: MidasFunctions;
  IDView?: MidasFunctions;
  FeatureLevel: FeatureLevel;
  DefaultRoute: string;
  MidFMNumber?: number;
  GlobalReference?: string[];
  GetPillKey: (
    functionCode: MidasFunctions,
    patientOID: number,
    encounterOID?: number,
    episodeOID?: number,
    formOID?: number
  ) => string;
  GetRouteParams: (
    baseRoute: string,
    functionCode: MidasFunctions,
    patientOID: number,
    encounterOID?: number,
    episodeOID?: number,
    formOID?: number,
    nonpatientName?: string
  ) => (string | number)[];
}

export class CMFunctionsTree {
  public static PatientExplorer: CMModuleFunction = {
    IDView: MidasFunctions.NAV,
    FeatureLevel: FeatureLevel.Patient,
    DefaultRoute: '/pt-explorer/',
    GetPillKey: (functionCode: MidasFunctions, patientOID: number) => {
      return functionCode + '|' + patientOID;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return [baseRoute, functionCode, patientOID, encounterOID];
    },
  };
  public static Registration: CMModuleFunction = {
    IDEdit: MidasFunctions.REG,
    IDView: MidasFunctions.REGI,
    FeatureLevel: FeatureLevel.Patient,
    DefaultRoute: '/registration',
    MidFMNumber: 70,
    GlobalReference: ['MPT', 'MPTE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number) => {
      return functionCode + '|' + patientOID;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return [baseRoute, functionCode, patientOID, encounterOID];
    },
  };
  public static MemberRelations: CMModuleFunction = {
    IDEdit: MidasFunctions.MRELE,
    IDView: MidasFunctions.MRELI,
    // Patient level, not Episode: the form is reached from a patient lookup and keyed on patient + episode, and the
    // episode is the MemberRel record itself rather than a pre-existing episode the user picks.
    FeatureLevel: FeatureLevel.Patient,
    DefaultRoute: '/registration/member-relations/',
    // 50 = the numeric suffix on the entity's own dictionary in the legacy ServerClasses.vb (MemberRelations_50).
    // That correlation holds for every other entry here - Patient_70, Encounter_72, RiskManagement_11,
    // PatientRelations_36, QualityManagement_47, HCMConcurrentReview_34, EncounterPayer_80, HCMAvoidDeniedDays_58,
    // HCMDischPlanning_59, HCMSupport_60, WorkersCompensation_26.
    MidFMNumber: 50,
    // [base, extended], matching every other entry's convention (and this file's own "Extended screen definitions"
    // comment block below: "19050 --> MEMBER RELATIONS EXTENDED (MIDMRE) --> 50 (MIDMR)"). The array was previously
    // reversed as ['MIDMRE', 'MIDMR'] - since navigation.ts always reads GlobalReference[0] as the globref used for
    // lockCheck() and the MIDMR-specific routeparams branch, the reversed order meant every Member Relations launch
    // queried the wrong global reference, so the lock check silently no-opped and the locked/read-only modal never
    // appeared.
    GlobalReference: ['MIDMR', 'MIDMRE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, _encounterOID: number, episodeOID: number) => {
      return functionCode + '|' + patientOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      _encounterOID: number,
      episodeOID: number
    ) => {
      return [baseRoute, functionCode, patientOID, episodeOID];
    },
  };
  public static MedicalHistory: CMModuleFunction = {
    IDEdit: MidasFunctions.PMHE,
    IDView: MidasFunctions.PMHI,
    FeatureLevel: FeatureLevel.Patient,
    DefaultRoute: '/registration/medical-history',
    MidFMNumber: 71,
    GlobalReference: ['MMHX'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number) => {
      return functionCode + '|' + patientOID;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return [baseRoute, functionCode, patientOID, encounterOID];
    },
  };
  public static Encounter: CMModuleFunction = {
    IDEdit: MidasFunctions.EE,
    IDView: MidasFunctions.EI,
    FeatureLevel: FeatureLevel.Encounter,
    DefaultRoute: '/encounter/encounter/',
    // Cache specific nodes (hardcoded)
    MidFMNumber: 72,
    GlobalReference: ['MENC', 'MENCE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return [baseRoute, functionCode, patientOID, encounterOID];
    },
  };
  public static Discharge: CMModuleFunction = {
    IDEdit: MidasFunctions.DC,
    IDView: MidasFunctions.DI,
    FeatureLevel: FeatureLevel.Encounter,
    DefaultRoute: '/encounter/discharge/',
    // Cache specific nodes (hardcoded). Discharge works directly on the encounter dictionary
    MidFMNumber: 72,
    GlobalReference: ['MENC', 'MENCE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return [baseRoute, functionCode, patientOID, encounterOID];
    },
  };
  public static Observation: CMModuleFunction = {
    IDEdit: MidasFunctions.OBSVE,
    IDView: MidasFunctions.OBSVI,
    FeatureLevel: FeatureLevel.Encounter,
    DefaultRoute: '/encounter/observation/',
    // Cache specific nodes (hardcoded). Observation works at the encounter level.
    MidFMNumber: 61,
    GlobalReference: ['MIDOBSV', 'MIDOBSVE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return [baseRoute, functionCode, patientOID, encounterOID];
    },
  };
  public static EmergencyRoom: CMModuleFunction = {
    IDEdit: MidasFunctions.ERE,
    IDView: MidasFunctions.ERI,
    FeatureLevel: FeatureLevel.Encounter,
    DefaultRoute: '/encounter/emergencyroom/',
    MidFMNumber: 57,
    GlobalReference: ['MIDER', 'MIDERE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return [baseRoute, functionCode, patientOID, encounterOID];
    },
  };

  // RISK MANAGEMENT
  public static PatientRisk: CMModuleFunction = {
    IDEdit: MidasFunctions.RE,
    IDView: MidasFunctions.RI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/risk-mgmt/event',
    MidFMNumber: 11,
    GlobalReference: ['MIDRSK', 'MIDRSKE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number, episodeOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      _formOID: number,
      nonpatientName: string
    ) => {
      return [baseRoute, functionCode, encounterOID, patientOID, episodeOID, nonpatientName];
    },
  };
  public static PatientRelations: CMModuleFunction = {
    IDEdit: MidasFunctions.PRE,
    IDView: MidasFunctions.PRI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/risk-mgmt/patient-relations/',
    MidFMNumber: 36,
    GlobalReference: ['MIDCR', 'MIDCRE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number, episodeOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      _formOID: number,
      nonpatientName: string
    ) => {
      return [baseRoute, functionCode, encounterOID, patientOID, episodeOID, nonpatientName];
    },
  };
  // TODO: After merge with Feature_RiskMgmt, this will be a duplicate - remove one instance during merge conflict resolution
  public static ClaimsManagement: CMModuleFunction = {
    IDEdit: MidasFunctions.CME,
    IDView: MidasFunctions.CMI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/risk-mgmt/claims',
    MidFMNumber: 19,
    GlobalReference: ['MIDCLM', 'MIDCLME'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number, episodeOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      _formOID: number,
      nonpatientName: string
    ) => {
      return [baseRoute, functionCode, encounterOID, patientOID, episodeOID, nonpatientName];
    },
  };
  public static EmployeeHealth: CMModuleFunction = {
    IDEdit: MidasFunctions.EMHE,
    IDView: MidasFunctions.EMHI,
    FeatureLevel: FeatureLevel.Employee,
    DefaultRoute: '/risk-mgmt/employee-health',
    MidFMNumber: 88,
    GlobalReference: ['MIDEH', 'MIDEHE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number) => {
      // Employee Health is keyed by EmployeeOID (passed as patientOID slot from the launch flow).
      return functionCode + '|' + patientOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      _encounterOID: number,
      _episodeOID: number,
      _formOID: number,
      nonpatientName: string
    ) => {
      // Route is /risk-mgmt/employee-health/:FunctionCode/:EmployeeOID/:NonPatientName (EmployeeOID in
      // the patientOID slot). The name rides along so the form can seed the header strip before load.
      return [baseRoute, functionCode, patientOID, nonpatientName];
    },
  };

  public static WorkersComp: CMModuleFunction = {
    IDEdit: MidasFunctions.WKCPE,
    IDView: MidasFunctions.WKCPI,
    FeatureLevel: FeatureLevel.Employee,
    DefaultRoute: '/risk-mgmt/workers-compensation',
    MidFMNumber: 26,
    GlobalReference: ['MIDWCM', 'MIDWCME'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number, episodeOID: number) => {
      // Workers Comp is keyed by EmployeeOID (patientOID slot) + the specific case/episode OID
      // (episodeOID slot). Two cases for the same employee are distinct pills.
      return functionCode + '|' + patientOID + '|' + (episodeOID ?? 0);
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      _formOID: number,
      nonpatientName: string
    ) => {
      // Route is /risk-mgmt/workers-compensation/:FunctionCode/:EmployeeOID/:WorkersCompOID/:NonPatientName.
      // EmployeeOID rides the patientOID slot; the selected case/episode OID rides the episodeOID
      // slot (WorkersCompOID 0 = new case, so it is still appended to disambiguate the pill/route).
      // The name rides along so the form can seed the header strip even for a new/empty case.
      return [baseRoute, functionCode, patientOID, episodeOID ?? 0, nonpatientName];
    },
  };

  // INFECTION CONTROL
  public static InfectionControl: CMModuleFunction = {
    IDEdit: MidasFunctions.IE,
    IDView: MidasFunctions.II,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/infection-control/infection/',
    MidFMNumber: 14,
    GlobalReference: ['MIDINF', 'MIDINFE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number, episodeOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number
    ) => {
      return [baseRoute, functionCode, patientOID, encounterOID, episodeOID];
    },
  };

  // QUALITY MANAGEMENT
  public static QualityManagement: CMModuleFunction = {
    IDEdit: MidasFunctions.QAE,
    IDView: MidasFunctions.QAI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/qualitymanagement/qualitymanagement/',
    MidFMNumber: 47,
    GlobalReference: ['MIDQ', 'MIDQE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number, episodeOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number
    ) => {
      return [baseRoute, functionCode, patientOID, encounterOID, episodeOID];
    },
  };
  public static QualityReview: CMModuleFunction = {
    IDEdit: MidasFunctions.QAR,
    IDView: MidasFunctions.QARI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/qualitymanagement/qualityreview/',
    // Cache specific nodes (hardcoded). Not valid for Q Review
    MidFMNumber: 9999,
    GlobalReference: ['MIDQR'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number, episodeOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number
    ) => {
      return [baseRoute, functionCode, patientOID, encounterOID, episodeOID];
    },
  };

  public static MedicalRecords: CMModuleFunction = {
    IDEdit: MidasFunctions.MRE,
    IDView: MidasFunctions.MRI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/qualitymanagement/medical-records/',
    // Cache specific nodes (hardcoded). Not valid for Focus, these are placeholders.
    MidFMNumber: 9999,
    GlobalReference: ['MIDFOC'],
    GetPillKey: (
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + formOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      return [baseRoute, functionCode, patientOID, encounterOID, formOID, episodeOID];
    },
  };
  // BLOOD BANK (Clinical Data Management group; QM arity/order — patientOID before encounterOID)
  public static BloodBank: CMModuleFunction = {
    IDEdit: MidasFunctions.BE,
    IDView: MidasFunctions.BI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/clinicaldatamanagement/bloodbank/',
    MidFMNumber: 15,
    GlobalReference: ['MIDBB', 'MIDBBE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number, episodeOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number
    ) => {
      return [baseRoute, functionCode, patientOID, encounterOID, episodeOID];
    },
  };

  /**
   * CRITICAL CARE (Clinical Data Management group; QM arity/order — patientOID BEFORE encounterOID,
   * which is the OPPOSITE of Claims. Mixing the two loads the wrong record from some launch paths while
   * working from others).
   *
   * Episode-scoped, copying Blood Bank's shape verbatim: the record IS episode-keyed
   * (CriticalCareGet(EncOID, EpOID) — CriticalCare.vb:1252, and FormDataSave writes
   * .OID = FormPatientInfo.EpisodeOID at :1301), so the episode stays in both the pill key and the route
   * and the episode-select modal continues to resolve it for CE/CI.
   *
   * MidFMNumber 13 + globref MIDCC/MIDCCE come from the extended-screen definition block
   * (care-management-functions.ts, `19013 --> CRITICAL CARE EXTENDED (MIDCCE) --> 13 (MIDCC)`) — the same
   * source that supplied Blood Bank's 15 / MIDBB,MIDBBE. There is no MIDCC literal in the legacy VB source
   * to cross-check against, so verify it against a live instance before relying on the lock: a wrong
   * globref makes the check answer "Not Locked" always and two users edit silently.
   *
   * The MIDCC lock is NOT taken through the generic lockCheck — navigation.ts has a dedicated MIDCC arm
   * calling criticalCareLockCheck(encounterOID, episodeOID), because the lock rides the critical-care
   * RECORD's OID rather than the OID this FeatureLevel yields (CF-024).
   */
  public static CriticalCare: CMModuleFunction = {
    IDEdit: MidasFunctions.CE,
    IDView: MidasFunctions.CI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/clinicaldatamanagement/criticalcare/',
    MidFMNumber: 13,
    GlobalReference: ['MIDCC', 'MIDCCE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number, episodeOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number
    ) => {
      return [baseRoute, functionCode, patientOID, encounterOID, episodeOID];
    },
  };

  /** Neonatal - the baby side of the Obstetrics/Neonatal pair. Encounter-scoped (the record hangs
   * off the newborn's encounter, not an episode), so it uses the 3-arg Certification shape.
   * MidFMNumber 21 and globref MIDNEO/MIDNEOE come from legacy Quality/Neonatal.vb.
   */
  public static Neonatal: CMModuleFunction = {
    IDEdit: MidasFunctions.NNE,
    IDView: MidasFunctions.NNI,
    FeatureLevel: FeatureLevel.Encounter,
    DefaultRoute: '/qualitymanagement/neonatal/',
    MidFMNumber: 21,
    GlobalReference: ['MIDNEO', 'MIDNEOE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return [baseRoute, functionCode, patientOID, encounterOID];
    },
  };

  // MICROBIOLOGY
  public static MicroResult: CMModuleFunction = {
    IDEdit: MidasFunctions.MICE,
    IDView: MidasFunctions.MICI,
    FeatureLevel: FeatureLevel.Encounter,
    DefaultRoute: '/microbiology/microresult/',
    MidFMNumber: 25,
    GlobalReference: ['MIDMICR', 'MIDMICRE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number, episodeOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number
    ) => {
      return [baseRoute, functionCode, encounterOID, patientOID, episodeOID];
    },
  };

  public static DrugTherapy: CMModuleFunction = {
    IDEdit: MidasFunctions.DTE,
    IDView: MidasFunctions.DTI,
    FeatureLevel: FeatureLevel.Episode,
    // Parent route 'clinicaldatamanagement' (app-routing) + child route 'drug-therapy' (CDM module routing)
    DefaultRoute: '/clinicaldatamanagement/drug-therapy/',
    // FileMan file DrugTherapy_18 (ServerClasses.vb). Authoritative lock rides the GET payload
    // (LockID/LockMessage) — there is no client-side setLock — so this value only feeds the pre-nav
    // lockCheck and rule-access/worklist paths.
    // Confirmed against the extended-screen table in this file: "19018 --> DRUG THERAPY EXTENDED
    // (MIDDRUGE) --> 18 (MIDDRUG)" — globals are MIDDRUG / MIDDRUGE, not MIDDT / MIDDTE.
    MidFMNumber: 18,
    GlobalReference: ['MIDDRUG', 'MIDDRUGE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number, episodeOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number
    ) => {
      return [baseRoute, functionCode, patientOID, encounterOID, episodeOID];
    },
  };

  // Surgery (QM module, legacy Quality/Surgery.vb). Episode-level — SurgeryGet(EncOID, EpOID, ...) takes
  // both OIDs and the episode OID IS the surgery record OID, so this follows Drug Therapy's 4-arg Episode
  // shape, NOT the 3-arg encounter-level Obstetrics. MidFMNumber 12 + globref ['MIDSURG','MIDSURGE'] from
  // the extended-screen table (19012 --> SURGERY EXTENDED (MIDSURGE) --> 12 (MIDSURG)). The authoritative
  // lock rides the GET payload (LockID/LockMessage); these values feed the pre-nav lockCheck and the
  // rule-access/worklist paths. Parent route 'qualitymanagement' (unhyphenated) + child route 'surgery'.
  public static Surgery: CMModuleFunction = {
    IDEdit: MidasFunctions.SE,
    IDView: MidasFunctions.SI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/qualitymanagement/surgery/',
    MidFMNumber: 12,
    GlobalReference: ['MIDSURG', 'MIDSURGE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number, episodeOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number
    ) => {
      return [baseRoute, functionCode, patientOID, encounterOID, episodeOID];
    },
  };

  // CASE MANAGEMENT
  public static ConcurrentReview: CMModuleFunction = {
    IDEdit: MidasFunctions.URE,
    IDView: MidasFunctions.URI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/casemanagement/concurrentreview/',
    MidFMNumber: 34,
    GlobalReference: ['MIDUR', 'MIDURE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number, episodeOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number
    ) => {
      return [baseRoute, functionCode, patientOID, encounterOID, episodeOID];
    },
  };
  public static Certification: CMModuleFunction = {
    IDEdit: MidasFunctions.URC,
    IDView: MidasFunctions.URCI,
    FeatureLevel: FeatureLevel.Encounter,
    DefaultRoute: '/casemanagement/certification/',
    // Cache specific nodes (hardcoded)
    MidFMNumber: 80,
    GlobalReference: ['MPAY', 'MPAYE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return [baseRoute, functionCode, patientOID, encounterOID];
    },
  };
  public static AvoidableDeniedDays: CMModuleFunction = {
    IDEdit: MidasFunctions.URAD,
    IDView: MidasFunctions.URADI,
    FeatureLevel: FeatureLevel.Encounter,
    DefaultRoute: '/casemanagement/avoidable-denied/',
    // Cache specific nodes (hardcoded)
    MidFMNumber: 58,
    GlobalReference: ['MURAD', 'MURADE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return [baseRoute, functionCode, patientOID, encounterOID];
    },
  };
  // Obstetrics (QM module, legacy Quality/OB.vb). Encounter-level (OBGet is keyed on encounter only) — so
  // renavigate() uses encounterOID for lockCheckID (non-zero even on new entry, avoiding the CF-024 OID-0 trap).
  // 3-arg GetPillKey/GetRouteParams mirror Certification/AvoidableDeniedDays exactly. MidFMNumber 20 + globref
  // ['MIDOB','MIDOBE'] from the extended-screen comment block (19020 --> OBSTETRICS EXTENDED (MIDOBE) --> 20 (MIDOB)).
  public static Obstetrics: CMModuleFunction = {
    IDEdit: MidasFunctions.OBE,
    IDView: MidasFunctions.OBI,
    FeatureLevel: FeatureLevel.Encounter,
    DefaultRoute: '/qualitymanagement/obstetrics/',
    // Cache specific nodes (hardcoded)
    MidFMNumber: 20,
    GlobalReference: ['MIDOB', 'MIDOBE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return [baseRoute, functionCode, patientOID, encounterOID];
    },
  };
  public static DischargePlanning: CMModuleFunction = {
    IDEdit: MidasFunctions.URDP,
    IDView: MidasFunctions.URDPI,
    FeatureLevel: FeatureLevel.Encounter,
    DefaultRoute: '/casemanagement/discharge-planning/',
    // Cache specific nodes (hardcoded)
    MidFMNumber: 59,
    GlobalReference: ['MURDP', 'MURDPE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return [baseRoute, functionCode, patientOID, encounterOID];
    },
  };
  public static SupportServices: CMModuleFunction = {
    IDEdit: MidasFunctions.URSE,
    IDView: MidasFunctions.URSI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/casemanagement/support-services/',
    // Cache specific nodes (hardcoded)
    MidFMNumber: 60,
    GlobalReference: ['MURSE', 'MURSEE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number, episodeOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number
    ) => {
      return [baseRoute, functionCode, patientOID, encounterOID, episodeOID];
    },
  };
  public static FocusStudyEncounter: CMModuleFunction = {
    IDEdit: MidasFunctions.FEE,
    IDView: MidasFunctions.FCI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/focusstudy/entry',
    // Cache specific nodes (hardcoded). Not valid for Focus, these are placeholders.
    MidFMNumber: 9999,
    GlobalReference: ['MIDFOC'],
    GetPillKey: (
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + formOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      return [baseRoute, functionCode, patientOID, encounterOID, formOID, episodeOID];
    },
  };
  public static FocusStudyPatient: CMModuleFunction = {
    IDEdit: MidasFunctions.FPE,
    IDView: MidasFunctions.FCI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/focusstudy/entry',
    // Cache specific nodes (hardcoded). Not valid for Focus, these are placeholders.
    MidFMNumber: 9999,
    GlobalReference: ['MIDFOC'],
    GetPillKey: (
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + formOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      return [baseRoute, functionCode, patientOID, encounterOID, formOID, episodeOID];
    },
  };
  public static FocusStudyProcess: CMModuleFunction = {
    IDEdit: MidasFunctions.FPRE,
    IDView: MidasFunctions.FPRI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/focusstudy/entry',
    // Cache specific nodes (hardcoded). Not valid for Focus, these are placeholders.
    MidFMNumber: 9999,
    GlobalReference: ['MIDFOC'],
    GetPillKey: (
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + formOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      return [baseRoute, functionCode, patientOID, encounterOID, formOID, episodeOID];
    },
  };

  // Form Definition
  public static FocusDefinitionDef: CMModuleFunction = {
    IDEdit: MidasFunctions.FD,
    // No `IDView`: Focus Definition has **no inquiry function code**. The family is `FD` (definition),
    // `FDE` (export) and `FDI` (**import**) — `Security/Permissions.cs:179-183`, and `FocusController`
    // gates its import endpoints with `[RequiredPermissions(MidasFunctions.FDI)]`. `FDI` was being used
    // here as the read-only code, which put the Import node in the route: `FeatureAccessGuard` reads
    // `:FunctionCode`, so opening a definition read-only demanded *Import* permission, and the pill's
    // IndexedDB/session keys were built from a code no lifecycle list knows (`FormDefinitionCodes`),
    // so the pill's cached record was never refreshed on a pill switch.
    // Read-only now rides an explicit flag instead — see `Navigation.openReadOnly`.
    FeatureLevel: FeatureLevel.Episode,
    // The base is the module root, not the editor: `formOID === 0` means "the listing", anything
    // else means "the editor for that definition (or negative slot)". See GetRouteParams below.
    DefaultRoute: '/formdefinition',
    // Cache specific nodes (hardcoded). Not valid for Focus, these are placeholders.
    MidFMNumber: 0,
    GlobalReference: ['MIDPFC'],
    GetPillKey: (
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      // formOID 0 = the listing pill. Its key is the function code alone so the mega menu and the
      // Favorites rail both resolve the one listing pill regardless of patient/encounter slots.
      if (!formOID) {
        return functionCode + '|';
      }
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + formOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      // formOID 0 → the listing route `/formdefinition/<FunctionCode>`.
      if (!formOID) {
        return [baseRoute, functionCode];
      }
      return [baseRoute + '/entry', functionCode, patientOID, encounterOID, formOID, episodeOID];
    },
  };
  public static UserFieldDef: CMModuleFunction = {
    IDEdit: MidasFunctions.ESD,
    // No `IDView`: User Fields Definition has **no inquiry function code**. `'ESDI'` used to be cast in
    // here, but it exists in neither `MidasFunctions` nor the WebAPI's `Security/Permissions.cs`, so a
    // read-only open put a code no role can hold into the route that `FeatureAccessGuard` gates on.
    // Read-only rides `Navigation.openReadOnly` instead — the same fix as `FocusDefinitionDef` above.
    FeatureLevel: FeatureLevel.Episode,
    // The base is the module root, not the editor: `formOID === 0` means "the listing", anything
    // else means "the editor for that definition". An extended screen with no definition yet
    // (list OID 0) opens on the negative slot `-StandardFileNumber` — never on 0 (CF-024).
    DefaultRoute: '/formdefinition',
    // Cache specific nodes (hardcoded). Not valid for Focus, these are placeholders.
    MidFMNumber: 0,
    GlobalReference: ['MIDPFC'],
    GetPillKey: (
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      // formOID 0 = the listing pill. Its key is the function code alone so the mega menu and the
      // Favorites rail both resolve the one listing pill regardless of patient/encounter slots.
      if (!formOID) {
        return functionCode + '|';
      }
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + formOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      // formOID 0 → the listing route `/formdefinition/<FunctionCode>`.
      if (!formOID) {
        return [baseRoute, functionCode];
      }
      return [baseRoute + '/entry', functionCode, patientOID, encounterOID, formOID, episodeOID];
    },
  };
  // Remote Data Entry Definition — combined listing (grouped `RDED`, derived at login from RDEDR/RDEDP/RDEEHE).
  public static RdeDefinition: CMModuleFunction = {
    IDEdit: MidasFunctions.RDED,
    // No `IDView`: RDE Definition has no inquiry access (task 11.11 Q3); read-only rides the record lock only.
    FeatureLevel: FeatureLevel.Episode,
    // `formOID === 0` means "the combined listing", anything else the editor (opened with the per-type code,
    // or with `RDED` for a new slot until the create modal picks the type). See GetRouteParams below.
    DefaultRoute: '/formdefinition',
    // Cache specific nodes (hardcoded). Not valid for Focus, these are placeholders.
    MidFMNumber: 0,
    GlobalReference: ['MIDPFC'],
    GetPillKey: (
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      // formOID 0 = the listing pill, keyed by the function code alone (mega menu + Favorites resolve one pill).
      if (!formOID) {
        return functionCode + '|';
      }
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + formOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      // formOID 0 → the combined listing route `/formdefinition/rde/RDED`.
      if (!formOID) {
        return [baseRoute + '/rde', functionCode];
      }
      return [baseRoute + '/entry', functionCode, patientOID, encounterOID, formOID, episodeOID];
    },
  };
  // Medical Records Definition (engg-task 11.12) — the fourth definition type on the Focus Study shell.
  // Same shape as `RdeDefinition` above (listing on its own literal segment, editor on `entry/…`).
  public static MedicalRecordsDefinition: CMModuleFunction = {
    IDEdit: MidasFunctions.MRS,
    // No `IDView`: legacy has no Medical Records Definition inquiry code (`XMIDIC.gof`); read-only rides
    // the record lock only, through `Navigation.openReadOnly` (as FD / ESD / RDE*).
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/formdefinition',
    // Cache specific nodes (hardcoded). Not valid for Focus, these are placeholders.
    MidFMNumber: 0,
    // The same `^MIDPFC` record lock every Form Designer module takes — and the legacy `MRS` screen too.
    GlobalReference: ['MIDPFC'],
    GetPillKey: (
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      // formOID 0 = the listing pill, keyed by the function code alone (mega menu + Favorites resolve one pill).
      if (!formOID) {
        return functionCode + '|';
      }
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + formOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      // formOID 0 → the listing route `/formdefinition/mrs/MRS`.
      if (!formOID) {
        return [baseRoute + '/mrs', functionCode];
      }
      return [baseRoute + '/entry', functionCode, patientOID, encounterOID, formOID, episodeOID];
    },
  };
  public static RdeDefinitionRisk: CMModuleFunction = {
    IDEdit: MidasFunctions.RDEDR,
    // No `IDView`: Remote Data Entry Definition has no inquiry access (task 11.11 Q3). Read-only rides the
    // record lock only (`LockID === 0`), as Focus Definition does.
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/formdefinition/entry',
    // Cache specific nodes (hardcoded). Not valid for Focus, these are placeholders.
    MidFMNumber: 0,
    GlobalReference: ['MIDPFC', 'MIDRSKE', 'MIDRSK'],
    GetPillKey: (
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + formOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      return [baseRoute, functionCode, patientOID, encounterOID, formOID, episodeOID];
    },
  };
  public static RdeDefinitionPat: CMModuleFunction = {
    IDEdit: MidasFunctions.RDEDP,
    // No `IDView`: Remote Data Entry Definition has no inquiry access (task 11.11 Q3). Read-only rides the
    // record lock only (`LockID === 0`), as Focus Definition does.
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/formdefinition/entry',
    // Cache specific nodes (hardcoded). Not valid for Focus, these are placeholders.
    MidFMNumber: 0,
    GlobalReference: ['MIDPFC', 'MIDCRE', 'MIDCR'],
    GetPillKey: (
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + formOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      return [baseRoute, functionCode, patientOID, encounterOID, formOID, episodeOID];
    },
  };
  public static RdeDefinitionEmployee: CMModuleFunction = {
    IDEdit: MidasFunctions.RDEEHE,
    // No `IDView`: Remote Data Entry Definition has no inquiry access (task 11.11 Q3). Read-only rides the
    // record lock only (`LockID === 0`), as Focus Definition does.
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/formdefinition/entry',
    // Cache specific nodes (hardcoded). Not valid for Focus, these are placeholders.
    MidFMNumber: 0,
    GlobalReference: ['MIDPFC', 'MIDEMPE', 'MIDEMP'],
    GetPillKey: (
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      return functionCode + '|' + patientOID + '|' + encounterOID + '|' + formOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number,
      formOID: number
    ) => {
      return [baseRoute, functionCode, patientOID, encounterOID, formOID, episodeOID];
    },
  };

  // System Management Functions
  public static ReviewCriteriaAssignment: CMModuleFunction = {
    IDEdit: MidasFunctions.CSA,
    IDView: MidasFunctions.CS,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: 'case-management-settings/reviewCriteriaAssignment',
    // Cache specific nodes (hardcoded)
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.CSA],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };
  public static SystemRuleFunctionDefinition: CMModuleFunction = {
    IDEdit: MidasFunctions.SRF,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/case-management-settings/systemRuleFunctionDefinition',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.SRF],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  public static ComparativeDatabaseDictionary: CMModuleFunction = {
    IDEdit: MidasFunctions.CDBM,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/system-management/cpms-mapping',
    // Cache specific nodes (hardcoded) — System-level lock uses lockCheckID = 1.
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.CDBM],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };
  // Remote Data Entry Parameters — single-record System-level settings page (no inquiry code, no record lock).
  public static RdeParameters: CMModuleFunction = {
    IDEdit: MidasFunctions.RDEP,
    FeatureLevel: FeatureLevel.System,
    // `/formdefinition` module + the literal `rde-parameters` segment (cm-form-definition-routing.module.ts).
    // No trailing slash: the pill route is GetRouteParams(...).join('/'), which would otherwise double it.
    DefaultRoute: '/formdefinition/rde-parameters',
    // Cache specific nodes (hardcoded). FeatureLevel.System → Navigation checks lockCheck('RDEP', 1), which
    // nothing ever takes (RDE_Parameters has no LockID) — matches legacy, which has no lock either.
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.RDEP],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };
  public static CRStaffWorkAssignment: CMModuleFunction = {
    IDEdit: MidasFunctions.URS,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/system-management/',
    // Cache specific nodes (hardcoded)
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.URS],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };
  public static ConcurrentReviewStaffAssignment: CMModuleFunction = {
    IDEdit: MidasFunctions.URSD,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/case-management-settings/concurrentReviewStaffAssignment/',
    // Cache specific nodes (hardcoded)
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.URSD],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };
  public static CRStaffWorklistPendingReviews: CMModuleFunction = {
    IDEdit: MidasFunctions.URP,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/system-management/',
    // Cache specific nodes (hardcoded)
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.URP],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };
  public static CRStaffWorklistReassignmentProcessing: CMModuleFunction = {
    IDEdit: MidasFunctions.URSR,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/system-management/',
    // Cache specific nodes (hardcoded)
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.URSR],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };
  public static CRStaffWorklistRescheduleReviews: CMModuleFunction = {
    IDEdit: MidasFunctions.URPR,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/system-management/',
    // Cache specific nodes (hardcoded)
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.URPR],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };
  public static DataScan: CMModuleFunction = {
    IDEdit: MidasFunctions.URCES,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/case-management-settings/dataScan/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.URCES],
    // AB#1753080: Always return the primary function code to ensure a single pill key
    // regardless of which tab (Critical Events/Missing Data) is active. Returning the
    // passed functionCode caused duplicate pills when switching tabs and navigating away.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    GetPillKey: (functionCode: MidasFunctions) => {
      return MidasFunctions.URCES;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };
  public static Dashboards: CMModuleFunction = {
    IDEdit: MidasFunctions.DBM,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/dashboards/',
    // Cache specific nodes (hardcoded)
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.DBM],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };
  // public static caseManagementSettings: CMModuleFunction = {
  //   IDEdit: MidasFunctions.URSD,
  //   FeatureLevel: FeatureLevel.System,
  //   DefaultRoute: '/case-management/',
  //   MidFMNumber: 1,
  //   GlobalReference: [MidasFunctions.URSD],
  //   GetPillKey: (functionCode: MidasFunctions) => {
  //     return functionCode;
  //   },
  //   GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
  //     return [baseRoute, functionCode];
  //   },
  // };
  public static CommonTemplateDefinition: CMModuleFunction = {
    IDEdit: MidasFunctions.URET,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/case-management-settings/commentsTemplateDefinition/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.URET],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };
  public static FocusSearch: CMModuleFunction = {
    IDEdit: MidasFunctions.ANGFE,
    IDView: 'ANGFI' as MidasFunctions,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/focusstudy/',
    // Cache specific nodes (hardcoded)
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.ANGFE],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  public static DocumentListUtillity: CMModuleFunction = {
    IDEdit: MidasFunctions.CMDL,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: 'reporting/documentlist/',
    // Cache specific nodes (hardcoded)
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.CMDL],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  public static Indicator: CMModuleFunction = {
    IDEdit: MidasFunctions.GIND,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: 'reporting/indicators/',
    // Cache specific nodes (hardcoded)
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.GIND],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  public static IndicatorProfile: CMModuleFunction = {
    IDEdit: MidasFunctions.RIND,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: 'reporting/indicators/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.RIND],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  public static IndicatorManual: CMModuleFunction = {
    IDEdit: MidasFunctions.MIND,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: 'reporting/indicators/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.MIND],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  public static UserDocumentProcessing: CMModuleFunction = {
    IDEdit: MidasFunctions.GRPT,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: 'reporting/userreportprocessing/',
    // Cache specific nodes (hardcoded)
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.GRPT],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  public static ScheduledReports: CMModuleFunction = {
    IDEdit: MidasFunctions.RSPRE,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: 'reporting/userreportprocessing/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.RSPRE],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  public static ScheduledReportMaintenance: CMModuleFunction = {
    IDEdit: MidasFunctions.RSMAI,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: 'reporting/scheduled-report-maintenance/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.RSMAI],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /** SmarTrack Indicator Definition (legacy `IndicatorRuleDefn.vb`). Landing + per-record editor pills. */
  public static IndicatorDefinition: CMModuleFunction = {
    IDEdit: MidasFunctions.STDF,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: 'reporting/indicator-definition/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.STDF],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };
  /**
   * Worklist / Rule Definition (14.4, `STDW`) — legacy `SmarTrackWorklists/WorklistRuleDefn.vb`
   * (`GetFormInstance.vb:556-559`). Landing + per-rule editor pills, modelled on `IndicatorDefinition` above.
   * Placed under System Management → System Management Utilities (D-29).
   *
   * No `IDView` (no inquiry code): read-only comes only from lock contention. The `^MIDIC(136)` rule lock is taken
   * server-side by `SmarTrackDefnGet` (landing Open / editor load), never by the pre-navigation `lockCheck`, which
   * has no rule OID at launch: `GlobalReference: [STDW]` names no real global and `FeatureLevel.System` pins
   * `lockCheckID` to 1, so that check is a no-op by construction (the Indicator Definition arrangement).
   */
  public static WorklistRuleDefinition: CMModuleFunction = {
    IDEdit: MidasFunctions.STDW,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: 'worklist-rule-definition/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.STDW],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };
  public static StandardReports: CMModuleFunction = {
    IDEdit: MidasFunctions.SR,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: 'reporting/userreportprocessing/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.SR],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  public static DataVisionNavigator: CMModuleFunction = {
    IDEdit: MidasFunctions.DVN,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/reporting/datavision-navigator/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.DVN],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  public static FileStructureExplorer: CMModuleFunction = {
    IDEdit: MidasFunctions.FSE,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/reporting/file-structure-explorer/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.FSE],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * SmarTrack Reporting -> Indicator Profile Definition (legacy SmarTrackReporting/IndicatorProfileDefn.vb,
   * GetFormInstance.vb:518-523 `Case "DINP"`). A landing list (`/reporting/indicator-profile-definition/DINP`) that
   * opens each profile in its own pill (`.../DINP/<ProfileOID>`), like Role Definition.
   *
   * No Inquiry sibling exists (there is no `DINPI`), so `IDView` is omitted and `getViewFromEdit('DINP')` is `''`.
   * Read-only is reached only through lock contention, which the editor announces itself from the `…Get`
   * payload's `LockMessage`. `FeatureLevel.System` pins Navigation's pre-navigation `lockCheckID` to the constant
   * 1 — a per-function check; the per-profile lock rides the payload. Shape copied from the sibling non-patient
   * Reporting entries (DataVisionNavigator / FileStructureExplorer): two-argument pill key and route params.
   */
  public static IndicatorProfileDefn: CMModuleFunction = {
    IDEdit: MidasFunctions.DINP,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/reporting/indicator-profile-definition/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.DINP],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * Dictionary Maintenance (legacy DictMaintenance.vb, function DE). System-level: no patient,
   * encounter or episode context, so Navigation.renavigate resolves lockCheckID to the fixed
   * constant 1 and the pre-navigation lock check always passes — contention is reported by the
   * LockID/LockMessage on the DictMaintGet payload instead.
   *
   * GlobalReference is load-bearing, not decoration: Navigation.routeToPage early-returns with the
   * "Available in desktop application only" toast when globref is null.
   *
   * There is deliberately no IDView. Legacy has no DEI inquiry sibling, so getViewFromEdit('DE')
   * must keep returning '' — read-only is decided by the payload, not by a second function code.
   */
  public static DictionaryMaintenance: CMModuleFunction = {
    IDEdit: MidasFunctions.DE,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/system-management/dictionary-maintenance',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.DE],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * Files and Interfaces (System Management -> Dictionaries). One Angular screen with
   * five tabs, so five function codes route to the same place:
   *
   *   FLOAD -> Dictionary Data Load           (legacy SystemManager/FileLoad.vb, task 18.40)
   *   LOAD  -> Patient Data Load              (legacy SystemManager/PatDataBatchLoad.vb, task 18.30)
   *   FM    -> File Manager                   (legacy Utilities/FileManager.vb, task 19.6)
   *   IFDM  -> Interface Mapping              (legacy SystemManager/InterfaceDictMapping.vb, 18.33)
   *   OUTB  -> Outbound Interface Export      (legacy SystemManager/OutboundInterfaceExport.vb, 18.34)
   *
   * Every one of the five needs its own entry, not just FLOAD. MenuService.openDefaultRouteFunction
   * substitutes an AlternateFunctionCode for the primary when the user lacks the primary
   * (menu.service.ts:460-471), and Navigation.renavigate then resolves that substituted code through
   * getFunctionFromFunctionCode (navigation.ts:99). A code with no entry here yields a null globref
   * and routeToPage bails out with the "Available in desktop application only" toast — the user would
   * see the menu item and get a toast on click.
   *
   * All five are FeatureLevel.System, which pins Navigation's lockCheckID to the constant 1
   * (navigation.ts:108-110) so the pre-navigation lock check always passes. That is correct here:
   * none of the five legacy forms takes a record lock. Deliberately no IDView on any of them —
   * legacy has no inquiry sibling for these utility codes, so getViewFromEdit must keep returning ''
   * and read-only must never be inferred from a second function code. Same shape as
   * DictionaryMaintenance above.
   *
   * GlobalReference is load-bearing rather than decorative: routeToPage early-returns with the
   * desktop-only toast when globref is null (navigation.ts:206-212).
   *
   * The FLOAD entry is named after the shell (FilesAndInterfaces) rather than its tab, because it is
   * the entry the shell component resolves its route and pill key from — same shape as HcmMaintenance
   * above. The other four are named after their tabs.
   */
  public static FilesAndInterfaces: CMModuleFunction = {
    IDEdit: MidasFunctions.FLOAD,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/files-interfaces/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.FLOAD],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  public static PatientDataLoad: CMModuleFunction = {
    IDEdit: MidasFunctions.LOAD,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/files-interfaces/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.LOAD],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  public static FileManager: CMModuleFunction = {
    IDEdit: MidasFunctions.FM,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/files-interfaces/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.FM],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  public static InterfaceDictMapping: CMModuleFunction = {
    IDEdit: MidasFunctions.IFDM,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/files-interfaces/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.IFDM],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  public static OutboundInterfaceExport: CMModuleFunction = {
    IDEdit: MidasFunctions.OUTB,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/files-interfaces/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.OUTB],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * System Security — the consolidated screen behind three legacy System Manager forms: Security
   * Definition (SD), Secure Comment Maintenance (SCM) and Confidentiality Statement Definition (CS).
   *
   * One entry for all three, named after the shell, because the shell resolves its route and pill key
   * from it. `IDEdit` is SD only because a CMModuleFunction has one primary code; each tab is then
   * gated on its own code inside the component.
   *
   * SCM and CS **also need their own `CMModuleFunction` entries** (`SecureCommentMaintenance` /
   * `ConfidentialityStatementDefinition`, below) so `traverseModuleFunctions` registers them into
   * `dbValues` — exactly like `PatientDataLoad`/`FileManager`/`InterfaceDictMapping`/
   * `OutboundInterfaceExport` do for FLOAD's own alternates. The functionList row's
   * `AlternateFunctionCodes` only makes `MenuService.openDefaultRouteFunction` pick a code the user has
   * and makes `isFunctionSupported` return true for it — `Navigation.renavigate()` then re-resolves
   * *that* code via `getFunctionFromFunctionCode`/`dbValues` independently, and a code with no entry of
   * its own resolves to `undefined`, `globref === null`, and the "Available in desktop application
   * only" toast, even though the shell exists and the user has access. (Confirmed bug — see
   * `engg-bugs-rca/18.21-SystemManager-SystemSecurity/`.)
   *
   * No `IDView`: none of the three legacy forms has an inquiry sibling, so `getViewFromEdit` must keep
   * returning '' and read-only must never be inferred from a second function code — here it comes from
   * per-tab lock contention instead.
   *
   * `FeatureLevel.System` pins Navigation's lockCheckID to the constant 1 (navigation.ts:108-110), so
   * the pre-navigation lock check always passes. That is unavoidable rather than ideal: SCM and CS *do*
   * take record locks, but they are singletons with no OID for the pre-navigation check to test, so
   * contention can only be detected by the GET that takes the lock. The screen therefore surfaces the
   * payload's LockMessage itself (CF-024) instead of relying on routeToPage to have caught it.
   *
   * `GetPillKey` returns the **function code itself**, exactly like FilesAndInterfaces above —
   * matching PR #7352's pattern (`PILL_TAB_SWITCH_FUNCTION_CODE_GROUPS` in navigation.ts, which SD/
   * SCM/CS are registered into): each tab keys its own pill entry, so `Navigation.renavigate()`'s
   * `openPill` lookup only matches a *same-code* re-launch and a *different*-code Favorite/mega-menu
   * click falls to the sibling-shell branch instead, which switches the already-open screen's tab in
   * place via `pillTabSwitch` rather than opening a genuine second pill/lock. (Previously returned a
   * constant to prevent a second pill/lock; that broke tab-focus-on-click instead — see
   * `engg-bugs-rca/18.21-SystemManager-SystemSecurity/` — and the sibling-shell group now prevents the
   * duplicate pill/lock the constant was guarding against.) `SecureCommentMaintenance` and
   * `ConfidentialityStatementDefinition` below do the same.
   */
  public static SystemSecurity: CMModuleFunction = {
    IDEdit: MidasFunctions.SD,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/system-security/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.SD],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  public static SecureCommentMaintenance: CMModuleFunction = {
    IDEdit: MidasFunctions.SCM,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/system-security/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.SCM],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  public static ConfidentialityStatementDefinition: CMModuleFunction = {
    IDEdit: MidasFunctions.CS,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/system-security/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.CS],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * User Definition — legacy SystemManager/UserDefinition.vb with Context.User
   * (MainMDI/GetFormInstance.vb:618, `Case "DP"`).
   *
   * **`DP` only: there is no Inquiry sibling.** `USRDEFE`/`USRDEFI` do not exist in `MidasFunctions` in
   * either repo, and no `DPI` exists either — so `IDView` is deliberately absent, exactly as SD/SCM/CS
   * above. The consequence is real and is recorded on the component: `getViewFromEdit('DP')` returns `''`,
   * so the locked-record modal's "Open as Read-Only" branch cannot relaunch under an inquiry code and the
   * user gets "Available in desktop application only" instead. Read-only is driven by the GET payload's
   * own `LockMessage` instead (launch-paths-pattern.md §3(g)).
   *
   * `FeatureLevel.System` pins `Navigation`'s pre-navigation `lockCheckID` to the constant 1, so that check
   * always passes here and contributes nothing — the same arrangement every other System Management screen
   * uses, and the reason the payload's `LockMessage` is the only real contention signal.
   *
   * `GetPillKey` returns the **bare function code**, which is the *list* pill's key, and it must stay that
   * way: a mega-menu or Favorites launch resolves its target pill through `Navigation`, which calls this
   * with `patientOID = 0` (there is no patient at `FeatureLevel.System`), and that launch has to re-focus
   * the list. Baking the OID slot in here would make the menu's key `DP|0` — the same key a *new user*
   * detail pill would take — so a menu click would reopen the half-finished new-user form instead of the
   * list.
   *
   * The detail view therefore builds its own key by appending the record (`DP|123`, or `DP|new`) rather
   * than overloading this slot — see `user-definition.component.ts`'s `initializePageTracking`. That
   * separation matters because `getOrInitializePill` tries route first but falls through to a componentKey
   * lookup when the route does *not* match, so a detail view sharing the bare `DP` key opened *inside the
   * list's pill* instead of its own.
   */
  public static UserDefinition: CMModuleFunction = {
    IDEdit: MidasFunctions.DP,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/user-definition/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.DP],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * Role Definition — legacy SystemManager/UserDefinition.vb with Context.Role
   * (MainMDI/GetFormInstance.vb:620, `Case "ROLEDF"`).
   *
   * Implemented as a context-aware extension of UserDefinitionComponent rather than a separate component.
   * The component detects context from functionCode: ROLEDF → 'R', DP → 'U'. Same route pattern as
   * UserDefinition (list + detail), same System-level feature, same pill/routing mechanics.
   *
   * Like UserDefinition, there is no Inquiry sibling (no ROLEDEFI) — read-only is driven by the GET
   * payload's `LockMessage`.
   */
  public static RoleDefinition: CMModuleFunction = {
    IDEdit: MidasFunctions.ROLEDF,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/role-definition/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.ROLEDF],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  public static MessageBoard: CMModuleFunction = {
    IDEdit: MidasFunctions.MBALL,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/message-board/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.MBALL],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * Message Board - My Entries (MBME) alternate function code entry.
   * Shares the same routing as MessageBoard (MBALL), but needs its own CMModuleFunction
   * entry so Navigation.renavigate() can resolve it via getFunctionFromFunctionCode/dbValues.
   * Without this, users with MBME-only access see "Available in desktop application only"
   * toast when clicking Message Board favorites.
   */
  public static MessageBoardMyEntries: CMModuleFunction = {
    IDEdit: MidasFunctions.MBME,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/message-board/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.MBME],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * Patient / Encounter Data — the shared shell behind the five legacy System Manager patient and
   * encounter data-correction utilities. Task 18.27 implements **Move Encounter** (`MVENC`, legacy
   * `SystemManager/EncMove.vb`) and task 18.25 implements **Record Delete** (`PTDEL`, legacy
   * `SystemManager/PatDelete.vb`, whose own entry is immediately below); Merge Patient and Merge Encounter
   * are 18.26a/b, and task 18.28 implements **Change Encounter Facility** (`CFAC`, legacy
   * `SystemManager/EncFacilityChange.vb`). All five tabs are now implemented — none is reserved.
   *
   * One entry for the shell, named after it, because the shell resolves its route and pill key from it.
   * `IDEdit` is `MVENC` because a `CMModuleFunction` has one primary code and it was the first
   * implemented tab; each other tab is then gated on its own code inside the component. As those tasks
   * land, each new code needs **its own `CMModuleFunction` entry** here as well (the way
   * `SecureCommentMaintenance` / `ConfidentialityStatementDefinition` do for the System Security
   * shell), because `Navigation.renavigate()` re-resolves the clicked code through
   * `getFunctionFromFunctionCode`/`dbValues` independently — a code with no entry of its own resolves
   * to `undefined` and the "Available in desktop application only" toast even though the shell exists.
   *
   * No `IDView`: `EncMove.vb` has no inquiry sibling and no inquiry function code exists for `MVENC`,
   * so `getViewFromEdit` must keep returning `''` and read-only must never be inferred from a second
   * function code — here it comes from per-encounter lock contention instead.
   *
   * `MidFMNumber: 0` is reserved for this shell across `MVENC` and its four future siblings, so the
   * whole family shares one number rather than each task inventing its own.
   *
   * `FeatureLevel.System` pins Navigation's `lockCheckID` to the constant 1, so the pre-navigation lock
   * check always passes — which is correct here rather than merely tolerated: there is nothing to lock
   * at page load. The lockable record is one *encounter*, chosen after the page is open, and its lock
   * is taken by `EncMoveGetEncData` at row-selection time with the real encounter OID. The screen
   * surfaces that payload's `LockMessage` itself (CF-024) instead of relying on `routeToPage`.
   *
   * `GetPillKey` returns the **function code itself**, like `FilesAndInterfaces` and `SystemSecurity`:
   * each tab keys its own pill entry, so `renavigate()`'s `openPill` lookup only matches a same-code
   * re-launch and a different-code Favorite/mega-menu click falls to the sibling-shell branch, which
   * switches the already-open screen's tab in place via `pillTabSwitch` rather than opening a second
   * pill (and a second lock) on the same encounter. See `PILL_TAB_SWITCH_FUNCTION_CODE_GROUPS` in
   * `navigation.ts`, where this shell is registered.
   */
  public static PatientDataManagement: CMModuleFunction = {
    IDEdit: MidasFunctions.MVENC,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/patient-data-management/',
    MidFMNumber: 0,
    GlobalReference: [MidasFunctions.MVENC],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * Change Encounter Facility (`CFAC`, legacy `SystemManager/EncFacilityChange.vb`) — tab 1 of the Patient
   * Data Management shell (task 18.28).
   *
   * Its **own** entry rather than only an `AlternateFunctionCodes` addition, exactly as the shell's doc
   * comment above instructs: `Navigation.renavigate()` re-resolves the clicked code through
   * `getFunctionFromFunctionCode`/`dbValues` independently, so a code with no entry of its own resolves to
   * `undefined` and produces the "Available in desktop application only" toast even though the shell exists
   * and the user holds the permission.
   *
   * Everything else deliberately matches `PatientDataManagement`: same `DefaultRoute` (one shell, one route,
   * the code chooses the tab), the same `MidFMNumber: 0` reserved for the whole family, and `GetPillKey`
   * returning the function code itself so a `CFAC` launch while a sibling tab is open falls to
   * `renavigate()`'s sibling-shell branch and switches the tab in place rather than opening a second pill —
   * and, here, a second encounter lock. See `PILL_TAB_SWITCH_FUNCTION_CODE_GROUPS` in `navigation.ts`.
   *
   * No `IDView`: `EncFacilityChange.vb` has no inquiry sibling and there is no `CFACI` in `MidasFunctions`,
   * so `getViewFromEdit` must keep returning `''` — the same shape `MVENC` has. Read-only here is never
   * inferred from a second function code; it comes from per-encounter lock contention, which the tab
   * surfaces itself from its GET's `LockMessage` (CF-024).
   */
  public static ChangeEncounterFacility: CMModuleFunction = {
    IDEdit: MidasFunctions.CFAC,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/patient-data-management/',
    MidFMNumber: 0,
    GlobalReference: [MidasFunctions.CFAC],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * Record Delete (`PTDEL`, legacy `SystemManager/PatDelete.vb`) — tab 5 of the Patient Data Management
   * shell (task 18.25). Own entry for the same reason `EncounterMerge` above has one.
   */
  public static RecordDelete: CMModuleFunction = {
    IDEdit: MidasFunctions.PTDEL,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/patient-data-management/',
    MidFMNumber: 0,
    GlobalReference: [MidasFunctions.PTDEL],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * Merge Patient (`MG`, the Patient half of legacy `SystemManager/PatEncMerge.vb`) — the second
   * implemented tab of the Patient Data Management shell above.
   *
   * Its **own** entry rather than only an `AlternateFunctionCodes` addition, exactly as the shell's
   * doc comment above instructs and as `SecureCommentMaintenance` / `ConfidentialityStatementDefinition`
   * do for the System Security shell: `Navigation.renavigate()` re-resolves the clicked code through
   * `getFunctionFromFunctionCode`/`dbValues` independently, so a code with no entry of its own resolves
   * to `undefined` and produces the "Available in desktop application only" toast even though the shell
   * exists and the user holds the permission.
   *
   * Everything else deliberately matches `PatientDataManagement`: same `DefaultRoute` (one shell, one
   * route, the code chooses the tab), same `MidFMNumber: 0` reserved for the whole family, and
   * `GetPillKey` returning the function code itself so an `MG` launch while Move Encounter is open
   * falls to `renavigate()`'s sibling-shell branch and switches the tab in place instead of opening a
   * second pill on the same shell. See `PILL_TAB_SWITCH_FUNCTION_CODE_GROUPS` in `navigation.ts`.
   *
   * No `IDView`: `PatEncMerge.vb` has no inquiry sibling and there is no `MGI` in `MidasFunctions`, so
   * `getViewFromEdit` must keep returning `''`. Read-only here is never inferred from a second function
   * code — it comes from merge-lock contention, which the tab surfaces itself (CF-024).
   */
  public static MergePatient: CMModuleFunction = {
    IDEdit: MidasFunctions.MG,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/patient-data-management/',
    MidFMNumber: 0,
    GlobalReference: [MidasFunctions.MG],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * Merge Encounter (`MGENC`) — required for pill/state management only.
   *
   * NOT in the static `functionList` (no auth-derived Favorites row of its own — a personal Favorite
   * can still reference it directly via the server-side `midasUser.Favorites.Items` list). IS in
   * `PILL_TAB_SWITCH_FUNCTION_CODE_GROUPS`'s `PatientDataManagement` group so a Favorites click or
   * deep link to it reuses an already-open Patient Data Management pill instead of spawning a
   * duplicate one. Kept here solely so `getFunctionFromFunctionCode('MGENC')` returns a valid
   * `CMModuleFunction` when the shell initialises at `/patient-data-management/MGENC` — without it
   * `this.moduleFunction` is `undefined` and `GetPillKey` / `GetRouteParams` crash on tab switch or
   * pill restore.
   */
  /**
   * Suspected Duplicate (`SDUP`, legacy `SystemManager/SuspectDuplicate.vb`) — tab 6 of the Patient Data
   * Management shell (task 18.29). Its **own** entry for exactly the reason `MergePatient` above
   * documents: `Navigation.renavigate()` re-resolves the clicked code through
   * `getFunctionFromFunctionCode`/`dbValues` independently, so a code with no entry of its own resolves
   * to `undefined` and produces the "Available in desktop application only" toast even though the shell
   * exists and the user holds the permission. An `AlternateFunctionCodes` addition alone is not enough.
   *
   * Everything else deliberately matches `PatientDataManagement`: same `DefaultRoute` (one shell, one
   * route, the code chooses the tab), the same `MidFMNumber: 0` reserved for this whole family, and
   * `GetPillKey` returning the function code itself so an `SDUP` launch while a sibling tab is open
   * falls to `renavigate()`'s sibling-shell branch and switches the tab in place rather than opening a
   * second pill on the same shell. See `PILL_TAB_SWITCH_FUNCTION_CODE_GROUPS` in `navigation.ts`.
   *
   * No `IDView`: `SuspectDuplicate.vb` has no inquiry sibling and there is no `SDUPI` in
   * `MidasFunctions`, so `getViewFromEdit` must keep returning `''`. Read-only here is never inferred
   * from a second function code — it comes from queue-lock contention, which the tab surfaces itself
   * from its own GET's `LockMessage` (CF-024).
   */
  public static SuspectDuplicate: CMModuleFunction = {
    IDEdit: MidasFunctions.SDUP,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/patient-data-management/',
    MidFMNumber: 0,
    GlobalReference: [MidasFunctions.SDUP],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  public static EncounterMerge: CMModuleFunction = {
    IDEdit: MidasFunctions.MGENC,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/patient-data-management/',
    MidFMNumber: 0,
    GlobalReference: [MidasFunctions.MGENC],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * System Management -> Interface Status (legacy `SystemManager/InterfaceStatus.vb`).
   *
   * `MPS` is Processor Status Monitor's own function code (`MainMDI/GetFormInstance.vb:640`), which is
   * legacy's only launch path into this form — legacy has no menu entry of its own for it. Until
   * Processor Status Monitor (18.36) lands, the mega-menu entry below carries the same code, so
   * permissions and Favorites resolve to the same place they will afterwards.
   *
   * `MidFMNumber: 0` and no lock: this screen is a read-only monitor over live queue state with no record
   * to lock, and `FeatureLevel.System` already pins `Navigation`'s `lockCheckID` to the constant 1.
   */
  public static InterfaceStatus: CMModuleFunction = {
    IDEdit: MidasFunctions.MPS,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/interface-status/',
    MidFMNumber: 0,
    GlobalReference: [MidasFunctions.MPS],
    GetPillKey: (functionCode: MidasFunctions) => {
      // Return a unique key distinct from ProcessorStatusMonitor's `MPS` so launching Interface Status
      // from the "Midas Interface" button creates a NEW pill instead of selecting/overwriting the
      // Processor Status Monitor pill. Without this, `getOrInitializePill` finds Processor Status
      // Monitor's pill (by matching componentKey `MPS`) and switches to it, making Interface Status
      // overwrite the current pill instead of opening separately.
      return `${functionCode}-InterfaceStatus`;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * Display Jobs (`DJB`, legacy `SystemManager/JobStatus.vb`) — the System Manager utility that lists
   * logged-in MIDAS users and Cache background jobs, and carries the lock-out toggle, license display,
   * per-user/broadcast messaging and session terminate.
   *
   * No `IDView`: `JobStatus.vb` has no inquiry sibling and no inquiry code exists for `DJB`, so
   * `getViewFromEdit` must keep returning `''`. Read-only on this screen is not a second function code —
   * every action is gated on `DJB` write permission server-side.
   *
   * `MidFMNumber: 1` matches the other System-level utilities (`SystemSecurity`, `FilesAndInterfaces`);
   * only `PatientDataManagement` reserves 0, for the lock-per-encounter shell.
   *
   * `FeatureLevel.System` pins `Navigation`'s `lockCheckID` to the constant 1, so the pre-navigation lock
   * check always passes — correct rather than merely tolerated here: this screen locks nothing. There is
   * no MIDAS record behind it; its "record" is live Cache process state, and contention over it is the
   * lock-out flag in `^MIDASLOCK`, which the screen reads and announces itself rather than routing
   * through `lockCheck`.
   *
   * `GetPillKey` returns the function code itself, like every other System Management shell, so a pill
   * restore and a Favorite/mega-menu re-launch resolve to the same single pill.
   */
  public static DisplayJobs: CMModuleFunction = {
    IDEdit: MidasFunctions.DJB,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/display-jobs/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.DJB],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * NHSN Recomputation (`NHSN`, legacy `SystemManager/NNISRecompute.vb`) — the System Manager utility
   * that starts the IRIS background job re-scoring Surgery NHSN risk (All Scores / Missing Scores Only).
   *
   * No `IDView`: the legacy form has no inquiry sibling and no inquiry code exists for `NHSN`.
   *
   * `MidFMNumber: 1` and `FeatureLevel.System` match Display Jobs: the system-level lock-check id is the
   * constant 1, so the pre-navigation lock check always passes — correct here, because this screen
   * writes no record and locks nothing (its only action starts a background job).
   *
   * `GetPillKey` returns the function code itself, like every other System Management shell, so a pill
   * restore and a Favorite/mega-menu re-launch resolve to the same single pill.
   */
  public static NhsnRecomputation: CMModuleFunction = {
    IDEdit: MidasFunctions.NHSN,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/nhsn-recomputation/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.NHSN],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * Rule & Indicator Processing (14.5) — the merged page for legacy `SmarTrackWorklists/IndicatorProc.vb`,
   * which `MainMDI/GetFormInstance.vb:551-553` opens for both `STP` (Indicator Processing) and `STPW`
   * (Worklist/Rule Processing). One page, one pill; the launch code only picks the opening option.
   *
   * No `IDView`: neither code has an inquiry sibling. Read-only comes from sub-level security per code
   * (decision T0.14), never from a second function code, so `getViewFromEdit` must keep returning `''`.
   *
   * `FeatureLevel.System` pins `Navigation`'s pre-navigation `lockCheckID` to 1, and the
   * `PILL_TAB_SWITCH_FUNCTION_CODE_GROUPS` entry in `navigation.ts` skips that check entirely: legacy takes
   * no lock on this form (decision T0.13), and a "Record is Locked" modal here would have no read-only code
   * to fall back to. `MidFMNumber: 1` and `GlobalReference: [STP]` match the other System utilities.
   *
   * `GetPillKey` returns the **function code**, like every other multi-code System Management shell
   * (Patient Data Management, System Security, Files & Interfaces) — not one constant key. The sibling
   * lookup in `Navigation.renavigate` matches an open pill's `componentKey` against the group's `codes`, so
   * a constant key would never be found there: an STPW launch while the STP pill is open would instead
   * re-navigate to the STP route and land on Indicator Summaries (CF-035). The shell re-keys its pill to
   * whichever code a sibling switch delivers (`syncPillToCode`), so there is still only ever one pill.
   */
  public static RuleIndicatorProcessing: CMModuleFunction = {
    IDEdit: MidasFunctions.STP,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/rule-indicator-processing/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.STP],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * Worklist/Rule Processing (`STPW`) — the second code of the Rule & Indicator Processing page above.
   *
   * Its **own** entry, not only an `AlternateFunctionCodes` addition: `MenuService.openDefaultRouteFunction`
   * substitutes the alternate before navigating and `Navigation.renavigate` then resolves *that* code through
   * `getFunctionFromFunctionCode`, so an STPW-only user would otherwise get a null module function and the
   * "Available in desktop application only" toast. Everything else matches `RuleIndicatorProcessing`.
   */
  public static RuleIndicatorProcessingWorklist: CMModuleFunction = {
    IDEdit: MidasFunctions.STPW,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/rule-indicator-processing/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.STPW],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };


  /**
   * System Manager -> Monitor Processor Status (legacy SystemManager/ProcessorStatusMonitor.vb,
   * function code MPS). A read-only, auto-refreshing system-health dashboard — no patient/encounter/
   * episode context, no record and no lock. `FeatureLevel.System` pins `lockCheckID = 1` so the
   * pre-navigation lock check always passes, matching the FilesAndInterfaces / PatientDataManagement
   * family above. Single function code, so `GetPillKey` returns MPS itself.
   */
  public static ProcessorStatusMonitor: CMModuleFunction = {
    IDEdit: MidasFunctions.MPS,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/processor-status-monitor/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.MPS],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };
  /**
   * Report Group definition (legacy `SQLReporting/ReporTrackGroupDefn.vb`). System-level definition
   * screen with no encounter/patient context, so `FeatureLevel.System` and a function-code-only pill
   * key, exactly like ScheduledReportMaintenance above.
   */
  public static ReporTrackGroupDefinition: CMModuleFunction = {
    IDEdit: MidasFunctions.RTGD,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: 'reporting/repor-track-group-definition/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.RTGD],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };
  /**
   * User Report Definition (legacy `SQLReporting/UserReportDefn.vb`, function code `RPD`).
   *
   * `FeatureLevel.System` with a function-code-only pill key, exactly like ReporTrackGroupDefinition
   * above: a report definition has no encounter or patient context. **One route for both surfaces** —
   * the landing list and the maintenance form swap in place (D-1) — so `GetRouteParams` appends only the
   * function code and no OID, and the pill key is stable across the swap.
   */
  public static UserReportDefinition: CMModuleFunction = {
    IDEdit: MidasFunctions.RPD,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: 'reporting/user-report-definition/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.RPD],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * Role Maintenance (`ROLEMT`, legacy `SystemManager/RoleMaintenance.vb`) — the System Manager
   * utility that batch-resets individual user securities for selected roles.
   *
   * No `IDView`: `RoleMaintenance.vb` has no inquiry sibling. Read-only here is driven by module
   * conflict detection (User/Role Definition open), not a second function code.
   *
   * Top-level route `/role-maintenance` for the same reason `system-security`, `display-jobs` and
   * `patient-data-management` are: `system-management`'s `:FunctionCode` catch-all is claimed by
   * the dictionaries screen.
   */
  public static RoleMaintenance: CMModuleFunction = {
    IDEdit: MidasFunctions.ROLEMT,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/role-maintenance/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.ROLEMT],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute];
    },
  };

  public static DataVisionSmartReport: CMModuleFunction = {
    IDEdit: MidasFunctions.DVR,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: 'reporting/datavision-smartreport/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.DVR],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * Modify Patient Tracking List (`STTL`, legacy `SmarTrackWorklists/PatTrackMod.vb`) — the SmarTrack
   * utility that maintains the patient membership of a Patient Tracking rule.
   *
   * No `IDView`: `PatTrackMod.vb` has no inquiry sibling and no inquiry code exists for `STTL`
   * (`MainMDI/GetFormInstance.vb` has a single `Case "STTL"`; `Permissions.cs` has no pair), so
   * `getViewFromEdit('STTL')` must keep returning `''`. Read-only here is NOT a second function code
   * — it is lock contention on the selected rule, surfaced from the form-load payload.
   *
   * `FeatureLevel.System` + `MidFMNumber: 1` pin `Navigation.renavigate`'s `lockCheckID` to the
   * constant 1, i.e. the pre-navigation lock check always passes. That is CORRECT here, not
   * tolerated: the record identity (the rule) does not exist until the user picks one in-form, so
   * there is nothing for a pre-navigation check to check. The real lock is `MIDIC(136,<ruleOID>)`,
   * allocated by `ModifyPatTrackGet` and delivered as `LockID`/`LockMessage` — which the component
   * must announce itself (CF-024 mechanism 3).
   *
   * `GetPillKey` returns the bare function code, like every other System-level shell, so a pill
   * restore and a Favorite/mega-menu relaunch resolve to the SAME single pill. That is load-bearing
   * here, not conventional: the server-side `^TPO` staging scratch is keyed by SessionID alone, so a
   * second concurrent instance in one session would overwrite the first's staged edits.
   *
   * Two-argument `GetRouteParams` deliberately: this form has no patient, encounter or episode, so
   * there is no OID slot to get wrong.
   */
  public static ModifyPatientTrackingList: CMModuleFunction = {
    IDEdit: MidasFunctions.STTL,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/modify-patient-tracking/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.STTL],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * Report & Document Definition (17.13) — legacy `SQLReporting/ReporTrack.vb`.
   *
   * Shape copied from `FileStructureExplorer` above, the same `FeatureLevel.System` reporting screen. No
   * `IDView`: there is no `RPTRKI` inquiry code in `Permissions.cs`, so the screen has ONE mode, and
   * declaring an inquiry variant would route users into the "Available in desktop application only" path.
   */
  public static ReporTrack: CMModuleFunction = {
    IDEdit: MidasFunctions.RPTRK,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/reporting/report-document-definition/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.RPTRK],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };

  /**
   * Message Queue (System Management -> System Management Utilities), engg-task 18.38. Legacy:
   * SystemManager/MsgQueueExam.vb, a single read-only surface with no inquiry sibling — no `IDView`,
   * same shape as DictionaryMaintenance above, so `getViewFromEdit('ERR')` keeps returning ''.
   *
   * `FeatureLevel.System` pins Navigation's lockCheckID to the constant 1 (navigation.ts:108-110), which
   * is correct here: no `MsgQueue_*` class carries an OID/LockID, so no record lock is ever taken.
   *
   * Own top-level route, not nested under `/system-management/` or `/files-interfaces/` — both of
   * those paths' children are a bare `:FunctionCode` catch-all owned by another screen (the
   * dictionaries component), which would swallow ERR. Same reason `files-interfaces` and
   * `system-security` are top-level.
   */
  public static MessageQueue: CMModuleFunction = {
    IDEdit: MidasFunctions.ERR,
    FeatureLevel: FeatureLevel.System,
    DefaultRoute: '/message-queue/',
    MidFMNumber: 1,
    GlobalReference: [MidasFunctions.ERR],
    GetPillKey: (functionCode: MidasFunctions) => {
      return functionCode;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions) => {
      return [baseRoute, functionCode];
    },
  };
}

/** Reference Class for all Care Management Functions */
export class CareManagementFunctions {
  /** editFunctions is an array of all features that have edit capabilities */
  public editFunctions: MidasFunctions[];
  /** viewFunctions is an array of all features that have view capabilities */
  public viewFunctions: MidasFunctions[];
  /** viewFromEdit is a map object with edit functions as keys and view functions as values */
  private viewFromEdit: Map<MidasFunctions, MidasFunctions>;
  /** editFromView is a map object with edit functions as keys and view functions as values */
  private editFromView: Map<MidasFunctions, string>;
  /** dbValues is a map where key is function functions and value is module function object */
  private dbValues = new Map<MidasFunctions, CMModuleFunction>();

  /** List of functions currently supported in Angular */
  private functionList: CMFunction[] = [
    {
      DisplayName: 'Access Worklists',
      FunctionCode: MidasFunctions.STW,
      ClickAction: 'routerLink',
      ActionArgs: ['/worklist'],
    },
    {
      DisplayName: 'Patient Explorer',
      FunctionCode: MidasFunctions.NAV,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Patient',
        ReadOnly: true,
        HideOptionOnlyFieldsWithData: true,
      },
    },
    {
      DisplayName: 'Registration Entry',
      FunctionCode: MidasFunctions.REG,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Patient',
      },
    },
    {
      DisplayName: 'Registration Inquiry',
      FunctionCode: MidasFunctions.REGI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Patient',
        ReadOnly: true,
      },
    },
    // Member Relations.  The ' Entry' / ' Inquiry' suffixes are required: applyFunctionProperty() strips them and
    // MenuService then de-duplicates the pair by label, so the mega menu shows one 'Member Relations' item.
    // FormLevel: 'Patient' is what makes patientlookup reveal the Event Number field.  LookupTitle is derived - do
    // not set it, and do not set HideEventNumberField.
    {
      DisplayName: 'Member Relations Entry',
      FunctionCode: MidasFunctions.MRELE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Patient',
      },
    },
    {
      DisplayName: 'Member Relations Inquiry',
      FunctionCode: MidasFunctions.MRELI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Patient',
        ReadOnly: true,
      },
    },
    {
      DisplayName: 'Medical History Entry',
      FunctionCode: MidasFunctions.PMHE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Patient',
      },
    },
    {
      DisplayName: 'Medical History Inquiry',
      FunctionCode: MidasFunctions.PMHI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Patient',
        ReadOnly: true,
      },
    },
    {
      DisplayName: 'Encounter Entry',
      FunctionCode: MidasFunctions.EE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'Encounter Inquiry',
      FunctionCode: MidasFunctions.EI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        ReadOnly: true,
      },
    },
    {
      DisplayName: 'Discharge Entry',
      FunctionCode: MidasFunctions.DC,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'Discharge Inquiry',
      FunctionCode: MidasFunctions.DI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        ReadOnly: true,
        ShowFacilitySearch: true,
      },
    },
    // Emergency Room: both ERE (edit) and ERI (inquiry) resolve the launch flow/route; the mega-menu
    // surfaces a single "Emergency Room" entry (edit vs. read-only is role/permission-driven).
    {
      DisplayName: 'Emergency Room',
      FunctionCode: MidasFunctions.ERE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'Emergency Room',
      FunctionCode: MidasFunctions.ERI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        ReadOnly: true,
      },
    },
    {
      DisplayName: 'Observation Entry',
      FunctionCode: MidasFunctions.OBSVE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'Observation Inquiry',
      FunctionCode: MidasFunctions.OBSVI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        ReadOnly: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'Risk Event Entry',
      FunctionCode: MidasFunctions.RE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        NonPatientDictionary: DictionaryEnum.NonPatientRiskMgmt,
      },
    },
    {
      DisplayName: 'Risk Event Inquiry',
      FunctionCode: MidasFunctions.RI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        ReadOnly: true,
        NonPatientDictionary: DictionaryEnum.NonPatientRiskMgmt,
      },
    },
    {
      DisplayName: 'Patient Relations Entry',
      FunctionCode: MidasFunctions.PRE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        NonPatientDictionary: DictionaryEnum.NonPatientPatRelations,
      },
    },
    {
      DisplayName: 'Patient Relations Inquiry',
      FunctionCode: MidasFunctions.PRI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        ReadOnly: true,
        NonPatientDictionary: DictionaryEnum.NonPatientPatRelations,
      },
    },
    {
      DisplayName: 'Claims Management Entry',
      FunctionCode: MidasFunctions.CME,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        EventLabel: 'Claim number',
        NonPatientDictionary: DictionaryEnum.NonPatientClaimsMgmt,
      },
    },
    {
      DisplayName: 'Claims Management Inquiry',
      FunctionCode: MidasFunctions.CMI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        ReadOnly: true,
        EventLabel: 'Claim number',
        NonPatientDictionary: DictionaryEnum.NonPatientClaimsMgmt,
      },
    },
    {
      // Employee Health opens the shared Employee Lookup modal (r2). The user searches for an
      // employee; because EH is one-record-per-employee there is no Select-Case step, so Confirm
      // navigates straight to the form with the resolved EmployeeOID.
      DisplayName: 'Employee Health Entry',
      FunctionCode: MidasFunctions.EMHE,
      ClickAction: 'openEmployeeLookup',
    },
    {
      DisplayName: 'Employee Health Inquiry',
      FunctionCode: MidasFunctions.EMHI,
      ClickAction: 'openEmployeeLookup',
      LookupOptions: {
        ReadOnly: true,
      },
    },
    {
      // Workers Compensation opens the dedicated Employee Lookup modal (r2). The user searches for
      // an employee, optionally picks/adds a case, then the modal navigates to the WC form.
      DisplayName: 'Workers Compensation Entry',
      FunctionCode: MidasFunctions.WKCPE,
      ClickAction: 'openEmployeeLookup',
    },
    {
      DisplayName: 'Workers Compensation Inquiry',
      FunctionCode: MidasFunctions.WKCPI,
      ClickAction: 'openEmployeeLookup',
      LookupOptions: {
        ReadOnly: true,
      },
    },
    {
      DisplayName: 'Infection Control Entry',
      FunctionCode: MidasFunctions.IE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'Infection Control Inquiry',
      FunctionCode: MidasFunctions.II,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        ReadOnly: true,
        HideEventNumberField: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'Quality Management Entry',
      FunctionCode: MidasFunctions.QAE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        EventLabel: 'QM number',
      },
    },
    {
      DisplayName: 'Quality Management Inquiry',
      FunctionCode: MidasFunctions.QAI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        ReadOnly: true,
        FormLevel: 'Encounter',
        EventLabel: 'QM number',
      },
    },
    // Obstetrics — both codes registered in functionList (Favorites reads functionList, not CMFunctionsTree).
    // Only ONE surfaces as a mega-menu item (D-7); edit-vs-inquiry resolves at launch via permission/getViewFromEdit.
    {
      DisplayName: 'Obstetrics Entry',
      FunctionCode: MidasFunctions.OBE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
      },
    },
    {
      DisplayName: 'Obstetrics Inquiry',
      FunctionCode: MidasFunctions.OBI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        ReadOnly: true,
        FormLevel: 'Encounter',
      },
    },
    {
      DisplayName: 'Drug Therapy Entry',
      FunctionCode: MidasFunctions.DTE,
      ClickAction: 'openPatientLookup',
      // One record per encounter (legacy DrugTherapyGet(EncOID, EpOID); component fetches by encounter).
      // No RequireEpisode — matching sibling QAE. RequireEpisode would force the episode-select branch
      // (patientlookup.component.ts:2421) which dead-ends on "No entries found" since there is no episode list.
      LookupOptions: {
        FormLevel: 'Encounter',
      },
    },
    {
      DisplayName: 'Drug Therapy Inquiry',
      FunctionCode: MidasFunctions.DTI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        ReadOnly: true,
        FormLevel: 'Encounter',
      },
    },
    // Surgery — both codes in functionList (Favorites reads functionList, not CMFunctionsTree). Although
    // Surgery is FeatureLevel.Episode, FormLevel here is 'Encounter' (the LookupOptions type has no
    // 'Episode' member) and RequireEpisode is intentionally omitted — matching the Episode-level Drug
    // Therapy sibling, whose comment records that RequireEpisode dead-ends on "No entries found" when
    // there is no episode-list endpoint. The episode OID is resolved through the lookup chain and carried
    // on the route's :EpisodeOID segment. Inquiry carries ReadOnly: true so an SI-only user's click forces
    // the read-only route (mirrors Obstetrics OBE/OBI). See engg-task 7.5 launch-path verification.
    {
      DisplayName: 'Surgery Entry',
      FunctionCode: MidasFunctions.SE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
      },
    },
    {
      DisplayName: 'Surgery Inquiry',
      FunctionCode: MidasFunctions.SI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        ReadOnly: true,
        FormLevel: 'Encounter',
      },
    },
    {
      DisplayName: 'Quality Review Entry',
      FunctionCode: MidasFunctions.QAR,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        SearchByQMNumber: true,
        RequireEpisode: true,
        EventLabel: 'QM number',
      },
    },
    {
      DisplayName: 'Quality Review Inquiry',
      FunctionCode: MidasFunctions.QARI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        ReadOnly: true,
        SearchByQMNumber: true,
        EventLabel: 'QM number',
      },
    },
    {
      DisplayName: 'Medical Records Entry',
      FunctionCode: MidasFunctions.MRE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        ShowFacilitySearch: true,
        HideEventNumberField: false,
      },
    },
    {
      DisplayName: 'Medical Records Inquiry',
      FunctionCode: MidasFunctions.MRI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        ReadOnly: true,
        FormLevel: 'Encounter',
        ShowFacilitySearch: true,
        HideEventNumberField: false,
      },
    },
    {
      DisplayName: 'Neonatal Entry',
      FunctionCode: MidasFunctions.NNE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
      },
    },
    {
      DisplayName: 'Neonatal Inquiry',
      FunctionCode: MidasFunctions.NNI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ReadOnly: true,
      },
    },
    {
      DisplayName: 'Blood Bank Entry',
      FunctionCode: MidasFunctions.BE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'Blood Bank Inquiry',
      FunctionCode: MidasFunctions.BI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        ReadOnly: true,
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
      },
    },
    // Critical Care — BOTH codes registered even though the mega menu carries only CE (D-15). The
    // Favorites rail, LookupTitle and getViewFromEdit's secured-episode read-only launch all resolve
    // through THIS list, not the menu tree: getFavoriteListDataForItem uses firstOrDefault and returns
    // null otherwise, and getUserFavoriteObject then silently drops the favourite while the mega menu
    // keeps working (CF-023). CI's LookupOptions.ReadOnly is the unconditional signal that survives every
    // patientlookup branch and forces the read-only route.
    // AB#1739323: Critical Care carries no SpecialIDPrompt in the legacy function definition, so legacy
    // hides the spec-number field outright (PatientLookup.vb:2353-2361) and Standard mode shows Facility
    // unconditionally (PatientLookup.vb:2990-2992). The modal defaults both the other way, so both flags
    // are required to match legacy. Same pair Blood Bank needed (AB#1728745, line ~1524).
    {
      DisplayName: 'Critical Care Entry',
      FunctionCode: MidasFunctions.CE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'Critical Care Inquiry',
      FunctionCode: MidasFunctions.CI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        ReadOnly: true,
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'Concurrent Review Entry',
      FunctionCode: MidasFunctions.URE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'Concurrent Review Inquiry',
      FunctionCode: MidasFunctions.URI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
        ReadOnly: true,
      },
    },
    {
      DisplayName: 'Certification Entry',
      FunctionCode: MidasFunctions.URC,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'Certification Inquiry',
      FunctionCode: MidasFunctions.URCI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ReadOnly: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'Avoidable/Denied Days Entry',
      FunctionCode: MidasFunctions.URAD,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'Avoidable/Denied Days Inquiry',
      FunctionCode: MidasFunctions.URADI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ReadOnly: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'Discharge Planning Entry',
      FunctionCode: MidasFunctions.URDP,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'Discharge Planning Inquiry',
      FunctionCode: MidasFunctions.URDPI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ReadOnly: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'Support Services Entry',
      FunctionCode: MidasFunctions.URSE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'Support Services Inquiry',
      FunctionCode: MidasFunctions.URSI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ReadOnly: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'Focus Entry - Encounter Level',
      FunctionCode: MidasFunctions.FEE,
      ClickAction: 'openFocusStudy',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
        HideOptionOnlyFieldsWithData: true,
      },
    },
    {
      DisplayName: 'Focus Entry - Patient Level',
      FunctionCode: MidasFunctions.FPE,
      ClickAction: 'openFocusStudy',
      LookupOptions: {
        FormLevel: 'Patient',
        HideOptionOnlyFieldsWithData: true,
      },
    },
    {
      DisplayName: 'Focus Inquiry - Patient',
      FunctionCode: MidasFunctions.FCI,
      ClickAction: 'openFocusStudy',
      LookupOptions: {
        HideEventNumberField: true,
        ShowFacilitySearch: true,
        HideOptionOnlyFieldsWithData: true,
        ReadOnly: true,
      },
    },
    {
      DisplayName: 'Focus Entry - Process',
      FunctionCode: MidasFunctions.FPRE,
      ClickAction: 'openFocusStudy',
    },
    {
      DisplayName: 'Focus Inquiry - Process',
      FunctionCode: MidasFunctions.FPRI,
      ClickAction: 'openFocusStudy',
      LookupOptions: {
        ReadOnly: true,
      },
    },
    {
      FunctionCode: MidasFunctions.ANGFE,
      DisplayName: 'Focus Study',
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      FunctionCode: MidasFunctions.ANGFI,
      DisplayName: 'Focus Study',
      ClickAction: 'openDefaultRouteFunction',
      LookupOptions: {
        ReadOnly: true,
      },
    },
    {
      FunctionCode: MidasFunctions.CMDL,
      DisplayName: 'Document List',
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      FunctionCode: MidasFunctions.CDBM,
      DisplayName: 'Comparative Database Dictionary',
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      FunctionCode: MidasFunctions.GRPT,
      DisplayName: 'Reports',
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      FunctionCode: MidasFunctions.RSPRE,
      DisplayName: 'Reports',
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      FunctionCode: MidasFunctions.SR,
      DisplayName: 'Standard Reports',
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      FunctionCode: MidasFunctions.GIND,
      DisplayName: 'Indicators',
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      FunctionCode: MidasFunctions.RIND,
      DisplayName: 'Indicator Profile',
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      FunctionCode: MidasFunctions.MIND,
      DisplayName: 'Manual Entry',
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      DisplayName: 'Focus Definition',
      FunctionCode: MidasFunctions.FD,
      // Opens the Focus Study Definition listing page in a pill instead of the lookup modal.
      // `LookupOptions.ReadOnly` is deliberately dropped with the modal: it made the lookup filter
      // by *inquiry* permissions while sending the user into the *editable* route.
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      // Focus Definition **Import** — a permission node only, deliberately with no `DisplayName`/
      // `ClickAction`: it gates the listing's Import action, it is not a screen of its own and it is not
      // (any longer) Focus Definition's read-only twin. Also excluded in `MenuService`'s mega-menu list.
      FunctionCode: MidasFunctions.FDI,
    },
    {
      DisplayName: 'User Fields Definition',
      FunctionCode: MidasFunctions.ESD,
      // Opens the User Fields Definition listing page in a pill instead of the selector modal
      // (same move as Focus Definition above). The Favorites rail has an explicit case for it.
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      // Combined Remote Data Entry Definition listing. Visibility comes from the grouped `RDED`
      // (authentication.service `groupAuthFunctions`), so no `AlternateFunctionCodes`.
      FunctionCode: MidasFunctions.RDED,
      DisplayName: 'Remote Data Entry Definition',
      ClickAction: 'openDefaultRouteFunction'
    },
    {
      // Per-type entries stay for existing favorites; the sidebar's `openRdeDefinition` opens the combined listing.
      FunctionCode: MidasFunctions.RDEDR,
      DisplayName: 'RDE Definition - Risk',
      ClickAction: 'openRdeDefinition',
      LookupOptions: {
        ReadOnly: true,
      },
    },
    {
      FunctionCode: MidasFunctions.RDEDP,
      DisplayName: 'RDE Definition - Patient Relations',
      ClickAction: 'openRdeDefinition',
      LookupOptions: {
        ReadOnly: true,
      },
    },
    {
      FunctionCode: MidasFunctions.RDEEHE,
      DisplayName: 'RDE Definition - Employee Health',
      ClickAction: 'openRdeDefinition',
      LookupOptions: {
        ReadOnly: true,
      },
    },
    {
      // Remote Data Entry Parameters page (replaces the retired RDE parameter modal). System level, so it
      // opens on its DefaultRoute; the Favorites rail has an explicit `openDefaultRouteFunction` case.
      FunctionCode: MidasFunctions.RDEP,
      DisplayName: 'Remote Data Entry Parameters',
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      // Medical Records Definition (engg-task 11.12): opens the listing pill, as Focus Definition does.
      // Legacy menu text verbatim (`GUIMENU.gof`), not the window caption "Medical Records Quality Definition".
      DisplayName: 'Medical Records Definition',
      FunctionCode: MidasFunctions.MRS,
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      DisplayName: 'Review Criteria Assignment',
      FunctionCode: MidasFunctions.CSA,
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      // Read-only counterpart of CSA (see CMFunctionsTree.ReviewCriteriaAssignment.IDView) - not
      // a separate menu entry, just needed here so isFunctionSupported(CS) returns true when
      // Navigation retries "Open as Read-Only" into this code.
      DisplayName: 'Review Criteria Assignment',
      FunctionCode: MidasFunctions.CS,
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      DisplayName: 'System Rule Function Definition',
      FunctionCode: MidasFunctions.SRF,
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      DisplayName: 'Assign Concurrent Reviews',
      FunctionCode: MidasFunctions.URS,
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      DisplayName: 'Concurrent Review Staff Assignment',
      FunctionCode: MidasFunctions.URSD,
      ClickAction: 'openDefaultRouteFunction',
      // Keep menu item visible if user has access to ANY of the 5 sub-modules (tabs).
      // Only hidden when access to all five is absent.
      accessFunctionCodes: [
        MidasFunctions.URS,
        MidasFunctions.URP,
        MidasFunctions.URSR,
        MidasFunctions.URPR,
      ],
    },
    {
      DisplayName: 'Comments Template Definition',
      FunctionCode: MidasFunctions.URET,
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      DisplayName: 'QM Review Templates',
      FunctionCode: MidasFunctions.QART,
      ClickAction: 'routerLink',
      ActionArgs: ['/case-management-settings/qm-review-templates'],
    },
    {
      DisplayName: 'Blood Review Templates',
      FunctionCode: MidasFunctions.BBRT,
      ClickAction: 'routerLink',
      ActionArgs: ['/case-management-settings/blood-review-templates'],
    },
    {
      DisplayName: 'Data Scans',
      FunctionCode: MidasFunctions.URCES,
      ClickAction: 'openDefaultRouteFunction',
      // Keep menu item visible if user has access to EITHER sub-scan (tab). DataScanComponent
      // already hides the specific tab whose own code (URCES/URMDS) is unchecked - only hide this
      // menu entry once access to both is absent.
      accessFunctionCodes: [MidasFunctions.URCES, MidasFunctions.URMDS],
    },
    {
      DisplayName: 'Reassign Pending Concurrent Reviews',
      FunctionCode: MidasFunctions.URP,
      ClickAction: 'openDefaultRouteFunction',
      inDevelopmentStatus: EnvironmentType.Development,
    },
    {
      DisplayName: 'Process Reassigned Concurrent Reviews',
      FunctionCode: MidasFunctions.URSR,
      ClickAction: 'openDefaultRouteFunction',
      inDevelopmentStatus: EnvironmentType.Development,
    },
    {
      DisplayName: 'Reschedule Concurrent Reviews',
      FunctionCode: MidasFunctions.URPR,
      ClickAction: 'openDefaultRouteFunction',
      inDevelopmentStatus: EnvironmentType.Development,
    },
    {
      DisplayName: 'Dashboard Management',
      FunctionCode: MidasFunctions.DBM,
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      DisplayName: 'Case Management Settings',
      FunctionCode: MidasFunctions.URCES,
      ClickAction: 'openDefaultRouteFunction',
      // AlternateFunctionCodes: [MidasFunctions.URET, MidasFunctions.URMDS, MidasFunctions.CSA, MidasFunctions.SRF, MidasFunctions.URSD],
      // inDevelopmentStatus: EnvironmentType.Development
    },
    {
      DisplayName: 'Scheduled Report Maintenance',
      FunctionCode: MidasFunctions.RSMAI,
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      // CF-023 — without this functionList entry the Favorites rail silently drops the favorite:
      // the rail's dispatcher looks the ClickAction up here, not in the mega menu.
      DisplayName: 'Group Definition',
      FunctionCode: MidasFunctions.RTGD,
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      // CF-023 — same reason as RTGD above: the Favorites rail's dispatcher resolves a favorite's
      // ClickAction from THIS list, and its `switch` has no `default:` arm, so a missing entry means the
      // favorite is silently dropped rather than failing loudly.
      DisplayName: 'User Report Definition',
      FunctionCode: MidasFunctions.RPD,
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      DisplayName: 'Indicator Definition',
      FunctionCode: MidasFunctions.STDF,
      ClickAction: 'openDefaultRouteFunction',
    },
    // Worklist / Rule Definition (14.4, STDW): required so `isFunctionSupported(STDW)` passes, the mega-menu leaf
    // resolves its DisplayName, and the Favorites rail dispatches `openDefaultRouteFunction` (CF-023).
    {
      DisplayName: 'Worklist / Rule Definition',
      FunctionCode: MidasFunctions.STDW,
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      DisplayName: 'Navigator',
      FunctionCode: MidasFunctions.DVN,
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      DisplayName: 'SmartReport',
      FunctionCode: MidasFunctions.DVR,
      ClickAction: 'openSmartReport',
    },
    {
      DisplayName: 'Microbiology Entry',
      FunctionCode: MidasFunctions.MICE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'Microbiology Inquiry',
      FunctionCode: MidasFunctions.MICI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        ReadOnly: true,
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
      },
    },
    {
      DisplayName: 'File Structure Explorer',
      FunctionCode: MidasFunctions.FSE,
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      // CF-023 — 17.13. Required even though `sidebar.component.ts`'s `clickEventHandler` now has a
      // `default:` arm that delegates to `MenuService`: `getFavoriteListDataForItem` resolves the favorite
      // from THIS list first and returns null when the code is absent, so the favorite is dropped before
      // any dispatcher runs.
      //
      // ENTRY ONLY — no Inquiry entry, because there is no `RPTRKI` code in `Permissions.cs`. Adding one
      // would route users into the "Available in desktop application only" path.
      //
      DisplayName: 'Report & Document Definition',
      FunctionCode: MidasFunctions.RPTRK,
      ClickAction: 'openDefaultRouteFunction',
    },
    // ONE entry. Required for three separate things, each failing SILENTLY without it:
    //   * isFunctionSupported('STTL') (via cmFunctions.isInList) must be true or routeToPage refuses
    //     to navigate
    //   * getFavoriteListDataForItem returns null via firstOrDefault, and the Favorite is DROPPED
    //   * the mega-menu leaf below resolves its DisplayName from here
    // 'openDefaultRouteFunction' has an explicit case in sidebar.component.ts clickEventHandler, so a
    // Favorite launches instead of falling through to the default arm's "... is not a valid
    // function." toast (CF-023).
    // No AlternateFunctionCodes and no second entry: STTL is the screen's only code, so there is no
    // Entry/Inquiry pair to register.
    {
      DisplayName: 'Modify Patient Tracking List',
      FunctionCode: MidasFunctions.STTL,
      ClickAction: 'openDefaultRouteFunction',
    },
    // Indicator Profile Definition (DINP). Entry only — there is no Inquiry code. `openDefaultRouteFunction`,
    // like DVN/FSE: it has its own case in sidebar.component.ts clickEventHandler, so the Favorites rail
    // launches it rather than falling through (CF-023). This row is also what makes Favorites list it at all.
    {
      DisplayName: 'Indicator Profile Definition',
      FunctionCode: MidasFunctions.DINP,
      ClickAction: 'openDefaultRouteFunction',
    },
    // This row is what makes AuthenticationService.isFunctionSupported('DE') true (via
    // cmFunctions.isInList), which routeToPage requires before it will navigate. It also gives the
    // Favorites rail a real ClickAction: openDefaultRouteFunction already has an explicit case in
    // sidebar.component.ts clickEventHandler, so the launcher cannot silently fall through to the
    // default arm and toast "... is not a valid function."
    {
      DisplayName: 'Dictionary Maintenance',
      FunctionCode: MidasFunctions.DE,
      ClickAction: 'openDefaultRouteFunction',
    },
    // Files and Interfaces — the five tabs, five rows. Every one is needed:
    //  * isFunctionSupported(<code>) (via cmFunctions.isInList) must be true or routeToPage refuses
    //    to navigate and toasts "Available in desktop application only" — and after
    //    openDefaultRouteFunction substitutes an alternate, the code being navigated with is the
    //    *alternate*, so the alternate needs its own row too, not just the primary.
    //  * openDefaultRouteFunction has an explicit case in sidebar.component.ts clickEventHandler, so
    //    a Favorite on any of the five launches instead of falling through to the default arm.
    // The AlternateFunctionCodes on the FLOAD row are what make the mega-menu entry survive for a
    // user who has, say, only OUTB; each tab is then gated on its own code inside the component.
    // No `inDevelopmentStatus` on any of the five: all five tabs are implemented as of 18.34, and an
    // absent flag means Production (getFunctionStatus — `!inDevelopmentStatus` defaults to
    // EnvironmentType.Production). The flags were removed here, not left for a follow-up, so the
    // entry ships visible.
    {
      DisplayName: 'Files and Interfaces',
      FunctionCode: MidasFunctions.FLOAD,
      ClickAction: 'openDefaultRouteFunction',
      AlternateFunctionCodes: [MidasFunctions.LOAD, MidasFunctions.FM, MidasFunctions.IFDM, MidasFunctions.OUTB],
    },
    {
      DisplayName: 'Patient Data Load',
      FunctionCode: MidasFunctions.LOAD,
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      DisplayName: 'File Manager',
      FunctionCode: MidasFunctions.FM,
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      DisplayName: 'Interface Mapping',
      FunctionCode: MidasFunctions.IFDM,
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      DisplayName: 'Outbound Interface Export',
      FunctionCode: MidasFunctions.OUTB,
      ClickAction: 'openDefaultRouteFunction',
    },
    // System Security — three tabs, three rows, for the same three reasons as Files and Interfaces:
    // isFunctionSupported(<code>) must be true or routeToPage refuses to navigate; after
    // openDefaultRouteFunction substitutes an alternate the code navigated with is the *alternate*, so
    // the alternate needs its own row; and openDefaultRouteFunction has an explicit case in
    // sidebar.component.ts clickEventHandler, so a Favorite on any of the three launches instead of
    // falling through to the default arm's "... is not a valid function." toast.
    // The AlternateFunctionCodes on the SD row keep the mega-menu entry visible for a user who has only
    // SCM or only CS; each tab is then gated on its own code inside the component.
    // No `inDevelopmentStatus`: all three tabs are implemented, and an absent flag defaults to
    // EnvironmentType.Production (getFunctionStatus), so the entry ships visible.
    {
      DisplayName: 'System Security',
      FunctionCode: MidasFunctions.SD,
      ClickAction: 'openDefaultRouteFunction',
      AlternateFunctionCodes: [MidasFunctions.SCM, MidasFunctions.CS],
    },
    {
      DisplayName: 'Secure Comment Maintenance',
      FunctionCode: MidasFunctions.SCM,
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      DisplayName: 'Confidentiality Statement Definition',
      FunctionCode: MidasFunctions.CS,
      ClickAction: 'openDefaultRouteFunction',
    },
    // Message Queue (engg-task 18.38) — one entry, no alternates: a single function code with no
    // inquiry sibling. `openDefaultRouteFunction` is the non-patient-lookup verb every other System
    // Management entry above uses, and it already has an explicit case in
    // sidebar.component.ts clickEventHandler's switch, so a Favorite launches instead of falling
    // through to the default arm's "... is not a valid function." toast (CF-023).
    {
      DisplayName: 'Message Queue',
      FunctionCode: MidasFunctions.ERR,
      ClickAction: 'openDefaultRouteFunction',
    },
    // Patient / Encounter Data — four rows now: CFAC (Change Encounter Facility, 18.28), MVENC (Move
    // Encounter, 18.27), MG (Merge, 18.26a/b) and PTDEL (Record
    // Delete, task 18.25). Each implemented tab needs its own row, for the same three reasons the System
    // Security rows above document: `isFunctionSupported(<code>)` must be true or `routeToPage` refuses
    // to navigate; `openDefaultRouteFunction` has an explicit case in `sidebar.component.ts`'s
    // `clickEventHandler`, so a **Favorite** on that tab launches it instead of falling through to the
    // default arm's "... is not a valid function." toast; and the mega-menu leaf below resolves its
    // DisplayName from this list.
    //
    // Every row's `AlternateFunctionCodes` lists the *other* three codes, so a user holding only one of
    // them still reaches the shell. No tab is reserved any more — all five are implemented, and Merge
    // Encounter (MGENC) shares MG rather than carrying a row of its own.
    //
    // No `inDevelopmentStatus` on any of them: all are implemented, and an absent flag defaults to
    // EnvironmentType.Production (getFunctionStatus), so the entries ship visible.
    {
      DisplayName: 'Patient Encounter Management',
      FunctionCode: MidasFunctions.MVENC,
      AlternateFunctionCodes: [MidasFunctions.CFAC, MidasFunctions.MG, MidasFunctions.PTDEL, MidasFunctions.SDUP],
      ClickAction: 'openDefaultRouteFunction',
    },
    // Change Encounter Facility (18.28) — its own row, for the same three reasons the row above documents:
    // `isFunctionSupported(CFAC)` must be true or `routeToPage` refuses to navigate; the
    // `openDefaultRouteFunction` case in `sidebar.component.ts`'s `clickEventHandler` is what makes a
    // **Favorite** on this tab launch the shell instead of falling through to the default arm's "... is not
    // a valid function." toast; and the mega-menu leaf resolves its DisplayName from here.
    {
      DisplayName: 'Patient Encounter Management',
      FunctionCode: MidasFunctions.CFAC,
      AlternateFunctionCodes: [MidasFunctions.MVENC, MidasFunctions.MG, MidasFunctions.PTDEL, MidasFunctions.SDUP],
      ClickAction: 'openDefaultRouteFunction',
    },
    // Merge — its own row, for the same three reasons the row above documents:
    // `isFunctionSupported(MG)` must be true or `routeToPage` refuses to navigate; the
    // `openDefaultRouteFunction` case in `sidebar.component.ts`'s `clickEventHandler` is what makes a
    // **Favorite** on Merge Patient launch the shell instead of falling through to the default arm's
    // "... is not a valid function." toast; and the mega-menu leaf resolves its DisplayName from here.
    {
      DisplayName: 'Merge',
      FunctionCode: MidasFunctions.MG,
      AlternateFunctionCodes: [MidasFunctions.CFAC, MidasFunctions.MVENC, MidasFunctions.PTDEL, MidasFunctions.SDUP],
      ClickAction: 'openDefaultRouteFunction',
    },
    {
      DisplayName: 'Record Delete',
      FunctionCode: MidasFunctions.PTDEL,
      ClickAction: 'openDefaultRouteFunction',
      AlternateFunctionCodes: [MidasFunctions.CFAC, MidasFunctions.MVENC, MidasFunctions.MG, MidasFunctions.SDUP],
    },
    // Suspected Duplicate (18.29) — its own row, for the same three reasons the rows above document:
    // `isFunctionSupported(SDUP)` must be true or `routeToPage` refuses to navigate; the
    // `openDefaultRouteFunction` case in `sidebar.component.ts`'s `clickEventHandler` is what makes a
    // **Favorite** on this tab launch the shell instead of falling through to the default arm's
    // "... is not a valid function." toast (CF-023); and the mega-menu leaf resolves its DisplayName
    // from here.
    //
    // ⚠ `DisplayName` must match the tab's own caption, 'Suspected Duplicate'
    // (`PATIENT_DATA_MANAGEMENT_TABS`), AND the Cache `FunctionList` caption for SDUP — a mismatch
    // between this list and Cache's own is CF-037, which surfaces as a Favorite whose label differs from
    // the tab it opens. Cache's caption for SDUP is not verifiable from this repo; if it disagrees, the
    // override belongs in `DictionaryService.updateFavoriteList()` rather than here.
    {
      DisplayName: 'Suspected Duplicate',
      FunctionCode: MidasFunctions.SDUP,
      ClickAction: 'openDefaultRouteFunction',
      AlternateFunctionCodes: [
        MidasFunctions.CFAC,
        MidasFunctions.MVENC,
        MidasFunctions.MG,
        MidasFunctions.PTDEL,
      ],
    },
    // Monitor Processor Status — MPS is Processor Status Monitor's code. This row is required for the
    // same three reasons documented above: `isFunctionSupported(MPS)` must be true or `routeToPage`
    // refuses to navigate; `openDefaultRouteFunction` has an explicit case in `sidebar.component.ts`'s
    // `clickEventHandler`; and the mega-menu entry under System Management Utilities resolves its
    // DisplayName from this list. Note: MPS is Processor Status Monitor's code (18.36), and this screen
    // (Interface Status, 18.32) is launched from it.
    {
      DisplayName: 'Monitor Processor Status',
      FunctionCode: MidasFunctions.MPS,
      ClickAction: 'openDefaultRouteFunction',
    },
    // Display Jobs — one row, one code, for the same three reasons the System Security rows above
    // document: `isFunctionSupported(DJB)` must be true or `routeToPage` refuses to navigate;
    // `openDefaultRouteFunction` has an explicit case in `sidebar.component.ts`'s `clickEventHandler`, so
    // a Favorite on this form launches it instead of falling through to the default arm's
    // "... is not a valid function." toast; and the mega-menu leaf below resolves its DisplayName here.
    //
    // No `AlternateFunctionCodes`: DJB is the only code this screen has — its two tabs are two views of
    // the same permission, not two functions.
    //
    // No `inDevelopmentStatus`: both tabs are implemented, and an absent flag defaults to
    // EnvironmentType.Production (getFunctionStatus), so the entry ships visible.
    {
      DisplayName: 'Display Jobs',
      FunctionCode: MidasFunctions.DJB,
      ClickAction: 'openDefaultRouteFunction',
    },
    // NHSN Recomputation — one row, one code, for the same three reasons as Display Jobs above:
    // `isFunctionSupported(NHSN)` must be true or `routeToPage` refuses to navigate;
    // `openDefaultRouteFunction` has an explicit case in `sidebar.component.ts`'s `clickEventHandler`, so
    // a Favorite on this form launches it (CF-023); and the mega-menu leaf resolves its DisplayName here.
    {
      DisplayName: 'NHSN Recomputation',
      FunctionCode: MidasFunctions.NHSN,
      ClickAction: 'openDefaultRouteFunction',
    },
    // Rule & Indicator Processing (14.5) — two rows, one per code, for the same three reasons the System
    // Security rows document: `isFunctionSupported(<code>)` must be true for whichever code the launch
    // carries (FeatureAccessGuard and `routeToPage` both check it); after `openDefaultRouteFunction`
    // substitutes the alternate for an STPW-only user the code navigated with is STPW, so STPW needs its own
    // row; and the Favorites rail resolves a saved STP or STPW favourite through `getFavoriteListDataForItem`
    // (CF-023 — `openDefaultRouteFunction` has an explicit case in `sidebar.component.ts clickEventHandler`).
    // Each row's alternate keeps the mega-menu leaf visible to a user holding only the other code. Both
    // carry the merged page label; the Cache FunctionList captions differ and are overridden in
    // `DictionaryService.updateFavoriteList()` (CF-037).
    {
      DisplayName: 'Rule & Indicator Processing',
      FunctionCode: MidasFunctions.STP,
      ClickAction: 'openDefaultRouteFunction',
      AlternateFunctionCodes: [MidasFunctions.STPW],
    },
    {
      DisplayName: 'Rule & Indicator Processing',
      FunctionCode: MidasFunctions.STPW,
      ClickAction: 'openDefaultRouteFunction',
      AlternateFunctionCodes: [MidasFunctions.STP],
    },
    {
      DisplayName: 'Message Board',
      FunctionCode: MidasFunctions.MBALL,
      ClickAction: 'openDefaultRouteFunction',
      AlternateFunctionCodes: [MidasFunctions.MBME],
    },
    {
      DisplayName: 'Message Board - My Entries',
      FunctionCode: MidasFunctions.MBME,
      ClickAction: 'openDefaultRouteFunction',
    },
    // Monitor Processor Status (MPS). Read-only system-health dashboard. The row is required for the
    // same three reasons the System Security / Patient Data rows above document: `isFunctionSupported(MPS)`
    // must be true or `routeToPage` refuses to navigate; `openDefaultRouteFunction` has an explicit case
    // in `sidebar.component.ts`'s `clickEventHandler`, so a Favorite on this form launches it instead of
    // falling through to the default arm's "... is not a valid function." toast (CF-023); and the
    // mega-menu leaf below resolves its DisplayName from this list. Single function code, so no
    // `AlternateFunctionCodes`. No `inDevelopmentStatus`: the screen is implemented, so it ships visible.
    {
      DisplayName: 'Monitor Processor Status',
      FunctionCode: MidasFunctions.MPS,
      ClickAction: 'openDefaultRouteFunction',
    },
    // Role Maintenance — single code, single screen. `openDefaultRouteFunction` navigates to
    // `/role-maintenance/` via `CMFunctionsTree.RoleMaintenance.DefaultRoute`.
    {
      DisplayName: 'Role Maintenance',
      FunctionCode: MidasFunctions.ROLEMT,
      ClickAction: 'openDefaultRouteFunction',
    },
    // User Definition (DP). Required for the same three reasons the rows above document:
    // `isFunctionSupported(DP)` must be true or `routeToPage` refuses to navigate; `getFavoriteListDataForItem`
    // reads THIS list, so without the row the Favorites rail silently drops the item while the mega menu
    // keeps working (CF-023); and the mega-menu leaf below resolves its DisplayName from here.
    //
    // No `AlternateFunctionCodes`: DP is the only code this screen has. Its Inquiry counterpart does not
    // exist in MidasFunctions — see the CMFunctionsTree.UserDefinition comment.
    //
    // No `inDevelopmentStatus`: an absent flag defaults to EnvironmentType.Production, so the entry ships
    // visible.
    {
      DisplayName: 'User Definition',
      FunctionCode: MidasFunctions.DP,
      ClickAction: 'openDefaultRouteFunction',
    },
    // Role Definition (ROLEDF). Shares the same justification as User Definition above:
    // `isFunctionSupported(ROLEDF)` must be true or navigation fails; Favorites requires this entry to
    // render items (CF-023); mega-menu leaf resolves DisplayName from here.
    //
    // No Inquiry counterpart — like DP, ROLEDF is the only code (see CMFunctionsTree.RoleDefinition).
    // Implemented as a context-aware extension of UserDefinitionComponent.
    {
      DisplayName: 'Role Definition',
      FunctionCode: MidasFunctions.ROLEDF,
      ClickAction: 'openDefaultRouteFunction',
    }
  ];

  /** Care Management Functions class constructor */
  constructor() {
    this.editFunctions = new Array<MidasFunctions>();
    this.editFromView = new Map<MidasFunctions, string>();
    this.viewFunctions = new Array<MidasFunctions>();
    this.viewFromEdit = new Map<MidasFunctions, MidasFunctions>();

    this.traverseModuleFunctions();
  }

  /** traverseObject - Recursive Method to travel JSON Function Object Tree and build support arrays and objects
   * @param cmFunction - JSON Object - The complete list of functions as defined in getCMFunctionsObject, then scoped down to child objects through recursion
   */
  private traverseModuleFunctions(): void {
    // eslint-disable-next-line guard-for-in
    for (let prop in CMFunctionsTree) {
      let moduleFunction: CMModuleFunction = CMFunctionsTree[prop];

      if (moduleFunction?.IDEdit) {
        this.editFunctions.push(moduleFunction.IDEdit);
        if (moduleFunction.IDView) {
          this.viewFromEdit.set(moduleFunction.IDEdit, moduleFunction.IDView);
        }
        this.dbValues.set(moduleFunction.IDEdit, moduleFunction);
      }

      if (moduleFunction?.IDView) {
        this.viewFunctions.push(moduleFunction.IDView);
        this.dbValues.set(moduleFunction.IDView, moduleFunction);
        if (moduleFunction.IDEdit) {
          if (
            this.editFromView.has(moduleFunction.IDView) &&
            this.editFromView.get(moduleFunction.IDView) !== moduleFunction.IDEdit
          ) {
            this.editFromView.set(
              moduleFunction.IDView,
              this.editFromView.get(moduleFunction.IDView) + ',' + moduleFunction.IDEdit
            );
          } else {
            this.editFromView.set(moduleFunction.IDView, moduleFunction.IDEdit);
          }
        }
      }
    }
  }

  /**
   * getViewFunctions will return array of all view functions.
   * @return An array of view FunctionCodes
   */
  public getViewFunctions(): MidasFunctions[] {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.viewFunctions;
  }

  /**
   * getViewFromEdit will reference viewFromEdit JSON object to return value of view function code based on provided edit function code.
   * @param functionCode - string - The edit function code to reference for a view code.
   * @return A string representing the view code that corresponds with the provided edit code
   */
  public getViewFromEdit(functionCode: MidasFunctions): MidasFunctions {
    // Using empty string as alternative so we don't have to hunt and change code where we rely on empty string and not null
    return this.viewFromEdit.get(functionCode) || ('' as MidasFunctions);
  }

  /**
   * getEditFromView will reference editFromView JSON object to return value of edit function code based on provided view function code.
   * @param functionCode - string - The view function code to reference for an edit code.
   * @return A string representing the edit code that corresponds with the provided view code
   */
  public getEditFromView(functionCode: MidasFunctions): string {
    return this.editFromView.get(functionCode) || '';
  }

  /** getDBValueFromFunctionCode will reference dbValues JSON object to return value of edit function code based on provided view function code.
   * @param functionCode - string - The view function code to reference for an edit code.
   * @param dbKey - string - The database key to pull from the DBValues object
   * @return A string representing the edit code that corresponds with the provided view code
   */
  public getFunctionFromFunctionCode(functionCode: MidasFunctions): CMModuleFunction {
    return this.dbValues.get(functionCode);
  }

  /** Determine whether the specified code is in the list of supported functions
   * @param code is the code to be checked
   * @returns flag indicating whether the code is supported
   */
  public isInList(code: string): boolean {
    return from(this.functionList).any(
      (f) => f.FunctionCode === code || f.AlternateFunctionCodes?.includes(code as MidasFunctions)
    );
  }

  /** Returns which environment the function may be viewed within [where Production < QA < Development] (default = 'Production').
   * @return Environment Type ('Production' | 'QA' | 'Development')
   */
  public getFunctionDevelopmentStatus(functionCode: string): string {
    const cmFunction = this.functionList.find((f) => f.FunctionCode === functionCode);
    let status = 'Production';
    status = !cmFunction?.inDevelopmentStatus ? EnvironmentType.Production : cmFunction.inDevelopmentStatus;
    return status;
  }

  /**
   * getFavoriteListDataForItem - get the entry for the supported
   * @param code is the code to be checked
   * @returns the entry that matches the code or null
   */
  public getFavoriteListDataForItem(code: MidasFunctions): CMFunction {
    return from(this.functionList).firstOrDefault((f) => f.FunctionCode === code);
  }

  /** MegaMenu Navigation Menu for Application Header Function Dropdown
   * @return JSON Array of Navigation Menu with no permissions filters
   */
  public getMegaMenuNavigationMenu(): CMFunction[] {
    let result = [
      {
        FunctionCode: MidasFunctions.REG,
        DisplayName: 'Patient Information',
        icon: 'si-user',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.REG,
          },
          {
            FunctionCode: MidasFunctions.REGI,
          },
          {
            FunctionCode: MidasFunctions.EE,
          },
          {
            FunctionCode: MidasFunctions.EI,
          },
          {
            FunctionCode: MidasFunctions.DC,
          },
          {
            FunctionCode: MidasFunctions.DI,
          },
          {
            FunctionCode: MidasFunctions.PMHE,
          },
          {
            FunctionCode: MidasFunctions.PMHI,
          },
          // Both Member Relations codes, entry first - MenuService keeps the entry item and drops the inquiry one
          // when the user has both, so this pair renders as a single 'Member Relations' link.
          {
            FunctionCode: MidasFunctions.MRELE,
          },
          {
            FunctionCode: MidasFunctions.MRELI,
          },
          {
            FunctionCode: MidasFunctions.ERE,
          },
          {
            FunctionCode: MidasFunctions.ERI,
          },
          {
            FunctionCode: MidasFunctions.OBSVE,
          },
          {
            FunctionCode: MidasFunctions.OBSVI,
          },
          {
            FunctionCode: MidasFunctions.NAV,
          },
        ],
        columnSection: 0,
      },
      {
        FunctionCode: MidasFunctions.QAE,
        DisplayName: 'Quality Management',
        icon: 'si-check-circle-2',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.QAE,
          },
          {
            FunctionCode: MidasFunctions.QAI,
          },
          {
            FunctionCode: MidasFunctions.QAR,
          },
          {
            FunctionCode: MidasFunctions.QARI,
          },
          {
            FunctionCode: MidasFunctions.MRE,
          },
          {
            FunctionCode: MidasFunctions.MRI,
          },
        ],
        columnSection: 1,
      },
      {
        FunctionCode: MidasFunctions.URE,
        DisplayName: 'Hospital Case Management',
        icon: 'si-briefcase',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.URE,
          },
          {
            FunctionCode: MidasFunctions.URI,
          },
          {
            FunctionCode: MidasFunctions.URC,
          },
          {
            FunctionCode: MidasFunctions.URCI,
          },
          {
            FunctionCode: MidasFunctions.URAD,
          },
          {
            FunctionCode: MidasFunctions.URADI,
          },
          {
            FunctionCode: MidasFunctions.URDP,
          },
          {
            FunctionCode: MidasFunctions.URDPI,
          },
          {
            FunctionCode: MidasFunctions.URSE,
          },
          {
            FunctionCode: MidasFunctions.URSI,
          },
        ],
        columnSection: 2,
      },
      {
        FunctionCode: MidasFunctions.RE,
        DisplayName: 'Risk Management',
        icon: 'si-command',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.RE,
          },
          {
            FunctionCode: MidasFunctions.RI,
          },
          {
            FunctionCode: MidasFunctions.PRE,
          },
          {
            FunctionCode: MidasFunctions.PRI,
          },
          {
            FunctionCode: MidasFunctions.CME,
          },
          {
            FunctionCode: MidasFunctions.CMI,
          },
          {
            FunctionCode: MidasFunctions.EMHE,
          },
          {
            FunctionCode: MidasFunctions.EMHI,
          },
          {
            FunctionCode: MidasFunctions.WKCPE,
          },
          {
            FunctionCode: MidasFunctions.WKCPI,
          },
        ],
        columnSection: 3,
      },
      {
        FunctionCode: MidasFunctions.ANGFE,
        DisplayName: 'Focus Study',
        icon: 'si-disc',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.ANGFE,
          },
          {
            FunctionCode: MidasFunctions.ANGFI,
          },
        ],
        columnSection: 4,
      },
      {
        FunctionCode: MidasFunctions.CMDL,
        DisplayName: 'Reporting',
        icon: 'si-file-bar-chart-2',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.CMDL,
          },
          {
            FunctionCode: MidasFunctions.GRPT,
            AlternateFunctionCodes: [MidasFunctions.RSPRE, MidasFunctions.SR],
          },
          {
            FunctionCode: MidasFunctions.GIND,
          },
          {
            FunctionCode: MidasFunctions.FSE,
          },
        ],
        columnSection: 4,
      },
      {
        FunctionCode: MidasFunctions.DVN,
        DisplayName: 'DataVision',
        icon: 'si-disc',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.DVN,
          },
          {
            FunctionCode: MidasFunctions.DVR,
          },
        ],
        columnSection: 4,
      },
      {
        FunctionCode: MidasFunctions.MICE,
        DisplayName: 'Clinical Data Management',
        icon: 'si-activity',
        // Item order follows the approved mega-menu design: Surgery, Infection, Microbiology, Neonatal,
        // Obstetrics, Blood Bank, Drug Therapy, Critical Care. Critical Care is not yet migrated.
        SubMenus: [
          // Surgery. TWO SubMenus (edit SE + inquiry SI), matching every sibling that launches via patient
          // lookup: an SI-only user (who lacks SE) clicks the Surgery Inquiry entry directly, and SI's
          // functionList entry carries LookupOptions.ReadOnly = true, which forces the read-only route
          // (→ surgery.component isInquiryMode). applyFunctionProperty strips the ' Entry'/' Inquiry'
          // suffix so both render as 'Surgery'.
          {
            FunctionCode: MidasFunctions.SE,
          },
          {
            FunctionCode: MidasFunctions.SI,
          },
          {
            FunctionCode: MidasFunctions.IE,
          },
          {
            FunctionCode: MidasFunctions.II,
          },
          {
            FunctionCode: MidasFunctions.MICE,
          },
          {
            FunctionCode: MidasFunctions.MICI,
          },
          // Neonatal: both codes listed (edit NNE + inquiry NNI) so an inquiry-only user still gets the
          // item; applyFunctionProperty strips the ' Entry'/' Inquiry' suffix so both render as 'Neonatal'.
          {
            FunctionCode: MidasFunctions.NNE,
          },
          {
            FunctionCode: MidasFunctions.NNI,
          },
          // Obstetrics. TWO separate SubMenus (edit OBE + inquiry OBI), matching every sibling that launches
          // via patient lookup: Quality Review (QAR/QARI), Discharge (DC/DI) and Avoidable/Denied Days
          // (URAD/URADI) all list both codes. An inquiry-only user (who lacks OBE) clicks the OBI entry
          // directly; OBI's functionList entry carries LookupOptions.ReadOnly = true, which is the
          // unconditional signal that survives every patientlookup branch and forces the read-only OBI route
          // (→ obstetrics.component isInquiryMode). A single OBE + AlternateFunctionCodes entry only kept the
          // item VISIBLE for an OBI-only user but still fired OBE (openPatientLookup does not resolve
          // alternates the way openDefaultRouteFunction does), so OB opened in edit mode — the bug this fixes.
          {
            FunctionCode: MidasFunctions.OBE,
          },
          {
            FunctionCode: MidasFunctions.OBI,
          },
          {
            FunctionCode: MidasFunctions.BE,
          },
          {
            FunctionCode: MidasFunctions.BI,
          },
          // Critical Care. TWO separate SubMenus (edit CE + inquiry CI), matching Surgery/Neonatal/Obstetrics/
          // Blood Bank above: a CI-only user (who lacks CE) clicks the Critical Care Inquiry entry directly;
          // CI's functionList entry (line ~1554) carries LookupOptions.ReadOnly = true, which forces the
          // read-only route through every openPatientLookup branch. applyFunctionProperty strips the
          // ' Entry'/' Inquiry' suffix so both render as 'Critical Care'. A single CE + AlternateFunctionCodes
          // entry only kept the item VISIBLE for a CI-only user but still fired CE (openPatientLookup does
          // not resolve alternates the way openDefaultRouteFunction does), so Critical Care opened in edit
          // mode — the Obstetrics bug recorded above.
          {
            FunctionCode: MidasFunctions.CE,
          },
          {
            FunctionCode: MidasFunctions.CI,
          },
          {
            FunctionCode: MidasFunctions.DTE,
          },
          {
            FunctionCode: MidasFunctions.DTI,
          },
        ],
        columnSection: 2,
      },
    ];

    for (let cmFunction of result) {
      this.applyFunctionProperty(cmFunction);
    }

    return result;
  }

  /** MegaMenu System Management Navigation Menu for Application Header Function Dropdown
   * @return JSON Array of Navigation Menu with no permissions filters
   */
  public getMegaMenuSMNavigationMenu(): CMFunction[] {
    let result = [
      {
        FunctionCode: MidasFunctions.FD,
        DisplayName: 'Form Designer',
        icon: 'si-pen-square',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.FD,
          },
          {
            FunctionCode: MidasFunctions.ESD,
          },
          {
            // One combined Remote Data Entry Definition entry replaces the three per-type entries.
            FunctionCode: MidasFunctions.RDED,
          },
          {
            FunctionCode: MidasFunctions.RDEP,
          },
          {
            FunctionCode: MidasFunctions.QART,
          },
          {
            FunctionCode: MidasFunctions.BBRT,
          },
          {
            // engg-task 11.12 (U2): after RDE Parameters.
            FunctionCode: MidasFunctions.MRS,
          },
        ],
      },
      {
        FunctionCode: MidasFunctions.CSA,
        DisplayName: 'Case Management Settings',
        icon: 'si-briefcase',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.URSD,
          },
          {
            FunctionCode: MidasFunctions.CSA,
          },
          {
            FunctionCode: MidasFunctions.URCES,
          },
          {
            FunctionCode: MidasFunctions.URET,
          },
          {
            FunctionCode: MidasFunctions.SRF,
          },
          // {
          //   FunctionCode: MidasFunctions.URP,
          // },
          // {
          //   FunctionCode: MidasFunctions.URSR,
          // },
          // {
          //   FunctionCode: MidasFunctions.URPR,
          // },
        ],
      },
      {
        FunctionCode: MidasFunctions.DBM,
        DisplayName: 'Reporting',
        icon: 'si-file-spreadsheet',
        // STDF so a user with Indicator Definition but no DBM still sees the group.
        AlternateFunctionCodes: [MidasFunctions.STDF],
        SubMenus: [
          {
            FunctionCode: MidasFunctions.STDF,
          },
          {
            // Legacy path: Function > SmarTrack > Indicator Profile Definition
            // (module-menu-form-map.csv). No SmarTrack group exists here; nearest fit is this Reporting group.
            // Directly after Indicator Definition, per the approved Reporting menu order.
            FunctionCode: MidasFunctions.DINP,
          },
          {
            FunctionCode: MidasFunctions.DBM,
          },
          {
            FunctionCode: MidasFunctions.RSMAI,
          },
          {
            FunctionCode: MidasFunctions.RTGD,
          },
          {
            FunctionCode: MidasFunctions.RPD,
          },
          {
            // 17.13 — System Management → Reporting → Report and Document Definition. This is the SM mega
            // menu (`getMegaMenuSMNavigationMenu`), not `getMegaMenuNavigationMenu`, matching where the
            // already-migrated RPD / RTGD Reporting screens sit.
            FunctionCode: MidasFunctions.RPTRK,
          },
        ],
      },
      {
        FunctionCode: MidasFunctions.DE,
        DisplayName: 'Dictionaries',
        icon: 'si-book',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.DE,
          },
          {
            FunctionCode: MidasFunctions.CDBM,
          },
          {
            FunctionCode: MidasFunctions.FLOAD,
            AlternateFunctionCodes: [MidasFunctions.LOAD, MidasFunctions.FM, MidasFunctions.IFDM, MidasFunctions.OUTB],
          },
        ],
      },
      /*
       * System/User Securities — one group, one submenu entry, because SD, SCM and CS are three tabs of
       * one screen rather than three destinations. The alternates are declared on both the group and the
       * submenu: menu.service.ts checks the group's codes to decide whether the group renders at all,
       * and the submenu's to decide whether the leaf does, then substitutes the first code the user
       * actually holds (menu.service.ts:460-471) — so a user with only CS still sees the entry and lands
       * on the Confidentiality Statement tab.
       */
      /*
       * System/User Securities — the group holds System Security (SD/SCM/CS) and Role Maintenance
       * (ROLEMT). Role Maintenance is a separate screen (not a tab of System Security), so it gets
       * its own submenu entry. The alternates on the group include ROLEMT so the group renders for a
       * user who has only that code.
       */
      {
        FunctionCode: MidasFunctions.SD,
        DisplayName: 'System/User Securities',
        icon: 'si-shield',
        AlternateFunctionCodes: [MidasFunctions.SCM, MidasFunctions.CS, MidasFunctions.ROLEMT, MidasFunctions.DP, MidasFunctions.ROLEDF],
        SubMenus: [
          // Role Definition (18.22). Its own leaf, with no alternates — ROLEDF is the form's only code.
          // Implemented as a context-aware extension of UserDefinitionComponent, but kept as a separate
          // mega-menu entry so users can navigate to role vs. user management independently.
          {
            FunctionCode: MidasFunctions.ROLEDF,
          },
          {
            FunctionCode: MidasFunctions.ROLEMT,
          },
          // User Definition (18.20). Its own leaf, with no alternates — DP is the form's only code.
          {
            FunctionCode: MidasFunctions.DP,
          },
          {
            FunctionCode: MidasFunctions.SD,
            AlternateFunctionCodes: [MidasFunctions.SCM, MidasFunctions.CS],
          },
        ],
      },
      /*
       * Patient / Encounter Data — one group, one submenu entry, because the five legacy data-correction
       * utilities are five tabs of one screen rather than five destinations. All five are now implemented,
       * across four codes: CFAC (Change Encounter Facility, 18.28), MVENC (Move Encounter, 18.27), MG (Merge
       * Patient 18.26a and Merge Encounter 18.26b share MG) and PTDEL (Record Delete, 18.25). All four
       * appear in both the group's and the submenu's
       * `AlternateFunctionCodes` so a user holding any one of them still sees the entry and lands on the
       * right tab — `menu.service.ts` checks the group's codes to decide whether the group renders and
       * the submenu's to decide whether the leaf does.
       *
       * Deliberately still ONE leaf, not one per tab: the shell opens on the tab matching the clicked
       * code, and `setTabAccess()` falls back to the first implemented accessible tab, so a single entry
       * serves all four codes. A second leaf would put two mega-menu rows on one destination — which is why
       * 18.28 added CFAC to these two arrays instead of the separate leaf its task file proposed.
       *
       * ⚠ `FunctionCode` here is CFAC, not MVENC, and that ordering is load-bearing — reported as a real
       * defect (2026-09) after 18.28 shipped. `MenuService.openDefaultRouteFunction` resolves the launch
       * code by checking the entry's *primary* `FunctionCode` first and only falls through to
       * `AlternateFunctionCodes` — in listed order — when the user lacks the primary code
       * (`menu.service.ts:460-471`). With `FunctionCode: MVENC`, ANY user holding MVENC (almost everyone
       * with access to this shell, since it predates CFAC) always launched with `functionCode = MVENC`
       * before `setTabAccess()` ever ran — its "fall back to the first implemented accessible tab" logic
       * never got a chance to fire, because `requested` always matched Move Encounter first. Making CFAC
       * the primary code, with the other three as alternates in the shell's own tab-priority order
       * (MVENC, MG, PTDEL), makes a generic mega-menu/Favorites click resolve to the *first* of those four
       * codes the user actually holds — which is what "default active tab, by security, in tab order"
       * means for a click that isn't already targeting one specific code.
       *
       * ⚠ The SubMenu leaf's visible text is its own `DisplayName` literal, unrelated to which
       * `FunctionCode` is primary — `MenuService.buildMenuItem` reads `label: item.DisplayName` straight
       * off this object (`menu.service.ts:292`), with no fallback to `functionList` or to the group's own
       * label. This object never carried one (confirmed against the pre-18.28 committed baseline), so the
       * leaf's label depended on whatever else set it at runtime; `'Patient Encounter Management'` — the
       * expected text per the live menu — is now set explicitly here so it no longer depends on that and
       * cannot drift just because CFAC became the primary code for click resolution: the two are
       * independent knobs on this one object.
       */
      {
        FunctionCode: MidasFunctions.CFAC,
        AlternateFunctionCodes: [MidasFunctions.MVENC, MidasFunctions.MG, MidasFunctions.PTDEL, MidasFunctions.SDUP],
        DisplayName: 'Patient Data Management',
        icon: 'si-user-circle',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.CFAC,
            AlternateFunctionCodes: [MidasFunctions.MVENC, MidasFunctions.MG, MidasFunctions.PTDEL, MidasFunctions.SDUP],
            DisplayName: 'Patient Encounter Management',
          },
          /*
           * NHSN Recomputation (18.31) is a sibling leaf here, matching the UX prototype's Patient Data
           * Management column. No NHSN alternate on the group node: in `MenuService.traverseCMFunctionForAccess`
           * a group is kept while any SubMenu survives, so an NHSN-only user keeps the group through this leaf.
           */
          {
            FunctionCode: MidasFunctions.NHSN,
          },
        ],
      },
      /*
       * System Utilities — a NEW top-level group, deliberately, and not a leaf under one of the six above.
       *
       * The task file called for a "System Management Utilities" group; no such group exists in this menu
       * (the six are Form Designer, Hospital Case Management, Reporting, HCM Maintenance, Dictionaries,
       * System/User Securities, Patient Data Management). Files and Interfaces sits under *Dictionaries*
       * because its five tabs load dictionary data; Display Jobs loads nothing and maintains no
       * dictionary, so filing it there would be wrong. It is also not a security definition, so
       * System/User Securities is wrong too. Appended last so the existing index-based expectations on
       * this array (`smMenu[0]` = Form Designer, and so on) stay valid.
       *
       * One submenu entry and no alternates: DJB is the screen's only function code — its two tabs are two
       * views of one permission, not two functions.
       */
      {
        FunctionCode: MidasFunctions.DJB,
        DisplayName: 'System Management Utilities',
        icon: 'si-settings',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.DJB,
          },
          /*
           * Message Board is gated on MBME alone, matching legacy MainMDIForm.vb (itemMessageBoardEntry.Tag =
           * "MBME"). MBALL ("Access to Messages from all Users") is only an in-form permission there — it widens
           * the filter once the board is open but never grants the menu entry — so it must not be the leaf's
           * code or an alternate, or an MBALL-without-MBME user would still see and open the board.
           * Explicit DisplayName keeps the label "Message Board" instead of the MBME row's "- My Entries".
           */
          {
            FunctionCode: MidasFunctions.MBME,
            DisplayName: 'Message Board',
          },
          {
            FunctionCode: MidasFunctions.ERR,
          },
          {
            FunctionCode: MidasFunctions.MPS,
          },
          /*
           * Rule & Indicator Processing (14.5), after Monitor Processor Status, in the prototype's order
           * (`SystemManagementMenu.tsx`, capture S-1). `FunctionCode` is STPW (not STP) so a user holding
           * both codes — the common case — lands this leaf's default open on Worklist Rules → Worklists,
           * not Indicator Summaries (per user feedback; `MenuService.openDefaultRouteFunction` always tries
           * the primary `FunctionCode` first and only falls back to an alternate when the user lacks it).
           * The leaf carries the STP alternate itself: `MenuService.traverseCMFunctionForAccess` tests a
           * leaf on its own codes before falling back to `AlternateFunctionCodes` for visibility, so
           * without it an STP-only user would lose the leaf. The group node needs no alternate — it is kept
           * while any SubMenu survives.
           */
          {
            FunctionCode: MidasFunctions.STPW,
            AlternateFunctionCodes: [MidasFunctions.STP],
          },
          // Worklist / Rule Definition (14.4), after Rule & Indicator Processing (AB#1707073 placement, D-29).
          {
            FunctionCode: MidasFunctions.STDW,
          },
          // Modify Patient Tracking List, relocated from the 'Function' mega menu's Worklist group
          // (which had STTL as its only child and is removed with this move).
          {
            FunctionCode: MidasFunctions.STTL,
          },
        ],
      },
    ];

    for (let cmFunction of result) {
      this.applyFunctionProperty(cmFunction);
    }

    return result;
  }

  /**
   * Copying function property from prime list to menu tree recursively
   * @param cmFunction function to copy to
   */
  private applyFunctionProperty(cmFunction: CMFunction): void {
    if (cmFunction.SubMenus?.length > 0) {
      for (let subFunction of cmFunction.SubMenus) {
        this.applyFunctionProperty(subFunction);
      }
    } else {
      let template = this.functionList.find((f) => f.FunctionCode === cmFunction.FunctionCode);
      // A leaf that already carries its own DisplayName literal (e.g. the Patient Data Management
      // shell's CFAC leaf, set explicitly to 'Patient Encounter Management') wins over the functionList
      // template's DisplayName — Object.assign would otherwise silently overwrite it with the primary
      // FunctionCode's own functionList row (CFAC's is 'Change Encounter Facility'), since this method
      // has no other way to distinguish "leaf has no name yet" from "leaf's name is intentional".
      const explicitDisplayName = cmFunction.DisplayName;

      Object.assign(cmFunction, template);

      if (explicitDisplayName) {
        cmFunction.DisplayName = explicitDisplayName;
      }

      if (cmFunction.DisplayName.includes('Quality Management')) {
        cmFunction.DisplayName = cmFunction.DisplayName?.replace('Quality Management', 'Quality Event');
      }
      // Format Display Name. `RDED` and `RDEP` are exempt: "Entry" is part of the name (Remote Data Entry
      // Definition / Remote Data Entry Parameters), not an entry/inquiry mode suffix.
      if (cmFunction.FunctionCode !== MidasFunctions.RDED && cmFunction.FunctionCode !== MidasFunctions.RDEP) {
        cmFunction.DisplayName = cmFunction?.DisplayName?.replace(' Entry', '').replace(' Inquiry', '');
      }
      // Update LookupTitle, if applicable
      if (!cmFunction.LookupOptions?.LookupTitle) {
        if (!cmFunction.LookupOptions) {
          cmFunction.LookupOptions = {};
        }
        cmFunction.LookupOptions.LookupTitle = cmFunction.DisplayName;
      }
    }
  }
}

/* This is a running list of the authorization functions that haven't yet been incorporated into the JSON object above - getCMFunctionsObject().
   Please help and incorporate some correctly and then delete from below!
ALR: 0
AUE: 0
AUI: 0
AULR: 0
AUR: 0
AUW: 0
AUWT: 0
BBRT: 0
BE: 0
BEHSTR: 0
BI: 0
BRU: 0
BRW: 0
BRWT: 0
C271WT: 0
CALR: 0
CBWT: 0
CCAL: 0
CDEL: 0
CDIE: 0
CDIH: 0
CDII: 0
CDIP: 0
CDIPR: 0
CDIS: 0
CDISAR: 0
CDISD: 0
CDISR: 0
CDISUR: 0
CDIW: 0
CDIWT: 0
CDSE: 0
CDV: 0
CE: 0
CFAC: 0
CFDEL: 0
CGR: 0
CI: 0
CMDL: 0
CME: 0
CMEA2: 0
CMED: 0
CMEE: 0
CMERS: 0
CMGAD: 0
CMGAE: 0
CMGAI: 0
CMGE: 0
CMGEI: 0
CMGI: 0
CMGPE: 0
CMGPI: 0
CMGRE: 0
CMGRH: 0
CMGRI: 0
CMGU: 0
CMGW: 0
CMGWT: 0
CMI: 0
CMRE: 0
CMRS: 0
CMRW: 0
CMRWT: 0
CMTD: 0
CMTDEF: 0
CMTE: 0
CMTR1: 0
CMTR2: 0
CMTR3: 0
COAPP: 0
COCAT: 0
COCATPT: 0
COREC: 0
CORECA: 0
COREF: 0
COREH: 0
COREHB: 0
COREHV: 0
COREIR: 0
COREJ: 0
COREP: 0
COREQ: 0
COREQR: 0
CORER: 0
COREST: 0
COWT: 0
CPEXP: 0
CPP: 0
CPWT: 0
CRD: 0
CRFLG: 0
CRM2: 0
CRSWT: 0
CRU: 0
CRW: 0
CRWLD: 0
CRWLR: 0
CRX1: 0
CRX1A: 0
CRX1B: 0
CRX1C: 0
CRX2: 0
CRX2A: 0
CRX2B: 0
CRX2C: 0
CRX2D: 0
CRX3: 0
CS: 0
CSA: 0
CTW: 0
CWD: 0
CWLST: 0
CWLST1: 0
CWSTD: 0
DATEXP: 0
DDR: 0
DE: 0
DEF: 0
DELQM: 0
DFQC: 0
DI000: 0
DI001: 0
DI031: 0
DJB: 0
DL: 0
DLDEL: 0
DMP: 0
DORG: 0
DP: 0
DRGVDL: 0
DSD: 0
DTE: 0
DTI: 0
DTW: 0
DTWT: 0
DVAHRQ: 0
DVCMPL: 0
DVN: 0
DVPPC: 0
DVPPR: 0
DVPROV: 0
DVR: 0
DVREAD: 0
DVRISK: 0
DVRMT: 0
DVVBP: 0
EMHE: 0
EMHI: 0
EMHWS: 0
EMHWT: 0
ERR: 0
ESCM: 0
ESD: 0
FBE: 0
FCDL: 0
FCIS: 0
FD: 0
FDE: 0
FDI: 0
FDRCM: 0
FDRSKR: 0
FMD: 0
FME: 0
FMI: 0
FOE: 0
FRR: 0
FRRED: 0
FRREE: 0
FRRES: 0
FRRORGD: 0
FRRORGE: 0
FRRORGS: 0
FRRPD: 0
FRRPE: 0
FRRPRD: 0
FRRPRE: 0
FRRPRS: 0
FRRPRVD: 0
FRRPRVE: 0
FRRPRVS: 0
FRRPS: 0
FRRS: 0
FSA: 0
GIND: 0
GINDD: 0
GRPT: 0
HPM: 0
IE: 0
IFDMR: 0
II: 0
IMGD: 0
IRD: 0
IRU: 0
IRW: 0
IRWT: 0
LEAD: 0
LEADDOC: 0
LEADR: 0
LEADS: 0
LET: 0
LETG: 0
LETW: 0
LFDEL: 0
LINE: 0
MBALL: 0
MBME: 0
MCAPM: 0
MCAPR: 0
MG: 0
MHPLE: 0
MICE: 0
MICH: 0
MICI: 0
MIND: 0
MPCCR: 0
MPCLB: 0
MPS: 0
MRE: 0
MRELE: 0
MRELI: 0
MRI: 0
MRIA: 0
MRLU: 0
MRLW: 0
MRLWT: 0
MRQC: 0
MRR: 0
MRS: 0
NAV: 0
NHSNFIL: 0
NNE: 0
NNI: 0
NNR: 0
OADL: 0
OAPD: 0
OATD: 0
OAUR: 0
OBE: 0
OBI: 0
OBNW: 0
OBNWT: 0
OBR: 0
ODBCPW: 0
ODEL: 0
OIG: 0
PCE: 0
PCEA: 0
PCEA1: 0
PCEA2: 0
PCEA3: 0
PCEB: 0
PCEC: 0
PCEC1: 0
PCEC2: 0
PCED: 0
PCED1: 0
PCED2: 0
PCEDOC: 0
PCEE: 0
PCEG: 0
PCEG2: 0
PCEI: 0
PCEIA: 0
PCEIA1: 0
PCEIA2: 0
PCEIA3: 0
PCEIC: 0
PCEIC1: 0
PCEIC2: 0
PCEID: 0
PCEID1: 0
PCEID2: 0
PCEIE: 0
PCEIG: 0
PCEIG2: 0
PCEIL: 0
PCEIL1: 0
PCEIL2: 0
PCEIL3: 0
PCEIM: 0
PCEIO: 0
PCEIP: 0
PCEIP2: 0
PCEIP3: 0
PCEIP4: 0
PCEIR: 0
PCEIR1: 0
PCEIR2: 0
PCEIR3: 0
PCEIR4: 0
PCEIS: 0
PCEL: 0
PCEL1: 0
PCEL2: 0
PCEL3: 0
PCEM: 0
PCEO: 0
PCEP: 0
PCEP2: 0
PCEP3: 0
PCEP4: 0
PCER: 0
PCER1: 0
PCER2: 0
PCER3: 0
PCER4: 0
PCES: 0
PCO: 0
PCOC: 0
PCODOC: 0
PCOG: 0
PCOG1: 0
PCOG2: 0
PCOI: 0
PCOIC: 0
PCOIG: 0
PCOIG1: 0
PCOIG2: 0
PCOIM: 0
PCOIM1: 0
PCOIM2: 0
PCOIM3: 0
PCOIP: 0
PCOIP1: 0
PCOIP2: 0
PCOIP3: 0
PCOM: 0
PCOM1: 0
PCOM2: 0
PCOM3: 0
PCOP: 0
PCOP1: 0
PCOP2: 0
PCOP3: 0
PCOSTPPR: 0
PCR: 0
PCRBC: 0
PCRBE: 0
PCRC: 0
PCRC1: 0
PCRC2: 0
PCRDOC: 0
PCRG: 0
PCRI: 0
PCRIC: 0
PCRIC1: 0
PCRIC2: 0
PCRIG: 0
PCRIM: 0
PCRIM1: 0
PCRIM2: 0
PCRM: 0
PCRM1: 0
PCRM2: 0
PRAA: 0
PRAB: 0
PRAB1: 0
PRAB2: 0
PRAC: 0
PRADOC: 0
PRAL: 0
PRAL1: 0
PRAL2: 0
PRAO: 0
PRAP: 0
PRAS: 0
PRAT: 0
PRDEE: 0
PRIA: 0
PRLU: 0
PRLWT: 0
PRSM: 0
PRV: 0
PRVA: 0
PRVIL: 0
PRVM: 0
PSO2LKUP: 0
PSO2RPT: 0
PSOFIL: 0
PTDEL: 0
PVR: 0
QAE: 0 --> Quality Management Entry implemented in above menu function but not getCMFunctionsObject()
QAI: 0 --> Quality Management Inquiry implemented in above menu function but not getCMFunctionsObject()
QAR: 0 --> Quality Managemement Review Entry implemented in above menu function but not getCMFunctionsObject()
QARI: 0 --> Quality Managemement Review Inquiry implemented in above menu function but not getCMFunctionsObject()
QART: 0
QIND: 0
QRPP: 0
QRRA: 0
QRSP: 0
QRW: 0
QRWT: 0
QRXSD: 0
QRXSE: 0
QRXSI: 0
RAP: 0
RDED: 0
RDEDP: 0
RDEDR: 0
RDEEHE: 0
RDEL: 0
RDEP: 0
RDP: 0
RIA: 0
RIND: 0
RINDD: 0
ROLEDF: 0
RPD: 0
RPP: 0
RRDEE: 0
RRU: 0
RSKWT: 0
RSMAI: 0
RSMGR: 0
RSP: 0
RSPRE: 0
RSWS: 0
RTGD: 0
RTKD: 0
RTKE: 0
RTKI: 0
RTKR: 0
SCM: 0
SD: 0
SDUP: 0
SE: 0
SI: 0
SQLCC: 0
SQLVM: 0
SR: 0
SRF: 0
SRO: 0
SRS: 0
SRU: 0
SSIFIL: 0
STDF: 0
STDR: 0
STP: 0
STPW: 0
STTL: 0
STW: 0
SUMP: 0
URAD: 0
URADI: 0
URC: 0
URCES: 0
URCI: 0
URD: 0
URDP: 0
URDPI: 0
URE: 0
URET: 0
URH: 0
URI: 0
URMDS: 0
URP: 0
URPR: 0
URS: 0
URSA: 0
URSA1: 0
URSAR: 0
URSD: 0
URSE: 0
URSH: 0
URSI: 0
URSR: 0
URSU: 0
URSUR: 0
URW: 0
URWT: 0
USR: 0
WCDEL: 0
WCXCLM: 0
WKCPE: 0
WKCPI: 0
WKCWS: 0
WKCWT: 0
WQABMS: 0
WQCM: 0
WQFACIS: 0
WQNTIS: 0
WQOIG: 0
WSTD: 0
  */

/*
  Extended screen definitions
  19011 --> RISK MANAGEMENT EXTENDED (MIDRSKE) --> 11 (MIDRSK)
  19012 --> SURGERY EXTENDED (MIDSURGE) --> 12 (MIDSURG)
  19013 --> CRITICAL CARE EXTENDED (MIDCCE) --> 13 (MIDCC)
  19014 --> INFECTION CONTROL EXTENDED (MIDINFE) --> 14 (MIDINF)
  19015 --> BLOOD BANK EXTENDED (MIDBBE) --> 15 (MIDBB)
  19018 --> DRUG THERAPY EXTENDED (MIDDRUGE) --> 18 (MIDDRUG)
  19019 --> CLAIMS MANAGEMENT EXTENDED (MIDCLME) --> 19 (MIDCLM)
  19020 --> OBSTETRICS EXTENDED (MIDOBE) --> 20 (MIDOB)
  19021 --> NEONATAL EXTENDED (MIDNEOE) --> 21 (MIDNEO)
  19022 --> CREDENTIALING EXTENDED --> 22 (MCMLIST)
  19025 --> MICROBIOLOGY RESULTS EXTENDED (MIDMICRE) --> 25 (MIDMICR)
  19026 --> WORKER'S COMP EXTENDED (MIDWCME) --> 26 (MIDWCM)
  19028 --> HCM CDI SERIES EXTENDED (MCDIE) --> 28 (MCDI)
  19034 --> HCM CONCURRENT REVIEW SERIES EXTENDED (MIDURE) --> 34 (MIDUR)
  19036 --> PATIENT RELATIONS EXTENDED (MIDCRE) --> 36 (MIDCR)
  19040 --> EMPLOYEE HEALTH EXTENDED (MIDEMPE) --> 40 (MIDEMP)
  19042 --> CRED GME EXTENDED --> 42 (MPRES)
  19047 --> QUALITY MANAGEMENT EXTENDED (MIDQE) --> 47 (MIDQ)
  19050 --> MEMBER RELATIONS EXTENDED (MIDMRE) --> 50 (MIDMR)
  19055 --> PCG VARIANCE EXTENDED (MIDPPE) --> 55 (MIDPP)
  19057 --> EMERGENCY ROOM EXTENDED (MIDERE) --> 57 (MIDER)
  19058 --> HCM AVOID DENIED DAYS EXTENDED (MURADE) --> 58 (MURAD)
  19059 --> HCM DISCH PLANNING EXTENDED (MURDPE) --> 59 (MURDP)
  19060 --> HCM SUPPORT SERIES EXTENDED (MURSEE) --> 60 (MURSE)
  19061 --> OBSERVATION EXTENDED (MIDOBSVE) --> 61 (MIDOBSV)
  19070 --> PATIENT EXTENDED (MPTE) --> 70 (M2PATXR)
  19071 --> MEDICAL HISTORY EXTENDED (MMHXE) --> 71 (MMHX)
  19072 --> ENCOUNTER EXTENDED (MENCE) --> 72 (MENC)
  19073 --> COMMUNITY CASE MANAGEMENT EXTENDED (MCME) --> 73 (MCM)
  19079 --> AUTHORIZATION EXTENDED (MAUTHE) --> 79 (MAUTH)
  19080 --> HCM CERTIFICATION EXTENDED (MPAYE) --> 80 (MPAY)
  19083 --> REHAB EPISODE EXTENDED (MPRE) --> 83 (MPUALOG)
  19090 --> CRED BIOGRAPHICAL EXTENDED --> 90 (MPCRD)
  19091 --> CRED ORGANIZATION EXTENDED (MPORGE) --> 91 (MPORG)
  19128 --> HCM CDI EPISODE EXTENDED (MIDFOC)
  19134 --> HCM CONCURRENT REVIEW EPISODE EXTENDED (MIDFOC)
  19160 --> HCM SUPPORT EPISODE EXTENDED (MIDFOC)
  */
