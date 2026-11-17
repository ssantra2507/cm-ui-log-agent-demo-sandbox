/* eslint-disable @typescript-eslint/dot-notation */
import {
  MidasFunctions,
  SmarTrackWorklist,
  SmarTrackWorklistColumn,
  SmarTrackWorklistColumnType,
} from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/public-api';

type WorklistColumnLookup = {
  ColumnType: SmarTrackWorklistColumnType;
  IsPatientRow: boolean;
  AssociatedFunctions: MidasFunctions[];
};

/** Worklist Column class is a helper class used as a lookup table for the column information and to provide some layout guidance for the worklist. */
export class WorklistColumns {
  /** Column Lookup contains all information for the lookup table to cross-reference the column types to the actual data object.
   * TODO .Net Comments removed once confirmed this logic works.
   */
  private ColumnLookup: WorklistColumnLookup[] = [
    {
      ColumnType: SmarTrackWorklistColumnType.ADAppealDate,
      IsPatientRow: false,
      AssociatedFunctions: ['URAD', 'URADI'],
      [SmarTrackWorklistColumnType.ADAppealDate]: 'AdAppealDate',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ADAppealDueDate,
      IsPatientRow: false,
      AssociatedFunctions: ['URAD', 'URADI'],
      [SmarTrackWorklistColumnType.ADAppealDueDate]: 'AdAppealDueDate',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ADAppealStatus,
      IsPatientRow: false,
      AssociatedFunctions: ['URAD', 'URADI'],
      [SmarTrackWorklistColumnType.ADAppealStatus]: 'AdAppealStatus',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ADDenialDate,
      IsPatientRow: false,
      AssociatedFunctions: ['URAD', 'URADI'],
      [SmarTrackWorklistColumnType.ADDenialDate]: 'AdDenialDate',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ADStartDate,
      IsPatientRow: false,
      AssociatedFunctions: ['URAD', 'URADI'],
      [SmarTrackWorklistColumnType.ADStartDate]: 'AdStartDate',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ADType,
      IsPatientRow: false,
      AssociatedFunctions: ['URAD', 'URADI'],
      [SmarTrackWorklistColumnType.ADType]: 'AdType',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ADMSrc,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
      [SmarTrackWorklistColumnType.ADMSrc]: 'AdmSrc',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.AdmitDate,
      IsPatientRow: true,
      AssociatedFunctions: [],
      [SmarTrackWorklistColumnType.AdmitDate]: 'AdmitDate',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.AdmittingPhysician,
      IsPatientRow: true,
      AssociatedFunctions: [],
      [SmarTrackWorklistColumnType.AdmittingPhysician]: 'AdmittingPhysician',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.AdmitStatus,
      IsPatientRow: true,
      AssociatedFunctions: [],
      [SmarTrackWorklistColumnType.AdmitStatus]: 'AdmitStatus',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.Notes,
      IsPatientRow: true,
      AssociatedFunctions: [],
      [SmarTrackWorklistColumnType.Notes]: 'Notes',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.AttendingPhysician,
      IsPatientRow: true,
      AssociatedFunctions: [],
      [SmarTrackWorklistColumnType.AttendingPhysician]: 'AttendingPhysician',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.AuthDate,
      IsPatientRow: false,
      AssociatedFunctions: ['AUE', 'AUI'],
      [SmarTrackWorklistColumnType.AuthDate]: 'AuthDate',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.AuthNo,
      IsPatientRow: false,
      AssociatedFunctions: ['AUE', 'AUI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.AuthService,
      IsPatientRow: false,
      AssociatedFunctions: ['AUE', 'AUI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.AuthServiceType,
      IsPatientRow: false,
      AssociatedFunctions: ['AUE', 'AUI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.BBComp,
      IsPatientRow: false,
      AssociatedFunctions: ['BE', 'BI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.BBOrderType,
      IsPatientRow: false,
      AssociatedFunctions: ['BE', 'BI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CCAssessment,
      IsPatientRow: false,
      AssociatedFunctions: ['CMGAE', 'CMGAI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CCAssessmentDate,
      IsPatientRow: false,
      AssociatedFunctions: ['CMGAE', 'CMGAI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CCCategory,
      IsPatientRow: false,
      AssociatedFunctions: ['CMGPE', 'CMGPI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CCEpisode,
      IsPatientRow: true,
      AssociatedFunctions: ['CMGE', 'CMGI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CCEpisodeDate,
      IsPatientRow: true,
      AssociatedFunctions: ['CMGE', 'CMGI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CCIssue,
      IsPatientRow: false,
      AssociatedFunctions: ['CMGPE', 'CMGPI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CCIssueDate,
      IsPatientRow: false,
      AssociatedFunctions: ['CMGPE', 'CMGPI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CCProblem,
      IsPatientRow: false,
      AssociatedFunctions: ['CMGPE', 'CMGPI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CCRefAgency,
      IsPatientRow: false,
      AssociatedFunctions: ['CMGRE', 'CMGRI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CCRefDate,
      IsPatientRow: false,
      AssociatedFunctions: ['CMGRE', 'CMGRI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CCRefType,
      IsPatientRow: false,
      AssociatedFunctions: ['CMGRE', 'CMGRI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CDDateQualified,
      IsPatientRow: false,
      AssociatedFunctions: [],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CDGoalDrg,
      IsPatientRow: false,
      AssociatedFunctions: ['CDIE', 'CDII'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CDInitDrg,
      IsPatientRow: false,
      AssociatedFunctions: ['CDIE', 'CDII'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CDPendingReason,
      IsPatientRow: false,
      AssociatedFunctions: ['CDIE', 'CDII'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CDQryResp,
      IsPatientRow: false,
      AssociatedFunctions: ['CDIE', 'CDII'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CDQrySub,
      IsPatientRow: false,
      AssociatedFunctions: ['CDIE', 'CDII'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CDQryType,
      IsPatientRow: false,
      AssociatedFunctions: ['CDIE', 'CDII'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CDWorkDrg,
      IsPatientRow: false,
      AssociatedFunctions: ['CDIE', 'CDII'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CEPayer,
      IsPatientRow: false,
      AssociatedFunctions: ['URC', 'URCI'],
      [SmarTrackWorklistColumnType.CEPayer]: 'CEPayer',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CEStatus,
      IsPatientRow: false,
      AssociatedFunctions: ['URC', 'URCI'],
      [SmarTrackWorklistColumnType.CEStatus]: 'CeStatus',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CEType,
      IsPatientRow: false,
      AssociatedFunctions: ['URC', 'URCI'],
      [SmarTrackWorklistColumnType.CEType]: 'CeType',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMDept,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
      [SmarTrackWorklistColumnType.CMDept]: 'CMDept',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMEnteredDt,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
      [SmarTrackWorklistColumnType.CMEnteredDt]: 'CMEnteredDt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMEventDt,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
      [SmarTrackWorklistColumnType.CMEventDt]: 'CMEventDt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMFac,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
      [SmarTrackWorklistColumnType.CMFac]: 'CMFac',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMFiledDt,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
      [SmarTrackWorklistColumnType.CMFiledDt]: 'CMFiledDt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMInjType,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
      [SmarTrackWorklistColumnType.CMInjType]: 'CMInjType',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMLegalType,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
      [SmarTrackWorklistColumnType.CMLegalType]: 'CMLegalType',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMNo,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
      [SmarTrackWorklistColumnType.CMNo]: 'CMNo',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMPlaintiff,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
      [SmarTrackWorklistColumnType.CMPlaintiff]: 'CMPlaintiff',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMServedDt,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
      [SmarTrackWorklistColumnType.CMServedDt]: 'CMServedDt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMType,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
      [SmarTrackWorklistColumnType.CMType]: 'CMType',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRCareDate,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRCareDate]: 'CrCareDate',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRCDIGLOS,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRCDIGLOS]: 'CrCDIGLOS',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRCDIWorkDRG,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRCDIWorkDRG]: 'CrCDIWorkDRG',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRCWGLOS,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRCWGLOS]: 'CrCWGlos',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRDateTimeQual,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRDateTimeQual]: 'CrDateTimeQual',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRDispositionDate,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRDispositionDate]: 'CrDispositionDate',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRDispositionTime,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRDispositionTime]: 'CrDispositionTime',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRDrg,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRDrg]: 'CrDrg',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRDxCat,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRDxCat]: 'CrDxCat',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRGlCDay,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRGlCDay]: 'CrGlCday',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRGlDoc,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRGlDoc]: 'CRGlDoc',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRCWGuidelineName,
      IsPatientRow: false,
      AssociatedFunctions: [],
      [SmarTrackWorklistColumnType.CRCWGuidelineName]: 'CrGlName',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRGlStat,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRGlStat]: 'CrGlStat',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRHcmDx,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRHcmDx]: 'CrHcmDx',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CrHcmPx,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CrHcmPx]: 'CrHcmPx',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRInterQualCritStatus,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRInterQualCritStatus]: 'CrInterQualCritStatus',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRInterQualCritSubset,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRInterQualCritSubset]: 'CrInterQualCritSubset',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRInterQualOutcome,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRInterQualOutcome]: 'CrInterQualOutcome',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRInterQualPriority,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRInterQualPriority]: 'CrInterQualPriority',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRInterQualRevStatus,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRInterQualRevStatus]: 'CrInterQualRevStatus',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRIQEpisodeDay,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRIQEpisodeDay]: 'CrInterQualMRSEpisodeDay',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRIQExpiration,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRIQExpiration]: 'CrInterQualMRSExpiration',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRIQSource,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRIQSource]: 'CrInterQualMRSSource',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRIQCriteriaStatus,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRIQCriteriaStatus]: 'CrInterQualMRSCritStatus',
    },

    {
      ColumnType: SmarTrackWorklistColumnType.CRIQCriteriaSubset,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRIQCriteriaSubset]: 'CrInterQualMRSCritSubSet',
    },

    {
      ColumnType: SmarTrackWorklistColumnType.CRIQOutcome,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRIQOutcome]: 'CrInterQualMRSOutcome',
    },

    {
      ColumnType: SmarTrackWorklistColumnType.CRIQPriority,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRIQPriority]: 'CrInterQualMRSPriority',
    },

    {
      ColumnType: SmarTrackWorklistColumnType.CRIQReviewStatus,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRIQReviewStatus]: 'CrInterQualMRSRevStatus',
    },

    {
      ColumnType: SmarTrackWorklistColumnType.CRLastRvwDate,
      IsPatientRow: true,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRLastRvwDate]: 'CrLastRevDate',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRLoc,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRLoc]: 'CrLoc',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRPA,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRPA]: 'CrPA',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRPADate,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRPADate]: 'CrPADate',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRPADisp,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRPADisp]: 'CrPADisp',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRPAReason,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRPAReason]: 'CrPAReason',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRPATime,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRPATime]: 'CrPATime',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRPendingReason,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRPendingReason]: 'CrPendingReason',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRRe,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRRe]: 'CrRe',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRReviewCat,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRReviewCat]: 'CrReviewCat',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRReviewDate,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRReviewDate]: 'CrReviewDate',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRReviewTime,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
      [SmarTrackWorklistColumnType.CRReviewTime]: 'CrReviewTime',
    },
    {
      // Discharge Module
      ColumnType: SmarTrackWorklistColumnType.DCDisp,
      IsPatientRow: true,
      AssociatedFunctions: ['DC', 'DI'],
      [SmarTrackWorklistColumnType.DCDisp]: 'DCDisp',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DCDrg,
      IsPatientRow: true,
      AssociatedFunctions: ['DC', 'DI'],
      [SmarTrackWorklistColumnType.DCDrg]: 'DCDrg',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DCPrinDx,
      IsPatientRow: true,
      AssociatedFunctions: ['DC', 'DI'],
      [SmarTrackWorklistColumnType.DCPrinDx]: 'DcPrinDx',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DCPrinPx,
      IsPatientRow: true,
      AssociatedFunctions: ['DC', 'DI'],
      [SmarTrackWorklistColumnType.DCPrinPx]: 'DcPrinPx',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DCStDrg,
      IsPatientRow: true,
      AssociatedFunctions: [],
      [SmarTrackWorklistColumnType.DCStDrg]: 'DcStDrg',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DischargeDate,
      IsPatientRow: true,
      AssociatedFunctions: [],
      [SmarTrackWorklistColumnType.DischargeDate]: 'DischargeDate',
    },
    // Discharge Planning
    {
      ColumnType: SmarTrackWorklistColumnType.DpDcDate,
      IsPatientRow: false,
      AssociatedFunctions: ['URDP', 'URDPI'],
      [SmarTrackWorklistColumnType.DpDcDate]: 'DpDcDate',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DPPlc,
      IsPatientRow: false,
      AssociatedFunctions: ['URDP', 'URDPI'],
      [SmarTrackWorklistColumnType.DPPlc]: 'DpPlc',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DTDate,
      IsPatientRow: false,
      AssociatedFunctions: ['DTE', 'DTI'],
      [SmarTrackWorklistColumnType.DTDate]: 'DTDate',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DTDose,
      IsPatientRow: false,
      AssociatedFunctions: ['DTE', 'DTI'],
      [SmarTrackWorklistColumnType.DTDose]: 'DTDose',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DTDrug,
      IsPatientRow: false,
      AssociatedFunctions: ['DTE', 'DTI'],
      [SmarTrackWorklistColumnType.DTDrug]: 'DTDrug',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DTFreq,
      IsPatientRow: false,
      AssociatedFunctions: ['DTE', 'DTI'],
      [SmarTrackWorklistColumnType.DTFreq]: 'DTFreq',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DTRoute,
      IsPatientRow: false,
      AssociatedFunctions: ['DTE', 'DTI'],
      [SmarTrackWorklistColumnType.DTRoute]: 'DTRoute',
    },
    // will add SmartTrackWorklistColumnType when the relevant module is implemented
    {
      ColumnType: SmarTrackWorklistColumnType.EhCdRes,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
      [SmarTrackWorklistColumnType.EhCdRes]: 'EhCdRes',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHCDTest,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
      [SmarTrackWorklistColumnType.EHCDTest]: 'EhCdTest',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHCDTstDate,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
      [SmarTrackWorklistColumnType.EHCDTstDate]: 'EhCdTestDt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHCDTstRes,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
      [SmarTrackWorklistColumnType.EHCDTstRes]: 'EhCdTestRes',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHCDTstResDate,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
      [SmarTrackWorklistColumnType.EHCDTstResDate]: 'EhCdTestResDt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EhCdDt,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
      [SmarTrackWorklistColumnType.EhCdDt]: 'EhCdDt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EhCdTyp,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
      [SmarTrackWorklistColumnType.EhCdTyp]: 'EhCdTyp',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHImAct,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
      [SmarTrackWorklistColumnType.EHImAct]: 'EhImAct',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHImDt,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
      [SmarTrackWorklistColumnType.EHImDt]: 'EhImDt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EhImm,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
      [SmarTrackWorklistColumnType.EhImm]: 'EhImm',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHImNddt,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
      [SmarTrackWorklistColumnType.EHImNddt]: 'EhImnDdt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHTst,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
      [SmarTrackWorklistColumnType.EHTst]: 'EHTst',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHTstDdt,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
      [SmarTrackWorklistColumnType.EHTstDdt]: 'EhTstDdt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHTstAct,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
      [SmarTrackWorklistColumnType.EHTstAct]: 'EhTstAct',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHTstDt,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
      [SmarTrackWorklistColumnType.EHTstDt]: 'EhTstDt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHTstRes,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
      [SmarTrackWorklistColumnType.EHTstRes]: 'EhTstRes',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHTstResDate,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
      [SmarTrackWorklistColumnType.EHTstResDate]: 'EhTstResDate',
    },
    // Encounter Module
    {
      ColumnType: SmarTrackWorklistColumnType.ENCAccommType,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
      [SmarTrackWorklistColumnType.ENCAccommType]: 'EncAccommType',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCAcctNo,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
      [SmarTrackWorklistColumnType.ENCAcctNo]: 'EncAcctNo',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCAdmitTime,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
      [SmarTrackWorklistColumnType.ENCAdmitTime]: 'EncAdmitTime',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCComplaint,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
      [SmarTrackWorklistColumnType.ENCComplaint]: 'EncComplaint',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCCurLos,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
      [SmarTrackWorklistColumnType.ENCCurLos]: 'EncCurLOS',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCDayOfStay,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
      [SmarTrackWorklistColumnType.ENCDayOfStay]: 'EncDayOfStay',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCDischPhys,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
      [SmarTrackWorklistColumnType.ENCDischPhys]: 'EncDischPhys',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCEndTime,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
      [SmarTrackWorklistColumnType.ENCEndTime]: 'EncEndTime',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCFacility,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
      [SmarTrackWorklistColumnType.ENCFacility]: 'EncFacility',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCGmLos,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
      [SmarTrackWorklistColumnType.ENCGmLos]: 'EncGMLOS',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCLos,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
      [SmarTrackWorklistColumnType.ENCLos]: 'EncLOS',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCMRN,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
      [SmarTrackWorklistColumnType.ENCMRN]: 'EncMRN',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCPrimPhys,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
      [SmarTrackWorklistColumnType.ENCPrimPhys]: 'EncPrimPhys',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCPrincPayerType,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
      [SmarTrackWorklistColumnType.ENCPrincPayerType]: 'EncPrincPayerType',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCService,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
      [SmarTrackWorklistColumnType.ENCService]: 'EncService',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCStatus,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
      [SmarTrackWorklistColumnType.ENCStatus]: 'EncStatus',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EncounterTypeName,
      IsPatientRow: true,
      AssociatedFunctions: [],
      [SmarTrackWorklistColumnType.EncounterTypeName]: 'EncounterTypeName',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EncounterType,
      IsPatientRow: true,
      AssociatedFunctions: [],
      [SmarTrackWorklistColumnType.EncounterType]: 'EncounterType',
    },
    // Emergency Module
    {
      ColumnType: SmarTrackWorklistColumnType.ERAdmDx,
      IsPatientRow: false,
      AssociatedFunctions: ['ERE', 'ERI'],
      [SmarTrackWorklistColumnType.ERAdmDx]: 'ErAdmDx',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ERDisp,
      IsPatientRow: false,
      AssociatedFunctions: ['ERE', 'ERI'],
      [SmarTrackWorklistColumnType.ERDisp]: 'ERDisp',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.FSDate,
      IsPatientRow: false,
      AssociatedFunctions: ['FPE', 'FCI', 'FEE', 'FPRI', 'FPRE'],
      [SmarTrackWorklistColumnType.FSDate]: 'FSDate',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.FSName,
      IsPatientRow: false,
      AssociatedFunctions: ['FPE', 'FCI', 'FEE', 'FPRI', 'FPRE'],
      [SmarTrackWorklistColumnType.FSName]: 'FSName',
    },
    // Infection Control Module - Will add SmarTrackWorklistColumn when the module is implemented
    {
      ColumnType: SmarTrackWorklistColumnType.IcCucs,
      IsPatientRow: false,
      AssociatedFunctions: ['IE', 'II'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ICCulSite,
      IsPatientRow: false,
      AssociatedFunctions: ['IE', 'II'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ICDiag,
      IsPatientRow: false,
      AssociatedFunctions: ['IE', 'II'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.IcDt,
      IsPatientRow: false,
      AssociatedFunctions: ['IE', 'II'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.IcInf,
      IsPatientRow: false,
      AssociatedFunctions: ['IE', 'II'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ICInfTp,
      IsPatientRow: false,
      AssociatedFunctions: ['IE', 'II'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.IcIs,
      IsPatientRow: false,
      AssociatedFunctions: ['IE', 'II'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.IcOrg,
      IsPatientRow: false,
      AssociatedFunctions: ['IE', 'II'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.Location,
      IsPatientRow: true,
      AssociatedFunctions: [],
      [SmarTrackWorklistColumnType.Location]: 'Location',
    },
    // MicroBiology Module - will add when this module is implemented
    {
      ColumnType: SmarTrackWorklistColumnType.MBCollDate,
      IsPatientRow: false,
      AssociatedFunctions: ['MICE', 'MICI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.MBCollTime,
      IsPatientRow: false,
      AssociatedFunctions: ['MICE', 'MICI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.MBCultSite,
      IsPatientRow: false,
      AssociatedFunctions: ['MICE', 'MICI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.MBCultSource,
      IsPatientRow: false,
      AssociatedFunctions: ['MICE', 'MICI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.MBDiagTest,
      IsPatientRow: false,
      AssociatedFunctions: ['MICE', 'MICI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.MBId,
      IsPatientRow: false,
      AssociatedFunctions: ['MICE', 'MICI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.MBOrganism,
      IsPatientRow: false,
      AssociatedFunctions: ['MICE', 'MICI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.MBResStatus,
      IsPatientRow: false,
      AssociatedFunctions: ['MICE', 'MICI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.MBRevStatus,
      IsPatientRow: false,
      AssociatedFunctions: ['MICE', 'MICI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.MBSuscAntiMicr,
      IsPatientRow: false,
      AssociatedFunctions: ['MICE', 'MICI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.MBSuscSensitivity,
      IsPatientRow: false,
      AssociatedFunctions: ['MICE', 'MICI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.MBSuscValue,
      IsPatientRow: false,
      AssociatedFunctions: ['MICE', 'MICI'],
    },
    // Neonatal Module - Will add later
    {
      ColumnType: SmarTrackWorklistColumnType.NNApgar1,
      IsPatientRow: false,
      AssociatedFunctions: ['NNE', 'NNI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.NNApgar10,
      IsPatientRow: false,
      AssociatedFunctions: ['NNE', 'NNI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.NNApgar5,
      IsPatientRow: false,
      AssociatedFunctions: ['NNE', 'NNI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.NNWt,
      IsPatientRow: false,
      AssociatedFunctions: ['NNE', 'NNI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.NeonatalDisposition,
      IsPatientRow: false,
      AssociatedFunctions: ['NNE', 'NNI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.NeonatalTransferHosp,
      IsPatientRow: false,
      AssociatedFunctions: ['NNE', 'NNI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.NextReview,
      IsPatientRow: false,
      AssociatedFunctions: [],
      [SmarTrackWorklistColumnType.NextReview]: 'NextReview',
    },
    //Obsterics Module
    {
      ColumnType: SmarTrackWorklistColumnType.OBDelDate,
      IsPatientRow: false,
      AssociatedFunctions: ['OBE', 'OBI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.OBDelType,
      IsPatientRow: false,
      AssociatedFunctions: ['OBE', 'OBI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.OSComp,
      IsPatientRow: false,
      AssociatedFunctions: ['OBSVE', 'OBSVI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.OSDisp,
      IsPatientRow: false,
      AssociatedFunctions: ['OBSVE', 'OBSVI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.Patient,
      IsPatientRow: true,
      AssociatedFunctions: [],
      [SmarTrackWorklistColumnType.Patient]: 'Patient',
    },
    // Registration Module
    {
      ColumnType: SmarTrackWorklistColumnType.PATPrincPayerType,
      IsPatientRow: true,
      AssociatedFunctions: ['REG', 'REGI'],
      [SmarTrackWorklistColumnType.PATPrincPayerType]: 'PatPrincPayerType',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.Payer,
      IsPatientRow: true,
      AssociatedFunctions: [],
      [SmarTrackWorklistColumnType.Payer]: 'Payer',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrAct,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETR', 'PITR'],
      [SmarTrackWorklistColumnType.PrAct]: 'PrAct',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrClsDt,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
      [SmarTrackWorklistColumnType.PrClsDt]: 'PrClsDt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrDisp,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETR', 'PITR'],
      [SmarTrackWorklistColumnType.PrDisp]: 'PrDis',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrDpt,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETR', 'PITR'],
      [SmarTrackWorklistColumnType.PrDpt]: 'PrDpt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrEmp,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETR', 'PITR'],
      [SmarTrackWorklistColumnType.PrEmp]: 'PrEmp',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrEvDt,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
      [SmarTrackWorklistColumnType.PrEvDt]: 'PrEvDt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PRFac,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
      [SmarTrackWorklistColumnType.PRFac]: 'PrFac',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrFluDt,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
      [SmarTrackWorklistColumnType.PrFluDt]: 'PrFluDt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrIs,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
      [SmarTrackWorklistColumnType.PrIs]: 'PrIs',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrLoc,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
      [SmarTrackWorklistColumnType.PrLoc]: 'PrLoc',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrNo,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
      [SmarTrackWorklistColumnType.PrNo]: 'PrNo',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PROut,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETO', 'PITO'],
      [SmarTrackWorklistColumnType.PROut]: 'PrOut',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrRcDt,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
      [SmarTrackWorklistColumnType.PrRcDt]: 'PrRcDt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrReviewer,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETR', 'PITR'],
      [SmarTrackWorklistColumnType.PrReviewer]: 'PrReviewer',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrSig,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
      [SmarTrackWorklistColumnType.PrSig]: 'PrSig',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrSta,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
      [SmarTrackWorklistColumnType.PrSta]: 'PrSta',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrTyp,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
      [SmarTrackWorklistColumnType.PrTyp]: 'PrTyp',
    },
    // Quality Management Module
    {
      ColumnType: SmarTrackWorklistColumnType.QmDesc,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
      [SmarTrackWorklistColumnType.QmDesc]: 'QmDesc',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmEvDt,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
      [SmarTrackWorklistColumnType.QmEvDt]: 'QmEvDt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmEvt,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
      [SmarTrackWorklistColumnType.QmEvt]: 'QmEvt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmInfSrc,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
      [SmarTrackWorklistColumnType.QmInfSrc]: 'QmInfSrc',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmIQCritStatus,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
      [SmarTrackWorklistColumnType.QmIQCritStatus]: 'QmIQCritStatus',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmIQCritSubset,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
      [SmarTrackWorklistColumnType.QmIQCritSubset]: 'QmIQCritSubset',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmIQRevStatus,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
      [SmarTrackWorklistColumnType.QmIQRevStatus]: 'QmIQRevStatus',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmPhysician,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
      [SmarTrackWorklistColumnType.QmPhysician]: 'QmPhysician',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmPhysType,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
      [SmarTrackWorklistColumnType.QmPhysType]: 'QmPhysType',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmService,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
      [SmarTrackWorklistColumnType.QmService]: 'QmService',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmDisposition,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
      [SmarTrackWorklistColumnType.QmDisposition]: 'QmDisposition',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmNo,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
      [SmarTrackWorklistColumnType.QmNo]: 'QmNo',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QMOutc,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
      [SmarTrackWorklistColumnType.QMOutc]: 'QmOutc',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmRefDt,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
      [SmarTrackWorklistColumnType.QmRefDt]: 'QmRefDt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmSig,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
      [SmarTrackWorklistColumnType.QmSig]: 'QmSig',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmLoc,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
      [SmarTrackWorklistColumnType.QmLoc]: 'QmLoc',
    },
    // Risk Management
    {
      ColumnType: SmarTrackWorklistColumnType.RmDc,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
      [SmarTrackWorklistColumnType.RmDc]: 'RmDc',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RmEdt,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
      [SmarTrackWorklistColumnType.RmEdt]: 'RmEdt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RmEntBy,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
      [SmarTrackWorklistColumnType.RmEntBy]: 'RmEntBy',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RMEpRtDpt,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETR', 'RITR'],
      [SmarTrackWorklistColumnType.RMEpRtDpt]: 'RmEpRTdpt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RmEpRefDpt,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETR', 'RITR'],
      [SmarTrackWorklistColumnType.RmEpRefDpt]: 'RmEpRefDpt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RmFac,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
      [SmarTrackWorklistColumnType.RmFac]: 'RmFac',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RMInfSrc,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
      [SmarTrackWorklistColumnType.RMInfSrc]: 'RmInfSrc',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RmLoc,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
      [SmarTrackWorklistColumnType.RmLoc]: 'RmLoc',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RmNo,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
      [SmarTrackWorklistColumnType.RmNo]: 'RmNo',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RmRdt,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
      [SmarTrackWorklistColumnType.RmRdt]: 'RmRdt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RMRefAct,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETR', 'RITR'],
      [SmarTrackWorklistColumnType.RMRefAct]: 'RmRefAct',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RMRefDisp,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETR', 'RITR'],
      [SmarTrackWorklistColumnType.RMRefDisp]: 'RmRefDisp',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RMRefFemp,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETR', 'RITR'],
      [SmarTrackWorklistColumnType.RMRefFemp]: 'RMRefFemp',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RMRefTEmp,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETR', 'RITR'],
      [SmarTrackWorklistColumnType.RMRefTEmp]: 'RmRefTemp',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RmSig,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
      [SmarTrackWorklistColumnType.RmSig]: 'RmSig',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RMStatus,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
      [SmarTrackWorklistColumnType.RMStatus]: 'RmStatus',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RmTyp,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
      [SmarTrackWorklistColumnType.RmTyp]: 'RmTyp',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.Room,
      IsPatientRow: true,
      AssociatedFunctions: [],
      [SmarTrackWorklistColumnType.Room]: 'Room',
    },
    //SupportSevice
    {
      ColumnType: SmarTrackWorklistColumnType.SSAgen,
      IsPatientRow: false,
      AssociatedFunctions: ['URSE', 'URSI'],
      [SmarTrackWorklistColumnType.SSAgen]: 'SsAgen',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.SSAgenStatu,
      IsPatientRow: false,
      AssociatedFunctions: ['URSE', 'URSI'],
      [SmarTrackWorklistColumnType.SSAgenStatu]: 'SSAgenStatu',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.SSEnteredDate,
      IsPatientRow: false,
      AssociatedFunctions: ['URSE', 'URSI'],
      [SmarTrackWorklistColumnType.SSEnteredDate]: 'SSEnteredDate',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.SSRefStatu,
      IsPatientRow: false,
      AssociatedFunctions: ['URSE', 'URSI'],
      [SmarTrackWorklistColumnType.SSRefStatu]: 'SSRefStatu',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.SsSrv,
      IsPatientRow: false,
      AssociatedFunctions: ['URSE', 'URSI'],
      [SmarTrackWorklistColumnType.SsSrv]: 'SsSrv',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.SsType,
      IsPatientRow: false,
      AssociatedFunctions: ['URSE', 'URSI'],
      [SmarTrackWorklistColumnType.SsType]: 'SsType',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.SuAnsTyp,
      IsPatientRow: false,
      AssociatedFunctions: ['SE', 'SI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.SuDt,
      IsPatientRow: false,
      AssociatedFunctions: ['SE', 'SI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.SuPro,
      IsPatientRow: false,
      AssociatedFunctions: ['SE', 'SI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.SuSpec,
      IsPatientRow: false,
      AssociatedFunctions: ['SE', 'SI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.SuSur,
      IsPatientRow: false,
      AssociatedFunctions: ['SE', 'SI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.UserPriority,
      IsPatientRow: true,
      AssociatedFunctions: [],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.WcDt,
      IsPatientRow: false,
      AssociatedFunctions: ['WKCPE', 'WKCPI'],
      [SmarTrackWorklistColumnType.WcDt]: 'WcDt',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.WcExp,
      IsPatientRow: false,
      AssociatedFunctions: ['WKCPE', 'WKCPI'],
      [SmarTrackWorklistColumnType.WcExp]: 'WcExp',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.WcIll,
      IsPatientRow: false,
      AssociatedFunctions: ['WKCPE', 'WKCPI'],
      [SmarTrackWorklistColumnType.WcIll]: 'WcIll',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.WCInjLoc,
      IsPatientRow: false,
      AssociatedFunctions: ['WKCPE', 'WKCPI'],
      [SmarTrackWorklistColumnType.WCInjLoc]: 'WcInjLoc',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.WcInjTyp,
      IsPatientRow: false,
      AssociatedFunctions: ['WKCPE', 'WKCPI'],
      [SmarTrackWorklistColumnType.WcInjTyp]: 'WcInjTyp',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.WcNo,
      IsPatientRow: false,
      AssociatedFunctions: ['WKCPE', 'WKCPI'],
      [SmarTrackWorklistColumnType.WcNo]: 'WcNo',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.WCObjSub,
      IsPatientRow: false,
      AssociatedFunctions: ['WKCPE', 'WKCPI'],
      [SmarTrackWorklistColumnType.WCObjSub]: 'WCObjSub',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.WcOshaTy,
      IsPatientRow: false,
      AssociatedFunctions: ['WKCPE', 'WKCPI'],
      [SmarTrackWorklistColumnType.WcOshaTy]: 'WcOshaTy',
    },
    {
      ColumnType: SmarTrackWorklistColumnType.WcPrivacyCase,
      IsPatientRow: false,
      AssociatedFunctions: ['WKCPE', 'WKCPI'],
      [SmarTrackWorklistColumnType.WcPrivacyCase]: 'WcPrivacyCase',
    },
  ];

  /** ColumnLookup indexed by ColumnType, built on first use. GetItemWithRow is called 2-3 times per
   *  worklist cell on every change-detection pass, so a linear find over ColumnLookup added up. */
  private columnLookupIndex: Map<SmarTrackWorklistColumnType, WorklistColumnLookup>;

  private lookupColumn(columnType: SmarTrackWorklistColumnType): WorklistColumnLookup | undefined {
    if (!this.columnLookupIndex) {
      this.columnLookupIndex = new Map();
      for (const entry of this.ColumnLookup) {
        // Keep the first entry per type, matching Array.find.
        if (!this.columnLookupIndex.has(entry.ColumnType)) {
          this.columnLookupIndex.set(entry.ColumnType, entry);
        }
      }
    }
    return this.columnLookupIndex.get(columnType);
  }

  /** GetItemWithRow returns back the data object from the worklist row given the column type and returns an empty string if it is not on the right row.
   * When something is not found, a console message is logged stating which column did not exist.
   * @param data is a JSON array of data/value pairs
   * @param columnType is the column type from the column settings.
   * @param patientRow is a boolean value which if this is the patient header row is true, if it is a worklist row then false.
   * @return empty string if not found, the data if a proper lookup is performed.
   */

  public GetItemWithRow(data: SmarTrackWorklist, columnType: SmarTrackWorklistColumnType, patientRow: boolean): string {
    if (columnType === SmarTrackWorklistColumnType.Patient && !patientRow) {
      return data.WorklistText;
    }

    if (columnType === SmarTrackWorklistColumnType.CRLastRvwDate && patientRow) {
      return data['CrLastRevDate'] ?? '';
    }
    if (columnType === SmarTrackWorklistColumnType.NextReview && !patientRow) {
      // Next Review Date shows the date control
      return '';
    }
    const items = this.lookupColumn(columnType);
    if (!items) {
      return '';
    }
    if (patientRow && items.IsPatientRow) {
      return data[items[columnType as string]] as string;
    }
    if (!patientRow && !items.IsPatientRow) {
      return data[items[columnType as string]] as string;
    }
  }

  /** code will filter out columns for which the user does not have security */
  FilterColumnsForSecurity(columns: SmarTrackWorklistColumn[], authenticationService: AuthenticationService) {
    for (let i = columns.length - 1; i >= 0; i--) {
      let bShow = false;

      // The following fields are always hidden:
      let isAlwaysHidden = false;
      switch (columns[i].ColumnType) {
        case SmarTrackWorklistColumnType.MBId:
        // case 'MB-ID':
        case SmarTrackWorklistColumnType.MBCollTime:
        // case 'MB_Coll_Time':
        case SmarTrackWorklistColumnType.MBResStatus:
        // case 'MB-RES-STATUS':
        case SmarTrackWorklistColumnType.MBRevStatus:
        // case 'MB-REV-STATUS':
        case SmarTrackWorklistColumnType.MBSuscAntiMicr:
        // case 'MB-SUSC-ANTIMICR':
        case SmarTrackWorklistColumnType.MBSuscSensitivity:
        // case 'MB-SUSC-SENSITIVITY':
        case SmarTrackWorklistColumnType.MBSuscValue:
          // case 'MB-SUSC-VALUE':
          bShow = false;
          isAlwaysHidden = true;
      }

      if (!isAlwaysHidden) {
        const item = this.lookupColumn(columns[i].ColumnType);
        if (item) {
          if (item.AssociatedFunctions) {
            if (item.AssociatedFunctions.length > 0) {
              for (const associatedFunction of item.AssociatedFunctions) {
                if (authenticationService.hasFunctionOrWorklistFunctionSecurity(associatedFunction)) {
                  bShow = true;
                  break; // exit for
                }
              }
            } else {
              bShow = true;
            } // no associated functions means we don't restrict this field
          } else {
            bShow = true;
          } // no associated functions means we don't restrict this field
        } else {
          bShow = false;
          console.log('Unable to find lookup for: ' + columns[i].ColumnType);
        }
      }
      // remove hidden items.
      if (!bShow) {
        columns.splice(i, 1);
      }
    }
    return columns;
  }
}

/** WorklistUtilities class is a helper class used for all worklist utility functions to clean up component code. */
export class WorklistUtilities {
  /** getMissingEpisodeError returns missing episode message given function code and text value.
   * @param functionCode - string - The Access Function Rule for the entry
   * @param TextValue - string - The text value for displaying an error regarding the element in question.
   * @returns - string - error message to provide to modal code.
   */
  public getMissingEpisodeError(functionCode: MidasFunctions, TextValue: string = ''): string {
    let errorMessage = TextValue === '' ? 'does not exist.' : 'for (' + TextValue + ') does not exist.';
    switch (functionCode) {
      case 'FPRE':
      case 'FPRI':
        errorMessage = 'Process Focus episode ' + errorMessage;
        return errorMessage;
      case 'PRE':
      case 'PRI':
        errorMessage = 'The selected Patient Relations Episode ' + errorMessage;
        return errorMessage;
      case 'RE':
      case 'RI':
        errorMessage = 'The selected Risk Management Episode ' + errorMessage;
        return errorMessage;
      case 'CME':
      case 'CMI':
        // Future Functionality - If Not MidasObj.Server.DictOIDExists(ServerClasses.Dictionary.ClaimsManagement_19, objT.NonPatientOID) Then
        errorMessage = 'The selected Claims Management Episode ' + errorMessage;
        return errorMessage;
      case 'EMHE':
      case 'EMHI':
        // Future Functionality - If Not MidasObj.Server.DictOIDExists(ServerClasses.Dictionary.ClaimsManagement_19, objT.NonPatientOID) Then
        errorMessage = 'The selected Employee Health Episode ' + errorMessage;
        return errorMessage;
      case 'WKCPE':
      case 'WKCPI':
        // Future Functionality - If Not MidasObj.Server.DictOIDExists(ServerClasses.Dictionary.ClaimsManagement_19, objT.NonPatientOID) Then
        errorMessage = `The selected Worker's Compensation Episode ${errorMessage}`;
        return errorMessage;
      default:
        return 'Cannot locate Item';
    }
  }

  /** matchingPatients checks to see if the two patient records passed in are for the same patient
   * @param rec1 - any : the first record
   * @param rec2 - any : the second record
   * @returns boolean - True if they are the same patient, false if not.
   */
  matchingPatients(rec1, rec2): boolean {
    return (
      rec1.PatientOID &&
      rec2.PatientOID &&
      rec1.EncounterOID &&
      rec2.EncounterOID &&
      rec1.PatientOID === rec2.PatientOID &&
      rec1.EncounterOID === rec2.EncounterOID
    );
  }

  /** matchingPatients checks to see if the two records passed in are for the same non-patient
   * @param rec1 - any : the first record
   * @param rec2 - any : the second record
   * @returns boolean - True if they are the same nonpatient, false if not.
   */
  matchingNonPatients(rec1, rec2): boolean {
    return rec1.NonPatientID && rec2.NonPatientID && rec1.PatientName === rec2.PatientName;
  }
}

/** Frozen Column Definitions interface holds a single variable which describes both frozen and unfrozen columns.  Used for the frozen column moving directive. */
export interface FrozenColumnDefinitions {
  /** frozen property is an array of column definitions which store the currently frozen columns  */
  frozen: SmarTrackWorklistColumn[];
  /** unfrozen property is an array of column definitions which store the currently unfrozen columns  */
  unfrozen: SmarTrackWorklistColumn[];
}
/** SortSettings interface defines the object used in the worklist for column sorting definitions */
export interface SortSettings {
  /** SortBy is the column name equivalent to ColumnDefinition.ColumnType */
  SortBy: string;
  /** SortOrder is the sorting direction for this column. */
  SortOrder: number;
}

/** ColumnSettings interface defines the column settings object used in Worklist Column Configuration */
export interface ColumnSettings {
  /** IncompleteWorklistsOnly defines the state of the checkbox for the Incomplete Worklists Only flag. */
  IncompleteWorklistsOnly: string;
  /** Columns are the array of visible and non-visible columns */
  Columns: SmarTrackWorklistColumn[];
  /** Sort Settings define the Worklist Sort Order if any.  There should always be 3 items in this array. */
  SortSettings: SortSettings[];
}
