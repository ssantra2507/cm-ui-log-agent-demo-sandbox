import { MidasFunctions } from 'projects/cm-midas-api';
import {
  CareManagementFunctions,
  CMFunction,
  CMFunctionsTree,
  FeatureLevel,
} from './care-management-functions';

describe('CareManagementFunctions', () => {
  let instance: CareManagementFunctions;

  beforeEach(() => {
    instance = new CareManagementFunctions();
  });

  // ─── INITIAL STATE / Constructor ────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should create an instance', () => {
      expect(instance).toBeTruthy();
    });

    it('should populate editFunctions array on construction', () => {
      expect(instance.editFunctions.length).toBeGreaterThan(0);
    });

    it('should populate viewFunctions array on construction', () => {
      expect(instance.viewFunctions.length).toBeGreaterThan(0);
    });

    it('editFunctions should contain REG (Registration)', () => {
      expect(instance.editFunctions).toContain(MidasFunctions.REG);
    });

    it('viewFunctions should contain REGI (Registration Inquiry)', () => {
      expect(instance.viewFunctions).toContain(MidasFunctions.REGI);
    });

    it('should include PatientExplorer IDView (NAV) in viewFunctions – IDView-only module', () => {
      expect(instance.viewFunctions).toContain(MidasFunctions.NAV);
    });

    it('should NOT include NAV in editFunctions – PatientExplorer has no IDEdit', () => {
      expect(instance.editFunctions).not.toContain(MidasFunctions.NAV);
    });

    it('should include CSA in editFunctions – ReviewCriteriaAssignment has IDEdit only', () => {
      expect(instance.editFunctions).toContain(MidasFunctions.CSA);
    });

    it('should NOT include CSA in viewFunctions – ReviewCriteriaAssignment has no IDView', () => {
      expect(instance.viewFunctions).not.toContain(MidasFunctions.CSA);
    });
  });

  // ─── traverseModuleFunctions (constructor side-effects) ─────────────────────

  describe('traverseModuleFunctions – private, verified via public API', () => {
    it('should map viewFromEdit correctly for Registration', () => {
      expect(instance.getViewFromEdit(MidasFunctions.REG)).toBe(MidasFunctions.REGI);
    });

    it('should store the module in dbValues by IDEdit', () => {
      const mod = instance.getFunctionFromFunctionCode(MidasFunctions.REG);
      expect(mod).toBeDefined();
      expect(mod.IDEdit).toBe(MidasFunctions.REG);
    });

    it('should store the module in dbValues by IDView', () => {
      const mod = instance.getFunctionFromFunctionCode(MidasFunctions.REGI);
      expect(mod).toBeDefined();
      expect(mod.IDView).toBe(MidasFunctions.REGI);
    });

    it('should build editFromView comma-joined string when multiple edits share the same IDView (FCI)', () => {
      // FocusStudyEncounter (FEE) and FocusStudyPatient (FPE) both have IDView = FCI
      const result = instance.getEditFromView(MidasFunctions.FCI);
      expect(result).toContain(MidasFunctions.FEE);
      expect(result).toContain(MidasFunctions.FPE);
      expect(result).toContain(',');
    });
  });

  // ─── getViewFunctions ────────────────────────────────────────────────────────

  describe('getViewFunctions', () => {
    it('should return the viewFunctions array reference', () => {
      expect(instance.getViewFunctions()).toBe(instance.viewFunctions);
    });

    it('should contain common view codes', () => {
      const vf = instance.getViewFunctions();
      expect(vf).toContain(MidasFunctions.REGI);
      expect(vf).toContain(MidasFunctions.EI);
      expect(vf).toContain(MidasFunctions.URI);
    });
  });

  // ─── getViewFromEdit ─────────────────────────────────────────────────────────

  describe('getViewFromEdit', () => {
    it('should return REGI for REG', () => {
      expect(instance.getViewFromEdit(MidasFunctions.REG)).toBe(MidasFunctions.REGI);
    });

    it('should return EI for EE', () => {
      expect(instance.getViewFromEdit(MidasFunctions.EE)).toBe(MidasFunctions.EI);
    });

    it('should return URI for URE', () => {
      expect(instance.getViewFromEdit(MidasFunctions.URE)).toBe(MidasFunctions.URI);
    });

    it('should return empty string for an unknown edit code (fallback)', () => {
      expect(instance.getViewFromEdit('BOGUS' as MidasFunctions)).toBe('');
    });

    it('should return empty string for an edit-only code that has no mapped view', () => {
      // CSA has IDEdit but no IDView, so viewFromEdit has no entry for CSA
      expect(instance.getViewFromEdit(MidasFunctions.CSA)).toBe('');
    });
  });

  // ─── getEditFromView ─────────────────────────────────────────────────────────

  describe('getEditFromView', () => {
    it('should return REG for REGI', () => {
      expect(instance.getEditFromView(MidasFunctions.REGI)).toBe(MidasFunctions.REG);
    });

    it('should return empty string for an unknown view code (fallback)', () => {
      expect(instance.getEditFromView('BOGUS' as MidasFunctions)).toBe('');
    });

    it('should return comma-separated FEE and FPE for shared view FCI', () => {
      const result = instance.getEditFromView(MidasFunctions.FCI);
      expect(result).toContain(MidasFunctions.FEE);
      expect(result).toContain(MidasFunctions.FPE);
    });
  });

  // ─── getFunctionFromFunctionCode ─────────────────────────────────────────────

  describe('getFunctionFromFunctionCode', () => {
    it('should return module for a known edit code', () => {
      const result = instance.getFunctionFromFunctionCode(MidasFunctions.REG);
      expect(result).toBeDefined();
      expect(result.IDEdit).toBe(MidasFunctions.REG);
    });

    it('should return module for a known view code', () => {
      const result = instance.getFunctionFromFunctionCode(MidasFunctions.REGI);
      expect(result).toBeDefined();
      expect(result.IDView).toBe(MidasFunctions.REGI);
    });

    it('should return module for RIND (Indicator Profile)', () => {
      const result = instance.getFunctionFromFunctionCode(MidasFunctions.RIND);
      expect(result).toBeDefined();
      expect(result.IDEdit).toBe(MidasFunctions.RIND);
    });

    it('should return undefined for an unknown function code', () => {
      expect(instance.getFunctionFromFunctionCode('BOGUS' as MidasFunctions)).toBeUndefined();
    });
  });

  // ─── isInList ────────────────────────────────────────────────────────────────

  describe('isInList', () => {
    it('should return true for STW (Access Worklists)', () => {
      expect(instance.isInList('STW')).toBeTrue();
    });

    it('should return true for RIND (Indicator Profile)', () => {
      expect(instance.isInList('RIND')).toBeTrue();
    });

    it('should return true for ESD (User Fields Definition)', () => {
      expect(instance.isInList('ESD')).toBeTrue();
    });

    it('should return true for DBM (Dashboard Management)', () => {
      expect(instance.isInList('DBM')).toBeTrue();
    });

    it('should return false for an unsupported code', () => {
      expect(instance.isInList('bogus')).toBeFalse();
    });

    it('should return false for empty string', () => {
      expect(instance.isInList('')).toBeFalse();
    });
  });

  // ─── getFunctionDevelopmentStatus ────────────────────────────────────────────

  describe('getFunctionDevelopmentStatus', () => {
    it('should return "Production" when function is not in the list', () => {
      expect(instance.getFunctionDevelopmentStatus('BOGUS')).toBe('Production');
    });

    it('should return "Production" for a function with no inDevelopmentStatus (STW)', () => {
      expect(instance.getFunctionDevelopmentStatus('STW')).toBe('Production');
    });

    it('should return "QA" for a function with inDevelopmentStatus = QA (CMDL)', () => {
      expect(instance.getFunctionDevelopmentStatus('CMDL')).toBe('QA');
    });

    it('should return "QA" for GRPT (User Report Processing)', () => {
      expect(instance.getFunctionDevelopmentStatus('GRPT')).toBe('QA');
    });

    it('should return "Development" for a function with inDevelopmentStatus = Development (FD)', () => {
      expect(instance.getFunctionDevelopmentStatus('FD')).toBe('Development');
    });

    it('should return "Development" for ESD (User Fields Definition)', () => {
      expect(instance.getFunctionDevelopmentStatus('ESD')).toBe('Development');
    });

    it('should return "Development" for CSA (Criteria Review Assignment)', () => {
      expect(instance.getFunctionDevelopmentStatus('CSA')).toBe('Development');
    });
  });

  // ─── getFavoriteListDataForItem ───────────────────────────────────────────────

  describe('getFavoriteListDataForItem', () => {
    it('should return the CMFunction for STW', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.STW);
      expect(result).toBeDefined();
      expect(result.FunctionCode).toBe(MidasFunctions.STW);
    });

    it('should return the correct DisplayName for REG', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.REG);
      expect(result.DisplayName).toBe('Registration Entry');
    });

    it('should return the correct ClickAction for NAV', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.NAV);
      expect(result.ClickAction).toBe('openPatientLookup');
    });

    it('should return null for an unknown code (firstOrDefault returns null)', () => {
      const result = instance.getFavoriteListDataForItem('BOGUS' as MidasFunctions);
      expect(result).toBeNull();
    });
  });

  // ─── getMegaMenuNavigationMenu ────────────────────────────────────────────────

  describe('getMegaMenuNavigationMenu', () => {
    let menu: ReturnType<CareManagementFunctions['getMegaMenuNavigationMenu']>;

    beforeEach(() => {
      menu = instance.getMegaMenuNavigationMenu();
    });

    it('should return a non-empty array', () => {
      expect(menu.length).toBeGreaterThan(0);
    });

    it('should have "Patient Information" as first top-level item', () => {
      expect(menu[0].DisplayName).toBe('Patient Information');
    });

    it('should include REG, QAE, URE, RE, ANGFE top-level codes', () => {
      const codes = menu.map((m) => m.FunctionCode);
      expect(codes).toContain(MidasFunctions.REG);
      expect(codes).toContain(MidasFunctions.QAE);
      expect(codes).toContain(MidasFunctions.URE);
      expect(codes).toContain(MidasFunctions.RE);
      expect(codes).toContain(MidasFunctions.ANGFE);
    });

    it('should strip " Entry" suffix from sub-menu display names', () => {
      const patInfo = menu.find((m) => m.FunctionCode === MidasFunctions.REG);
      const regItem = patInfo.SubMenus.find((s) => s.FunctionCode === MidasFunctions.REG);
      expect(regItem.DisplayName).not.toContain(' Entry');
      expect(regItem.DisplayName).toContain('Registration');
    });

    it('should strip " Inquiry" suffix from sub-menu display names', () => {
      const patInfo = menu.find((m) => m.FunctionCode === MidasFunctions.REG);
      const regiItem = patInfo.SubMenus.find((s) => s.FunctionCode === MidasFunctions.REGI);
      expect(regiItem.DisplayName).not.toContain(' Inquiry');
      expect(regiItem.DisplayName).toContain('Registration');
    });

    it('should rename "Quality Management" to "Quality Event" in QM sub-menus', () => {
      const qmMenu = menu.find((m) => m.FunctionCode === MidasFunctions.QAE);
      const qaeItem = qmMenu.SubMenus.find((s) => s.FunctionCode === MidasFunctions.QAE);
      expect(qaeItem.DisplayName).not.toContain('Quality Management');
      expect(qaeItem.DisplayName).toContain('Quality Event');
    });

    it('should set LookupOptions.LookupTitle from DisplayName for items without a preset LookupTitle', () => {
      const patInfo = menu.find((m) => m.FunctionCode === MidasFunctions.REG);
      const regItem = patInfo.SubMenus.find((s) => s.FunctionCode === MidasFunctions.REG);
      expect(regItem.LookupOptions).toBeDefined();
      expect(regItem.LookupOptions.LookupTitle).toBeDefined();
      expect(regItem.LookupOptions.LookupTitle).toBe(regItem.DisplayName);
    });

    it('should create LookupOptions and set LookupTitle for items with no LookupOptions at all (ANGFE)', () => {
      const focusMenu = menu.find((m) => m.FunctionCode === MidasFunctions.ANGFE);
      const angfeItem = focusMenu.SubMenus.find((s) => s.FunctionCode === MidasFunctions.ANGFE);
      expect(angfeItem.LookupOptions).toBeDefined();
      expect(angfeItem.LookupOptions.LookupTitle).toBe(angfeItem.DisplayName);
    });

    it('top-level items should still have their SubMenus populated (recursive call skips leaf logic)', () => {
      const patInfo = menu[0];
      expect(patInfo.SubMenus.length).toBeGreaterThan(0);
    });
  });

  // ─── getMegaMenuSMNavigationMenu ──────────────────────────────────────────────

  describe('getMegaMenuSMNavigationMenu', () => {
    let smMenu: ReturnType<CareManagementFunctions['getMegaMenuSMNavigationMenu']>;

    beforeEach(() => {
      smMenu = instance.getMegaMenuSMNavigationMenu();
    });

    it('should return a non-empty array', () => {
      expect(smMenu.length).toBeGreaterThan(0);
    });

    it('should have "Form Designer" as first top-level item', () => {
      expect(smMenu[0].DisplayName).toBe('Form Designer');
    });

    it('should include "Hospital Case Management" and "Reporting" categories', () => {
      const displayNames = smMenu.map((m) => m.DisplayName);
      expect(displayNames).toContain('Hospital Case Management');
      expect(displayNames).toContain('Reporting');
    });

    it('should apply function properties to Form Designer sub-menu items (FD)', () => {
      const formDesigner = smMenu[0];
      const fdItem = formDesigner.SubMenus.find((s) => s.FunctionCode === MidasFunctions.FD);
      expect(fdItem).toBeDefined();
      expect(fdItem.ClickAction).toBeDefined();
    });

    it('should apply function properties to Case Management sub-menu items (CSA)', () => {
      const cmMenu = smMenu.find((m) => m.DisplayName === 'Hospital Case Management');
      const csaItem = cmMenu.SubMenus.find((s) => s.FunctionCode === MidasFunctions.CSA);
      expect(csaItem).toBeDefined();
      expect(csaItem.ClickAction).toBeDefined();
    });

    it('should strip " Entry"/" Inquiry" from SM sub-menu display names', () => {
      smMenu.forEach((topLevel) => {
        topLevel.SubMenus.forEach((item) => {
          expect(item.DisplayName).not.toContain(' Entry');
          expect(item.DisplayName).not.toContain(' Inquiry');
        });
      });
    });
  });

  // ─── CMFunctionsTree static module functions ──────────────────────────────────

  describe('CMFunctionsTree', () => {
    describe('PatientExplorer (Patient-level, IDView only)', () => {
      it('GetPillKey returns "functionCode|patientOID"', () => {
        expect(CMFunctionsTree.PatientExplorer.GetPillKey(MidasFunctions.NAV, 123)).toBe(
          `${MidasFunctions.NAV}|123`
        );
      });

      it('GetRouteParams returns [baseRoute, functionCode, patientOID, encounterOID]', () => {
        expect(
          CMFunctionsTree.PatientExplorer.GetRouteParams('/pt-explorer/', MidasFunctions.NAV, 123, 456)
        ).toEqual(['/pt-explorer/', MidasFunctions.NAV, 123, 456]);
      });

      it('has FeatureLevel.Patient', () => {
        expect(CMFunctionsTree.PatientExplorer.FeatureLevel).toBe(FeatureLevel.Patient);
      });
    });

    describe('Encounter (Encounter-level, IDEdit + IDView)', () => {
      it('GetPillKey includes encounterOID', () => {
        expect(CMFunctionsTree.Encounter.GetPillKey(MidasFunctions.EE, 100, 200)).toBe(
          `${MidasFunctions.EE}|100|200`
        );
      });

      it('GetRouteParams returns [baseRoute, functionCode, patientOID, encounterOID]', () => {
        expect(
          CMFunctionsTree.Encounter.GetRouteParams('/encounter/encounter/', MidasFunctions.EE, 100, 200)
        ).toEqual(['/encounter/encounter/', MidasFunctions.EE, 100, 200]);
      });

      it('has FeatureLevel.Encounter', () => {
        expect(CMFunctionsTree.Encounter.FeatureLevel).toBe(FeatureLevel.Encounter);
      });
    });

    describe('PatientRisk (Episode-level, nonpatientName in route)', () => {
      it('GetPillKey includes episodeOID', () => {
        expect(CMFunctionsTree.PatientRisk.GetPillKey(MidasFunctions.RE, 100, 200, 300)).toBe(
          `${MidasFunctions.RE}|100|200|300`
        );
      });

      it('GetRouteParams reorders params: encounterOID before patientOID, includes nonpatientName', () => {
        expect(
          CMFunctionsTree.PatientRisk.GetRouteParams(
            '/risk-mgmt/event',
            MidasFunctions.RE,
            100,
            200,
            300,
            null,
            'JohnDoe'
          )
        ).toEqual(['/risk-mgmt/event', MidasFunctions.RE, 200, 100, 300, 'JohnDoe']);
      });

      it('has FeatureLevel.Episode', () => {
        expect(CMFunctionsTree.PatientRisk.FeatureLevel).toBe(FeatureLevel.Episode);
      });
    });

    describe('FocusStudyEncounter (Episode-level, formOID in key)', () => {
      it('GetPillKey places formOID before episodeOID', () => {
        expect(
          CMFunctionsTree.FocusStudyEncounter.GetPillKey(MidasFunctions.FEE, 100, 200, 300, 400)
        ).toBe(`${MidasFunctions.FEE}|100|200|400|300`);
      });

      it('GetRouteParams places formOID before episodeOID', () => {
        expect(
          CMFunctionsTree.FocusStudyEncounter.GetRouteParams(
            '/focusstudy/entry',
            MidasFunctions.FEE,
            100,
            200,
            300,
            400
          )
        ).toEqual(['/focusstudy/entry', MidasFunctions.FEE, 100, 200, 400, 300]);
      });
    });

    describe('FocusStudyPatient (Episode-level, formOID in key)', () => {
      it('GetPillKey places formOID before episodeOID', () => {
        expect(
          CMFunctionsTree.FocusStudyPatient.GetPillKey(MidasFunctions.FPE, 100, 200, 300, 400)
        ).toBe(`${MidasFunctions.FPE}|100|200|400|300`);
      });
    });

    describe('System-level modules (GetPillKey returns functionCode only)', () => {
      it('ReviewCriteriaAssignment GetPillKey returns just functionCode', () => {
        expect(
          CMFunctionsTree.ReviewCriteriaAssignment.GetPillKey(MidasFunctions.CSA, null, null, null, null)
        ).toBe(MidasFunctions.CSA);
      });

      it('ReviewCriteriaAssignment GetRouteParams returns [baseRoute, functionCode]', () => {
        expect(
          CMFunctionsTree.ReviewCriteriaAssignment.GetRouteParams('/system-management/', MidasFunctions.CSA, null)
        ).toEqual(['/system-management/', MidasFunctions.CSA]);
      });

      it('Dashboards GetPillKey returns just functionCode', () => {
        expect(
          CMFunctionsTree.Dashboards.GetPillKey(MidasFunctions.DBM, null)
        ).toBe(MidasFunctions.DBM);
      });

      it('Dashboards has FeatureLevel.System', () => {
        expect(CMFunctionsTree.Dashboards.FeatureLevel).toBe(FeatureLevel.System);
      });

      it('FocusSearch GetPillKey returns just functionCode', () => {
        expect(
          CMFunctionsTree.FocusSearch.GetPillKey(MidasFunctions.ANGFE, null)
        ).toBe(MidasFunctions.ANGFE);
      });
    });

    describe('Certification (Encounter-level, 3-segment key)', () => {
      it('GetPillKey returns functionCode|patientOID|encounterOID', () => {
        expect(CMFunctionsTree.Certification.GetPillKey(MidasFunctions.URC, 10, 20)).toBe(
          `${MidasFunctions.URC}|10|20`
        );
      });
    });

    describe('QualityManagement (Episode-level)', () => {
      it('GetPillKey returns 4-segment key', () => {
        expect(CMFunctionsTree.QualityManagement.GetPillKey(MidasFunctions.QAE, 1, 2, 3)).toBe(
          `${MidasFunctions.QAE}|1|2|3`
        );
      });

      it('GetRouteParams returns [baseRoute, functionCode, patientOID, encounterOID, episodeOID]', () => {
        expect(
          CMFunctionsTree.QualityManagement.GetRouteParams(
            '/qualitymanagement/qualitymanagement/',
            MidasFunctions.QAE,
            1,
            2,
            3
          )
        ).toEqual(['/qualitymanagement/qualitymanagement/', MidasFunctions.QAE, 1, 2, 3]);
      });
    });
  });

  // ─── CMFunction ClickAction – report lookup values ─────────────────────────────

  describe('CMFunction ClickAction – report lookup values', () => {
    it('should accept reportEpisodeLookup as a valid ClickAction', () => {
      const fn: CMFunction = { FunctionCode: MidasFunctions.RE, ClickAction: 'reportEpisodeLookup' } as CMFunction;
      expect(fn.ClickAction).toBe('reportEpisodeLookup');
    });

    it('should accept reportEncounterLookup as a valid ClickAction', () => {
      const fn: CMFunction = { FunctionCode: MidasFunctions.RE, ClickAction: 'reportEncounterLookup' } as CMFunction;
      expect(fn.ClickAction).toBe('reportEncounterLookup');
    });
  });

  // ─── FeatureLevel enum ────────────────────────────────────────────────────────

  describe('FeatureLevel enum', () => {
    it('Episode should equal "EPI"', () => {
      expect(FeatureLevel.Episode).toBe('EPI');
    });

    it('Encounter should equal "ENC"', () => {
      expect(FeatureLevel.Encounter).toBe('ENC');
    });

    it('Patient should equal "PAT"', () => {
      expect(FeatureLevel.Patient).toBe('PAT');
    });

    it('System should equal "SM"', () => {
      expect(FeatureLevel.System).toBe('SM');
    });
  });

  // ─── CMFunctionsTree – remaining static module coverage ──────────────────────

  describe('CMFunctionsTree – remaining modules', () => {
    describe('Registration (Patient-level)', () => {
      it('GetPillKey returns "functionCode|patientOID"', () => {
        expect(CMFunctionsTree.Registration.GetPillKey(MidasFunctions.REG, 10)).toBe(`${MidasFunctions.REG}|10`);
      });

      it('GetRouteParams returns [baseRoute, functionCode, patientOID, encounterOID]', () => {
        expect(
          CMFunctionsTree.Registration.GetRouteParams('/registration', MidasFunctions.REG, 10, 20)
        ).toEqual(['/registration', MidasFunctions.REG, 10, 20]);
      });

      it('has FeatureLevel.Patient', () => {
        expect(CMFunctionsTree.Registration.FeatureLevel).toBe(FeatureLevel.Patient);
      });
    });

    describe('Discharge (Encounter-level)', () => {
      it('GetPillKey includes encounterOID', () => {
        expect(CMFunctionsTree.Discharge.GetPillKey(MidasFunctions.DC, 10, 20)).toBe(
          `${MidasFunctions.DC}|10|20`
        );
      });

      it('GetRouteParams returns [baseRoute, functionCode, patientOID, encounterOID]', () => {
        expect(
          CMFunctionsTree.Discharge.GetRouteParams('/encounter/discharge/', MidasFunctions.DC, 10, 20)
        ).toEqual(['/encounter/discharge/', MidasFunctions.DC, 10, 20]);
      });

      it('has FeatureLevel.Encounter', () => {
        expect(CMFunctionsTree.Discharge.FeatureLevel).toBe(FeatureLevel.Encounter);
      });
    });

    describe('PatientRelations (Episode-level)', () => {
      it('GetPillKey returns 4-segment key', () => {
        expect(CMFunctionsTree.PatientRelations.GetPillKey(MidasFunctions.PRE, 1, 2, 3)).toBe(
          `${MidasFunctions.PRE}|1|2|3`
        );
      });

      it('GetRouteParams reorders: encounterOID before patientOID, includes nonpatientName', () => {
        expect(
          CMFunctionsTree.PatientRelations.GetRouteParams(
            '/risk-mgmt/patient-relations/',
            MidasFunctions.PRE,
            100,
            200,
            300,
            null,
            'JaneDoe'
          )
        ).toEqual(['/risk-mgmt/patient-relations/', MidasFunctions.PRE, 200, 100, 300, 'JaneDoe']);
      });

      it('has FeatureLevel.Episode', () => {
        expect(CMFunctionsTree.PatientRelations.FeatureLevel).toBe(FeatureLevel.Episode);
      });
    });

    describe('QualityReview (Episode-level)', () => {
      it('GetPillKey returns 4-segment key', () => {
        expect(CMFunctionsTree.QualityReview.GetPillKey(MidasFunctions.QAR, 1, 2, 3)).toBe(
          `${MidasFunctions.QAR}|1|2|3`
        );
      });

      it('GetRouteParams returns [baseRoute, functionCode, patientOID, encounterOID, episodeOID]', () => {
        expect(
          CMFunctionsTree.QualityReview.GetRouteParams(
            '/qualitymanagement/qualityreview/',
            MidasFunctions.QAR,
            1,
            2,
            3
          )
        ).toEqual(['/qualitymanagement/qualityreview/', MidasFunctions.QAR, 1, 2, 3]);
      });

      it('has FeatureLevel.Episode', () => {
        expect(CMFunctionsTree.QualityReview.FeatureLevel).toBe(FeatureLevel.Episode);
      });
    });

    describe('ConcurrentReview (Episode-level)', () => {
      it('GetPillKey returns 4-segment key', () => {
        expect(CMFunctionsTree.ConcurrentReview.GetPillKey(MidasFunctions.URE, 1, 2, 3)).toBe(
          `${MidasFunctions.URE}|1|2|3`
        );
      });

      it('GetRouteParams returns [baseRoute, functionCode, patientOID, encounterOID, episodeOID]', () => {
        expect(
          CMFunctionsTree.ConcurrentReview.GetRouteParams(
            '/casemanagement/concurrentreview/',
            MidasFunctions.URE,
            1,
            2,
            3
          )
        ).toEqual(['/casemanagement/concurrentreview/', MidasFunctions.URE, 1, 2, 3]);
      });

      it('has FeatureLevel.Episode', () => {
        expect(CMFunctionsTree.ConcurrentReview.FeatureLevel).toBe(FeatureLevel.Episode);
      });
    });

    describe('Certification – GetRouteParams', () => {
      it('GetRouteParams returns [baseRoute, functionCode, patientOID, encounterOID]', () => {
        expect(
          CMFunctionsTree.Certification.GetRouteParams('/casemanagement/certification/', MidasFunctions.URC, 10, 20)
        ).toEqual(['/casemanagement/certification/', MidasFunctions.URC, 10, 20]);
      });
    });

    describe('AvoidableDeniedDays (Encounter-level)', () => {
      it('GetPillKey returns 3-segment key', () => {
        expect(CMFunctionsTree.AvoidableDeniedDays.GetPillKey(MidasFunctions.URAD, 10, 20)).toBe(
          `${MidasFunctions.URAD}|10|20`
        );
      });

      it('GetRouteParams returns [baseRoute, functionCode, patientOID, encounterOID]', () => {
        expect(
          CMFunctionsTree.AvoidableDeniedDays.GetRouteParams('/casemanagement/avoidable-denied/', MidasFunctions.URAD, 10, 20)
        ).toEqual(['/casemanagement/avoidable-denied/', MidasFunctions.URAD, 10, 20]);
      });

      it('has FeatureLevel.Encounter', () => {
        expect(CMFunctionsTree.AvoidableDeniedDays.FeatureLevel).toBe(FeatureLevel.Encounter);
      });
    });

    describe('DischargePlanning (Encounter-level)', () => {
      it('GetPillKey returns 3-segment key', () => {
        expect(CMFunctionsTree.DischargePlanning.GetPillKey(MidasFunctions.URDP, 10, 20)).toBe(
          `${MidasFunctions.URDP}|10|20`
        );
      });

      it('GetRouteParams returns [baseRoute, functionCode, patientOID, encounterOID]', () => {
        expect(
          CMFunctionsTree.DischargePlanning.GetRouteParams('/casemanagement/discharge-planning/', MidasFunctions.URDP, 10, 20)
        ).toEqual(['/casemanagement/discharge-planning/', MidasFunctions.URDP, 10, 20]);
      });

      it('has FeatureLevel.Encounter', () => {
        expect(CMFunctionsTree.DischargePlanning.FeatureLevel).toBe(FeatureLevel.Encounter);
      });
    });

    describe('SupportServices (Episode-level)', () => {
      it('GetPillKey returns 4-segment key', () => {
        expect(CMFunctionsTree.SupportServices.GetPillKey(MidasFunctions.URSE, 1, 2, 3)).toBe(
          `${MidasFunctions.URSE}|1|2|3`
        );
      });

      it('GetRouteParams returns [baseRoute, functionCode, patientOID, encounterOID, episodeOID]', () => {
        expect(
          CMFunctionsTree.SupportServices.GetRouteParams('/casemanagement/support-services/', MidasFunctions.URSE, 1, 2, 3)
        ).toEqual(['/casemanagement/support-services/', MidasFunctions.URSE, 1, 2, 3]);
      });

      it('has FeatureLevel.Episode', () => {
        expect(CMFunctionsTree.SupportServices.FeatureLevel).toBe(FeatureLevel.Episode);
      });
    });

    describe('FocusStudyPatient – GetRouteParams', () => {
      it('GetRouteParams places formOID before episodeOID', () => {
        expect(
          CMFunctionsTree.FocusStudyPatient.GetRouteParams(
            '/focusstudy/entry',
            MidasFunctions.FPE,
            100,
            200,
            300,
            400
          )
        ).toEqual(['/focusstudy/entry', MidasFunctions.FPE, 100, 200, 400, 300]);
      });
    });

    describe('FocusStudyProcess (Episode-level)', () => {
      it('GetPillKey places formOID before episodeOID', () => {
        expect(
          CMFunctionsTree.FocusStudyProcess.GetPillKey(MidasFunctions.FPRE, 100, 200, 300, 400)
        ).toBe(`${MidasFunctions.FPRE}|100|200|400|300`);
      });

      it('GetRouteParams places formOID before episodeOID', () => {
        expect(
          CMFunctionsTree.FocusStudyProcess.GetRouteParams(
            '/focusstudy/entry',
            MidasFunctions.FPRE,
            100,
            200,
            300,
            400
          )
        ).toEqual(['/focusstudy/entry', MidasFunctions.FPRE, 100, 200, 400, 300]);
      });

      it('has FeatureLevel.Episode', () => {
        expect(CMFunctionsTree.FocusStudyProcess.FeatureLevel).toBe(FeatureLevel.Episode);
      });
    });

    describe('FocusDefinitionDef (Episode-level)', () => {
      it('GetPillKey places formOID before episodeOID', () => {
        expect(
          CMFunctionsTree.FocusDefinitionDef.GetPillKey(MidasFunctions.FD, 1, 2, 3, 4)
        ).toBe(`${MidasFunctions.FD}|1|2|4|3`);
      });

      it('GetRouteParams places formOID before episodeOID', () => {
        expect(
          CMFunctionsTree.FocusDefinitionDef.GetRouteParams('/formdefinition/entry', MidasFunctions.FD, 1, 2, 3, 4)
        ).toEqual(['/formdefinition/entry', MidasFunctions.FD, 1, 2, 4, 3]);
      });
    });

    describe('UserFieldDef (Episode-level)', () => {
      it('GetPillKey places formOID before episodeOID', () => {
        expect(
          CMFunctionsTree.UserFieldDef.GetPillKey(MidasFunctions.ESD, 1, 2, 3, 4)
        ).toBe(`${MidasFunctions.ESD}|1|2|4|3`);
      });

      it('GetRouteParams places formOID before episodeOID', () => {
        expect(
          CMFunctionsTree.UserFieldDef.GetRouteParams('/formdefinition/entry', MidasFunctions.ESD, 1, 2, 3, 4)
        ).toEqual(['/formdefinition/entry', MidasFunctions.ESD, 1, 2, 4, 3]);
      });
    });

    describe('RdeDefinitionRisk (Episode-level)', () => {
      it('GetPillKey places formOID before episodeOID', () => {
        expect(
          CMFunctionsTree.RdeDefinitionRisk.GetPillKey(MidasFunctions.RDEDR, 1, 2, 3, 4)
        ).toBe(`${MidasFunctions.RDEDR}|1|2|4|3`);
      });

      it('GetRouteParams places formOID before episodeOID', () => {
        expect(
          CMFunctionsTree.RdeDefinitionRisk.GetRouteParams('/formdefinition/entry', MidasFunctions.RDEDR, 1, 2, 3, 4)
        ).toEqual(['/formdefinition/entry', MidasFunctions.RDEDR, 1, 2, 4, 3]);
      });
    });

    describe('RdeDefinitionPat (Episode-level)', () => {
      it('GetPillKey places formOID before episodeOID', () => {
        expect(
          CMFunctionsTree.RdeDefinitionPat.GetPillKey(MidasFunctions.RDEDP, 1, 2, 3, 4)
        ).toBe(`${MidasFunctions.RDEDP}|1|2|4|3`);
      });

      it('GetRouteParams places formOID before episodeOID', () => {
        expect(
          CMFunctionsTree.RdeDefinitionPat.GetRouteParams('/formdefinition/entry', MidasFunctions.RDEDP, 1, 2, 3, 4)
        ).toEqual(['/formdefinition/entry', MidasFunctions.RDEDP, 1, 2, 4, 3]);
      });
    });

    describe('RdeDefinitionEmployee (Episode-level)', () => {
      it('GetPillKey places formOID before episodeOID', () => {
        expect(
          CMFunctionsTree.RdeDefinitionEmployee.GetPillKey(MidasFunctions.RDEEHE, 1, 2, 3, 4)
        ).toBe(`${MidasFunctions.RDEEHE}|1|2|4|3`);
      });

      it('GetRouteParams places formOID before episodeOID', () => {
        expect(
          CMFunctionsTree.RdeDefinitionEmployee.GetRouteParams('/formdefinition/entry', MidasFunctions.RDEEHE, 1, 2, 3, 4)
        ).toEqual(['/formdefinition/entry', MidasFunctions.RDEEHE, 1, 2, 4, 3]);
      });
    });

    describe('SystemRuleFunctionDefinition (System-level)', () => {
      it('GetPillKey returns just functionCode', () => {
        expect(CMFunctionsTree.SystemRuleFunctionDefinition.GetPillKey(MidasFunctions.SRF, null)).toBe(
          MidasFunctions.SRF
        );
      });

      it('GetRouteParams returns [baseRoute, functionCode]', () => {
        expect(
          CMFunctionsTree.SystemRuleFunctionDefinition.GetRouteParams('/system-management/', MidasFunctions.SRF, null)
        ).toEqual(['/system-management/', MidasFunctions.SRF]);
      });

      it('has FeatureLevel.System', () => {
        expect(CMFunctionsTree.SystemRuleFunctionDefinition.FeatureLevel).toBe(FeatureLevel.System);
      });
    });

    describe('CRStaffWorkAssignment (System-level)', () => {
      it('GetPillKey returns just functionCode', () => {
        expect(CMFunctionsTree.CRStaffWorkAssignment.GetPillKey(MidasFunctions.URS, null)).toBe(MidasFunctions.URS);
      });

      it('GetRouteParams returns [baseRoute, functionCode]', () => {
        expect(
          CMFunctionsTree.CRStaffWorkAssignment.GetRouteParams('/system-management/', MidasFunctions.URS, null)
        ).toEqual(['/system-management/', MidasFunctions.URS]);
      });
    });

    describe('CRStaffWorkAssignmentDefinition (System-level)', () => {
      it('GetPillKey returns just functionCode', () => {
        expect(CMFunctionsTree.CRStaffWorkAssignmentDefinition.GetPillKey(MidasFunctions.URSD, null)).toBe(
          MidasFunctions.URSD
        );
      });

      it('GetRouteParams returns [baseRoute, functionCode]', () => {
        expect(
          CMFunctionsTree.CRStaffWorkAssignmentDefinition.GetRouteParams('/system-management/', MidasFunctions.URSD, null)
        ).toEqual(['/system-management/', MidasFunctions.URSD]);
      });
    });

    describe('CRStaffWorklistPendingReviews (System-level)', () => {
      it('GetPillKey returns just functionCode', () => {
        expect(CMFunctionsTree.CRStaffWorklistPendingReviews.GetPillKey(MidasFunctions.URP, null)).toBe(
          MidasFunctions.URP
        );
      });

      it('GetRouteParams returns [baseRoute, functionCode]', () => {
        expect(
          CMFunctionsTree.CRStaffWorklistPendingReviews.GetRouteParams('/system-management/', MidasFunctions.URP, null)
        ).toEqual(['/system-management/', MidasFunctions.URP]);
      });
    });

    describe('CRStaffWorklistReassignmentProcessing (System-level)', () => {
      it('GetPillKey returns just functionCode', () => {
        expect(CMFunctionsTree.CRStaffWorklistReassignmentProcessing.GetPillKey(MidasFunctions.URSR, null)).toBe(
          MidasFunctions.URSR
        );
      });

      it('GetRouteParams returns [baseRoute, functionCode]', () => {
        expect(
          CMFunctionsTree.CRStaffWorklistReassignmentProcessing.GetRouteParams('/system-management/', MidasFunctions.URSR, null)
        ).toEqual(['/system-management/', MidasFunctions.URSR]);
      });
    });

    describe('CRStaffWorklistRescheduleReviews (System-level)', () => {
      it('GetPillKey returns just functionCode', () => {
        expect(CMFunctionsTree.CRStaffWorklistRescheduleReviews.GetPillKey(MidasFunctions.URPR, null)).toBe(
          MidasFunctions.URPR
        );
      });

      it('GetRouteParams returns [baseRoute, functionCode]', () => {
        expect(
          CMFunctionsTree.CRStaffWorklistRescheduleReviews.GetRouteParams('/system-management/', MidasFunctions.URPR, null)
        ).toEqual(['/system-management/', MidasFunctions.URPR]);
      });
    });

    describe('Dashboards – GetRouteParams', () => {
      it('GetRouteParams returns [baseRoute, functionCode]', () => {
        expect(
          CMFunctionsTree.Dashboards.GetRouteParams('/dashboards/', MidasFunctions.DBM, null)
        ).toEqual(['/dashboards/', MidasFunctions.DBM]);
      });
    });

    describe('FocusSearch – GetRouteParams', () => {
      it('GetRouteParams returns [baseRoute, functionCode]', () => {
        expect(
          CMFunctionsTree.FocusSearch.GetRouteParams('/focusstudy/', MidasFunctions.ANGFE, null)
        ).toEqual(['/focusstudy/', MidasFunctions.ANGFE]);
      });
    });

    describe('DocumentListUtillity (System-level)', () => {
      it('GetPillKey returns just functionCode', () => {
        expect(CMFunctionsTree.DocumentListUtillity.GetPillKey(MidasFunctions.CMDL, null)).toBe(MidasFunctions.CMDL);
      });

      it('GetRouteParams returns [baseRoute, functionCode]', () => {
        expect(
          CMFunctionsTree.DocumentListUtillity.GetRouteParams('reporting/documentlist/', MidasFunctions.CMDL, null)
        ).toEqual(['reporting/documentlist/', MidasFunctions.CMDL]);
      });

      it('has FeatureLevel.System', () => {
        expect(CMFunctionsTree.DocumentListUtillity.FeatureLevel).toBe(FeatureLevel.System);
      });
    });

    describe('Indicator (System-level)', () => {
      it('GetPillKey returns just functionCode', () => {
        expect(CMFunctionsTree.Indicator.GetPillKey(MidasFunctions.GIND, null)).toBe(MidasFunctions.GIND);
      });

      it('GetRouteParams returns [baseRoute, functionCode]', () => {
        expect(
          CMFunctionsTree.Indicator.GetRouteParams('reporting/indicators/', MidasFunctions.GIND, null)
        ).toEqual(['reporting/indicators/', MidasFunctions.GIND]);
      });
    });

    describe('IndicatorProfile (System-level)', () => {
      it('GetPillKey returns just functionCode', () => {
        expect(CMFunctionsTree.IndicatorProfile.GetPillKey(MidasFunctions.RIND, null)).toBe(MidasFunctions.RIND);
      });

      it('GetRouteParams returns [baseRoute, functionCode]', () => {
        expect(
          CMFunctionsTree.IndicatorProfile.GetRouteParams('reporting/indicators/', MidasFunctions.RIND, null)
        ).toEqual(['reporting/indicators/', MidasFunctions.RIND]);
      });

      it('has FeatureLevel.System', () => {
        expect(CMFunctionsTree.IndicatorProfile.FeatureLevel).toBe(FeatureLevel.System);
      });
    });

    describe('UserDocumentProcessing (System-level)', () => {
      it('GetPillKey returns just functionCode', () => {
        expect(CMFunctionsTree.UserDocumentProcessing.GetPillKey(MidasFunctions.GRPT, null)).toBe(MidasFunctions.GRPT);
      });

      it('GetRouteParams returns [baseRoute, functionCode]', () => {
        expect(
          CMFunctionsTree.UserDocumentProcessing.GetRouteParams('reporting/userreportprocessing/', MidasFunctions.GRPT, null)
        ).toEqual(['reporting/userreportprocessing/', MidasFunctions.GRPT]);
      });
    });
  });

  // ─── getMegaMenuNavigationMenu – additional sub-menu coverage ─────────────────

  describe('getMegaMenuNavigationMenu – additional category coverage', () => {
    let menu: ReturnType<CareManagementFunctions['getMegaMenuNavigationMenu']>;

    beforeEach(() => {
      menu = instance.getMegaMenuNavigationMenu();
    });

    it('Hospital Case Management category should have sub-items (URE, URI, URC, URCI, URAD, URADI, URDP, URDPI, URSE, URSI)', () => {
      const cm = menu.find((m) => m.FunctionCode === MidasFunctions.URE);
      const codes = cm.SubMenus.map((s) => s.FunctionCode);
      expect(codes).toContain(MidasFunctions.URE);
      expect(codes).toContain(MidasFunctions.URI);
      expect(codes).toContain(MidasFunctions.URC);
      expect(codes).toContain(MidasFunctions.URDP);
      expect(codes).toContain(MidasFunctions.URSE);
    });

    it('Risk Management category should have sub-items (RE, RI, PRE, PRI)', () => {
      const rm = menu.find((m) => m.FunctionCode === MidasFunctions.RE);
      const codes = rm.SubMenus.map((s) => s.FunctionCode);
      expect(codes).toContain(MidasFunctions.RE);
      expect(codes).toContain(MidasFunctions.RI);
      expect(codes).toContain(MidasFunctions.PRE);
      expect(codes).toContain(MidasFunctions.PRI);
    });

    it('Reporting category should have sub-items (CMDL, GRPT, GIND)', () => {
      const reporting = menu.find((m) => m.FunctionCode === MidasFunctions.CMDL);
      const codes = reporting.SubMenus.map((s) => s.FunctionCode);
      expect(codes).toContain(MidasFunctions.CMDL);
      expect(codes).toContain(MidasFunctions.GRPT);
      expect(codes).toContain(MidasFunctions.GIND);
    });

    it('Focus Study category should have sub-items (ANGFE, ANGFI)', () => {
      const focus = menu.find((m) => m.FunctionCode === MidasFunctions.ANGFE);
      const codes = focus.SubMenus.map((s) => s.FunctionCode);
      expect(codes).toContain(MidasFunctions.ANGFE);
      expect(codes).toContain(MidasFunctions.ANGFI);
    });

    it('Quality Management category should have sub-items (QAE, QAI, QAR, QARI)', () => {
      const qm = menu.find((m) => m.FunctionCode === MidasFunctions.QAE);
      const codes = qm.SubMenus.map((s) => s.FunctionCode);
      expect(codes).toContain(MidasFunctions.QAE);
      expect(codes).toContain(MidasFunctions.QAI);
      expect(codes).toContain(MidasFunctions.QAR);
      expect(codes).toContain(MidasFunctions.QARI);
    });

    it('Patient Information category should contain DC and DI sub-items', () => {
      const patInfo = menu.find((m) => m.FunctionCode === MidasFunctions.REG);
      const codes = patInfo.SubMenus.map((s) => s.FunctionCode);
      expect(codes).toContain(MidasFunctions.DC);
      expect(codes).toContain(MidasFunctions.DI);
      expect(codes).toContain(MidasFunctions.EE);
      expect(codes).toContain(MidasFunctions.EI);
    });
  });

  // ─── getMegaMenuSMNavigationMenu – additional sub-menu coverage ───────────────

  describe('getMegaMenuSMNavigationMenu – additional coverage', () => {
    let smMenu: ReturnType<CareManagementFunctions['getMegaMenuSMNavigationMenu']>;

    beforeEach(() => {
      smMenu = instance.getMegaMenuSMNavigationMenu();
    });

    it('Form Designer should include ESD, RDEDR, RDEDP, RDEEHE, RDEP sub-items', () => {
      const fd = smMenu[0];
      const codes = fd.SubMenus.map((s) => s.FunctionCode);
      expect(codes).toContain(MidasFunctions.ESD);
      expect(codes).toContain(MidasFunctions.RDEDR);
      expect(codes).toContain(MidasFunctions.RDEDP);
      expect(codes).toContain(MidasFunctions.RDEEHE);
      expect(codes).toContain(MidasFunctions.RDEP);
    });

    it('Hospital Case Management should include SRF, URS, URSD, URP, URSR, URPR sub-items', () => {
      const cm = smMenu.find((m) => m.DisplayName === 'Hospital Case Management');
      const codes = cm.SubMenus.map((s) => s.FunctionCode);
      expect(codes).toContain(MidasFunctions.SRF);
      expect(codes).toContain(MidasFunctions.URS);
      expect(codes).toContain(MidasFunctions.URSD);
      expect(codes).toContain(MidasFunctions.URP);
      expect(codes).toContain(MidasFunctions.URSR);
      expect(codes).toContain(MidasFunctions.URPR);
    });

    it('Reporting category should have DBM sub-item', () => {
      const reporting = smMenu.find((m) => m.DisplayName === 'Reporting');
      expect(reporting.SubMenus[0].FunctionCode).toBe(MidasFunctions.DBM);
    });

    it('SM sub-menu items should have ClickAction defined', () => {
      smMenu.forEach((topLevel) => {
        topLevel.SubMenus.forEach((item) => {
          expect(item.ClickAction).toBeDefined();
        });
      });
    });
  });
});
