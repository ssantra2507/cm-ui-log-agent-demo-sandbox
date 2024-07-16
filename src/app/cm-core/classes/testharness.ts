import { MidasUser, Patient } from 'src/app/cm-model/public-api';
import { RiskEvent } from 'src/app/cm-model/risk-event';
import { UntypedFormGroup, UntypedFormBuilder } from '@angular/forms';
import { SmarTrackWorklistColumnSettings } from 'projects/cm-midas-api';
/** class is made to allow reusable functions for testing. */
export class TestHarness {
  /** getDefaultUser gets a basic user with an initial setup.
   * @return MidasUser Test Object
   */
  public getDefaultUser() {
    const mUser: MidasUser = {
      AuthFunctions: [],
      AuthFunctionsObj: {},
      WorklistFunctions: [],
      WorklistFunctionsObj: {},
      Code: '',
      OID: 0,
      Name: '',
      NetworkID: '',
      GraceLoginsRemaining: 0,
      PasswordExpired: false,
      FailedLoginAttempts: 0,
      LockedOut: false,
      AllowPasswordChange: true,
      SessionID: 0,
      DebugEnabled: false,
      AllowFieldHelpDefine: true,
      Preferences: {
        AreaCode: '',
        CertPersonExt: '',
        CertPersonName: '',
        CertPersonPhone: '',
        CertPersonTitle: '',
        CertUserID: '',
        City: '',
        ClientsOnlyPassword: '',
        ClientsOnlyUsername: '',
        Country: '',
        County: { OID: 0, Name: '', Code: '' },
        DefaultIDLookup: { OID: 0, Name: '', Code: '' },
        DefaultImageFormat: '',
        DefaultReviewer: { OID: 0, Name: '', Code: '' },
        DocumentListDaysBack: 0,
        ECFMGURL: '',
        Feed: {
          Address: '',
          URL: { OID: 0, Name: '', Code: '' },
        },
        GMELookupDisplayBy: 0,
        NavigatorFormHeight: 0,
        NavigatorFormSplitterLeft: 0,
        NavigatorFormWidth: 0,
        OID: 0,
        ProviderLookupDisplayBy: 0,
        RecentProviders: [],
        State: { OID: 0, Name: '', Code: '' },
        TooltipFieldHelpAutopopDelay: 0,
        TooltipFieldHelpInitialDelay: 0,
        TooltipFieldHelpReshowDelay: 0,
      },
      PrimaryFacility: { OID: 0, Name: '', Code: '' },
      PrimaryOrganization: { OID: 0, Name: '', Code: '' },
      PrivacyProfile: {
        OID: 0,
        Name: '',
        Code: '',
        MinCharsLastName: 0,
        MinCharsFirstName: 0,
        SeekerBlockProviderTypes: [],
        SeekerBlockPrimarySvcDept: [],
        SeekerBlockSpecialties: [],
      },
      DefaultLookupIDType: { OID: 0, Name: '', Code: '' },
      Favorites: {
        Items: [],
        WorklistRule: '',
        Facility: { OID: 0, Name: '', Code: '' },
      },
      HomePageBackground: {
        OID: 0,
        Name: '',
        DateModified: '',
        DateModifiedDisplay: '',
        FileSize: 0,
        FileSizeDisplay: '',
      },
      HomePageImage: {
        OID: 0,
        Name: '',
        DateModified: '',
        DateModifiedDisplay: '',
        FileSize: 0,
        FileSizeDisplay: '',
      },
      Employee: { OID: 0, Name: '', Code: '' },
      AllowEmergencyAccess: false,
      EmailAddress: '',
    };
    return mUser;
  }
  /** getSampleRiskEvent method
   * @return a sample risk event object
   */
  public getSampleRiskEvent() {
    const rEvent: RiskEvent = {
      OID: 52,
      ExtScreenID: '67295.1',
      DateClosed: '10/29/2013',
      DateOfEvent: '01/24/2011',
      DateReceived: '01/24/2011',
      LockID: 0,
      LockMessage: '',
      EncID: '123',
      Extended: {
        OID: 0,
        Name: '',
        Code: '',
      },
      Files: null,
      ExtScreen: null,
      LastUpdate: '2018-01-01',
      NonPTDOB: '',
      NonPTSex: 'M',
      NonPTAddress1: '',
      NonPTAddress2: '',
      NonPTCity: '',
      NonPTZIP: '',
      NonPTCellPhone: '',
      NonPTHomePhone: '',
      NonPTOccupation: '',
      NonPTWorkPhone: '',
      NonPTAge: '',
      NonPTName: '',
      UpdateBy: {
        OID: 0,
        Name: '',
        Code: '',
      },
      EmployeeWitnesses: [
        {
          EmployeeWitness: {
            OID: 324,
            Name: 'Barrios,Yahaira',
            Code: '102',
          },
        },
        {
          EmployeeWitness: {
            OID: 323,
            Name: 'Barrios,Gabriela',
            Code: '101',
          },
        },
      ],
      EncounterOID: 230558,
      EnteredBy: {
        OID: 37,
        Name: 'Brooks,David',
        Code: '6843',
      },
      EventNo: '11-55',
      Facility: {
        OID: 5,
        Name: 'Midas Medical Center',
        Code: 'MMC',
      },
      InfoSource: {
        OID: 0,
        Name: '',
        Code: '',
      },
      Liability: true,
      Location: {
        OID: 32,
        Name: '2200 East',
        Code: '22E',
      },
      NonPTID: {
        OID: 0,
      },
      NonPTState: {
        OID: 0,
      },
      NotifiedPhysician: {
        OID: 0,
        Name: '',
        Code: '',
      },
      OtherWitnesses: [
        {
          OtherWitness: 'asaw',
        },
        {
          OtherWitness: 'aaae',
        },
      ],
      Outcomes: [
        {
          Outcome: {
            OID: 57,
            Name: 'Injury, NOS',
            Code: '8',
          },
        },
        {
          Outcome: {
            OID: 79,
            Name: 'Adverse Surgical Outcome',
            Code: '2',
          },
        },
        {
          Outcome: {
            OID: 84,
            Name: 'Anaphylaxis',
            Code: '84',
          },
        },
        {
          Outcome: {
            OID: 85,
            Name: 'Anemia',
            Code: '85',
          },
        },
        {
          Outcome: {
            OID: 86,
            Name: 'Arrest, Cardiac',
            Code: '86',
          },
        },
        {
          Outcome: {
            OID: 87,
            Name: 'Arrest, Respiratory',
            Code: '87',
          },
        },
        {
          Outcome: {
            OID: 79,
            Name: 'Adverse Surgical Outcome',
            Code: '2',
          },
        },
      ],
      PatientOID: 6780,
      PhysicianWitnesses: [
        {
          PhysicianWitness: {
            OID: 1,
            Name: 'Abbott Sr.,Charles Daniel',
            Code: '3904',
          },
        },
      ],
      PhysNotified: true,
      Quantity: '1',
      RiskParameters: [
        {
          Parameter: {
            OID: 65,
            Name: 'Floor Wet',
            Code: '60',
          },
        },
      ],
      Room: '221',
      Significance: {
        OID: 3,
        Name: 'Precursor Safety Event, Minimal Temporary Harm',
        Code: 'PSE2',
      },
      Status: {
        OID: 8,
        Name: 'Pending',
        Code: '3',
      },
      Time: '1113',
      Treatment: 'Iced Knee',
      Type: {
        OID: 81,
        Name: 'Fall while ambulating',
        Code: 'EE3c',
      },
      Shift: '',
      Comment: '',
      Interventions: [],
      Referrals: [],
      _Abstract: '',
      Departments: [],
      Employees: [],
      AttributionPhysicians: [],
    };
    return rEvent;
  }
  /** GetRiskEventFormStructure method
   * @return a sample Risk Event Form
   */
  public getRiskEventFormStructure(): UntypedFormGroup {
    const fb = new UntypedFormBuilder();
    const riskEventForm = fb.group({
      OID: [''],
      PatientOID: [''],
      EncounterOID: [''],
      Facility: [''],
      DateReceived: [''],
      DateOfEvent: [''],
      EventNo: [''],
      Location: [''],
      Type: [''],
      EnteredBy: [''],
      RiskParameters: fb.array([]),
      InfoSource: [''],
      Time: '',
      Shift: '',
      Significance: null,
      significanceName: '',
      Room: '',
      Quantity: '',
      PhysNotified: false,
      physiciannotified: false,
      NotifiedPhysician: null,
      Status: null,
      statusObject: null,
      Liability: false,
      potentialliability: false,
      DateClosed: '',
      PhysicianWitnesses: fb.array([]),
      EmployeeWitnesses: fb.array([]),
      OtherWitnesses: fb.array([]),
      Employees: fb.array([]),
      Departments: fb.array([]),
      AttributionPhysicians: fb.array([]),
      outcome: '',
      outcomesTreatment: '',
      outcomesComment: '',
      Comment: '',
      Outcomes: fb.array([]),
      Treatment: '',
      Interventions: fb.array([
        fb.group({
          Intervention: { OID: 0, Code: '', Name: '' },
          InterventionName: '',
          InterventionDate: '',
        }),
      ]),
      Referrals: fb.array([
        fb.group({
          Comments: '',
          DateReferred: '',
          DateResponseExpected: '',
          DateResponseReceived: '',
          Disposition: { OID: 0, Name: '', Code: '' },
          Person: '',
          Reason: '',
          RefToDepartment: { OID: 0, Name: '', Code: '' },
          RefFromDepartment: { OID: 0, Name: '', Code: '' },
          RefFromEmployee: { OID: 0, Name: '', Code: '' },
          RefToEmployee: { OID: 0, Name: '', Code: '' },
          Actions: fb.array([{ Action: { OID: 0, Name: '', Code: '' } }]),
          Files: fb.array([{ File: { OID: 0, Name: '', Code: '' } }]),
        }),
      ]),
      Abstract: '',
    });

    return riskEventForm;
  }

  /** Get Sample Dictionary Output method
   * @return a sample dictionary result.
   */
  getSampleDictionaryOutput() {
    return {
      PageItemStart: 1,
      PageItemEnd: 50,
      PageSize: 50,
      CreateDate: '12/28/2019',
      CreateTime: '14:24:21',
      NumResults: 407,
      PageCount: 9,
      CurrentPage: 1,
      PreviousExists: false,
      NextExists: true,
      LookupRef: '7',
      Title: 'Employees',
      WorkID: 713255,
      Results: [
        '125\\Alexander,JoAnn\\1138\\Alexander,JoAnn\\Housekeeping\\\\',
        '337\\BRIO,ALINA\\112\\BRIO,ALINA\\\\\\',
        '1\\Barnes,Jennifer\\8934\\Barnes,Jennifer\\Case Management\\\\',
        '323\\Barrios,Gabriela\\101\\Barrios,Gabriela\\\\\\',
        '324\\Barrios,Yahaira\\102\\Barrios,Yahaira\\\\\\',
      ],
      ColumnHeaders: ['Code', 'Description', 'Dept.', 'Hosp.'],
      ColumnWidths: [75, 9999, 75, 50],
    };
  }

  /** gets a sample worklist resultset - this is a truncated set of data for testing. */
  getSampleWorklistResults(): any {
    const str = `{"BatchNumber":1,"ColumnSettings":{"Columns":[{"ColumnType":"PAT","Title":"Name","Position":1,"Visible":"Y","Width":230},{"ColumnType":"LOC","Title":"Location","Position":2,"Visible":"Y","Width":189},{"ColumnType":"ROOM","Title":"Room","Position":3,"Visible":"Y","Width":100},{"ColumnType":"ENCTYPE","Title":"Type","Position":4,"Visible":"Y","Width":108},{"ColumnType":"ADMSTAT","Title":"Status","Position":5,"Visible":"Y","Width":74},{"ColumnType":"AD-APLDATE","Title":"AD-Appeal Date","Position":8,"Visible":"Y","Width":126},{"ColumnType":"AD-APLDUEDATE","Title":"AD-Appeal Due Date","Position":9,"Visible":"Y","Width":138},{"ColumnType":"CR-CDI-GLOS","Title":"CR-CDI Working DRG GLOS","Position":58,"Visible":"Y","Width":213}],"SortSettings":[{"SortBy":"LOC","SortOrder":1},{"SortBy":"None","SortOrder":0},{"SortBy":"None","SortOrder":0}]},"TotalBatches":33,"TotalCases":815,"Worklists":[{"PatientName":"ycb,angela villeda","PatientOID":18016,"AccountNumber":"3642","Location":"zone 4","AdmitDate":"09/01/2013","OID1":1626,"EncounterOID":245679,"EncounterType":"I","EncounterTypeName":"Inpatient","WorklistText":"Risk Entries","Rule":"RE","RuleOID":10545,"NonPatientFunctions":[{"Code":"RE","Function":{"OID":9,"Name":"RISK MANAGEMENT ENTRY","Code":"RE"},"FunctionMenuText":"Risk Event Entry"},{"Code":"RI","Function":{"OID":83,"Name":"RISK MANAGEMENT INQUIRY","Code":"RI"},"FunctionMenuText":"Risk Event Inquiry"}],"ItemIndex":1,"Room":"412","SessionBatch":33,"SessionLFN":1,"EncAccommType":"Rehabilitation","EncAdmitTime":"1040","EncAcctNo":"3642","EncStatus":"Elective","EncService":"Family Practice","EncDayOfStay":"2334","EncPrimPhys":"YCB,Alejandro Orozco","EncCurLOS":"2334","EncFacility":"YCB Facility"},{"PatientName":"ycb,sasha palencia","PatientOID":18034,"AccountNumber":"GT1264","Location":"zone 4","AdmitDate":"12/25/2013","DischargedFlag":"@","OID1":1786,"EncounterOID":245849,"EncounterType":"I","EncounterTypeName":"Inpatient","WorklistText":"Risk Entries","Rule":"RE","RuleOID":10545,"NonPatientFunctions":[{"Code":"RE","Function":{"OID":9,"Name":"RISK MANAGEMENT ENTRY","Code":"RE"},"FunctionMenuText":"Risk Event Entry"},{"Code":"RI","Function":{"OID":83,"Name":"RISK MANAGEMENT INQUIRY","Code":"RI"},"FunctionMenuText":"Risk Event Inquiry"}],"ItemIndex":2,"Room":"414","SessionBatch":33,"SessionLFN":2,"DischargeDate":"12/31/2013","DcPrinDx":"2-part disp fx of surgical neck of left humerus, init","DcPrinPx":"Bypass Spinal Canal to Urinary Tract w Nonaut Sub, Open","EncAdmitTime":"0841","EncAcctNo":"GT1264","EncDischPhys":"YCB,Henry Briones","EncEndTime":"8:24 AM","EncLOS":"6","EncCurLOS":"6","EncFacility":"YCB Facility"}],"WorkID":63}`;
    return JSON.parse(str);
  }
}

/** Get sample patient
 * @return a sample patient object
 */
export function getSamplePatient(): Patient {
  const pt: Patient = {
    Info: {
      PatientOID: 17777,
      EncounterOID: 245137,
      Name: 'Gold,Monica',
      DOB: '02/17/1950',
      Age: '60Y',
      Sex: 'F',
      PatientID1: '309812',
      PatientID1Label: 'MRN:',
      EncLevelID: '3492040329',
      EncLevelIDLabel: 'Account No.:',
      EncStartDate: '08/02/2010',
      EncStartTime: '11:53 AM',
      EncPhys1: 'Andrews,Keith B.',
      EncPhys1Label: 'Admitting Phys.:',
      EncPhys2: 'Andrews,Keith B.',
      EncPhys2Label: 'Attending Phys.:',
      EncType: 'Observation',
      EncFacility: { OID: 5, Name: 'Midas Medical Center' },
      EncLocation: '2200 East',
      EncRoom: '127-1',
      EncLOS: '3470',
      PatientID2: null,
      PatientID2Label: null,
      PrimaryCarePhysician: null,
      PatientPrincipalPayer: null,
    },
    PrivacyProfileInfo: {
      PatientOID: 17777,
      EncounterOID: 245137,
      Name: 'Gold,Monica',
      DOB: '02/17/1950',
      Age: '<Blocked>',
      Sex: 'F',
      PatientID1: '309812',
      PatientID1Label: 'MRN:',
      EncLevelID: '3492040329',
      EncLevelIDLabel: 'Account No.:',
      EncStartDate: '<Blocked>',
      EncStartTime: '<Blocked>',
      EncEndDate: '<Blocked>',
      EncPhys1: 'Andrews,Keith B.',
      EncPhys1Label: 'Admitting Phys.:',
      EncPhys2: 'Andrews,Keith B.',
      EncPhys2Label: 'Attending Phys.:',
      EncType: 'Observation',
      EncFacility: { OID: 0, Name: '<Blocked>' },
      EncLocation: '2200 East',
      EncRoom: '127-1',
      EncPrincipalPayer: '<Blocked>',
      FullData: [
        { Prompt: 'Facility: ', Value: '<Blocked>' },
        { Prompt: 'Principal Payer: ', Value: '<Blocked>' },
        { Prompt: 'Secondary Payer: ', Value: '<Blocked>' },
        { Prompt: 'Encounter Type: ', Value: 'Observation' },
        { Prompt: 'Primary Care Phys: ', Value: 'Young,Marcus' },
        { Prompt: 'Attend Phys: ', Value: 'Andrews,Keith B.' },
        { Prompt: 'Admit Phys: ', Value: 'Andrews,Keith B.' },
        { Prompt: 'Location: ', Value: '2200 East' },
        { Prompt: 'Room: ', Value: '127-1' },
        { Prompt: 'Complaint: ', Value: '<Blocked>' },
        { Prompt: 'Admit Status: ', Value: '<Blocked>' },
      ],
    },
  };
  return pt;
}

/** Get sample column settings for the worklist. */
export function getSampleColumnSettings(): SmarTrackWorklistColumnSettings {
  return {
    IncompleteWorklistsOnly: false,
    Columns: [
      {
        ColumnType: 'AdmitDate',
        Title: 'test',
        Position: 1,
        Visible: true,
        Width: 1,
      },
    ],
    SortSettings: [
      {
        SortBy: 'AdmitDate',
        SortOrder: 1,
      },
    ],
  };
}
