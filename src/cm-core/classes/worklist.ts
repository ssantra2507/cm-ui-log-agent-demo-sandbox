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
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ADAppealDueDate,
      IsPatientRow: false,
      AssociatedFunctions: ['URAD', 'URADI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ADAppealStatus,
      IsPatientRow: false,
      AssociatedFunctions: ['URAD', 'URADI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ADDenialDate,
      IsPatientRow: false,
      AssociatedFunctions: ['URAD', 'URADI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ADStartDate,
      IsPatientRow: false,
      AssociatedFunctions: ['URAD', 'URADI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ADType,
      IsPatientRow: false,
      AssociatedFunctions: ['URAD', 'URADI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ADMSrc,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.AdmitDate,
      IsPatientRow: true,
      AssociatedFunctions: [],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.AdmittingPhysician,
      IsPatientRow: true,
      AssociatedFunctions: [],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.AdmitStatus,
      IsPatientRow: true,
      AssociatedFunctions: [],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.AttendingPhysician,
      IsPatientRow: true,
      AssociatedFunctions: [],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.AuthDate,
      IsPatientRow: false,
      AssociatedFunctions: ['AUE', 'AUI'],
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
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CEStatus,
      IsPatientRow: false,
      AssociatedFunctions: ['URC', 'URCI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CEType,
      IsPatientRow: false,
      AssociatedFunctions: ['URC', 'URCI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMDept,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMEnteredDt,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMEventDt,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMFac,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMFiledDt,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMInjType,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMLegalType,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMNo,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMPlaintiff,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMServedDt,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CMType,
      IsPatientRow: false,
      AssociatedFunctions: ['CME', 'CMI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRCareDate,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRCDIGLOS,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRCDIWorkDRG,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRCWGLOS,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRDateTimeQual,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRDispositionDate,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRDispositionTime,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRDrg,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRDxCat,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRGlCDay,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRGlDoc,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRCWGuidelineName,
      IsPatientRow: false,
      AssociatedFunctions: [],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRGlStat,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRHcmDx,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CrHcmPx,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRInterQualCritStatus,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRInterQualCritSubset,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRInterQualOutcome,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRInterQualPriority,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRInterQualRevStatus,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRIQEpisodeDay,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRIQExpiration,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRIQSource,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRIQCriteriaStatus,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },

    {
      ColumnType: SmarTrackWorklistColumnType.CRIQCriteriaSubset,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },

    {
      ColumnType: SmarTrackWorklistColumnType.CRIQOutcome,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },

    {
      ColumnType: SmarTrackWorklistColumnType.CRIQPriority,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },

    {
      ColumnType: SmarTrackWorklistColumnType.CRIQReviewStatus,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },

    {
      ColumnType: SmarTrackWorklistColumnType.CRLastRvwDate,
      IsPatientRow: true,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRLoc,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRPA,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRPADate,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRPADisp,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRPAReason,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRPATime,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRPendingReason,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRRe,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRReviewCat,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRReviewDate,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRReviewTime,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRReviewTime,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRReviewTime,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRReviewTime,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRReviewTime,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.CRReviewTime,
      IsPatientRow: false,
      AssociatedFunctions: ['URE', 'URI'],
    },

    {
      ColumnType: SmarTrackWorklistColumnType.DCDisp,
      IsPatientRow: true,
      AssociatedFunctions: ['DC', 'DI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DCDrg,
      IsPatientRow: true,
      AssociatedFunctions: ['DC', 'DI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DCPrinDx,
      IsPatientRow: true,
      AssociatedFunctions: ['DC', 'DI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DCPrinPx,
      IsPatientRow: true,
      AssociatedFunctions: ['DC', 'DI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DCStDrg,
      IsPatientRow: true,
      AssociatedFunctions: [],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DischargeDate,
      IsPatientRow: true,
      AssociatedFunctions: [],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DpDcDate,
      IsPatientRow: false,
      AssociatedFunctions: ['URDP', 'URDPI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DPPlc,
      IsPatientRow: false,
      AssociatedFunctions: ['URDP', 'URDPI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DTDate,
      IsPatientRow: false,
      AssociatedFunctions: ['DTE', 'DTI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DTDose,
      IsPatientRow: false,
      AssociatedFunctions: ['DTE', 'DTI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DTDrug,
      IsPatientRow: false,
      AssociatedFunctions: ['DTE', 'DTI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DTFreq,
      IsPatientRow: false,
      AssociatedFunctions: ['DTE', 'DTI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.DTRoute,
      IsPatientRow: false,
      AssociatedFunctions: ['DTE', 'DTI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EhCdRes,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHCDTest,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHCDTstDate,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHCDTstRes,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHCDTstResDate,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EhCdDt,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EhCdTyp,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHImAct,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHImDt,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EhImm,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHImNddt,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHTst,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHTstDdt,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHTstAct,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHTstDt,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHTstRes,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EHTstResDate,
      IsPatientRow: false,
      AssociatedFunctions: ['EMHE', 'EMHI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCAccommType,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCAcctNo,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCAdmitTime,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCComplaint,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCCurLos,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCDayOfStay,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCDischPhys,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCEndTime,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCFacility,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCGmLos,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCLos,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCMRN,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCPrimPhys,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCPrincPayerType,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCService,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ENCStatus,
      IsPatientRow: true,
      AssociatedFunctions: ['EE', 'EI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EncounterTypeName,
      IsPatientRow: true,
      AssociatedFunctions: [],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.EncounterType,
      IsPatientRow: true,
      AssociatedFunctions: [],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ERAdmDx,
      IsPatientRow: false,
      AssociatedFunctions: ['ERE', 'ERI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.ERDisp,
      IsPatientRow: false,
      AssociatedFunctions: ['ERE', 'ERI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.FSDate,
      IsPatientRow: false,
      AssociatedFunctions: ['FPE', 'FCI', 'FEE', 'FPRI', 'FPRE'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.FSName,
      IsPatientRow: false,
      AssociatedFunctions: ['FPE', 'FCI', 'FEE', 'FPRI', 'FPRE'],
    },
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
    },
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
    },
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
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PATPrincPayerType,
      IsPatientRow: true,
      AssociatedFunctions: ['REG', 'REGI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.Payer,
      IsPatientRow: true,
      AssociatedFunctions: [],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrAct,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETR', 'PITR'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrClsDt,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrDisp,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETR', 'PITR'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrDpt,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETR', 'PITR'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrEmp,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETR', 'PITR'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrEvDt,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PRFac,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrFluDt,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrIs,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrLoc,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrNo,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PROut,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETO', 'PITO'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrRcDt,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrReviewer,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETR', 'PITR'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrSig,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrSta,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.PrTyp,
      IsPatientRow: false,
      AssociatedFunctions: ['PRE', 'PRI', 'PETG', 'PITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmDesc,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmEvDt,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmEvt,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmInfSrc,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmNo,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QMOutc,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmRefDt,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmSig,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.QmLoc,
      IsPatientRow: false,
      AssociatedFunctions: ['QAE', 'QAI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RmDc,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RmEdt,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RmEntBy,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RMEpRtDpt,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETR', 'RITR'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RmEpRefDpt,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETR', 'RITR'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RmFac,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RMInfSrc,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RmLoc,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RmNo,
      IsPatientRow: true,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RmRdt,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RMRefAct,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETR', 'RITR'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RMRefDisp,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETR', 'RITR'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RMRefFemp,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETR', 'RITR'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RMRefTEmp,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETR', 'RITR'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RmSig,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RMStatus,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.RmTyp,
      IsPatientRow: false,
      AssociatedFunctions: ['RE', 'RI', 'RETG', 'RITG'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.Room,
      IsPatientRow: true,
      AssociatedFunctions: [],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.SSAgen,
      IsPatientRow: false,
      AssociatedFunctions: ['URSE', 'URSI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.SSAgenStatu,
      IsPatientRow: false,
      AssociatedFunctions: ['URSE', 'URSI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.SSEnteredDate,
      IsPatientRow: false,
      AssociatedFunctions: ['URSE', 'URSI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.SSRefStatu,
      IsPatientRow: false,
      AssociatedFunctions: ['URSE', 'URSI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.SsSrv,
      IsPatientRow: false,
      AssociatedFunctions: ['URSE', 'URSI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.SsType,
      IsPatientRow: false,
      AssociatedFunctions: ['URSE', 'URSI'],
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
    },
    {
      ColumnType: SmarTrackWorklistColumnType.WcExp,
      IsPatientRow: false,
      AssociatedFunctions: ['WKCPE', 'WKCPI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.WcIll,
      IsPatientRow: false,
      AssociatedFunctions: ['WKCPE', 'WKCPI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.WCInjLoc,
      IsPatientRow: false,
      AssociatedFunctions: ['WKCPE', 'WKCPI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.WcInjTyp,
      IsPatientRow: false,
      AssociatedFunctions: ['WKCPE', 'WKCPI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.WcNo,
      IsPatientRow: false,
      AssociatedFunctions: ['WKCPE', 'WKCPI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.WCObjSub,
      IsPatientRow: false,
      AssociatedFunctions: ['WKCPE', 'WKCPI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.WcOshaTy,
      IsPatientRow: false,
      AssociatedFunctions: ['WKCPE', 'WKCPI'],
    },
    {
      ColumnType: SmarTrackWorklistColumnType.WcPrivacyCase,
      IsPatientRow: false,
      AssociatedFunctions: ['WKCPE', 'WKCPI'],
    },
  ];
  private SmarTrackWorklistColumHeader = [
    'Location',
    'Room',
    'EncounterType',
    'EncounterTypeName',
    'AdmitDate',
    'DischargeDate',
    'AdmittingPhysician',
    'AttendingPhysician',
    'Payer',
    'UserPriority',
    'DC_Disp',
    'DC_Drg',
    'DC_St_Drg',
    'DC_Prin_Px',
    'DC_Prin_Dx',
    'ENC_AccommType',
    'ENC_Status',
    'ENC_AdmitTime',
    'ENC_AcctNo',
    'ENC_MRN',
    'ENC_Service',
    'ENC_Complaint',
    'ENC_DayOfStay',
    'ENC_DischPhys',
    'ENC_PrimPhys',
    'ENC_Los',
    'ENC_CurLos',
    'ENC_GmLos',
    'ENC_Facility',
    'ENC_EndTime',
    'ENC_Princ_PayerType',
    'PAT_Princ_PayerType',
    'ADM_Src',
    'CR_LastRvwDate',
    'CC_Episode',
    'CC_Episode_Date',
    'DT_Drug',
    'DT_Dose',
    'DT_Date',
    'DT_Route',
    'DT_Freq',
    'AuthNo',
    'AuthService',
    'AuthServiceType',
    'AuthDate',
    'NeonatalTransferHosp',
    'NeonatalDisposition',
    'NN_Wt',
    'NN_Apgar1',
    'NN_Apgar5',
    'NN_Apgar10',
    'BB_Comp',
    'BB_OrderType',
    'OB_DelDate',
    'OB_DelType',
    'ER_Disp',
    'ER_Adm_Dx',
    'OS_Disp',
    'OS_Comp',
    'AD_AppealDate',
    'AD_AppealDueDate',
    'AD_AppealStatus',
    'AD_StartDate',
    'AD_Type',
    'AD_DenialDate',
    'CE_Payer',
    'CE_Status',
    'CE_Type',
    'CD_Init_Drg',
    'CD_Work_Drg',
    'CD_Goal_Drg',
    'CD_Qry_Type',
    'CD_Qry_Sub',
    'CD_Qry_Resp',
    'CD_Pending_Reason',
    'CR_Care_Date',
    'CR_CDI_Work_DRG',
    'CR_CDI_GLOS',
    'CR_Disposition_Date',
    'CR_Disposition_Time',
    'CR_InterQual_RevStatus',
    'CR_InterQual_Priority',
    'CR_InterQual_Outcome',
    'CR_InterQual_CritStatus',
    'CR_InterQual_CritSubset',
    'CR_IQ_CriteriaStatus',
    'CR_IQ_CriteriaSubset',
    'CR_IQ_EpisodeDay',
    'CR_IQ_Expiration',
    'CR_IQ_Outcome',
    'CR_IQ_Priority',
    'CR_IQ_ReviewStatus',
    'CR_IQ_Source',
    'CR_Pending_Reason',
    'CR_Review_Date',
    'CR_Review_Time',
    'CR_Review_Cat',
    'CR_Loc',
    'CR_Re',
    'CR_Hcm_Dx',
    'Cr_Hcm_Px',
    'CR_Dx_Cat',
    'CR_Drg',
    'CR_PA',
    'CR_PA_Date',
    'CR_PA_Time',
    'CR_PA_Disp',
    'CR_PA_Reason',
    'CR_DateTime_Qual',
    'CR_CWGuidelineName',
    'CR_GlDoc',
    'CR_GlStat',
    'CR_GlCDay',
    'CR_CW_GLOS',
    'Dp_Dc_Date',
    'DP_Plc',
    'SS_Agen',
    'Ss_Type',
    'SS_RefStatu',
    'SS_Agen_Statu',
    'Ss_Srv',
    'SS_EnteredDate',
    'Qm_No',
    'Qm_Ref_Dt',
    'Qm_Ev_Dt',
    'Qm_Desc',
    'Qm_InfSrc',
    'Qm_Evt',
    'QM_Outc',
    'Qm_Sig',
    'Qm_Loc',
    'Su_Dt',
    'Su_Sur',
    'Su_Pro',
    'Su_Spec',
    'Su_Ans_Typ',
    'Ic_Dt',
    'Ic_Inf',
    'IC_InfTp',
    'Ic_Cucs',
    'IC_Cul_Site',
    'Ic_Org',
    'IC_Diag',
    'Ic_Is',
    'MB_Cult_Site',
    'MB_Cult_Source',
    'MB_Coll_Date',
    'MB_Coll_Time',
    'MB_Diag_Test',
    'MB_Id',
    'MB_Res_Status',
    'MB_Rev_Status',
    'MB_Organism',
    'MB_Susc_AntiMicr',
    'MB_Susc_Sensitivity',
    'MB_Susc_Value',
    'PR_Fac',
    'Pr_Rc_Dt',
    'Pr_Ev_Dt',
    'Pr_Is',
    'Pr_No',
    'Pr_Loc',
    'Pr_Typ',
    'Pr_Sig',
    'Pr_Sta',
    'Pr_Cls_Dt',
    'Pr_Flu_Dt',
    'PR_Out',
    'Pr_Disp',
    'Pr_Dpt',
    'Pr_Emp',
    'Pr_Act',
    'Pr_Reviewer',
    'Rm_Fac',
    'Rm_Rdt',
    'Rm_Edt',
    'Rm_No',
    'Rm_Loc',
    'Rm_Typ',
    'Rm_EntBy',
    'RM_InfSrc',
    'Rm_Sig',
    'Rm_Ep_Ref_Dpt',
    'RM_Ep_Rt_Dpt',
    'RM_Ref_Femp',
    'RM_Ref_T_Emp',
    'RM_Ref_Disp',
    'RM_Ref_Act',
    'Rm_Dc',
    'RM_Status',
    'Eh_Imm',
    'EH_Im_Dt',
    'EH_Im_Act',
    'EH_Im_Nddt',
    'EH_Tst',
    'EH_TstDt',
    'EH_TstAct',
    'EH_TstRes',
    'EH_TstResDate',
    'EH_Tst_Ddt',
    'Eh_Cd_Typ',
    'Eh_Cd_Dt',
    'Eh_Cd_Res',
    'EH_CD_Test',
    'EH_CD_TstDate',
    'EH_CD_TstRes',
    'EH_CD_TstResDate',
    'Wc_Dt',
    'Wc_No',
    'Wc_Inj_Typ',
    'WC_Inj_Loc',
    'Wc_Osha_Ty',
    'WC_Obj_Sub',
    'Wc_Ill',
    'Wc_Exp',
    'Wc_Privacy_Case',
    'CM_No',
    'CM_Entered_Dt',
    'CM_Event_Dt',
    'CM_Type',
    'CM_Fac',
    'CM_Dept',
    'CM_Inj_Type',
    'CM_Legal_Type',
    'CM_Plaintiff',
    'CM_Filed_Dt',
    'CM_Served_Dt',
    'CC_Problem',
    'CC_Category',
    'CC_Issue',
    'CC_Issue_Date',
    'CC_Ref_Agency',
    'CC_Ref_Date',
    'CC_Ref_Type',
    'CC_Assessment',
    'CC_Assessment_Date',
    'FS_Date',
    'FS_Name',
  ];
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
    if (columnType === SmarTrackWorklistColumnType.NextReview && !patientRow) {
      // Next Review Date shows the date control
      return '';
    }
    if (columnType === SmarTrackWorklistColumnType.CRLastRvwDate && patientRow) {
      return data['CrLastRevDate'] ?? '';
    }

    if (!patientRow) {
      // Need to find a way to load these Concurrent Review Column Types dynamically//
      switch (columnType) {
        case SmarTrackWorklistColumnType.CRIQCriteriaStatus:
          return data['CrInterQualMRSCritStatus'] ?? '';
        case SmarTrackWorklistColumnType.CRIQCriteriaSubset:
          return data['CrInterQualMRSCritSubSet'] ?? '';
        case SmarTrackWorklistColumnType.CRIQEpisodeDay:
          return data['CrInterQualMRSEpisodeDay'] ?? '';
        case SmarTrackWorklistColumnType.CRIQReviewStatus:
          return data['CrInterQualMRSRevStatus'] ?? '';
        case SmarTrackWorklistColumnType.CRIQSource:
          return data['CrInterQualMRSSource'] ?? '';
        case SmarTrackWorklistColumnType.CRIQExpiration:
          return data['CrInterQualMRSExpiration'] ?? '';
        case SmarTrackWorklistColumnType.CRReviewDate:
          return data['CrReviewDate'] ?? '';
        case SmarTrackWorklistColumnType.CRReviewTime:
          return data['CrReviewTime'] ?? '';
        case SmarTrackWorklistColumnType.CRReviewCat:
          return data['CrReviewCat'] ?? '';
        case SmarTrackWorklistColumnType.CRCareDate:
          return data['CrCareDate'] ?? '';
        case SmarTrackWorklistColumnType.CRDateTimeQual:
          return data['CrDateTimeQual'] ?? '';
        case SmarTrackWorklistColumnType.CRDrg:
          return data['CrDrg'] ?? '';
        case SmarTrackWorklistColumnType.CRDxCat:
          return data['CrDxCat'] ?? '';
        case SmarTrackWorklistColumnType.CRHcmDx:
          return data['CrHcmDx'] ?? '';
        case SmarTrackWorklistColumnType.CrHcmPx:
          return data['CrHcmPx'] ?? '';
        case SmarTrackWorklistColumnType.CRLoc:
          return data['CrLoc'] ?? '';
        case SmarTrackWorklistColumnType.CRPA:
          return data['CrPA'] ?? '';
        case SmarTrackWorklistColumnType.CRPADate:
          return data['CrPADate'] ?? '';
        case SmarTrackWorklistColumnType.CRPADisp:
          return data['CrPADisp'] ?? '';
        case SmarTrackWorklistColumnType.CRDispositionDate:
          return data['CrDispositionDate'] ?? '';
        case SmarTrackWorklistColumnType.CRDispositionTime:
          return data['CrDispositionTime'] ?? '';
        case SmarTrackWorklistColumnType.CRPAReason:
          return data['CrPAReason'] ?? '';
        case SmarTrackWorklistColumnType.CRPendingReason:
          return data['CrPendingReason'] ?? '';
        case SmarTrackWorklistColumnType.CRPATime:
          return data['CrPATime'] ?? '';
        case SmarTrackWorklistColumnType.CRRe:
          return data['CrRe'] ?? '';
        case SmarTrackWorklistColumnType.CRCWGLOS:
          return data['CrCWGlos'] ?? '';
        case SmarTrackWorklistColumnType.CRCWGuidelineName:
          return data['CrGlName'] ?? '';
        case SmarTrackWorklistColumnType.CRGlStat:
          return data['CrGlStat'] ?? '';
        case SmarTrackWorklistColumnType.CRGlCDay:
          return data['CrGlCday'] ?? '';
        case SmarTrackWorklistColumnType.CRGlDoc:
          return data['CRGlDoc'] ?? '';

        default:
          return '';
      }
    }
    /*  if (!patientRow) {
      return data[columnType as string] ?? '';
    } */

    const item = this.ColumnLookup.find((obj) => obj.ColumnType === columnType);

    if (!data['_RULEOID']) {
      // if data has not yet been capitilized we are making dupes of every original property with capital cases and removals of _
      // to accomodate for interfaces (i.e. Enc_StartDate vs EncStartDate)
      for (const key in data) {
        if (Object.prototype.hasOwnProperty.call(data, key)) {
          data['_' + key.replace(/_/g, '').toUpperCase()] = data[key];
        }
      }
    }

    if (!item['UPPER']) {
      // And we do the same for column types
      for (let lookup of this.ColumnLookup) {
        lookup['UPPER'] = lookup.ColumnType.replace(/_/g, '').toUpperCase();
      }
    }

    return (data['_' + item['UPPER']] as string) ?? '';
  }

  public GetItemWithRowModified(
    data: SmarTrackWorklist,
    columnType: SmarTrackWorklistColumnType,
    isHeader: false
  ): string {
    let patientRow: boolean = false;

    const item = this.ColumnLookup.find((obj) => obj.ColumnType === columnType);
    patientRow = item.IsPatientRow;

    if (columnType === SmarTrackWorklistColumnType.Patient && patientRow) {
      return data.WorklistText;
    }
    if (columnType === SmarTrackWorklistColumnType.NextReview && patientRow) {
      // Next Review Date shows the date control
      return '';
    }
    if (columnType === SmarTrackWorklistColumnType.CRLastRvwDate && patientRow) {
      return data['CrLastRevDate'] ?? '';
    }

    if (!data['_RULEOID']) {
      // if data has not yet been capitilized we are making dupes of every original property with capital cases and removals of _
      // to accomodate for interfaces (i.e. Enc_StartDate vs EncStartDate)
      for (const key in data) {
        if (Object.prototype.hasOwnProperty.call(data, key)) {
          data['_' + key.replace(/_/g, '').toUpperCase()] = data[key];
        }
      }
    }

    if (!item['UPPER']) {
      // And we do the same for column types
      for (let lookup of this.ColumnLookup) {
        lookup['UPPER'] = lookup.ColumnType.replace(/_/g, '').toUpperCase();
      }
    }

    console.log(columnType);
    if (isHeader && this.SmarTrackWorklistColumHeader.includes(columnType)) {
      return (data['_' + item['UPPER']] as string) ?? '';
    }
    if (
      item.ColumnType !== SmarTrackWorklistColumnType.Patient &&
      !item.IsPatientRow &&
      !this.SmarTrackWorklistColumHeader.includes(columnType) &&
      !isHeader
    ) {
      return (data['_' + item['UPPER']] as string) ?? '';
    } else if (
      columnType !== SmarTrackWorklistColumnType.Patient &&
      item.IsPatientRow &&
      !this.SmarTrackWorklistColumHeader.includes(columnType) &&
      !isHeader
    ) {
      return (data['_' + item['UPPER']] as string) ?? '';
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
        const item = this.ColumnLookup.find((obj) => obj.ColumnType === columns[i].ColumnType);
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
