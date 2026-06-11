import { TestHarness, getSamplePatient, getSampleColumnSettings } from './testharness';

describe('TestHarness', () => {
  let testHarness: TestHarness;

  beforeEach(() => {
    testHarness = new TestHarness();
  });

  it('should create an instance', () => {
    expect(testHarness).toBeTruthy();
  });

  describe('getDefaultUser', () => {
    it('should return a MidasUser object', () => {
      const user = testHarness.getDefaultUser();
      expect(user).toBeTruthy();
    });

    it('should have empty AuthFunctions', () => {
      const user = testHarness.getDefaultUser();
      expect(user.AuthFunctions).toEqual([]);
    });

    it('should have OID of 0', () => {
      const user = testHarness.getDefaultUser();
      expect(user.OID).toBe(0);
    });

    it('should have empty string properties', () => {
      const user = testHarness.getDefaultUser();
      expect(user.Code).toBe('');
      expect(user.Name).toBe('');
      expect(user.NetworkID).toBe('');
      expect(user.EmailAddress).toBe('');
    });

    it('should have boolean flags set correctly', () => {
      const user = testHarness.getDefaultUser();
      expect(user.PasswordExpired).toBeFalse();
      expect(user.LockedOut).toBeFalse();
      expect(user.AllowPasswordChange).toBeTrue();
      expect(user.DebugEnabled).toBeFalse();
      expect(user.AllowFieldHelpDefine).toBeTrue();
      expect(user.AllowEmergencyAccess).toBeFalse();
    });

    it('should have Preferences with nested objects', () => {
      const user = testHarness.getDefaultUser();
      expect(user.Preferences).toBeTruthy();
      expect(user.Preferences.County).toEqual({ OID: 0, Name: '', Code: '' });
      expect(user.Preferences.DefaultIDLookup).toEqual({ OID: 0, Name: '', Code: '' });
      expect(user.Preferences.DefaultReviewer).toEqual({ OID: 0, Name: '', Code: '' });
      expect(user.Preferences.State).toEqual({ OID: 0, Name: '', Code: '' });
    });

    it('should have Preferences.Feed with nested objects', () => {
      const user = testHarness.getDefaultUser();
      expect(user.Preferences.Feed).toBeTruthy();
      expect(user.Preferences.Feed.Address).toBe('');
      expect(user.Preferences.Feed.URL).toEqual({ OID: 0, Name: '', Code: '' });
    });

    it('should have PrimaryFacility and PrimaryOrganization', () => {
      const user = testHarness.getDefaultUser();
      expect(user.PrimaryFacility).toEqual({ OID: 0, Name: '', Code: '' });
      expect(user.PrimaryOrganization).toEqual({ OID: 0, Name: '', Code: '' });
    });

    it('should have PrivacyProfile with arrays', () => {
      const user = testHarness.getDefaultUser();
      expect(user.PrivacyProfile).toBeTruthy();
      expect(user.PrivacyProfile.SeekerBlockProviderTypes).toEqual([]);
      expect(user.PrivacyProfile.SeekerBlockPrimarySvcDept).toEqual([]);
      expect(user.PrivacyProfile.SeekerBlockSpecialties).toEqual([]);
    });

    it('should have Favorites with empty items', () => {
      const user = testHarness.getDefaultUser();
      expect(user.Favorites).toBeTruthy();
      expect(user.Favorites.Items).toEqual([]);
      expect(user.Favorites.WorklistRule).toBe('');
    });

    it('should have HomePageBackground and HomePageImage', () => {
      const user = testHarness.getDefaultUser();
      expect(user.HomePageBackground).toBeTruthy();
      expect(user.HomePageBackground.OID).toBe(0);
      expect(user.HomePageImage).toBeTruthy();
      expect(user.HomePageImage.OID).toBe(0);
    });

    it('should have Employee object', () => {
      const user = testHarness.getDefaultUser();
      expect(user.Employee).toEqual({ OID: 0, Name: '', Code: '' });
    });
  });

  describe('getSampleRiskEvent', () => {
    it('should return a RiskEvent object', () => {
      const event = testHarness.getSampleRiskEvent();
      expect(event).toBeTruthy();
    });

    it('should have correct OID', () => {
      const event = testHarness.getSampleRiskEvent();
      expect(event.OID).toBe(52);
    });

    it('should have correct dates', () => {
      const event = testHarness.getSampleRiskEvent();
      expect(event.DateClosed).toBe('10/29/2013');
      expect(event.DateOfEvent).toBe('01/24/2011');
      expect(event.DateReceived).toBe('01/24/2011');
    });

    it('should have employee witnesses', () => {
      const event = testHarness.getSampleRiskEvent();
      expect(event.EmployeeWitnesses.length).toBe(2);
      expect(event.EmployeeWitnesses[0].EmployeeWitness.OID).toBe(324);
    });

    it('should have outcomes', () => {
      const event = testHarness.getSampleRiskEvent();
      expect(event.Outcomes.length).toBe(7);
    });

    it('should have physician witnesses', () => {
      const event = testHarness.getSampleRiskEvent();
      expect(event.PhysicianWitnesses.length).toBe(1);
    });

    it('should have risk parameters', () => {
      const event = testHarness.getSampleRiskEvent();
      expect(event.RiskParameters.length).toBe(1);
    });

    it('should have correct patient and encounter OIDs', () => {
      const event = testHarness.getSampleRiskEvent();
      expect(event.PatientOID).toBe(6780);
      expect(event.EncounterOID).toBe(230558);
    });

    it('should have Facility', () => {
      const event = testHarness.getSampleRiskEvent();
      expect(event.Facility.OID).toBe(5);
      expect(event.Facility.Name).toBe('Midas Medical Center');
    });

    it('should have referrals and interventions as empty arrays', () => {
      const event = testHarness.getSampleRiskEvent();
      expect(event.Referrals).toEqual([]);
      expect(event.Interventions).toEqual([]);
    });
  });

  describe('getRiskEventFormStructure', () => {
    it('should return an UntypedFormGroup', () => {
      const form = testHarness.getRiskEventFormStructure();
      expect(form).toBeTruthy();
    });

    it('should have standard form controls', () => {
      const form = testHarness.getRiskEventFormStructure();
      expect(form.get('OID')).toBeTruthy();
      expect(form.get('PatientOID')).toBeTruthy();
      expect(form.get('EncounterOID')).toBeTruthy();
      expect(form.get('EventNo')).toBeTruthy();
    });

    it('should have form arrays', () => {
      const form = testHarness.getRiskEventFormStructure();
      expect(form.get('RiskParameters')).toBeTruthy();
      expect(form.get('Outcomes')).toBeTruthy();
      expect(form.get('EmployeeWitnesses')).toBeTruthy();
      expect(form.get('PhysicianWitnesses')).toBeTruthy();
      expect(form.get('OtherWitnesses')).toBeTruthy();
    });

    it('should have Interventions array with one pre-populated group', () => {
      const form = testHarness.getRiskEventFormStructure();
      const interventions = form.get('Interventions') as any;
      expect(interventions.length).toBe(1);
    });

    it('should have Referrals array with one pre-populated group', () => {
      const form = testHarness.getRiskEventFormStructure();
      const referrals = form.get('Referrals') as any;
      expect(referrals.length).toBe(1);
    });

    it('should have boolean controls', () => {
      const form = testHarness.getRiskEventFormStructure();
      expect(form.get('PhysNotified').value).toBe(false);
      expect(form.get('Liability').value).toBe(false);
    });
  });

  describe('getSampleDictionaryOutput', () => {
    it('should return a dictionary output object', () => {
      const output = testHarness.getSampleDictionaryOutput();
      expect(output).toBeTruthy();
    });

    it('should have pagination data', () => {
      const output = testHarness.getSampleDictionaryOutput();
      expect(output.PageItemStart).toBe(1);
      expect(output.PageItemEnd).toBe(50);
      expect(output.PageSize).toBe(50);
      expect(output.NumResults).toBe(407);
      expect(output.PageCount).toBe(9);
      expect(output.CurrentPage).toBe(1);
    });

    it('should have Results array', () => {
      const output = testHarness.getSampleDictionaryOutput();
      expect(output.Results.length).toBe(5);
    });

    it('should have ColumnHeaders', () => {
      const output = testHarness.getSampleDictionaryOutput();
      expect(output.ColumnHeaders).toEqual(['Code', 'Description', 'Dept.', 'Hosp.']);
    });

    it('should have ColumnWidths', () => {
      const output = testHarness.getSampleDictionaryOutput();
      expect(output.ColumnWidths).toEqual([75, 9999, 75, 50]);
    });

    it('should have boolean flags', () => {
      const output = testHarness.getSampleDictionaryOutput();
      expect(output.PreviousExists).toBe(false);
      expect(output.NextExists).toBe(true);
    });
  });

  describe('getSampleWorklistResults', () => {
    it('should return a worklist results object', () => {
      const results = testHarness.getSampleWorklistResults();
      expect(results).toBeTruthy();
    });

    it('should have batch information', () => {
      const results = testHarness.getSampleWorklistResults();
      expect(results.BatchNumber).toBe(1);
      expect(results.TotalBatches).toBe(33);
      expect(results.TotalCases).toBe(815);
    });

    it('should have Worklists array', () => {
      const results = testHarness.getSampleWorklistResults();
      expect(results.Worklists.length).toBe(2);
    });

    it('should have ColumnSettings with Columns and SortSettings', () => {
      const results = testHarness.getSampleWorklistResults();
      expect(results.ColumnSettings.Columns.length).toBeGreaterThan(0);
      expect(results.ColumnSettings.SortSettings.length).toBe(3);
    });

    it('should have worklist items with patient data', () => {
      const results = testHarness.getSampleWorklistResults();
      expect(results.Worklists[0].PatientName).toBe('ycb,angela villeda');
      expect(results.Worklists[0].PatientOID).toBe(18016);
    });

    it('should have worklist items with NonPatientFunctions', () => {
      const results = testHarness.getSampleWorklistResults();
      expect(results.Worklists[0].NonPatientFunctions.length).toBe(2);
    });
  });
});

describe('getSamplePatient', () => {
  it('should return a Patient object', () => {
    const patient = getSamplePatient();
    expect(patient).toBeTruthy();
  });

  it('should have Info with correct patient data', () => {
    const patient = getSamplePatient();
    expect(patient.Info.PatientOID).toBe(17777);
    expect(patient.Info.EncounterOID).toBe(245137);
    expect(patient.Info.Name).toBe('Gold,Monica');
    expect(patient.Info.DOB).toBe('02/17/1950');
    expect(patient.Info.Sex).toBe('F');
  });

  it('should have PrivacyProfileInfo with blocked data', () => {
    const patient = getSamplePatient();
    expect(patient.PrivacyProfileInfo).toBeTruthy();
    expect(patient.PrivacyProfileInfo.Age).toBe('<Blocked>');
    expect(patient.PrivacyProfileInfo.EncStartDate).toBe('<Blocked>');
  });

  it('should have PrivacyProfileInfo.FullData array', () => {
    const patient = getSamplePatient();
    expect(patient.PrivacyProfileInfo.FullData.length).toBe(11);
  });

  it('should have Info.EncFacility object', () => {
    const patient = getSamplePatient();
    expect(patient.Info.EncFacility.OID).toBe(5);
    expect(patient.Info.EncFacility.Name).toBe('Midas Medical Center');
  });
});

describe('getSampleColumnSettings', () => {
  it('should return column settings', () => {
    const settings = getSampleColumnSettings();
    expect(settings).toBeTruthy();
  });

  it('should have IncompleteWorklistsOnly as false', () => {
    const settings = getSampleColumnSettings();
    expect(settings.IncompleteWorklistsOnly).toBe(false);
  });

  it('should have Columns array', () => {
    const settings = getSampleColumnSettings();
    expect(settings.Columns.length).toBe(1);
    expect(settings.Columns[0].ColumnType).toBe('AdmitDate');
  });

  it('should have SortSettings array', () => {
    const settings = getSampleColumnSettings();
    expect(settings.SortSettings.length).toBe(1);
    expect(settings.SortSettings[0].SortBy).toBe('AdmitDate');
    expect(settings.SortSettings[0].SortOrder).toBe(1);
  });
});
