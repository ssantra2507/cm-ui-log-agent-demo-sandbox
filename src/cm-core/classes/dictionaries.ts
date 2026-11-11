import { DictLookupResults } from 'projects/cm-midas-api';
import { DictTerm_Ext } from '../modal/dictlookup/dictlookup.component';

export interface DictLookupAndLookupResults {
  DictNum?: DictionaryEnum;
  DictFilter?: { Filter: string };
  Results?: DictLookupResults;
}

/** Enumeration of dictionaries currently being used */
export enum DictionaryEnum {
  Actions = 'Action_189',
  AdvanceDirective = 'AdvanceDirectives_216',
  Country = 'Countries_547',
  Dispositions = 'Disposition_190',
  EventTypes = 'RiskEventTypes_8',
  Facilities = 'Facility_501',
  Favorites = 'UserFunctions',
  FocusReports = 'FocusCriteriaDefn_27',
  IdType = 'IdType_500',
  InfoSources = 'InformationSources_97',
  Interventions = 'RiskInterventions_110',
  NonPatientIds = 'NonPatientID_37',
  Nonpatients = 'NonPatientRiskMgmt',
  NonPatientClaimsMgmt = 'NonPatientClaimsMgmt',
  NonPatientPatRelations = 'NonPatientPatRelations',
  NonPatientRiskMgmt = 'NonPatientRiskMgmt',
  Outcomes = 'RiskOutcome_36',
  Parameters = 'RiskParameters_139',
  PatientRelationsAction = 'PtRelAction_525',
  PatientRelationsDisposition = 'PtRelDisposition_526',
  PatientRelationsEventTypes = 'PtRelEventTypes_133',
  PatientRelationsParameters = 'PtRelParameter_524',
  PatientRelationsSignificances = 'PtRelSignificance_523',
  PatientRelationsStatuses = 'PtRelStatus_134',
  Physicians = 'Providers_1',
  Significances = 'Significance_106',
  State = 'StateAbbreviations_163',
  States = 'StateAbbreviations_163',
  Statuses = 'Status_98',
  Urls = 'URLs_701',
  InsPayer = 'Payer_31',
  InsStatus = 'PayerStatus_522',
  InsGroupId = 'InsuranceGroupID_502',
  InsReimbType = 'ReimbursementType_503',
  InsCoverageOpt = 'InsCoverageOption_504',

  AccommodationType = 'AccommodationType_76',
  Accreditation = 'Accreditation_518',
  AceInhibPrescAtDisch = 'AceInhibPrescAtDisch_2536',
  AceInhibPresUponAdmit = 'AceInhibPresUponAdmit_2550',
  AceInhPrescAtDischCHF = 'AceInhPrescAtDischCHF_2552',
  Action = 'Action_189',
  ADLLimits = 'ADLLimits_214',
  AdmissionSource = 'AdmissionSource_168',
  AdmitStatus = 'AdmitStatus_3',
  AdmittingSpecialty = 'AdmittingSpecialty_146',
  AdvanceDirectives = 'AdvanceDirectives_216',
  Agency = 'Agency_513',
  AgencyContactType = 'AgencyContactType_549',
  Allergies = 'Allergies_218',
  AmiPrincipleDiagnosis = 'AmiPrincipleDiagnosis_2542',
  AnesthesiaClass = 'AnesthesiaClass_2026',
  AnesthesiaRisk = 'AnesthesiaRisk_109',
  AnesthesiaTypes = 'AnesthesiaTypes_12',
  AntibioticAllergies = 'AntibioticAllergies_2541',
  AntibioticClasses = 'AntibioticClasses_2540',
  Antibiotics = 'Antibiotics_2581',
  AntithromboticPrescAtDisch = 'AntithromboticPrescAtDisch_2573',
  APC = 'APC_532',
  APRDRG = 'APRDRG_535',
  APRDRGRiskOfMortality = 'APRDRGRiskOfMortality_557',
  APRDRGSeverity = 'APRDRGSeverity_556',
  APRMDC = 'APRMDC_539',
  ArrivalToEdWithin3HoursSymptoms = 'ArrivalToEdWithin3HoursSymptoms_2568',
  AssignedBedType = 'AssignedBedType_2164',
  AspirinPrescAtDisch = 'AspirinPrescAtDisch_2547',
  AspirinRecdAtAdmit = 'AspirinRecdAtAdmit_2533',
  Authorization = 'Authorization_79',
  AuthorizationParams = 'AuthorizationParams_521',
  AuthorizationWkshtTmpl = 'AuthorizationWkshtTmpl_294',
  BetaBlockPrescAtDisch = 'BetaBlockPrescAtDisch_2548',
  BetaBlockRecdAtAdmit = 'BetaBlockRecdAtAdmit_2534',
  BioWorksheetTemplate = 'BioWorksheetTemplate_312',
  BloodBank = 'BloodBank_15',
  BloodBankWkshtTmplDefn = 'BloodBankWkshtTmplDefn_291',
  BloodComponents = 'BloodComponents_32',
  BloodCriteria1 = 'BloodCriteria1_33',
  BloodCriteria2 = 'BloodCriteria2_34',
  BloodOrderType = 'BloodOrderType_537',
  BloodReaction = 'BloodReaction_35',
  BloodReviewTemplates = 'BloodReviewTemplates_538',
  Carrier = 'Carrier_711',
  CDIWorksheetTemplate = 'CDIWorksheetTemplate_219',
  CCMEpisodeType = 'CCMEpisodeType_205',
  CCMGoal = 'CCMGoal_541',
  CCMGoalStatus = 'CCMGoalStatus_542',
  CCMProblem = 'CCMProblem_540',
  CCMProblemCategory = 'CCMProblemCategory_544',
  CCMProblemStatus = 'CCMProblemStatus_543',
  CCMSource = 'CCMSource_220',
  CCMWellnessPotential = 'CCMWellnessPotential_213',
  CCMWkshtTmplDefn = 'CCMWkshtTmplDefn_288',
  CDBDictionaryMaps = 'CDBDictionaryMaps_2063',
  CDBIndicatorTracking = 'CDBIndicatorTracking_85',
  CDBOutliers = 'CDBOutliers_86',
  CDBUserEquivalents = 'CDBUserEquivalents_2064',
  CDIQuerySubject = 'CDIQuerySubject_702',
  CDIStatus = 'CDIStatus_703',
  CDIQueryType = 'CDIQueryType_704',
  CDIResponses = 'CDIResponses_705',
  CDIOutcomes = 'CDIOutcomes_706',
  Citizenship = 'Citizenship_230',
  ClaimsAllegation = 'ClaimsAllegation_554',
  ClaimsAttorneys = 'ClaimsAttorneys_53',
  ClaimsClosureMethod = 'ClaimsClosureMethod_555',
  ClaimsExpenseItems = 'ClaimsExpenseItems_140',
  ClaimsExpenseSources = 'ClaimsExpenseSources_149',
  ClaimsInjuryType = 'ClaimsInjuryType_553',
  ClaimsInsCompanies = 'ClaimsInsCompanies_50',
  ClaimsLawFirm = 'ClaimsLawFirm_551',
  ClaimsLegalType = 'ClaimsLegalType_143',
  ClaimsManagement = 'ClaimsManagement_19',
  ClaimsManagers = 'ClaimsManagers_51',
  ClaimsStatus = 'ClaimsStatus_52',
  ClaimsType = 'ClaimsType_90',
  ClaimsWkshtTmplDefn = 'ClaimsWkshtTmplDefn_287',
  ClientRelationship = 'ClientRelationship_552',
  ClinSpecialProcedures = 'ClinSpecialProcedures_42',
  CME = 'CME_96',
  CMECategory = 'CMECategory_266',
  CMECourses = 'CMECourses_18',
  CMECourseType = 'CMECourseType_302',
  CMESponsors = 'CMESponsors_236',
  CommCaseMgmtProblemList = 'CommCaseMgmtProblemList_89',
  CommentsTemplatesDefn = 'CommentsTemplatesDefn_710',
  CommentsTmplLocations = 'CommentsTmplLocations_2080',
  CommitteeAttendance = 'CommitteeAttendance_97',
  CommunityCaseMgmt = 'CommunityCaseMgmt_73',
  ComplicationsRestraintsAndSeclusions = 'ComplicationsRestraintsAndSeclusions_2576',
  Compromised = 'Compromised_2583',
  ContactType = 'ContactType_548',
  CoreAdmissionSource = 'CoreAdmissionSource_2502',
  CoreAdmissionType = 'CoreAdmissionType_2503',
  CoreAdultSmokingHist = 'CoreAdultSmokingHist_2504',
  CoreAntibioticReceived = 'CoreAntibioticReceived_2505',
  CoreCategories = 'CoreCategories_2512',
  CoreDischargeStatus = 'CoreDischargeStatus_2506',
  CoreLvfAssessment = 'CoreLvfAssessment_2507',
  CoreMeasureSetNames = 'CoreMeasureSetNames_2575',
  CorePedSmokingCouns = 'CorePedSmokingCouns_2508',
  CorePedSmokingHist = 'CorePedSmokingHist_2509',
  CorePneumoVacGiven = 'CorePneumoVacGiven_2510',
  CorePneumoVacStatusDoc = 'CorePneumoVacStatusDoc_2511',
  CoreRace = 'CoreRace_2578',
  CoreYesNo = 'CoreYesNo_2501',
  CorpHospitalAttributes = 'CorpHospitalAttributes_184',
  CostCenters = 'CostCenters_19',
  CostGroups = 'CostGroups_132',
  Countries = 'Countries_547',
  County = 'County_546',
  CPIDiscDisp = 'CPIDiscDisp_2543',
  CPIPrimaryPayerGroup = 'CPIPrimaryPayerGroup_2544',
  CredAddressType = 'CredAddressType_251',
  CredAffilEmployer = 'CredAffilEmployer_270',
  CredAffiliateType = 'CredAffiliateType_125',
  CredAgeGenderLimitations = 'CredAgeGenderLimitations_642',
  CredAgencyState = 'CredAgencyState_274',
  CredAlternateAssociateType = 'CredAlternateAssociateType_659',
  CredAssessmentItem = 'CredAssessmentItem_268',
  CredAttendeesOthers = 'CredAttendeesOthers_81',
  CredAvgTime = 'CredAvgTime_643',
  CredBillingAgency = 'CredBillingAgency_648',
  CredBoardCerts = 'CredBoardCerts_275',
  CredBodySystem = 'CredBodySystem_671',
  CredCertification = 'CredCertification_253',
  CredCertifications = 'CredCertifications_64',
  CredCertStatus = 'CredCertStatus_65',
  CredClaimStatus = 'CredClaimStatus_72',
  CredClaimType = 'CredClaimType_71',
  CredClinicalPrivLevel = 'CredClinicalPrivLevel_128',
  CredCommitteeDept = 'CredCommitteeDept_66',
  CredCommitteeDeptMembershipStatus = 'CredCommitteeDeptMembershipStatus_67',
  CredCommitteeDeptType = 'CredCommitteeDeptType_237',
  CredCompensationType = 'CredCompensationType_567',
  CredContactMethod = 'CredContactMethod_672',
  CredContractRequirement = 'CredContractRequirement_760',
  CredContractStatus = 'CredContractStatus_645',
  CredContractType = 'CredContractType_651',
  CredCounty = 'CredCounty_316',
  CredCtrlSubstSched = 'CredCtrlSubstSched_255',
  CredDaysAtWork = 'CredDaysAtWork_640',
  CredDegree = 'CredDegree_62',
  CredDicts = 'CredDicts_2057',
  CredDisciplinaryAction = 'CredDisciplinaryAction_74',
  CredDisciplinaryAgency = 'CredDisciplinaryAgency_73',
  CredDocumentDataSource = 'CredDocumentDataSource_283',
  CredDocumentDefns = 'CredDocumentDefns_284',
  CredDocumentGroup = 'CredDocumentGroup_273',
  CredEducInstitutions = 'CredEducInstitutions_272',
  Credentialing = 'Credentialing_90',
  CredEvaluationPeriod = 'CredEvaluationPeriod_308',
  CredEvaluationResults = 'CredEvaluationResults_307',
  CredEvaluationType = 'CredEvaluationType_306',
  CredEventNotification = 'CredEventNotification_92',
  CredEvents = 'CredEvents_321',
  CredEventTasks = 'CredEventTasks_322',
  CredEventTrigger = 'CredEventTrigger_320',
  CredFieldOfLicensure = 'CredFieldOfLicensure_164',
  CredFrequency = 'CredFrequency_311',
  CredFundingSource = 'CredFundingSource_309',
  CredGeneralCert = 'CredGeneralCert_260',
  CredHealthStatus = 'CredHealthStatus_670',
  CredHealthStatusType = 'CredHealthStatusType_669',
  CredIndividualPriv = 'CredIndividualPriv_126',
  CredInsuranceCos = 'CredInsuranceCos_276',
  CredInsuranceType = 'CredInsuranceType_280',
  CredLanguage = 'CredLanguage_246',
  CredLetters = 'CredLetters_141',
  CredLicenseType = 'CredLicenseType_99',
  CredLocations = 'CredLocations_310',
  CredNPDBLicenseSpecialty = 'CredNPDBLicenseSpecialty_660',
  CredNPDBQueryType = 'CredNPDBQueryType_661',
  CredNPDBOrganizationType = 'CredNPDBOrganizationType_662',
  CredMajorPrivilege = 'CredMajorPrivilege_127',
  CredMajorSpecialty = 'CredMajorSpecialty_63',
  CredMaritalStatus = 'CredMaritalStatus_248',
  CredMembershipStatus = 'CredMembershipStatus_282',
  CredMethodOfPayment = 'CredMethodOfPayment_298',
  CredMonitoringReasons = 'CredMonitoringReasons_188',
  CredMonitoringResult = 'CredMonitoringResult_194',
  CredMonitoringType = 'CredMonitoringType_193',
  CredNumberType = 'CredNumberType_644',
  CredQueryAgency = 'CredQueryAgency_665',
  CredOnlineQueryAgency = 'CredOnlineQueryAgency_667',
  CredOrganization = 'CredOrganization_249',
  CredOrganizationRegions = 'CredOrganizationRegions_654',
  CredOrganizationStaff = 'CredOrganizationStaff_250',
  CredOrganizationStatus = 'CredOrganizationStatus_60',
  CredOrgs = 'CredOrgs_91',
  CredOtherServices = 'CredOtherServices_650',
  CredOnlineApplicationProviders = 'CredOnlineApplicationProviders_663',
  CredOnlineApplicationType = 'CredOnlineApplicationType_664',
  CredPeerReferences = 'CredPeerReferences_278',
  CredPosition = 'CredPosition_279',
  CredPractice = 'CredPractice_271',
  CredPracticeType = 'CredPracticeType_647',
  CredPrivilegeGroups = 'CredPrivilegeGroups_179',
  CredPrivilegeStatus = 'CredPrivilegeStatus_259',
  CredPrivSkillGrps = 'CredPrivSkillGrps_180',
  CredProcessDefnNONGUI = 'CredProcessDefnNONGUI_129',
  CredProductLines = 'CredProductLines_673',
  CredProfessionalSuffix = 'CredProfessionalSuffix_78',
  CredProfOrgs = 'CredProfOrgs_69',
  CredProgramYearLevel = 'CredProgramYearLevel_304',
  CredProvAffiliations = 'CredProvAffiliations_68',
  CredProviderType = 'CredProviderType_652',
  CredQualifier = 'CredQualifier_754',
  CredQueryStatus = 'CredQueryStatus_277',
  CredReasonForLeaving = 'CredReasonForLeaving_641',
  CredRecordLocation = 'CredRecordLocation_653',
  CredReferenceLab = 'CredReferenceLab_646',
  CredRotationType = 'CredRotationType_303',
  CredSchoolsTrngFacs = 'CredSchoolsTrngFacs_61',
  CredSection = 'CredSection_264',
  CredService = 'CredService_244',
  CredSpecialty = 'CredSpecialty_245',
  CredStaffType = 'CredStaffType_281',
  CredState = 'CredState_247',
  CredTaskNotification = 'CredTaskNotification_93',
  CredTaxonomyCode = 'CredTaxonomyCode_2115',
  CredTurnaround = 'CredTurnaround_758',
  CredVariables = 'CredVariables_2020',
  CredVerificationSource = 'CredVerificationSource_297',
  CredVisaStatus = 'CredVisaStatus_296',
  CredWorksheetTemplate = 'CredWorksheetTemplate_238',
  CritAdmissionReason = 'CritAdmissionReason_145',
  CritCodeStatus = 'CritCodeStatus_16',
  Criteria = 'Criteria_92',
  CriteriaResponseExt = 'CriteriaResponseExt_182',
  CriteriaRespValid = 'CriteriaRespValid_94',
  CriticalCare = 'CriticalCare_13',
  CritMonitors = 'CritMonitors_14',
  CritSupports = 'CritSupports_15',
  DataCheck = 'DataCheck_2024',
  DaylightSavingsTime = 'DaylightSavingsTime_2201',
  Departments = 'Departments_6',
  DependentCare = 'DependentCare_211',
  DeviceReportFile = 'DeviceReportFile_38',
  DiagnosisSource = 'DiagnosisSource_104',
  DiagnosticTest = 'DiagnosticTest_511',
  DictsExclFromCorpExp = 'DictsExclFromCorpExp_232',
  DischargedOnAspirin = 'DischargedOnAspirin_2557',
  DischargedOnCoumadin = 'DischargedOnCoumadin_2558',
  DischargeMedications = 'DischargeMedications_2556',
  DischDisp = 'DischDisp_58',
  DischTypePsych = 'DischTypePsych_100',
  DisphasiaAssessment = 'DisphasiaAssessment_2559',
  Disposition = 'Disposition_190',
  DRG = 'DRG_20',
  DrugIndications = 'DrugIndications_148',
  DrugManufacturers = 'DrugManufacturers_559',
  DrugRouteOfAdmin = 'DrugRouteOfAdmin_48',
  DrugTherapy = 'DrugTherapy_18',
  DrugTherWkshtTmplDefn = 'DrugTherWkshtTmplDefn_295',
  DrugUse = 'DrugUse_45',
  DurableMedicalEquip = 'DurableMedicalEquip_215',
  DurSymptomsPriorToArrival = 'DurSymptomsPriorToArrival_2574',
  DXPresentOnAdmission = 'DXPresentOnAdmission_2163',
  EmergencyRoom = 'EmergencyRoom_57',
  EmpHlthActions = 'EmpHlthActions_560',
  EmpHlthAllergies = 'EmpHlthAllergies_153',
  EmpHlthCommExposure = 'EmpHlthCommExposure_159',
  EmpHlthDisposition = 'EmpHlthDisposition_154',
  EmpHlthEnvExposure = 'EmpHlthEnvExposure_160',
  EmpHlthImmunization = 'EmpHlthImmunization_156',
  EmpHlthPastHistory = 'EmpHlthPastHistory_41',
  EmpHlthRestrictions = 'EmpHlthRestrictions_151',
  EmpHlthResults = 'EmpHlthResults_158',
  EmpHlthRisk = 'EmpHlthRisk_155',
  EmpHlthTransmission = 'EmpHlthTransmission_562',
  EmpHlthStdDxTests = 'EmpHlthStdDxTests_157',
  EmpHlthVisit = 'EmpHlthVisit_152',
  EmplHealthWkshtTmpl = 'EmplHealthWkshtTmpl_293',
  EmployeeHealth = 'EmployeeHealth_40',
  EmployeeJobTitles = 'EmployeeJobTitles_82',
  Employees = 'Employees_7',
  EmployeeStatus = 'EmployeeStatus_83',
  Encounter = 'Encounter_72',
  EncounterPayer = 'EncounterPayer_80',
  EncounterType = 'EncounterType_505',
  ERDisposition = 'ERDisposition_225',
  Facility = 'Facility_501',
  FacilityIDTypes = 'FacilityIDTypes_508',
  FacilityKeyIDFields = 'FacilityKeyIDFields_519',
  FieldHelp = 'FieldHelp_1210',
  FileLoadSpecifications = 'FileLoadSpecifications_2043',
  FocusCombDateTimeFlds = 'FocusCombDateTimeFlds_2069',
  FocusCriteriaDefn = 'FocusCriteriaDefn_27',
  FocusDateFields = 'FocusDateFields_2051',
  FocusDict = 'FocusDict_91',
  FocusEUFNumericValidation = 'FocusEUFNumericValidation_2106',
  FocusEUFTextValidation = 'FocusEUFTextValidation_2107',
  FocusRestriction = 'FocusRestriction_105',
  FocusSubcriteria = 'FocusSubcriteria_144',
  FocusTimeFields = 'FocusTimeFields_2052',
  Formulary = 'Formulary_47',
  FunctionalOutcomesSF12 = 'FunctionalOutcomesSF12_88',
  FunctionalOutcomesSF36 = 'FunctionalOutcomesSF36_75',
  GeneralAnesthesiaTypes = 'GeneralAnesthesiaTypes_2563',
  GME = 'GME_42',
  GraduateMedicalEducationWkshtTmpl = 'GraduateMedicalEducationWkshtTmpl_315',
  Graphs = 'Graphs_2010',
  HCMAdmReview = 'HCMAdmReview_112',
  HCMAgencyStatus = 'HCMAgencyStatus_674',
  HCMAppealStatus = 'HCMAppealStatus_122',
  HCMAssignMethodRules = 'HCMAssignMethodRules_172',
  HCMAssignWorkByRules = 'HCMAssignWorkByRules_173',
  HCMAttributionDelay = 'HCMAttributionDelay_116',
  HCMAvoidDeniedDays = 'HCMAvoidDeniedDays_58',
  HCMAvoidDenyDaysPayer = 'HCMAvoidDenyDaysPayer',
  HCMCommentsTemplates = 'HCMCommentsTemplates_531',
  HCMConcurrentReview = 'HCMConcurrentReview_34',
  HCMDiagnosticCategory = 'HCMDiagnosticCategory_171',
  HCMDischPlanning = 'HCMDischPlanning_59',
  HCMDischScreen = 'HCMDischScreen_120',
  HCMDisposition = 'HCMDisposition_117',
  HCMIntensityOfService = 'HCMIntensityOfService_115',
  HCMInterqualReviewStatus = 'HCMInterqualReviewStatus_761',
  HCMInterqualPriority = 'HCMInterqualPriority_762',
  HCMTypeOfDays170 = 'HCMTypeOfDays_170',
  HCMInterqualOutcome = 'HCMInterqualOutcome_763',
  HCMInterqualCriteriaSubset = 'HCMInterqualCriteriaSubset_764',
  HCMInterqualCriteriaStatus = 'HCMInterqualCriteriaStatus_765',
  HCMLevelOfCare = 'HCMLevelOfCare_121',
  HCMMillimanGuidelineDocument = 'HCMMillimanGuidelineDocument_766',
  HCMMillimanGuidelineStatus = 'HCMMillimanGuidelineStatus_767',
  HCMPAReferralReason = 'HCMPAReferralReason_550',
  HCMReason = 'HCMReason_234',
  HCMReferralStatus = 'HCMReferralStatus_668',
  HCMReview = 'HCMReview_113',
  HCMReviewCategory = 'HCMReviewCategory_755',
  HCMSeverityOfIllness = 'HCMSeverityOfIllness_114',
  HCMStaffAssignments = 'HCMStaffAssignments_233',
  HCMStatusCause = 'HCMStatusCause_123',
  HCMCertificationStatus = 'HCMCertificationStatus_176',
  HCMSupport = 'HCMSupport_60',
  HCMTypeOfDays = 'HCMTypeOfDays_170',
  HCMCertificationType = 'HCMCertificationType_175',
  HCMWorksheetTemplate = 'HCMWorksheetTemplate_204',
  Hispanic = 'Hispanic_2579',
  Hospital = 'Hospital_17',
  ICD10DiagnosesCodeSegmentCategory = 'ICD10DiagnosesCodeSegmentCategory_2172',
  ICD10ProcedireSegmentBodySystem = 'ICD10ProcedireSegmentBodySystem_2173',
  ICD9Diagnoses = 'ICD9Diagnoses_44',
  ICD9DischargeStatus = 'ICD9DischargeStatus_186',
  IDType = 'IDType_500',
  Immunization = 'Immunization_510',
  IndicatorProfiles = 'IndicatorProfiles_137',
  IndicatorRestriction = 'IndicatorRestriction_605',
  IndicatorRunTimes = 'IndicatorRunTimes_2042',
  IndicatorTuning = 'IndicatorTuning_2053',
  IndsMonthlySummaries = 'IndsMonthlySummaries_37',
  InfAgency = 'InfAgency_707',
  InfAntimicrobials = 'InfAntimicrobials_709',
  InfCultOrganisms = 'InfCultOrganisms_26',
  InfCultSource = 'InfCultSource_25',
  InfDiagnostics = 'InfDiagnostics_28',
  InfectionControl = 'InfectionControl_14',
  InfectionWkshtTmplDefn = 'InfectionWkshtTmplDefn_290',
  InfImplants = 'InfImplants_22',
  InfInfections = 'InfInfections_23',
  InfInfectionTypes = 'InfInfectionTypes_24',
  InfIsolationType = 'InfIsolationType_545',
  InfLabAntimicrobials = 'InfLabAntimicrobials_30',
  InfluenzaVacStatus = 'InfluenzaVacStatus_2584',
  InformationSources = 'InformationSources_97',
  InfOrganismMethod = 'InfOrganismMethod_75',
  InfPredispRx = 'InfPredispRx_27',
  InfResultReviewStatus = 'InfResultReviewStatus_79',
  InfRiskFactors = 'InfRiskFactors_21',
  InfSensitivities = 'InfSensitivities_708',
  InitialEkgFinding = 'InitialEkgFinding_2532',
  InitialNeuroImagingStudy = 'InitialNeuroImagingStudy_2570',
  Site = 'Site_561',
  InsCoverageOption = 'InsCoverageOption_504',
  InsuranceGroupID = 'InsuranceGroupID_502',
  InterfaceActivityLog = 'InterfaceActivityLog_49',
  InterfaceActivityTypes = 'InterfaceActivityTypes_2022',
  InterfaceDictMapTable = 'InterfaceDictMapTable_2061',
  InterfaceFocusSpec = 'InterfaceFocusSpec_2041',
  InterfaceIvarSubs = 'InterfaceIvarSubs_2062',
  InterfaceMPIVariables = 'InterfaceMPIVariables_2047',
  InterfaceProblems = 'InterfaceProblems_2029',
  InterfaceVariableNames = 'InterfaceVariableNames_2056',
  InterqualCriteria = 'InterqualCriteria_2059',
  InterqualIntensity = 'InterqualIntensity_915',
  InterqualReviewType = 'InterqualReviewType_2058',
  InterqualSeverity = 'InterqualSeverity_914',
  JCAHOCoreMeasureData = 'JCAHOCoreMeasureData_64',
  KeyEncIDFields = 'KeyEncIDFields_2060',
  Languages = 'Languages_191',
  Leadership = 'Leadership_62',
  LeftVentEjecFraction = 'LeftVentEjecFraction_2531',
  LetterHistory = 'LetterHistory_94',
  Letters = 'Letters_39',
  LetterTemplateLetters = 'LetterTemplateLetters_618',
  LetterTmplParaFlds = 'LetterTmplParaFlds_616',
  LetterTmplParagraphs = 'LetterTmplParagraphs_617',
  LivingSetting = 'LivingSetting_210',
  LivingStatus = 'LivingStatus_209',
  LivingStatusCPI = 'LivingStatusCPI_2537',
  Locations = 'Locations_5',
  Mailbox = 'Mailbox_35',
  MajorDiagCategory = 'MajorDiagCategory_241',
  MaritalStatus = 'MaritalStatus_59',
  MCAPCriteria = 'MCAPCriteria_2154',
  MCAPCriteriaType = 'MCAPCriteriaType_2150',
  MCAPDecision = 'MCAPDecision_2162',
  MCAPDelays = 'MCAPDelays_2159',
  MCAPDelaysCategory = 'MCAPDelaysCategory_2158',
  MCAPLevelOfCare = 'MCAPLevelOfCare_2152',
  MCAPModule = 'MCAPModule_2151',
  MCAPQualityCodes = 'MCAPQualityCodes_2161',
  MCAPQualityCodesCategory = 'MCAPQualityCodesCategory_2160',
  MCAPReasons = 'MCAPReasons_2157',
  MCAPReasonsCategory = 'MCAPReasonsCategory_2156',
  MCAPTypeOfDay = 'MCAPTypeOfDay_2153',
  MedicalGroup = 'MedicalGroup_167',
  MedicalHistory = 'MedicalHistory_71',
  MedicalRecordQuality = 'MedicalRecordQuality_33',
  MedicalRecordQualityStruct = 'MedicalRecordQualityStruct_46',
  MedicationFrequency = 'MedicationFrequency_49',
  MedicationReaction = 'MedicationReaction_46',
  MedicationRoute = 'MedicationRoute_509',
  MedRecVariables = 'MedRecVariables_2031',
  MemberRelations = 'MemberRelations_50',
  MemRelDepartment = 'MemRelDepartment_613',
  MemRelDisposition = 'MemRelDisposition_614',
  MemRelGrpsIncTypes = 'MemRelGrpsIncTypes_615',
  MemRelEventClass = 'MemRelEventClass_612',
  MemRelEventType = 'MemRelEventType_611',
  MemRelInfoSource = 'MemRelInfoSource_610',
  MemRelWkshtTmpl = 'MemRelWkshtTmpl_300',
  MergeLog = 'MergeLog_84',
  MidsDictDirectory = 'MidsDictDirectory_0',
  MnROptimalGuidelines = 'MnROptimalGuidelines_2066',
  MnRVolume = 'MnRVolume_2067',
  MPIRules = 'MPIRules_506',
  NDC = 'NDC_750',
  Neonatal = 'Neonatal_21',
  NeuroimagingDiags = 'NeuroimagingDiags_2554',
  NonPatientID = 'NonPatientID_37',
  OBBloodTypes = 'OBBloodTypes_54',
  OBDeliveryParameters = 'OBDeliveryParameters_57',
  OBDeliveryTypes = 'OBDeliveryTypes_39',
  OBLaborRiskFactors = 'OBLaborRiskFactors_56',
  OBMaternalRiskFactors = 'OBMaternalRiskFactors_55',
  OBNeoWkshtTmplDefn = 'OBNeoWkshtTmplDefn_217',
  ObservationDisposition = 'ObservationDisposition_323',
  Obstetrics = 'Obstetrics_20',
  Oig = 'Oig_43',
  Organization = 'Organization_536',
  OrgWorksheetTemplate = 'OrgWorksheetTemplate_313',
  OSHAIllnessCategory = 'OSHAIllnessCategory_2073',
  PatCareGuidelineVars = 'PatCareGuidelineVars_55',
  Patient = 'Patient_70',
  PatientCare = 'PatientCare_231',
  PatientMergeLog = 'PatientMergeLog_53',
  PatientRelations = 'PatientRelations_36',
  PatientSatisfactionPss = 'PatientSatisfactionPss_76',
  PatientSatisfactionVss = 'PatientSatisfactionVss_77',
  PatientTrackingLists = 'PatientTrackingLists_78',
  PatientTypes = 'PatientTypes_124',
  PatSuspectedDuplicates = 'PatSuspectedDuplicates_81',
  PatLookupIDType = 'PatLookupIDType',
  Payer = 'Payer_31',
  PayerStatus = 'PayerStatus_522',
  PayerType = 'PayerType_239',
  PayerVersionMap = 'PayerVersionMap_512',
  PaymentSource = 'PaymentSource_2577',
  PCGActionTaken = 'PCGActionTaken_227',
  PCGAttribution = 'PCGAttribution_199',
  PCGCategory = 'PCGCategory_197',
  PCGCauseOfVariance = 'PCGCauseOfVariance_226',
  PCGGoals = 'PCGGoals_198',
  PCGGoalTimelineCombs = 'PCGGoalTimelineCombs_200',
  PCGPatCareGuidelines = 'PCGPatCareGuidelines_202',
  PCGTimeline = 'PCGTimeline_201',
  PCGTimelineSeries = 'PCGTimelineSeries_229',
  PCGTimelineUnits = 'PCGTimelineUnits_203',
  PertinentClinicalFindings = 'PertinentClinicalFindings_2569',
  PhysicalFindings = 'PhysicalFindings_2538',
  PhysicianQMNumAssign = 'PhysicianQMNumAssign_131',
  PhysicianTypes = 'PhysicianTypes_2037',
  PneumoVacStatus = 'PneumoVacStatus_2582',
  Positions = 'Positions_108',
  PostOperativeBloodType = 'PostOperativeBloodType_2564',
  PostOperativeComplications = 'PostOperativeComplications_2567',
  PostOperativeUrinaryMgmt = 'PostOperativeUrinaryMgmt_2565',
  Practice = 'Practice_95',
  PracticeProfileWkshtTmpl = 'PracticeProfileWkshtTmpl_317',
  PracticeWkshtTmpl = 'PracticeWkshtTmpl_314',
  PreExistingComorb = 'PreExistingComorb_2539',
  PreOPAntibioticAdministrationTime = 'PreOPAntibioticAdministrationTime_2562',
  PreOperativeAntibioticProphylaxis = 'PreOperativeAntibioticProphylaxis_2561',
  PreOPNutritionalStatusAssessment = 'PreOPNutritionalStatusAssessment_2560',
  PrivacyProfile = 'PrivacyProfile_558',
  ProblemStatus = 'ProblemStatus_507',
  ProceduresICD9AndCPT4 = 'ProceduresICD9AndCPT4_43',
  ProviderGroups = 'ProviderGroups_242',
  Providers = 'Providers_1',
  ProviderType = 'ProviderType_516',
  PsStudies = 'PsStudies_520',
  PTCAUndergone = 'PTCAUndergone_2546',
  PtRelAction = 'PtRelAction_525',
  PtRelDisposition = 'PtRelDisposition_526',
  PtRelGrpsEventTypes = 'PtRelGrpsEventTypes_528',
  PtRelEventClass = 'PtRelEventClass_527',
  PtRelEventTypes = 'PtRelEventTypes_133',
  PtRelOutcome = 'PtRelOutcome_135',
  PtRelParameter = 'PtRelParameter_524',
  PtRelSignificance = 'PtRelSignificance_523',
  PtRelStatus = 'PtRelStatus_134',
  PtRelWorksheetTemplate = 'PtRelWorksheetTemplate_286',
  QMDisposition = 'QMDisposition_40',
  QMEvents = 'QMEvents_38',
  QMGroupsOfEvents = 'QMGroupsOfEvents_142',
  QMGroupsOfOutcomes = 'QMGroupsOfOutcomes_235',
  QMMajorIssue = 'QMMajorIssue_530',
  QMOutcomes = 'QMOutcomes_29',
  QMPhysicianType = 'QMPhysicianType_161',
  QMReviewTemplates = 'QMReviewTemplates_178',
  QMStdOfCare = 'QMStdOfCare_107',
  QMWkshtTmplDefn = 'QMWkshtTmplDefn_289',
  QualityManagement = 'QualityManagement_47',
  QualityMgmtReviews = 'QualityMgmtReviews_48',
  Questionnaires = 'Questionnaires_2055',
  Race = 'Race_166',
  RdedAlign = 'RdedAlign_2105',
  RdedColor = 'RdedColor_2103',
  RdedFont = 'RdedFont_2100',
  RdedFontSize = 'RdedFontSize_2102',
  RdedFontStyle = 'RdedFontStyle_2101',
  RdedLineWidth = 'RdedLineWidth_2104',
  ReferralSource = 'ReferralSource_169',
  ReimbursementType = 'ReimbursementType_503',
  Relationship = 'Relationship_196',
  Religion = 'Religion_515',
  ResourceTypes = 'ResourceTypes_2030',
  RiskFactors = 'RiskFactors_111',
  RiskGrpsIncTypes = 'RiskGrpsIncTypes_187',
  RiskEventClass = 'RiskEventClass_192',
  RiskEventTypes = 'RiskEventTypes_8',
  RiskManagement = 'RiskManagement_11',
  RiskInterventions = 'RiskInterventions_110',
  RiskOnAdmission = 'RiskOnAdmission_2530',
  RiskOutcome = 'RiskOutcome_36',
  RiskParameters = 'RiskParameters_139',
  RiskWorksheetTemplate = 'RiskWorksheetTemplate_285',
  RouteAntibioticAdministrationPn = 'RouteAntibioticAdministrationPn_2580',
  RouteOfAntibioticSip = 'RouteOfAntibioticSip_2586',
  RxNorm = 'RxNorm_621',
  ServiceRegion = 'ServiceRegion_517',
  Services = 'Services_2',
  ServiceType = 'ServiceType_223',
  Significance = 'Significance_106',
  SmarTrackActions = 'SmarTrackActions_2012',
  SmarTrackCrosstabVars = 'SmarTrackCrosstabVars_2048',
  SmarTrackDateVariables = 'SmarTrackDateVariables_2045',
  SmarTrackProvVars = 'SmarTrackProvVars_2049',
  SmarTrackQualVars = 'SmarTrackQualVars_2044',
  SmarTrackRules = 'SmarTrackRules_136',
  SmarTrackSumVariables = 'SmarTrackSumVariables_2046',
  SmarTrackTables = 'SmarTrackTables_2050',
  SNOMED = 'SNOMED_620',
  SNOMEDHierarchy = 'SNOMEDHierarchy_2199',
  SpcChartTypes = 'SpcChartTypes_2076',
  Specialties = 'Specialties_4',
  // Column Collection editor (17.10) "Collection fields" picker (`cm-dictionarymultr`, `SQLReporting/ColumnCollections.vb`
  // `SQLCCColumn1Load`). Promoted to a real member, same as `CareManagementDocuments`/`DocumentFunctions` above —
  // left inside the "keep in sync with mmEnum.mac" comment block below, `dictionaryList[dictionary]` resolves it to
  // `undefined`, `DictNum` is dropped by `JSON.stringify`, and the lookup silently returns nothing with no error.
  SQLCCColumn1 = 'SQLCCColumn1',
  SQLStructures = 'SQLStructures_2071',
  StandardUtcOffsetHours = 'StandardUtcOffsetHours_2200',
  StateAbbreviations = 'StateAbbreviations_163',
  StateDRG = 'StateDRG_185',
  Status = 'Status_98',
  SupplTubeFeeding = 'SupplTubeFeeding_2555',
  SupportService = 'SupportService_224',
  Surgery = 'Surgery_12',
  SurgGrpsSurgProcs = 'SurgGrpsSurgProcs_240',
  SurgicalClass = 'SurgicalClass_11',
  SurgOperatingRooms = 'SurgOperatingRooms_13',
  SurgPatientStatus = 'SurgPatientStatus_9',
  SurgProcedureRiskGroup = 'SurgProcedureRiskGroup_195',
  SurgSurgicalProcedures = 'SurgSurgicalProcedures_10',
  SysMgrAccessLog = 'SysMgrAccessLog_87',
  SysMgrAutojob = 'SysMgrAutojob_2003',
  SysMgrCredAccessLog = 'SysMgrCredAccessLog_98',
  SysMgrDeviceColorDefn = 'SysMgrDeviceColorDefn_2021',
  SysMgrDeviceDefn = 'SysMgrDeviceDefn_2002',
  SysMgrDeviceTypeDefn = 'SysMgrDeviceTypeDefn_2001',
  SysMgrDialUpUse = 'SysMgrDialUpUse_2018',
  SysMgrFunctions = 'SysMgrFunctions_2005',
  SysMgrGrpsPswds = 'SysMgrGrpsPswds_2065',
  SysMgrIndExpFormats = 'SysMgrIndExpFormats_2036',
  SysMgrInterfaceTypes = 'SysMgrInterfaceTypes_2019',
  SysMgrKeyboardMap = 'SysMgrKeyboardMap_2038',
  SysMgrMidsAuditFile = 'SysMgrMidsAuditFile_44',
  SysMgrMidsMstrFileNms = 'SysMgrMidsMstrFileNms_2008',
  SysMgrMisorLoadTypes = 'SysMgrMisorLoadTypes_2040',
  SysMgrModems = 'SysMgrModems_2034',
  SysMgrOperatingSystems = 'SysMgrOperatingSystems_2033',
  UserDefn = 'UserDefn_2006',
  SysMgrScrnFieldStatus = 'SysMgrScrnFieldStatus_2028',
  SysMgrSecurityLevels = 'SysMgrSecurityLevels_2004',
  SysMgrSiteDialUp = 'SysMgrSiteDialUp_2035',
  SysMgrSiteParameter = 'SysMgrSiteParameter_2000',
  SysMgrSiteParamNms = 'SysMgrSiteParamNms_2009',
  SysMgrSystemUsage = 'SysMgrSystemUsage_2017',
  SysMgrTransCodeDefn = 'SysMgrTransCodeDefn_2007',
  ThrombolyticAdministration = 'ThrombolyticAdministration_2572',
  ThrombolyticsGiven = 'ThrombolyticsGiven_2545',
  TransactionLog = 'TransactionLog_82',
  TypeEmbolicProphylaxis = 'TypeEmbolicProphylaxis_2566',
  TypeOfSurgery = 'TypeOfSurgery_2585',
  UserReportDefinition = 'UserReportDefinition_529',
  URLs = 'URLs_701',
  Versions = 'Versions_514',
  VirtualWorklistTarget = 'VirtualWorklistTarget_2027',
  VocationalEffort = 'VocationalEffort_207',
  WarfarinPrescAtDisch = 'WarfarinPrescAtDisch_2553',
  WorkAnatomicSite = 'WorkAnatomicSite_86',
  WorkersCompensation = 'WorkersCompensation_26',
  WorkersCompWkshtTmpl = 'WorkersCompWkshtTmpl_292',
  WorkIllness = 'WorkIllness_87',
  WorkInjuryType = 'WorkInjuryType_85',
  WorkInsuranceCompanies = 'WorkInsuranceCompanies_70',
  WorkItems = 'WorkItems_84',
  WorkLevelOfCare = 'WorkLevelOfCare_89',
  Worklist = 'Worklist_74',
  WorklistStatus = 'WorklistStatus_2054',
  WorkLocations = 'WorkLocations_95',
  WorkOSHAType = 'WorkOSHAType_88',
  YesNoCPI = 'YesNoCPI_2551',
  YesNoNaWeb = 'YesNoNaWeb_2549',
  CPTMODIFIER = 'CPTMODIFIER_425',
  EmplEventOccurrence = 'EmplEventOccurrence_426',
  EpisodeDay = 'EpisodeDay_428',
  Source = 'Source_427',
  RSSFeeds = 'RSSFeeds',
  // indicates a dict #notdefined.  The actual Fileman # will be in the DictLookupIDfield.
  NotDefinedInEnum = 'NotDefinedInEnum',
  ReporTrackReportsOnly = 'ReporTrackReportsOnly',
  FocusDefnComputedFields = 'FocusDefnComputedFields',
  FocusDefnDateFields = 'FocusDefnDateFields',
  FocusDefnTimeFields = 'FocusDefnTimeFields',
  FocusDefnComboDateTimeFields = 'FocusDefnComboDateTimeFields',
  // Rule-condition field-name lookup (legacy `FocusDefnConditions`). The server resolves the
  // definition's type-appropriate field list from the work copy carried on `LookupID`
  // (`SessionID.WorkID`); the client passes the DictNum, not a per-type switch.
  FocusDefnConditions = 'FocusDefnConditions',
  // SDOH Dictionaries
  SDOHGender431 = 'SDOHGender_431',
  SDOHGeography432 = 'SDOHGeography_432',
  SDOHSexualOrient433 = 'SDOHSexualOrient_433',
  SDOHGroup434 = 'SDOHGroup_434',
  SDOHRACE435 = 'SDOHRACE_435',
  SDOHClass436 = 'SDOHClass_436',
  SDOHRACEEthinicity437 = 'SDOHRACEEthinicity_437',
  SDOHTerm438 = 'SDOHTerm_438',
  SDOHEnglishProf430 = 'SDOHEnglishProf_430',
  SDOHDisability429 = 'SDOHDisability_429',
  Languages191 = 'Languages_191',
  // Confirmed live (`DictLookupExecute`'s own `DictNum`) as Provider's own "Provider Numbers" grid
  // column picker — was never in this enum at all (not even the commented mmEnum.mac block below), so
  // the reverse lookup this file's own `DICTIONARY_KEY_BY_ID` builds had nothing to resolve it to.
  ProviderNumberType439 = 'ProviderNumberType_439',
  CareManagementDocuments = 'CareManagementDocuments',
  ReporTrackGroups = 'ReporTrackGroups',
  AllCareManagementDocuments = 'AllCareManagementDocuments',
  ReporTrackGroupsByProduct = 'ReporTrackGroupsByProduct',
  CareManagementDocFunctions = 'CareManagementDocFunctions',
  // The set of fields an HCM staff-assignment rule can be defined on — the term set behind
  // `HCMAssignMethodRules_172`'s own Field 1-4 (`AssignVar1`..`AssignVar4`). Already part of the
  // generated `Dictionary` union and of mmEnum.mac; promoted out of the commented block below because a
  // dictionary control resolves its id through `DictionaryEnum[name]`, so a name that is only in the
  // union resolves to undefined and the lookup queries nothing.
  HCMAssignWorkByRulesRuleDef = 'HCMAssignWorkByRulesRuleDef',
  // Confirmed live (`DictLookupExecute`'s own `DictNum`) as the actual dictionary the legacy HCM Rule
  // screen searches for its own Field 1-4 — distinct from `HCMAssignWorkByRulesRuleDef` above, which was
  // an earlier, unconfirmed guess for the same fields. Promoted for the same reason as that one: a name
  // left in the commented block below resolves through `DictionaryEnum[name]` to `undefined`.
  HCMStaffAssignMethodAssignment = 'HCMStaffAssignMethodAssignment',
  // Confirmed live (`DictLookupExecute`'s own `DictNum`) as Payer's own "Versioned Dictionary"
  // field — the fixed set of master dictionaries eligible for version tracking (DRG, ICD9AndCPT4, ...).
  // Distinct from `DictionaryVersions` below, which is that *chosen* dictionary's own version releases
  // (e.g. "Medicare Severity 2009") — picking from the wrong one of this pair silently wrote a version
  // release where a dictionary type belonged (confirmed live: corrupted the whole Payer Versions save).
  VersionedDictionaries = 'VersionedDictionaries',
  // Confirmed live (`DictLookupExecute`'s own `DictNum`) as Payer's own "Version Items" grid's own
  // "Version" column — see `VersionedDictionaries`' own doc comment for the pair these two form.
  DictionaryVersions = 'DictionaryVersions',
  // Confirmed live (`DictLookupExecute`'s own `DictNum`, matching the generated `Dictionary.MsgBoardRecipients`
  // API enum) as Message Board's own recipient picker. Session-scoped: the backend only populates this
  // dictionary's results after `POST /api/MessageBoard/recipientdlusetup` (`MessageBoardService
  // .setupMessageBoardRecipientDLU()`) has run for the current session — callers must invoke that first.
  MsgBoardRecipients = 'MsgBoardRecipients',
  // Runtime term sets used by the ReporTrack Report Group definition screen (RTGD).
  // Legacy: ReporTrackGroupDefn.vb:70 (dicFunction), :236/:434 (documents when no function is chosen).
  // These are listed in the "keep in sync with mmEnum.mac" comment block below, but `cm-dictionary`
  // resolves `dictionaryList[dictionary]`, so a commented name resolves to `undefined` and the
  // lookup silently returns nothing. Promoted to real members, same as CareManagementDocuments above.
  DocumentGroupFunctions = 'DocumentGroupFunctions',
  // Document Definition editor (17.18) function links — legacy ReportName.vb:670 (`ServerClasses.Dictionary.DocumentFunctions`).
  DocumentFunctions = 'DocumentFunctions',
  UserReportDefnReporTrackQueries = 'UserReportDefnReporTrackQueries',
  AllReporTrackGroups = 'AllReporTrackGroups',
  // Runtime term sets used by the User Report definition screen (RPD).
  // Legacy: UserReportDefn.vb — dicPromptType, dicSQLView, dicSQLColumn (question grid),
  // dicCrystalReport (Crystal report names), dicGroup (documents-only ReporTrack lookup).
  // Same reason as the RTGD block above: a name left inside the "keep in sync with mmEnum.mac"
  // comment resolves to `undefined` in `dictionaryList[dictionary]`, so the lookup silently
  // returns nothing with no error. Values match projects/cm-midas-api/model/dictionary.ts.
  UserReportDefnPromptType = 'UserReportDefnPromptType',
  UserReportDefnSQLViewNames = 'UserReportDefnSQLViewNames',
  UserReportDefnSQLColumnNames = 'UserReportDefnSQLColumnNames',
  UserReportDefnCrystalReports = 'UserReportDefnCrystalReports',
  ReporTrackDocumentsOnly = 'ReporTrackDocumentsOnly',
  // Report Definition editor "Add data source" lookup (RPTRK); legacy ReporTrack.vb:2053 dicDataSources.
  ReporTrackDataSources = 'ReporTrackDataSources',
  TraversibleFunctions='TraversibleFunctions',
  /** Encounter (ICD-9/ICD-10) procedures lookup used by the Infection Control encounter-procedure grid.
   *  Server-side qualification happens in `SurgBuildProcedureDictLU`, so the lookup name is a literal. */
  EncounterProcedures = 'EncounterProcedures',
  /** Worklist / Rule Definition (14.4) session lookups, prepared per session by `WorklistRuleDefinition/sessionprep`
   *  (`IndicatorToMonitor` / `ElapsedTimeModToMonitor`). Promoted from the list below so `cm-dictionary` can bind them;
   *  `MonitorElapsedTimeVars` is qualified by `LookupID = SessionID..moduleOID` (legacy `WorklistRuleDefn.vb` L2391). */
  IndicatorToMonitor = 'IndicatorToMonitor',
  MonitorElapsedTimeMods = 'MonitorElapsedTimeMods',
  MonitorElapsedTimeVars = 'MonitorElapsedTimeVars',
  /** Indicator Profile Definition (DINP) "Crosstab Variable" lookup — a session-scoped pseudo-dictionary
   *  (`^TPO("SESSION")`) the server rebuilds through `IndicatorProfileDefnCTVModify` every time the profile's
   *  indicator list changes (legacy IndicatorProfileDefn.vb:1004, :1364, :1421). Promoted out of the commented
   *  block below for the same reason as the entries above: `DictionaryEnum[name]` must resolve. The lookup's
   *  `LookupID` defaults to the session server-side (`CoreController.DictionaryLookup`), as legacy keys it. */
  IndicatorProfileDefnCrosstabs = 'IndicatorProfileDefnCrosstabs',
  // Rule & Indicator Processing (14.4/14.5) term-grid dictionaries (IndicatorProc.vb L3978-4090,
  // L4178-4212) — session-scoped (need `lookupSet()`/`AllWLProcLUSet` first), already in the generated
  // `Dictionary` union, promoted for the same reason as the entries above (`DictionaryEnum[name]` must
  // resolve).
  MonitorIndicatorRules = 'MonitorIndicatorRules',
  WorklistRules = 'WorklistRules',
  FocusRules = 'FocusRules',
  PatientTrackingRules = 'PatientTrackingRules',
  HCMAssignMethByRulesFacilities = 'HCMAssignMethByRulesFacilities',
  CDIAssignMethByRulesFacilities = 'CDIAssignMethByRulesFacilities',

  // LDAP network user lookup (Dictionary enum -921, $$$DictionaryLDAPList from mmInclude.inc).
  // Requires pre-population via UserDefinitionController.GetLookup(NetworkUsers) which populates
  // ^TPO("SESSION",SessionID,"LDAPList",...) — the mmDictLU.MAC:462 handler reads that cache.
  LDAPList1 = 'LDAPList1',

  // The following values must be kept in sync with the enums defined in mmEnum.mac and the macro values defined in mmInclude.inc.
  /*
  CCMAssessments
  CCMReferrals
  CCMReferralProblem
  HCMAvoidDenyDaysPayer
  FocusDefnComboDateTimeFields
  FocusDefnComputedFields
  FocusDefnDateFields
  FocusDefnTimeFields
  SmarTrackProcIndicatorTracking
  PatAuthProvider
  PatAuthAgency
  SuspectedDuplicate
  EmailRecipients
  PatLookupIDType
  OutboundInterfaces
  SQLViewsAndReports
  ReporTrackIndirect1
  ReporTrackIndirect2
  ReporTrackDataSources
  ReporTrackReports
  ReporTrackIndirect0
  HCMAssignWorkByRulesRuleDef
  SQLCCParentTable
  SQLCCChildTable
  SQLCCCollection
  SQLCCColumn1
  SQLCCColumn2
  LetterTemplates
  ExcludedPrivileges
  DGDocuments
  SeekerOnlineAppPractice
  SeekerOnlineAppEducationalInst
  SeekerOnlineAppInsuranceCompanies
  SeekerOnlineAppBoardCertifications
  SeekerOnlineAppGeneralCertification
  SeekerOnlineAppCertification
  SeekerOnlineAppAffiliationEmployer
  SeekerOnlineAppPeerReferences
  SeekerOnlineAppProfOrganizations
  SeekerOnlineAppSponsors
  UserFunctions
  UserWorklistFunctions
  TraversibleFunctions
  SeekerOnlineAppOrgs

  CareManagementDocuments
  AllCareManagementDocuments
  FocusDefnConditions
  AllSeekerReporTrackDocuments
  ReporTrackGroups
  ReporTrackGroupsByProduct
  ReporTrackReportsOnly
  CareManagementDocFunctions
  SeekerDocFunctions
  DocumentFunctions
  QualifiedPrivileges
  SpecialtyMajorPrivileges
  CDIAssignWorkByRulesRuleDef
  MonitorElapsedTimeMods
  MonitorElapsedTimeVars
  MonitorIndicatorRules
  WorklistRules
  FocusRules
  PatientTrackingRules
  IndicatorToMonitor
  RSSFeeds
  EncounterProcedures
  ElapsedTimeModToMonitor
  LDAPList1
  // keep these in sync, too.
  NonPatientClaimsMgmt
  NonPatientPatRelations
  NonPatientRiskMgmt
  */
}

/** Export class for Dictionary Enumeration */
export class Dictionaries {
  /** Construct current instance */
  constructor() {}

  /* Produce a series of methods here.
      Dictionaries.array
      Dictionary.Object
      GetDictionaryCode
      GetRiskManagementDictionaries
  */
  /** parses dictionaries for use in the local dictionaries
   * @param dictionaryResponse is the response from a getDictionary Service call
   * @param filterValue is an optional parameter for Account Number
   * @return parsed results of dictionary
   */
  public static parseDictionary(
    dictionaryResponse: DictLookupResults,
    filterValue?: string,
    preferDisplayValue?: boolean
  ): DictTerm_Ext[] {
    let array: DictTerm_Ext[] = [];

    if (dictionaryResponse.Results) {
      for (const entry of dictionaryResponse.Results.Dict ?? dictionaryResponse.Results) {
        const dict: DictTerm_Ext = {} as DictTerm_Ext;
        dict.OID = entry.OID;
        dict.Name = entry.Name ?? entry.Description ?? entry.DisplayValue;
        if (preferDisplayValue && entry.DisplayValue) {
          dict.DisplayValue = entry.DisplayValue;
        }
        dict.Code = entry.Code ?? null;
        for (const column of dictionaryResponse.ColumnHeaders) {
          if (column !== 'Name' && column !== 'Description') {
            dict[column.replace(/[^A-Za-z0-9_]/g, '')] = entry[column] ?? entry[this.getColumnName(entry, column)];
          }
        }

        if (dict?.Name !== filterValue) {
          array.push(dict);
        }
      }
    }

    return array;
  }
  public static getColumnName(entry, column): string {
    return Object.keys(entry).find((key) => key.replace(/[^A-Za-z0-9_]/g, '') === column.replace(/[^A-Za-z0-9_]/g, ''));
  }

  /** emptyEntry returns an empty dictionary entry
   * @return a JSON object representing an empty dictionary entry
   */
  emptyEntry(): {} {
    return { OID: 0, Code: '', Name: '' };
  }
}

/** Dictionary Column */
export class DictionaryColumn {
  header: string;
  field: string;
  width?: number;
}
export enum DictionaryConfigs {
  MaxToReturn = 10000,
}
