/* eslint-disable @typescript-eslint/no-for-in-array */

import { from } from 'linq-to-typescript';
import { MidasFunctions } from 'projects/cm-midas-api';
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
}

export class CMFunction {
  FunctionCode: MidasFunctions;
  ClickAction?:
    | 'openPatientLookup'
    | 'openFocusLookup'
    | 'openRemoteDataEntryLookup'
    | 'openUserFieldDefinitionLookup'
    | 'openRemoteDataEntryParameterLookup'
    | 'routerLink';
  ActionArgs?: string[];
  DisplayCode?: string;
  DisplayName?: string;
  SubMenus?: CMFunction[];
  LookupOptions?: PatientLookupOptions;
  icon?: string;
}

export enum FeatureLevel {
  Episode = 'EPI',
  Encounter = 'ENC',
  Patient = 'PAT',
}

export class CMModuleFunction {
  IDEdit?: MidasFunctions;
  IDView: MidasFunctions;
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
    MidFMNumber: 61,
    GlobalReference: ['MIDOBSV', 'MIDOBSVE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number) => {
      return functionCode + '|' + patientOID + '|' + encounterOID;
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
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions, patientOID: number) => {
      return [baseRoute, functionCode, patientOID];
    },
  };
  public static MemberRelations: CMModuleFunction = {
    IDEdit: MidasFunctions.MRELE,
    IDView: MidasFunctions.MRELI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/registration/memberrelations/',
    MidFMNumber: 50,
    GlobalReference: ['MIDMR'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, episodeOID: number) => {
      return functionCode + '|' + patientOID + '|' + episodeOID;
    },
    GetRouteParams: (baseRoute: string, functionCode: MidasFunctions, patientOID: number, episodeOID: number) => {
      return [baseRoute, functionCode, patientOID, episodeOID];
    },
  };
  public static Authorization: CMModuleFunction = {
    IDEdit: MidasFunctions.AUE,
    IDView: MidasFunctions.AUI,
    FeatureLevel: FeatureLevel.Patient,
    DefaultRoute: '/registration/authorization/',
    MidFMNumber: 78,
    GlobalReference: ['MAUTH', 'MAUTHE'],
    GetPillKey: (functionCode: MidasFunctions, patientOID: number, encounterOID: number, episodeOID: number) => {
      return functionCode + '|' + patientOID + '|' + episodeOID;
    },
    GetRouteParams: (
      baseRoute: string,
      functionCode: MidasFunctions,
      patientOID: number,
      encounterOID: number,
      episodeOID: number
    ) => {
      return [baseRoute, functionCode, patientOID, episodeOID];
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
  public static UserFieldDef: CMModuleFunction = {
    IDEdit: MidasFunctions.ESD,
    IDView: 'ESDI' as MidasFunctions,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/formdefinition/entry',
    // Cache specific nodes (hardcoded). Not valid for Focus, these are placeholders.
    MidFMNumber: 0,
    GlobalReference: [],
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
  public static FocusDefinitionDef: CMModuleFunction = {
    IDEdit: MidasFunctions.FD,
    IDView: 'FDI' as MidasFunctions,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/formdefinition/entry',
    // Cache specific nodes (hardcoded). Not valid for Focus, these are placeholders.
    MidFMNumber: 0,
    GlobalReference: [],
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
  public static RdeDefinitionRisk: CMModuleFunction = {
    IDEdit: MidasFunctions.RDEDR,
    IDView: 'RDEDRI' as MidasFunctions,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/formdefinition/entry',
    // Cache specific nodes (hardcoded). Not valid for Focus, these are placeholders.
    MidFMNumber: 11,
    GlobalReference: ['MIDRSKE, MIDRSK'],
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
    IDView: 'RDEDPI' as MidasFunctions,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/formdefinition/entry',
    // Cache specific nodes (hardcoded). Not valid for Focus, these are placeholders.
    MidFMNumber: 36,
    GlobalReference: ['	MIDCRE, MIDCR'],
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
    IDView: 'RDEEHEI' as MidasFunctions,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/formdefinition/entry',
    // Cache specific nodes (hardcoded). Not valid for Focus, these are placeholders.
    MidFMNumber: 40,
    GlobalReference: ['MIDEMPE, MIDEMP'],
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
  public static DrugTherapy: CMModuleFunction = {
    IDEdit: MidasFunctions.DTE,
    IDView: MidasFunctions.DTI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/qualitymanagement/drugtherapy/',
    MidFMNumber: 18,
    GlobalReference: ['MIDDRUGE'],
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
  public static CriticalCare: CMModuleFunction = {
    IDEdit: MidasFunctions.CE,
    IDView: MidasFunctions.CI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/qualitymanagement/criticalcare/',
    MidFMNumber: 13,
    GlobalReference: ['MIDCCE'],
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

  public static Surgery: CMModuleFunction = {
    IDEdit: MidasFunctions.SE,
    IDView: MidasFunctions.SI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/qualitymanagement/surgery/',
    MidFMNumber: 12,
    GlobalReference: ['MIDSURG'],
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

  public static BloodBank: CMModuleFunction = {
    IDEdit: MidasFunctions.BE,
    IDView: MidasFunctions.BI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/qualitymanagement/bloodbank/',
    MidFMNumber: 15,
    GlobalReference: ['MIDBB'],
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

  public static Neonatal: CMModuleFunction = {
    IDEdit: MidasFunctions.NNE,
    IDView: MidasFunctions.NNI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/qualitymanagement/neonatal/',
    MidFMNumber: 21,
    GlobalReference: ['MIDNEO'],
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

  public static Obstetrics: CMModuleFunction = {
    IDEdit: MidasFunctions.OBE,
    IDView: MidasFunctions.OBI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/qualitymanagement/obstetrics/',
    MidFMNumber: 20,
    GlobalReference: ['MIDOB'],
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

  public static InfectionControl: CMModuleFunction = {
    IDEdit: MidasFunctions.IE,
    IDView: MidasFunctions.II,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/infectioncontrol/infectioncontrol/',
    MidFMNumber: 14,
    GlobalReference: ['MIDINF'],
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

  public static Microbiology: CMModuleFunction = {
    IDEdit: MidasFunctions.MICE,
    IDView: MidasFunctions.MICI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/infectioncontrol/microbiology/',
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
      return [baseRoute, functionCode, patientOID, encounterOID, episodeOID];
    },
  };

  public static ConcurrentReview: CMModuleFunction = {
    IDEdit: MidasFunctions.URE,
    IDView: MidasFunctions.URI,
    FeatureLevel: FeatureLevel.Episode,
    DefaultRoute: '/casemanagement/concurrentreview/',
    MidFMNumber: 34,
    GlobalReference: ['MIDUR'],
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
}

/** Reference Class for all Care Management Functions */
export class CareManagementFunctions {
  /** editFunctions is an array of all features that have edit capabilities */
  private editFunctions: MidasFunctions[];
  /** viewFunctions is an array of all features that have view capabilities */
  private viewFunctions: MidasFunctions[];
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
      DisplayName: 'User Fields Definition',
      FunctionCode: MidasFunctions.ESD,
      ClickAction: 'openUserFieldDefinitionLookup',
      DisplayCode: 'ESD',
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
      DisplayCode: 'DC',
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
    {
      DisplayName: 'Encounter Entry',
      FunctionCode: MidasFunctions.EE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
      },
      DisplayCode: 'EN',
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
      DisplayName: 'Observation Entry',
      FunctionCode: MidasFunctions.OBSVE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
      },
      DisplayCode: 'OBSVE',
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
      DisplayName: 'Focus Definition',
      FunctionCode: MidasFunctions.FD,
      ClickAction: 'openRemoteDataEntryLookup',
      LookupOptions: {
        ReadOnly: true,
      },
    },
    {
      DisplayName: 'Focus Entry - Encounter Level',
      FunctionCode: MidasFunctions.FEE,
      ClickAction: 'openFocusLookup',
      LookupOptions: {
        LookupTitle: 'Focus Encounter Entry',
        FormLevel: 'Encounter',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
        HideOptionOnlyFieldsWithData: true,
      },
    },
    {
      DisplayName: 'Focus Entry - Patient Level',
      FunctionCode: MidasFunctions.FPE,
      ClickAction: 'openFocusLookup',
      LookupOptions: {
        LookupTitle: 'Focus Patient Entry',
        FormLevel: 'Patient',
        HideOptionOnlyFieldsWithData: true,
      },
    },
    {
      DisplayName: 'Focus Entry - Process',
      FunctionCode: MidasFunctions.FPRE,
      ClickAction: 'openFocusLookup',
    },
    {
      DisplayCode: 'FS',
      FunctionCode: MidasFunctions.ANGFE,
      DisplayName: 'Focus Study',
      ClickAction: 'openFocusLookup',
    },
    {
      DisplayName: 'Focus Inquiry - Patient',
      FunctionCode: MidasFunctions.FCI,
      ClickAction: 'openFocusLookup',
      LookupOptions: {
        LookupTitle: 'Focus Patient',
        HideEventNumberField: true,
        ShowFacilitySearch: true,
        HideOptionOnlyFieldsWithData: true,
        ReadOnly: true,
      },
    },
    {
      DisplayName: 'Focus Inquiry - Process',
      FunctionCode: MidasFunctions.FPRI,
      ClickAction: 'openFocusLookup',
      LookupOptions: {
        ReadOnly: true,
      },
    },
    {
      DisplayCode: 'FS',
      FunctionCode: MidasFunctions.ANGFI,
      DisplayName: 'Focus Study',
      ClickAction: 'openFocusLookup',
      LookupOptions: {
        ReadOnly: true,
      },
    },
    {
      FunctionCode: MidasFunctions.RDEDR,
      DisplayName: 'Risk',
      ClickAction: 'openRemoteDataEntryLookup',
      LookupOptions: {
        ReadOnly: true,
      },
    },
    {
      FunctionCode: MidasFunctions.RDEDP,
      DisplayName: 'Patient Relations',
      ClickAction: 'openRemoteDataEntryLookup',
      LookupOptions: {
        ReadOnly: true,
      },
    },
    {
      FunctionCode: MidasFunctions.RDEEHE,
      DisplayName: 'Employee Health',
      ClickAction: 'openRemoteDataEntryLookup',
      LookupOptions: {
        ReadOnly: true,
      },
    },
    {
      FunctionCode: MidasFunctions.RDEP,
      DisplayName: 'RDE Parameters',
      ClickAction: 'openRemoteDataEntryParameterLookup',
      LookupOptions: {
        ReadOnly: true,
      },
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
      DisplayCode: 'E',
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
      DisplayName: 'Quality Management Entry',
      FunctionCode: MidasFunctions.QAE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        EventLabel: 'QM Number',
      },
      DisplayCode: 'QM',
    },
    {
      DisplayName: 'Quality Management Inquiry',
      FunctionCode: MidasFunctions.QAI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        ReadOnly: true,
        FormLevel: 'Encounter',
        EventLabel: 'QM Number',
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
        EventLabel: 'QM Number',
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
        EventLabel: 'QM Number',
      },
    },
    {
      DisplayName: 'Registration Entry',
      FunctionCode: MidasFunctions.REG,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        LookupTitle: 'Patient Registration Entry',
        FormLevel: 'Patient',
      },
      DisplayCode: 'RG',
    },
    {
      DisplayName: 'Registration Inquiry',
      FunctionCode: MidasFunctions.REGI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        LookupTitle: 'Patient Registration',
        FormLevel: 'Patient',
        ReadOnly: true,
      },
      DisplayCode: 'RG',
    },

    {
      FunctionCode: MidasFunctions.MRELE,
      DisplayName: 'Member Relations Entry',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        LookupTitle: 'Member Relations',
        FormLevel: 'Patient',
      },
    },
    {
      FunctionCode: MidasFunctions.MRELI,
      DisplayName: 'Member Relations Inquiry',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        LookupTitle: 'Member Relations',
        FormLevel: 'Patient',
        ReadOnly: true,
      },
    },
    {
      FunctionCode: MidasFunctions.AUI,
      DisplayName: 'Authorization Inquiry',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        LookupTitle: 'Authorization',
        FormLevel: 'Patient',
        ReadOnly: true,
      },
    },
    {
      DisplayName: 'Risk Event Entry',
      FunctionCode: MidasFunctions.RE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        LookupTitle: 'Risk Management Entry',
        FormLevel: 'Encounter',
        NonPatientDictionary: DictionaryEnum.NonPatientRiskMgmt,
      },
    },
    {
      FunctionCode: MidasFunctions.AUE,
      DisplayName: 'Authorization Entry',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Patient',
      },
    },
    {
      FunctionCode: MidasFunctions.AUI,
      DisplayName: 'Authorization Inquiry',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Patient',
        ReadOnly: true,
      },
    },
    {
      DisplayName: 'Risk Event Inquiry',
      FunctionCode: MidasFunctions.RI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        LookupTitle: 'Risk Management',
        FormLevel: 'Encounter',
        ReadOnly: true,
        NonPatientDictionary: DictionaryEnum.NonPatientRiskMgmt,
      },
    },
    {
      FunctionCode: MidasFunctions.DTE,
      DisplayName: 'Drug Therapy Entry',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        ShowFacilitySearch: true,
        HideEventNumberField: true,
      },
    },
    {
      FunctionCode: MidasFunctions.DTI,
      DisplayName: 'Drug Therapy Inquiry',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        ReadOnly: true,
        ShowFacilitySearch: true,
        HideEventNumberField: true,
      },
    },
    {
      FunctionCode: MidasFunctions.CE,
      DisplayName: 'Critical Care Entry',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
      },
    },
    {
      FunctionCode: MidasFunctions.CI,
      DisplayName: 'Critical Care Inquiry',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        ReadOnly: true,
      },
    },

    {
      FunctionCode: MidasFunctions.SE,
      DisplayName: 'Surgery Entry',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
      },
    },
    {
      FunctionCode: MidasFunctions.SI,
      DisplayName: 'Surgery Inquiry',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        ReadOnly: true,
      },
    },

    {
      FunctionCode: MidasFunctions.BE,
      DisplayName: 'Blood Bank Entry',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
      },
    },
    {
      FunctionCode: MidasFunctions.BI,
      DisplayName: 'Blood Bank Inquiry',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        ReadOnly: true,
      },
    },

    {
      FunctionCode: MidasFunctions.NNE,
      DisplayName: 'Neonatal Entry',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
      },
    },
    {
      FunctionCode: MidasFunctions.NNI,
      DisplayName: 'Neonatal Inquiry',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        ReadOnly: true,
      },
    },
    {
      FunctionCode: MidasFunctions.OBE,
      DisplayName: 'Obstetrics Entry',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
      },
    },
    {
      FunctionCode: MidasFunctions.OBI,
      DisplayName: 'Obstetrics Inquiry',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        ReadOnly: true,
      },
    },
    {
      FunctionCode: MidasFunctions.IE,
      DisplayName: 'Infection Control Entry',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        LookupTitle: 'Infection Control Entry',
      },
    },
    {
      FunctionCode: MidasFunctions.II,
      DisplayName: 'Infection Control Inquiry',
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        LookupTitle: 'Infection Control Inquiry',
        ReadOnly: true,
        RequireEpisode: false,
      },
    },
    {
      DisplayName: 'Microbiology Entry',
      FunctionCode: MidasFunctions.MICE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
      },
      DisplayCode: 'MICE',
    },
    {
      DisplayName: 'Microbiology Inquiry',
      FunctionCode: MidasFunctions.MICI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        ReadOnly: true,
      },
    },
    {
      DisplayName: 'Concurrent Review Entry',
      FunctionCode: MidasFunctions.URE,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        HideOptionOnlyFieldsWithData: true,
      },
    },
    {
      DisplayName: 'Concurrent Review Inquiry',
      FunctionCode: MidasFunctions.URI,
      ClickAction: 'openPatientLookup',
      LookupOptions: {
        FormLevel: 'Encounter',
        ReadOnly: true,
        HideOptionOnlyFieldsWithData: true,
      },
    },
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
    return from(this.functionList).any((f) => f.FunctionCode === code);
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
            FunctionCode: MidasFunctions.EE,
          },
          {
            FunctionCode: MidasFunctions.DC,
          },
          {
            FunctionCode: MidasFunctions.AUE,
          },
          {
            FunctionCode: MidasFunctions.MRELE,
          },
          {
            FunctionCode: MidasFunctions.OBSVE,
          },
          {
            FunctionCode: MidasFunctions.NAV,
          },
        ],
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
            FunctionCode: MidasFunctions.QAR,
          },
        ],
      },
      {
        FunctionCode: MidasFunctions.URE,
        DisplayName: 'Case Management',
        icon: 'si-briefcase',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.URE,
          },
        ],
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
            FunctionCode: MidasFunctions.PRE,
          },
        ],
      },
      {
        FunctionCode: MidasFunctions.DTE,
        DisplayName: 'Clinical Data Management',
        icon: 'si-database',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.BE,
          },
          {
            FunctionCode: MidasFunctions.CE,
          },
          {
            FunctionCode: MidasFunctions.DTE,
          },
          {
            FunctionCode: MidasFunctions.IE,
          },
          {
            FunctionCode: MidasFunctions.MICE,
          },
          {
            FunctionCode: MidasFunctions.NNE,
          },
          {
            FunctionCode: MidasFunctions.OBE,
          },
          {
            FunctionCode: MidasFunctions.SE,
          },
        ],
      },
      {
        FunctionCode: MidasFunctions.ANGFE,
        DisplayName: 'Focus Study',
        icon: 'si-disc',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.ANGFE,
          },
        ],
      },
    ];

    for (let cmFunction of result) {
      this.applyFunctionProperty(cmFunction);
    }

    return result;
  }

  /** Navigation Menu for Application Header Entry Dropdown
   * Entries with no submenues loaded from functionList
   * @return JSON Array of Navigation Menu with no permissions filters
   */
  public getEntryNavigationMenu(): CMFunction[] {
    let result = [
      {
        DisplayCode: 'RG',
        FunctionCode: MidasFunctions.REG,
        DisplayName: 'Registration',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.AUE,
          },
          {
            FunctionCode: MidasFunctions.MRELE,
          },
          {
            FunctionCode: MidasFunctions.REG,
          },
        ],
      },
      {
        DisplayCode: 'EN',
        FunctionCode: MidasFunctions.EE,
        DisplayName: 'Encounter',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.DC,
          },
          {
            FunctionCode: MidasFunctions.EE,
          },
          {
            FunctionCode: MidasFunctions.OBSVE,
          },
        ],
      },
      {
        DisplayCode: 'CM',
        FunctionCode: MidasFunctions.URE,
        DisplayName: 'Hospital Case Management',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.URE,
          },
        ],
      },
      {
        DisplayCode: 'QM',
        FunctionCode: MidasFunctions.QAE,
        DisplayName: 'Quality Management',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.QAE,
          },
          {
            FunctionCode: MidasFunctions.QAR,
          },
          {
            FunctionCode: MidasFunctions.DTE,
          },
          {
            FunctionCode: MidasFunctions.CE,
          },
          {
            FunctionCode: MidasFunctions.SE,
          },
          {
            FunctionCode: MidasFunctions.BE,
          },
          {
            FunctionCode: MidasFunctions.NNE,
          },
          {
            FunctionCode: MidasFunctions.OBE,
          },
        ],
      },
      {
        DisplayCode: 'IC',
        FunctionCode: MidasFunctions.IE,
        DisplayName: 'Infection Control',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.IE,
          },
          {
            FunctionCode: MidasFunctions.MICE,
          },
        ],
      },
      {
        DisplayCode: 'RM',
        FunctionCode: MidasFunctions.RE,
        DisplayName: 'Risk Management',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.PRE,
          },
          {
            FunctionCode: MidasFunctions.RE,
          },
        ],
      },
      {
        FunctionCode: MidasFunctions.ANGFE,
      },
    ];

    for (let cmFunction of result) {
      this.applyFunctionProperty(cmFunction);
    }

    return result;
  }

  /** Navigation Sub Menu for Application Header Form Designer Dropdown's submenu RDE */
  public getFormDesignerNavigationSubMenu(): CMFunction[] {
    let result = [
      {
        FunctionCode: MidasFunctions.FD,
        DisplayName: 'Focus Definition',
        DisplayCode: 'RDEDP',
      },
      {
        DisplayCode: 'ESD',
        FunctionCode: MidasFunctions.ESD,
        DisplayName: 'User Fields Definition',
      },
      {
        DisplayCode: 'RDEDR',
        FunctionCode: MidasFunctions.RDEDR,
        DisplayName: 'Remote Data Entry Definition',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.RDEDR,
            DisplayName: 'Risk',
            DisplayCode: 'RDEDR',
          },
          {
            DisplayCode: 'RDEDP',
            FunctionCode: MidasFunctions.RDEDP,
            DisplayName: 'Patient Relation',
          },
          {
            FunctionCode: MidasFunctions.RDEEHE,
            DisplayName: 'Employee Health',
            DisplayCode: 'RDEEHE',
          },
          {
            FunctionCode: MidasFunctions.RDEP,
            DisplayName: 'Parameter',
            DisplayCode: 'RDEP',
          },
        ],
      },
    ];
    for (let cmFunction of result) {
      this.applyFunctionProperty(cmFunction);
    }
    return result;
  }

  /** Navigation Menu for Application Header Lookup Dropdown
   * Entries with no submenues loaded from functionList
   * @return JSON Array of Navigation Menu with no permissions filters
   */
  public getLookupNavigationMenu(): CMFunction[] {
    let result = [
      {
        FunctionCode: MidasFunctions.NAV,
      },
      /*  {
        FunctionCode: MidasFunctions.REGI,
      }, */
      {
        DisplayCode: 'RG',
        FunctionCode: MidasFunctions.REG,
        DisplayName: 'Registration',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.AUI,
          },
          {
            FunctionCode: MidasFunctions.MRELI,
          },
          {
            FunctionCode: MidasFunctions.REGI,
          },
        ],
      },
      {
        DisplayCode: 'EN',
        FunctionCode: MidasFunctions.EI,
        DisplayName: 'Encounter',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.DI,
          },
          {
            FunctionCode: MidasFunctions.EI,
          },
          {
            FunctionCode: MidasFunctions.OBSVI,
          },
        ],
      },
      {
        DisplayCode: 'CM',
        FunctionCode: MidasFunctions.URI,
        DisplayName: 'Hospital Case Management',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.URI,
          },
        ],
      },
      {
        DisplayCode: 'QM',
        FunctionCode: MidasFunctions.QAI,
        DisplayName: 'Quality Management',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.QAI,
          },
          {
            FunctionCode: MidasFunctions.QARI,
          },
          {
            FunctionCode: MidasFunctions.DTI,
          },
          {
            FunctionCode: MidasFunctions.CI,
          },
          {
            FunctionCode: MidasFunctions.SI,
          },
          {
            FunctionCode: MidasFunctions.BI,
          },
          {
            FunctionCode: MidasFunctions.NNI,
          },
          {
            FunctionCode: MidasFunctions.OBI,
          },
        ],
      },
      {
        DisplayCode: 'IC',
        FunctionCode: MidasFunctions.II,
        DisplayName: 'Infection Control',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.II,
          },
          {
            FunctionCode: MidasFunctions.MICI,
          },
        ],
      },
      {
        DisplayCode: 'RM',
        FunctionCode: MidasFunctions.RI,
        DisplayName: 'Risk Management',
        SubMenus: [
          {
            FunctionCode: MidasFunctions.PRI,
          },
          {
            FunctionCode: MidasFunctions.RI,
          },
        ],
      },
      {
        FunctionCode: MidasFunctions.ANGFI,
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

      if (!template) {
        throw new Error(`Function ${cmFunction.FunctionCode} not found in functionList`);
      }

      Object.assign(cmFunction, template);

      if (!cmFunction.LookupOptions?.LookupTitle) {
        if (!cmFunction.LookupOptions) {
          cmFunction.LookupOptions = {};
        }
        cmFunction.LookupOptions.LookupTitle = cmFunction.DisplayName.replace(' Inquiry', '');
      }

      cmFunction.DisplayName = cmFunction.DisplayName.replace(' Entry', '').replace(' Inquiry', '');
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
CDBM: 0
CDBMR: 0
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
DINP: 0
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
ERE: 0
ERI: 0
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
FLOAD: 0
FM: 0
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
FSE: 0
GIND: 0
GINDD: 0
GRPT: 0
HPM: 0
IE: 0
IFDM: 0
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
LOAD: 0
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
MVENC: 0
NAV: 0
NHSN: 0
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
OBSVE: 0
OBSVI: 0
ODBCPW: 0
ODEL: 0
OIG: 0
OUTB: 0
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
PMHE: 0
PMHI: 0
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
ROLEMT: 0
RPD: 0
RPP: 0
RPTRK: 0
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
STDW: 0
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
