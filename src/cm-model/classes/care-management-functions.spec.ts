import { EnvironmentType, MidasFunctions } from 'projects/cm-midas-api';
import {
  CareManagementFunctions,
  CMFunction,
  CMFunctionsTree,
  CMModuleFunction,
  FeatureLevel,
  PatientLookupOptions,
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

    it('should include CSA in editFunctions – ReviewCriteriaAssignment IDEdit', () => {
      expect(instance.editFunctions).toContain(MidasFunctions.CSA);
    });

    it('should include CS in viewFunctions – ReviewCriteriaAssignment IDView', () => {
      expect(instance.viewFunctions).toContain(MidasFunctions.CS);
    });

    it('should NOT include CSA in viewFunctions – CSA is the edit code, not the view code', () => {
      expect(instance.viewFunctions).not.toContain(MidasFunctions.CSA);
    });

    it('should map viewFromEdit(CSA) to CS so "Open as Read-Only" can retry into it', () => {
      expect(instance.getViewFromEdit(MidasFunctions.CSA)).toBe(MidasFunctions.CS);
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

    it('should return "Production" for CMDL (Document List – no longer gated)', () => {
      expect(instance.getFunctionDevelopmentStatus('CMDL')).toBe('Production');
    });

    it('should return "Production" for GRPT (Reports – no longer gated)', () => {
      expect(instance.getFunctionDevelopmentStatus('GRPT')).toBe('Production');
    });

    it('should return "QA" for a function with inDevelopmentStatus = QA (RSPRE)', () => {
      expect(instance.getFunctionDevelopmentStatus('RSPRE')).toBe('QA');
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

    // Regression: the Patient Data Management group's CFAC leaf sets its own DisplayName literal
    // ('Patient Encounter Management') so a generic mega-menu launch can resolve CFAC as the primary
    // FunctionCode (for "default active tab, by security") without also relabeling this menu leaf to
    // CFAC's own functionList row ('Change Encounter Facility'). `applyFunctionProperty`'s
    // `Object.assign(cmFunction, template)` would otherwise silently clobber that literal — this pins the
    // fix in place.
    it('should preserve the Patient Data Management group\'s explicit sub-menu DisplayName over the functionList template', () => {
      const patientDataManagement = smMenu.find((m) => m.DisplayName === 'Patient Data Management');
      expect(patientDataManagement).toBeDefined();

      const leaf = patientDataManagement.SubMenus.find((s) => s.FunctionCode === MidasFunctions.CFAC);
      expect(leaf).toBeDefined();
      expect(leaf.DisplayName).toBe('Patient Encounter Management');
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

    describe('MessageBoard (System-level)', () => {
      it('GetPillKey returns just functionCode', () => {
        expect(CMFunctionsTree.MessageBoard.GetPillKey(MidasFunctions.MBALL, null)).toBe(MidasFunctions.MBALL);
      });

      it('GetRouteParams returns [baseRoute, functionCode]', () => {
        expect(
          CMFunctionsTree.MessageBoard.GetRouteParams('/message-board/', MidasFunctions.MBALL, null)
        ).toEqual(['/message-board/', MidasFunctions.MBALL]);
      });

      it('has FeatureLevel.System', () => {
        expect(CMFunctionsTree.MessageBoard.FeatureLevel).toBe(FeatureLevel.System);
      });
    });

    describe('MessageBoardMyEntries (System-level)', () => {
      it('GetPillKey returns just functionCode', () => {
        expect(CMFunctionsTree.MessageBoardMyEntries.GetPillKey(MidasFunctions.MBME, null)).toBe(MidasFunctions.MBME);
      });

      it('GetRouteParams returns [baseRoute, functionCode]', () => {
        expect(
          CMFunctionsTree.MessageBoardMyEntries.GetRouteParams('/message-board/', MidasFunctions.MBME, null)
        ).toEqual(['/message-board/', MidasFunctions.MBME]);
      });

      it('has FeatureLevel.System', () => {
        expect(CMFunctionsTree.MessageBoardMyEntries.FeatureLevel).toBe(FeatureLevel.System);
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
        expect(CMFunctionsTree.CRStaffWorkAssignment.GetPillKey(MidasFunctions.URSD, null)).toBe(
          MidasFunctions.URSD
        );
      });

      it('GetRouteParams returns [baseRoute, functionCode]', () => {
        expect(
          CMFunctionsTree.CRStaffWorkAssignment.GetRouteParams('/system-management/', MidasFunctions.URSD, null)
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

    it('Clinical Management category should have Obstetrics sub-items (OBE, OBI)', () => {
      const cm = menu.find((m) => m.FunctionCode === MidasFunctions.OBE);
      const codes = cm.SubMenus.map((s) => s.FunctionCode);
      expect(cm.DisplayName).toBe('Clinical Management');
      expect(codes).toContain(MidasFunctions.OBE);
      expect(codes).toContain(MidasFunctions.OBI);
    });

    it('Quality Management category should NOT contain Drug Therapy sub-items', () => {
      const qm = menu.find((m) => m.FunctionCode === MidasFunctions.QAE);
      const codes = qm.SubMenus.map((s) => s.FunctionCode);
      expect(codes).not.toContain(MidasFunctions.DTE);
      expect(codes).not.toContain(MidasFunctions.DTI);
    });

    it('Clinical Data Management category should have sub-items (BE, BI, DTE, DTI)', () => {
      // Keyed by MICE (not BE) since Infection Control + Microbiology were folded into this category
      const cdm = menu.find((m) => m.FunctionCode === MidasFunctions.MICE);
      const codes = cdm.SubMenus.map((s) => s.FunctionCode);
      expect(codes).toContain(MidasFunctions.BE);
      expect(codes).toContain(MidasFunctions.BI);
      expect(codes).toContain(MidasFunctions.DTE);
      expect(codes).toContain(MidasFunctions.DTI);
    });

    it('Drug Therapy default route should live under clinicaldatamanagement', () => {
      expect(CMFunctionsTree.DrugTherapy.DefaultRoute).toBe('/clinicaldatamanagement/drug-therapy/');
    });

    // Both Neonatal codes must be listed: traverseCMFunctionForAccess only tests the codes present
    // in SubMenus, so an NNI-only (Inquiry checked, Entry unchecked) user lost the item entirely
    // when only NNE was listed — the same defect Obstetrics was already fixed for.
    it('Clinical Management category should have Neonatal sub-items (NNE, NNI)', () => {
      const cm = menu.find((m) => m.FunctionCode === MidasFunctions.OBE);
      const codes = cm.SubMenus.map((s) => s.FunctionCode);
      expect(codes).toContain(MidasFunctions.NNE);
      expect(codes).toContain(MidasFunctions.NNI);
    });

    it('both Neonatal sub-items collapse to the same "Neonatal" DisplayName so the menu de-dupes them', () => {
      const cm = menu.find((m) => m.FunctionCode === MidasFunctions.OBE);
      const neonatal = cm.SubMenus.filter(
        (s) => s.FunctionCode === MidasFunctions.NNE || s.FunctionCode === MidasFunctions.NNI
      );
      expect(neonatal.length).toBe(2);
      neonatal.forEach((s) => expect(s.DisplayName).toBe('Neonatal'));
    });

    it('Neonatal Inquiry sub-item carries LookupOptions.ReadOnly so an NNI-only launch is read-only', () => {
      const cm = menu.find((m) => m.FunctionCode === MidasFunctions.OBE);
      const nni = cm.SubMenus.find((s) => s.FunctionCode === MidasFunctions.NNI);
      expect(nni.LookupOptions.ReadOnly).toBeTrue();
      expect(nni.ClickAction).toBe('openPatientLookup');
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

  // ─── getMegaMenuNavigationMenu – Clinical Data Management consolidation ───────
  //
  // The megamenu fix folded the standalone "Infection Control" (MICE/MICI) and
  // "Clinical Data Management" (IE/II) categories into the single Clinical Data
  // Management category, re-keyed it from BE to MICE and switched its icon from
  // si-database to si-activity. These specs pin that shape so the duplicate
  // "Clinical Data Management" heading cannot come back.

  describe('getMegaMenuNavigationMenu – Clinical Data Management consolidation', () => {
    let menu: CMFunction[];
    let cdm: CMFunction;

    beforeEach(() => {
      menu = instance.getMegaMenuNavigationMenu();
      cdm = menu.find((m) => m.FunctionCode === MidasFunctions.MICE);
    });

    it('should expose exactly one Clinical Data Management top-level category', () => {
      const matches = menu.filter((m) => m.DisplayName === 'Clinical Data Management');
      expect(matches.length).toBe(1);
    });

    it('should give every top-level category a unique DisplayName', () => {
      const names = menu.map((m) => m.DisplayName);
      expect(names.length).toBe(new Set(names).size);
    });

    it('should key the Clinical Data Management category on MICE', () => {
      expect(cdm).toBeDefined();
      expect(cdm.DisplayName).toBe('Clinical Data Management');
    });

    it('should no longer key the Clinical Data Management category on BE', () => {
      expect(menu.find((m) => m.FunctionCode === MidasFunctions.BE)).toBeUndefined();
    });

    it('should use the si-activity icon (was si-database)', () => {
      expect(cdm.icon).toBe('si-activity');
    });

    it('should render the category in columnSection 2', () => {
      expect(cdm.columnSection).toBe(2);
    });

    it('should list the sub-items in the designed order (Infection → Microbiology → Neonatal → Obstetrics → Blood Bank → Drug Therapy)', () => {
      expect(cdm.SubMenus.map((s) => s.FunctionCode)).toEqual([
        MidasFunctions.IE,
        MidasFunctions.II,
        MidasFunctions.MICE,
        MidasFunctions.MICI,
        MidasFunctions.NNE,
        MidasFunctions.NNI,
        MidasFunctions.OBE,
        MidasFunctions.OBI,
        MidasFunctions.BE,
        MidasFunctions.BI,
        MidasFunctions.DTE,
        MidasFunctions.DTI,
      ]);
    });

    it('should remove the standalone "Infection Control" top-level category', () => {
      expect(menu.some((m) => m.DisplayName === 'Infection Control')).toBeFalse();
    });

    it('should remove the standalone IE-keyed top-level category', () => {
      expect(menu.find((m) => m.FunctionCode === MidasFunctions.IE)).toBeUndefined();
    });

    it('should not promote MICI to a top-level category', () => {
      expect(menu.find((m) => m.FunctionCode === MidasFunctions.MICI)).toBeUndefined();
    });

    it('should keep the Infection Control codes reachable as sub-items', () => {
      const codes = cdm.SubMenus.map((s) => s.FunctionCode);
      expect(codes).toContain(MidasFunctions.IE);
      expect(codes).toContain(MidasFunctions.II);
    });

    it('should keep the Microbiology codes reachable as sub-items', () => {
      const codes = cdm.SubMenus.map((s) => s.FunctionCode);
      expect(codes).toContain(MidasFunctions.MICE);
      expect(codes).toContain(MidasFunctions.MICI);
    });

    it('should resolve the IE/II sub-items to "Infection Control"', () => {
      const ie = cdm.SubMenus.find((s) => s.FunctionCode === MidasFunctions.IE);
      const ii = cdm.SubMenus.find((s) => s.FunctionCode === MidasFunctions.II);
      expect(ie.DisplayName).toBe('Infection Control');
      expect(ii.DisplayName).toBe('Infection Control');
    });

    it('should resolve the MICE/MICI sub-items to "Microbiology"', () => {
      const mice = cdm.SubMenus.find((s) => s.FunctionCode === MidasFunctions.MICE);
      const mici = cdm.SubMenus.find((s) => s.FunctionCode === MidasFunctions.MICI);
      expect(mice.DisplayName).toBe('Microbiology');
      expect(mici.DisplayName).toBe('Microbiology');
    });

    it('should not let the MICE leaf template overwrite the MICE category DisplayName', () => {
      // MICE is now both the category key and one of its leaves; applyFunctionProperty
      // must only Object.assign the leaf, never the parent that shares the code.
      expect(cdm.DisplayName).toBe('Clinical Data Management');
      expect(cdm.DisplayName).not.toBe('Microbiology');
    });

    it('should launch every sub-item through the patient lookup', () => {
      cdm.SubMenus.forEach((item) => {
        expect(item.ClickAction).toBe('openPatientLookup');
      });
    });

    it('should set a LookupTitle on every sub-item', () => {
      cdm.SubMenus.forEach((item) => {
        expect(item.LookupOptions.LookupTitle).toBe(item.DisplayName);
      });
    });

    it('should mark the inquiry sub-items (BI, DTI, II, MICI) read-only', () => {
      const inquiries = [MidasFunctions.BI, MidasFunctions.DTI, MidasFunctions.II, MidasFunctions.MICI];
      inquiries.forEach((code) => {
        const item = cdm.SubMenus.find((s) => s.FunctionCode === code);
        expect(item.LookupOptions.ReadOnly).toBeTrue();
      });
    });

    it('should not mark the entry sub-items (BE, DTE, IE, MICE) read-only', () => {
      const entries = [MidasFunctions.BE, MidasFunctions.DTE, MidasFunctions.IE, MidasFunctions.MICE];
      entries.forEach((code) => {
        const item = cdm.SubMenus.find((s) => s.FunctionCode === code);
        expect(item.LookupOptions.ReadOnly).toBeFalsy();
      });
    });

    it('should scope the infection sub-items to the Encounter form level', () => {
      const ie = cdm.SubMenus.find((s) => s.FunctionCode === MidasFunctions.IE);
      const mice = cdm.SubMenus.find((s) => s.FunctionCode === MidasFunctions.MICE);
      expect(ie.LookupOptions.FormLevel).toBe('Encounter');
      expect(mice.LookupOptions.FormLevel).toBe('Encounter');
    });

    it('should keep OBE as a sub-item of Clinical Data Management, not its own category', () => {
      // OBE was consolidated into the Clinical Data Management category
      expect(menu.find((m) => m.FunctionCode === MidasFunctions.OBE)).toBeUndefined();
      const codes = cdm.SubMenus.map((s) => s.FunctionCode);
      expect(codes).toContain(MidasFunctions.OBE);
      expect(codes).toContain(MidasFunctions.OBI);
    });

    it('should not leak Clinical Data Management codes into Quality Management', () => {
      const qm = menu.find((m) => m.FunctionCode === MidasFunctions.QAE);
      const codes = qm.SubMenus.map((s) => s.FunctionCode);
      expect(codes).not.toContain(MidasFunctions.IE);
      expect(codes).not.toContain(MidasFunctions.MICE);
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

    it('Message Board leaf is gated on MBME only (MBALL must not grant the menu entry)', () => {
      const utilities = smMenu.find((m) => m.DisplayName === 'System Management Utilities');
      const leaf = utilities.SubMenus.find((s) => s.DisplayName === 'Message Board');
      expect(leaf.FunctionCode).toBe(MidasFunctions.MBME);
      expect(leaf.AlternateFunctionCodes ?? []).not.toContain(MidasFunctions.MBALL);
      expect(utilities.SubMenus.some((s) => s.FunctionCode === MidasFunctions.MBALL)).toBeFalse();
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

    it('HCM Maintenance top-level should keep its inline AlternateFunctionCodes', () => {
      const maint = smMenu.find((m) => m.DisplayName === 'HCM Maintenance');
      expect(maint.FunctionCode).toBe(MidasFunctions.URCES);
      expect(maint.AlternateFunctionCodes).toEqual([
        MidasFunctions.URET,
        MidasFunctions.URMDS,
        MidasFunctions.CSA,
        MidasFunctions.SRF,
      ]);
    });

    it('HCM Maintenance sub-item AlternateFunctionCodes come from the functionList template', () => {
      // applyFunctionProperty Object.assigns the template over the leaf, so the leaf's
      // inline (duplicate-bearing) list is replaced by the canonical one.
      const maint = smMenu.find((m) => m.DisplayName === 'HCM Maintenance');
      const urces = maint.SubMenus.find((s) => s.FunctionCode === MidasFunctions.URCES);
      expect(urces.AlternateFunctionCodes).toEqual([
        MidasFunctions.URET,
        MidasFunctions.URMDS,
        MidasFunctions.CSA,
        MidasFunctions.SRF,
        MidasFunctions.URSD,
      ]);
    });

    it('HCM Maintenance sub-item AlternateFunctionCodes should contain no duplicates', () => {
      const maint = smMenu.find((m) => m.DisplayName === 'HCM Maintenance');
      const urces = maint.SubMenus.find((s) => s.FunctionCode === MidasFunctions.URCES);
      expect(urces.AlternateFunctionCodes.length).toBe(new Set(urces.AlternateFunctionCodes).size);
    });
  });

  // ─── ScheduledReports module ────────────────────────────────────────────────

  describe('CMFunctionsTree – ScheduledReports (System-level)', () => {
    it('GetPillKey returns just functionCode', () => {
      expect(CMFunctionsTree.ScheduledReports.GetPillKey(MidasFunctions.RSPRE, null)).toBe(MidasFunctions.RSPRE);
    });

    it('GetRouteParams returns [baseRoute, functionCode]', () => {
      expect(
        CMFunctionsTree.ScheduledReports.GetRouteParams('reporting/userreportprocessing/', MidasFunctions.RSPRE, null)
      ).toEqual(['reporting/userreportprocessing/', MidasFunctions.RSPRE]);
    });

    it('has FeatureLevel.System', () => {
      expect(CMFunctionsTree.ScheduledReports.FeatureLevel).toBe(FeatureLevel.System);
    });

    it('has IDEdit of RSPRE', () => {
      expect(CMFunctionsTree.ScheduledReports.IDEdit).toBe(MidasFunctions.RSPRE);
    });

    it('has no IDView', () => {
      expect(CMFunctionsTree.ScheduledReports.IDView).toBeUndefined();
    });
  });

  // ─── CMFunctionsTree – MidFMNumber and GlobalReference validation ───────────

  describe('CMFunctionsTree – metadata properties', () => {
    it('Registration has MidFMNumber 70', () => {
      expect(CMFunctionsTree.Registration.MidFMNumber).toBe(70);
    });

    it('Encounter has MidFMNumber 72', () => {
      expect(CMFunctionsTree.Encounter.MidFMNumber).toBe(72);
    });

    it('Discharge shares MidFMNumber 72 with Encounter', () => {
      expect(CMFunctionsTree.Discharge.MidFMNumber).toBe(72);
    });

    it('PatientRisk has MidFMNumber 11', () => {
      expect(CMFunctionsTree.PatientRisk.MidFMNumber).toBe(11);
    });

    it('PatientRelations has MidFMNumber 36', () => {
      expect(CMFunctionsTree.PatientRelations.MidFMNumber).toBe(36);
    });

    it('QualityManagement has MidFMNumber 47', () => {
      expect(CMFunctionsTree.QualityManagement.MidFMNumber).toBe(47);
    });

    it('QualityReview has MidFMNumber 9999 (not valid for Q Review)', () => {
      expect(CMFunctionsTree.QualityReview.MidFMNumber).toBe(9999);
    });

    it('ConcurrentReview has MidFMNumber 34', () => {
      expect(CMFunctionsTree.ConcurrentReview.MidFMNumber).toBe(34);
    });

    it('Registration has GlobalReference [MPT, MPTE]', () => {
      expect(CMFunctionsTree.Registration.GlobalReference).toEqual(['MPT', 'MPTE']);
    });

    it('Encounter has GlobalReference [MENC, MENCE]', () => {
      expect(CMFunctionsTree.Encounter.GlobalReference).toEqual(['MENC', 'MENCE']);
    });

    it('PatientRisk has GlobalReference [MIDRSK, MIDRSKE]', () => {
      expect(CMFunctionsTree.PatientRisk.GlobalReference).toEqual(['MIDRSK', 'MIDRSKE']);
    });

    it('QualityManagement has GlobalReference [MIDQ, MIDQE]', () => {
      expect(CMFunctionsTree.QualityManagement.GlobalReference).toEqual(['MIDQ', 'MIDQE']);
    });

    it('FocusStudyEncounter has GlobalReference [MIDFOC]', () => {
      expect(CMFunctionsTree.FocusStudyEncounter.GlobalReference).toEqual(['MIDFOC']);
    });

    it('RdeDefinitionRisk has GlobalReference with MIDPFC, MIDRSKE, MIDRSK', () => {
      expect(CMFunctionsTree.RdeDefinitionRisk.GlobalReference).toEqual(['MIDPFC', 'MIDRSKE', 'MIDRSK']);
    });

    it('RdeDefinitionPat has GlobalReference with MIDPFC, MIDCRE, MIDCR', () => {
      expect(CMFunctionsTree.RdeDefinitionPat.GlobalReference).toEqual(['MIDPFC', 'MIDCRE', 'MIDCR']);
    });

    it('RdeDefinitionEmployee has GlobalReference with MIDPFC, MIDEMPE, MIDEMP', () => {
      expect(CMFunctionsTree.RdeDefinitionEmployee.GlobalReference).toEqual(['MIDPFC', 'MIDEMPE', 'MIDEMP']);
    });

    it('InfectionControl has MidFMNumber 14', () => {
      expect(CMFunctionsTree.InfectionControl.MidFMNumber).toBe(14);
    });

    it('InfectionControl has GlobalReference [MIDINF, MIDINFE]', () => {
      expect(CMFunctionsTree.InfectionControl.GlobalReference).toEqual(['MIDINF', 'MIDINFE']);
    });

    it('MicroResult has MidFMNumber 25', () => {
      expect(CMFunctionsTree.MicroResult.MidFMNumber).toBe(25);
    });

    it('MicroResult has GlobalReference [MIDMICR, MIDMICRE]', () => {
      expect(CMFunctionsTree.MicroResult.GlobalReference).toEqual(['MIDMICR', 'MIDMICRE']);
    });

    it('MessageBoard has MidFMNumber 1', () => {
      expect(CMFunctionsTree.MessageBoard.MidFMNumber).toBe(1);
    });

    it('MessageBoard has GlobalReference [MBALL]', () => {
      expect(CMFunctionsTree.MessageBoard.GlobalReference).toEqual([MidasFunctions.MBALL]);
    });

    it('MessageBoardMyEntries has MidFMNumber 1', () => {
      expect(CMFunctionsTree.MessageBoardMyEntries.MidFMNumber).toBe(1);
    });

    it('MessageBoardMyEntries has GlobalReference [MBME]', () => {
      expect(CMFunctionsTree.MessageBoardMyEntries.GlobalReference).toEqual([MidasFunctions.MBME]);
    });
  });

  // ─── CMFunctionsTree – DefaultRoute validation ──────────────────────────────

  describe('CMFunctionsTree – DefaultRoute values', () => {
    it('PatientExplorer DefaultRoute is /pt-explorer/', () => {
      expect(CMFunctionsTree.PatientExplorer.DefaultRoute).toBe('/pt-explorer/');
    });

    it('Registration DefaultRoute is /registration', () => {
      expect(CMFunctionsTree.Registration.DefaultRoute).toBe('/registration');
    });

    it('Encounter DefaultRoute is /encounter/encounter/', () => {
      expect(CMFunctionsTree.Encounter.DefaultRoute).toBe('/encounter/encounter/');
    });

    it('Discharge DefaultRoute is /encounter/discharge/', () => {
      expect(CMFunctionsTree.Discharge.DefaultRoute).toBe('/encounter/discharge/');
    });

    it('PatientRisk DefaultRoute is /risk-mgmt/event', () => {
      expect(CMFunctionsTree.PatientRisk.DefaultRoute).toBe('/risk-mgmt/event');
    });

    it('ConcurrentReview DefaultRoute is /casemanagement/concurrentreview/', () => {
      expect(CMFunctionsTree.ConcurrentReview.DefaultRoute).toBe('/casemanagement/concurrentreview/');
    });

    it('Certification DefaultRoute is /casemanagement/certification/', () => {
      expect(CMFunctionsTree.Certification.DefaultRoute).toBe('/casemanagement/certification/');
    });

    it('AvoidableDeniedDays DefaultRoute is /casemanagement/avoidable-denied/', () => {
      expect(CMFunctionsTree.AvoidableDeniedDays.DefaultRoute).toBe('/casemanagement/avoidable-denied/');
    });

    it('DischargePlanning DefaultRoute is /casemanagement/discharge-planning/', () => {
      expect(CMFunctionsTree.DischargePlanning.DefaultRoute).toBe('/casemanagement/discharge-planning/');
    });

    it('SupportServices DefaultRoute is /casemanagement/support-services/', () => {
      expect(CMFunctionsTree.SupportServices.DefaultRoute).toBe('/casemanagement/support-services/');
    });

    it('Dashboards DefaultRoute is /dashboards/', () => {
      expect(CMFunctionsTree.Dashboards.DefaultRoute).toBe('/dashboards/');
    });

    it('FocusSearch DefaultRoute is /focusstudy/', () => {
      expect(CMFunctionsTree.FocusSearch.DefaultRoute).toBe('/focusstudy/');
    });

    it('InfectionControl DefaultRoute is /infection-control/infection/', () => {
      expect(CMFunctionsTree.InfectionControl.DefaultRoute).toBe('/infection-control/infection/');
    });

    it('MicroResult DefaultRoute is /microbiology/microresult/', () => {
      expect(CMFunctionsTree.MicroResult.DefaultRoute).toBe('/microbiology/microresult/');
    });

    it('MessageBoard DefaultRoute is /message-board/', () => {
      expect(CMFunctionsTree.MessageBoard.DefaultRoute).toBe('/message-board/');
    });

    it('MessageBoardMyEntries DefaultRoute is /message-board/', () => {
      expect(CMFunctionsTree.MessageBoardMyEntries.DefaultRoute).toBe('/message-board/');
    });
  });

  // ─── PatientLookupOptions type validation ───────────────────────────────────

  describe('PatientLookupOptions – type interface', () => {
    it('should allow all optional fields to be set', () => {
      const options: PatientLookupOptions = {
        LookupTitle: 'Test',
        FormLevel: 'Encounter',
        ReadOnly: true,
        HideEventNumberField: true,
        ShowFacilitySearch: true,
        HideOptionOnlyFieldsWithData: false,
        SearchByQMNumber: true,
        EventLabel: 'QM number',
        RequireEpisode: true,
      };
      expect(options.LookupTitle).toBe('Test');
      expect(options.FormLevel).toBe('Encounter');
      expect(options.ReadOnly).toBeTrue();
      expect(options.RequireEpisode).toBeTrue();
    });

    it('should allow an empty instance', () => {
      const options: PatientLookupOptions = {};
      expect(options.LookupTitle).toBeUndefined();
      expect(options.FormLevel).toBeUndefined();
    });
  });

  // ─── CMModuleFunction type validation ───────────────────────────────────────

  describe('CMModuleFunction – type interface', () => {
    it('should allow a module with only IDEdit (no IDView)', () => {
      const mod: CMModuleFunction = {
        IDEdit: MidasFunctions.CSA,
        FeatureLevel: FeatureLevel.System,
        DefaultRoute: '/test/',
        GetPillKey: (fc: MidasFunctions) => fc,
        GetRouteParams: (br: string, fc: MidasFunctions) => [br, fc],
      };
      expect(mod.IDView).toBeUndefined();
      expect(mod.IDEdit).toBe(MidasFunctions.CSA);
    });
  });

  // ─── getFunctionDevelopmentStatus – additional coverage ─────────────────────

  describe('getFunctionDevelopmentStatus – extended scenarios', () => {
    it('should return "Production" for GIND (Indicators – no longer gated)', () => {
      expect(instance.getFunctionDevelopmentStatus('GIND')).toBe('Production');
    });

    it('should return "QA" for RSPRE (Scheduled Reports)', () => {
      expect(instance.getFunctionDevelopmentStatus('RSPRE')).toBe('QA');
    });

    it('should return "Development" for RDEDR', () => {
      expect(instance.getFunctionDevelopmentStatus('RDEDR')).toBe('Development');
    });

    it('should return "Development" for RDEDP', () => {
      expect(instance.getFunctionDevelopmentStatus('RDEDP')).toBe('Development');
    });

    it('should return "Development" for RDEEHE', () => {
      expect(instance.getFunctionDevelopmentStatus('RDEEHE')).toBe('Development');
    });

    it('should return "Development" for RDEP', () => {
      expect(instance.getFunctionDevelopmentStatus('RDEP')).toBe('Development');
    });

    it('should return "Development" for SRF', () => {
      expect(instance.getFunctionDevelopmentStatus('SRF')).toBe('Development');
    });

    it('should return "Development" for URS', () => {
      expect(instance.getFunctionDevelopmentStatus('URS')).toBe('Development');
    });

    it('should return "Development" for URSD', () => {
      expect(instance.getFunctionDevelopmentStatus('URSD')).toBe('Development');
    });

    it('should return "Development" for URP', () => {
      expect(instance.getFunctionDevelopmentStatus('URP')).toBe('Development');
    });

    it('should return "Development" for URSR', () => {
      expect(instance.getFunctionDevelopmentStatus('URSR')).toBe('Development');
    });

    it('should return "Development" for URPR', () => {
      expect(instance.getFunctionDevelopmentStatus('URPR')).toBe('Development');
    });

    it('should return "Production" for DBM (no inDevelopmentStatus)', () => {
      expect(instance.getFunctionDevelopmentStatus('DBM')).toBe('Production');
    });

    it('should return "Production" for NAV (Patient Explorer – no inDevelopmentStatus)', () => {
      expect(instance.getFunctionDevelopmentStatus('NAV')).toBe('Production');
    });

    it('should return "Production" for REG (Registration – no inDevelopmentStatus)', () => {
      expect(instance.getFunctionDevelopmentStatus('REG')).toBe('Production');
    });
  });

  // ─── isInList – additional coverage ─────────────────────────────────────────

  describe('isInList – extended scenarios', () => {
    it('should return true for NAV (Patient Explorer)', () => {
      expect(instance.isInList('NAV')).toBeTrue();
    });

    it('should return true for REG (Registration Entry)', () => {
      expect(instance.isInList('REG')).toBeTrue();
    });

    it('should return true for REGI (Registration Inquiry)', () => {
      expect(instance.isInList('REGI')).toBeTrue();
    });

    it('should return true for EE (Encounter Entry)', () => {
      expect(instance.isInList('EE')).toBeTrue();
    });

    it('should return true for EI (Encounter Inquiry)', () => {
      expect(instance.isInList('EI')).toBeTrue();
    });

    it('should return true for DC (Discharge Entry)', () => {
      expect(instance.isInList('DC')).toBeTrue();
    });

    it('should return true for DI (Discharge Inquiry)', () => {
      expect(instance.isInList('DI')).toBeTrue();
    });

    it('should return true for RE (Risk Event Entry)', () => {
      expect(instance.isInList('RE')).toBeTrue();
    });

    it('should return true for RI (Risk Event Inquiry)', () => {
      expect(instance.isInList('RI')).toBeTrue();
    });

    it('should return true for PRE (Patient Relations Entry)', () => {
      expect(instance.isInList('PRE')).toBeTrue();
    });

    it('should return true for PRI (Patient Relations Inquiry)', () => {
      expect(instance.isInList('PRI')).toBeTrue();
    });

    it('should return true for QAE (Quality Management Entry)', () => {
      expect(instance.isInList('QAE')).toBeTrue();
    });

    it('should return true for QAR (Quality Review Entry)', () => {
      expect(instance.isInList('QAR')).toBeTrue();
    });

    it('should return true for URE (Concurrent Review Entry)', () => {
      expect(instance.isInList('URE')).toBeTrue();
    });

    it('should return true for URI (Concurrent Review Inquiry)', () => {
      expect(instance.isInList('URI')).toBeTrue();
    });

    it('should return true for URC (Certification Entry)', () => {
      expect(instance.isInList('URC')).toBeTrue();
    });

    it('should return true for URAD (Avoidable/Denied Days Entry)', () => {
      expect(instance.isInList('URAD')).toBeTrue();
    });

    it('should return true for URDP (Discharge Planning Entry)', () => {
      expect(instance.isInList('URDP')).toBeTrue();
    });

    it('should return true for URSE (Support Services Entry)', () => {
      expect(instance.isInList('URSE')).toBeTrue();
    });

    it('should return true for FEE (Focus Entry - Encounter Level)', () => {
      expect(instance.isInList('FEE')).toBeTrue();
    });

    it('should return true for FPE (Focus Entry - Patient Level)', () => {
      expect(instance.isInList('FPE')).toBeTrue();
    });

    it('should return true for FPRE (Focus Entry - Process)', () => {
      expect(instance.isInList('FPRE')).toBeTrue();
    });

    it('should return true for RSPRE (Scheduled Reports)', () => {
      expect(instance.isInList('RSPRE')).toBeTrue();
    });

    it('should return true for CMDL (Document List)', () => {
      expect(instance.isInList('CMDL')).toBeTrue();
    });

    it('should return true for GRPT (Reports)', () => {
      expect(instance.isInList('GRPT')).toBeTrue();
    });

    it('should return true for GIND (Indicators)', () => {
      expect(instance.isInList('GIND')).toBeTrue();
    });

    it('should return true for MBALL (Message Board)', () => {
      expect(instance.isInList('MBALL')).toBeTrue();
    });

    it('should return true for MBME (Message Board - My Entries)', () => {
      expect(instance.isInList('MBME')).toBeTrue();
    });

    it('should return false for null-like inputs', () => {
      expect(instance.isInList(null)).toBeFalse();
      expect(instance.isInList(undefined)).toBeFalse();
    });
  });

  // ─── getFavoriteListDataForItem – extended scenarios ────────────────────────

  describe('getFavoriteListDataForItem – extended scenarios', () => {
    it('should return correct ClickAction for FEE (openFocusStudy)', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.FEE);
      expect(result.ClickAction).toBe('openFocusStudy');
    });

    it('should return correct ClickAction for FD (openFormDefinitionLookup)', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.FD);
      expect(result.ClickAction).toBe('openFormDefinitionLookup');
    });

    it('should return correct ClickAction for ESD (openUserFieldDefinitionLookup)', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.ESD);
      expect(result.ClickAction).toBe('openUserFieldDefinitionLookup');
    });

    it('should return correct ClickAction for RDEP (openRemoteDataEntryParameterLookup)', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.RDEP);
      expect(result.ClickAction).toBe('openRemoteDataEntryParameterLookup');
    });

    it('should return correct ClickAction for ANGFE (openDefaultRouteFunction)', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.ANGFE);
      expect(result.ClickAction).toBe('openDefaultRouteFunction');
    });

    it('should return correct ClickAction for MBALL (openDefaultRouteFunction)', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.MBALL);
      expect(result.ClickAction).toBe('openDefaultRouteFunction');
    });

    it('should return correct DisplayName for MBALL', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.MBALL);
      expect(result.DisplayName).toBe('Message Board');
    });

    it('should return MBME as AlternateFunctionCodes for MBALL', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.MBALL);
      expect(result.AlternateFunctionCodes).toEqual([MidasFunctions.MBME]);
    });

    it('should return correct ClickAction for MBME (openDefaultRouteFunction)', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.MBME);
      expect(result.ClickAction).toBe('openDefaultRouteFunction');
    });

    it('should return correct DisplayName for MBME', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.MBME);
      expect(result.DisplayName).toBe('Message Board - My Entries');
    });

    it('should return correct ClickAction for STW (routerLink)', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.STW);
      expect(result.ClickAction).toBe('routerLink');
      expect(result.ActionArgs).toEqual(['/worklist']);
    });

    it('should return correct LookupOptions for RE (Risk Event Entry)', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.RE);
      expect(result.LookupOptions.FormLevel).toBe('Encounter');
      expect(result.LookupOptions.NonPatientDictionary).toBeDefined();
    });

    it('should return correct LookupOptions for QAR (Quality Review Entry)', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.QAR);
      expect(result.LookupOptions.SearchByQMNumber).toBeTrue();
      expect(result.LookupOptions.RequireEpisode).toBeTrue();
      expect(result.LookupOptions.EventLabel).toBe('QM number');
    });

    it('should return ReadOnly true for inquiry functions (REGI)', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.REGI);
      expect(result.LookupOptions.ReadOnly).toBeTrue();
    });

    it('should return ReadOnly undefined/falsy for entry functions (REG)', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.REG);
      expect(result.LookupOptions.ReadOnly).toBeFalsy();
    });

    it('should leave inDevelopmentStatus unset for CMDL (released to Production)', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.CMDL);
      expect(result.inDevelopmentStatus).toBeUndefined();
    });

    it('should include inDevelopmentStatus for FD', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.FD);
      expect(result.inDevelopmentStatus).toBe(EnvironmentType.Development);
    });

    it('should not have inDevelopmentStatus for production functions (DBM)', () => {
      const result = instance.getFavoriteListDataForItem(MidasFunctions.DBM);
      expect(result.inDevelopmentStatus).toBeUndefined();
    });
  });

  // ─── getMegaMenuNavigationMenu – AlternateFunctionCodes and columnSection ───

  describe('getMegaMenuNavigationMenu – AlternateFunctionCodes and columnSection', () => {
    let menu: CMFunction[];

    beforeEach(() => {
      menu = instance.getMegaMenuNavigationMenu();
    });

    it('GRPT sub-menu item should have AlternateFunctionCodes containing RSPRE', () => {
      const reporting = menu.find((m) => m.FunctionCode === MidasFunctions.CMDL);
      const grptItem = reporting.SubMenus.find((s) => s.FunctionCode === MidasFunctions.GRPT);
      expect(grptItem.AlternateFunctionCodes).toContain(MidasFunctions.RSPRE);
    });

    it('Patient Information section should have columnSection 0', () => {
      const patInfo = menu.find((m) => m.FunctionCode === MidasFunctions.REG);
      expect(patInfo.columnSection).toBe(0);
    });

    it('Quality Management section should have columnSection 1', () => {
      const qm = menu.find((m) => m.FunctionCode === MidasFunctions.QAE);
      expect(qm.columnSection).toBe(1);
    });

    it('Clinical Management section should have columnSection 1 (stacks below Quality Management)', () => {
      const cm = menu.find((m) => m.FunctionCode === MidasFunctions.OBE);
      expect(cm.columnSection).toBe(1);
    });

    it('Hospital Case Management section should have columnSection 2', () => {
      const cm = menu.find((m) => m.FunctionCode === MidasFunctions.URE);
      expect(cm.columnSection).toBe(2);
    });

    it('Risk Management section should have columnSection 3', () => {
      const rm = menu.find((m) => m.FunctionCode === MidasFunctions.RE);
      expect(rm.columnSection).toBe(3);
    });

    it('Focus Study section should have columnSection 4', () => {
      const focus = menu.find((m) => m.FunctionCode === MidasFunctions.ANGFE);
      expect(focus.columnSection).toBe(4);
    });

    it('Reporting section should have columnSection 4', () => {
      const reporting = menu.find((m) => m.FunctionCode === MidasFunctions.CMDL);
      expect(reporting.columnSection).toBe(4);
    });
  });

  // ─── getViewFromEdit – full coverage of all edit-view pairs ─────────────────

  describe('getViewFromEdit – all module pairs', () => {
    it('should return EI for EE (Encounter)', () => {
      expect(instance.getViewFromEdit(MidasFunctions.EE)).toBe(MidasFunctions.EI);
    });

    it('should return DI for DC (Discharge)', () => {
      expect(instance.getViewFromEdit(MidasFunctions.DC)).toBe(MidasFunctions.DI);
    });

    it('should return RI for RE (PatientRisk)', () => {
      expect(instance.getViewFromEdit(MidasFunctions.RE)).toBe(MidasFunctions.RI);
    });

    it('should return PRI for PRE (PatientRelations)', () => {
      expect(instance.getViewFromEdit(MidasFunctions.PRE)).toBe(MidasFunctions.PRI);
    });

    it('should return QAI for QAE (QualityManagement)', () => {
      expect(instance.getViewFromEdit(MidasFunctions.QAE)).toBe(MidasFunctions.QAI);
    });

    it('should return QARI for QAR (QualityReview)', () => {
      expect(instance.getViewFromEdit(MidasFunctions.QAR)).toBe(MidasFunctions.QARI);
    });

    it('should return URI for URE (ConcurrentReview)', () => {
      expect(instance.getViewFromEdit(MidasFunctions.URE)).toBe(MidasFunctions.URI);
    });

    it('should return URCI for URC (Certification)', () => {
      expect(instance.getViewFromEdit(MidasFunctions.URC)).toBe(MidasFunctions.URCI);
    });

    it('should return URADI for URAD (AvoidableDeniedDays)', () => {
      expect(instance.getViewFromEdit(MidasFunctions.URAD)).toBe(MidasFunctions.URADI);
    });

    it('should return URDPI for URDP (DischargePlanning)', () => {
      expect(instance.getViewFromEdit(MidasFunctions.URDP)).toBe(MidasFunctions.URDPI);
    });

    it('should return URSI for URSE (SupportServices)', () => {
      expect(instance.getViewFromEdit(MidasFunctions.URSE)).toBe(MidasFunctions.URSI);
    });

    it('should return FCI for FEE (FocusStudyEncounter)', () => {
      expect(instance.getViewFromEdit(MidasFunctions.FEE)).toBe(MidasFunctions.FCI);
    });

    it('should return FCI for FPE (FocusStudyPatient)', () => {
      expect(instance.getViewFromEdit(MidasFunctions.FPE)).toBe(MidasFunctions.FCI);
    });

    it('should return FPRI for FPRE (FocusStudyProcess)', () => {
      expect(instance.getViewFromEdit(MidasFunctions.FPRE)).toBe(MidasFunctions.FPRI);
    });
  });

  // ─── getEditFromView – full coverage ────────────────────────────────────────

  describe('getEditFromView – all view-edit pairs', () => {
    it('should return EE for EI', () => {
      expect(instance.getEditFromView(MidasFunctions.EI)).toBe(MidasFunctions.EE);
    });

    it('should return DC for DI', () => {
      expect(instance.getEditFromView(MidasFunctions.DI)).toBe(MidasFunctions.DC);
    });

    it('should return RE for RI', () => {
      expect(instance.getEditFromView(MidasFunctions.RI)).toBe(MidasFunctions.RE);
    });

    it('should return PRE for PRI', () => {
      expect(instance.getEditFromView(MidasFunctions.PRI)).toBe(MidasFunctions.PRE);
    });

    it('should return QAE for QAI', () => {
      expect(instance.getEditFromView(MidasFunctions.QAI)).toBe(MidasFunctions.QAE);
    });

    it('should return QAR for QARI', () => {
      expect(instance.getEditFromView(MidasFunctions.QARI)).toBe(MidasFunctions.QAR);
    });

    it('should return URE for URI', () => {
      expect(instance.getEditFromView(MidasFunctions.URI)).toBe(MidasFunctions.URE);
    });

    it('should return URC for URCI', () => {
      expect(instance.getEditFromView(MidasFunctions.URCI)).toBe(MidasFunctions.URC);
    });

    it('should return URAD for URADI', () => {
      expect(instance.getEditFromView(MidasFunctions.URADI)).toBe(MidasFunctions.URAD);
    });

    it('should return URDP for URDPI', () => {
      expect(instance.getEditFromView(MidasFunctions.URDPI)).toBe(MidasFunctions.URDP);
    });

    it('should return URSE for URSI', () => {
      expect(instance.getEditFromView(MidasFunctions.URSI)).toBe(MidasFunctions.URSE);
    });

    it('should return FPRE for FPRI', () => {
      expect(instance.getEditFromView(MidasFunctions.FPRI)).toBe(MidasFunctions.FPRE);
    });

    it('should return NAV (view-only) as empty string from editFromView since PatientExplorer has no IDEdit', () => {
      expect(instance.getEditFromView(MidasFunctions.NAV)).toBe('');
    });
  });

  // ─── getFunctionFromFunctionCode – extended scenarios ───────────────────────

  describe('getFunctionFromFunctionCode – extended scenarios', () => {
    it('should return module for URE (ConcurrentReview IDEdit)', () => {
      const result = instance.getFunctionFromFunctionCode(MidasFunctions.URE);
      expect(result.IDEdit).toBe(MidasFunctions.URE);
      expect(result.FeatureLevel).toBe(FeatureLevel.Episode);
    });

    it('should return module for URI (ConcurrentReview IDView)', () => {
      const result = instance.getFunctionFromFunctionCode(MidasFunctions.URI);
      expect(result.IDView).toBe(MidasFunctions.URI);
    });

    it('should return the same module object for both IDEdit and IDView of same module', () => {
      const fromEdit = instance.getFunctionFromFunctionCode(MidasFunctions.REG);
      const fromView = instance.getFunctionFromFunctionCode(MidasFunctions.REGI);
      expect(fromEdit.DefaultRoute).toBe(fromView.DefaultRoute);
      expect(fromEdit.MidFMNumber).toBe(fromView.MidFMNumber);
    });

    it('should return module for system-level function CSA', () => {
      const result = instance.getFunctionFromFunctionCode(MidasFunctions.CSA);
      expect(result.FeatureLevel).toBe(FeatureLevel.System);
      expect(result.DefaultRoute).toBe('/system-management/');
    });

    it('should return module for RSPRE (ScheduledReports)', () => {
      const result = instance.getFunctionFromFunctionCode(MidasFunctions.RSPRE);
      expect(result).toBeDefined();
      expect(result.IDEdit).toBe(MidasFunctions.RSPRE);
      expect(result.FeatureLevel).toBe(FeatureLevel.System);
    });

    it('should return module for DBM (Dashboards)', () => {
      const result = instance.getFunctionFromFunctionCode(MidasFunctions.DBM);
      expect(result.DefaultRoute).toBe('/dashboards/');
    });

    it('should return module for MBALL (MessageBoard)', () => {
      const result = instance.getFunctionFromFunctionCode(MidasFunctions.MBALL);
      expect(result).toBeDefined();
      expect(result.IDEdit).toBe(MidasFunctions.MBALL);
      expect(result.FeatureLevel).toBe(FeatureLevel.System);
      expect(result.DefaultRoute).toBe('/message-board/');
    });

    it('should return module for MBME (MessageBoardMyEntries)', () => {
      const result = instance.getFunctionFromFunctionCode(MidasFunctions.MBME);
      expect(result).toBeDefined();
      expect(result.IDEdit).toBe(MidasFunctions.MBME);
      expect(result.FeatureLevel).toBe(FeatureLevel.System);
      expect(result.DefaultRoute).toBe('/message-board/');
    });
  });

  // ─── applyFunctionProperty – edge cases via menu methods ────────────────────

  describe('applyFunctionProperty – behavior via getMegaMenuNavigationMenu', () => {
    let menu: CMFunction[];

    beforeEach(() => {
      menu = instance.getMegaMenuNavigationMenu();
    });

    it('should set LookupOptions on leaf items that originally have no LookupOptions (ANGFE)', () => {
      const focusMenu = menu.find((m) => m.FunctionCode === MidasFunctions.ANGFE);
      const angfeItem = focusMenu.SubMenus.find((s) => s.FunctionCode === MidasFunctions.ANGFE);
      expect(angfeItem.LookupOptions).toBeDefined();
      expect(angfeItem.LookupOptions.LookupTitle).toBe(angfeItem.DisplayName);
    });

    it('should preserve existing LookupOptions properties while adding LookupTitle', () => {
      const patInfo = menu.find((m) => m.FunctionCode === MidasFunctions.REG);
      const eeItem = patInfo.SubMenus.find((s) => s.FunctionCode === MidasFunctions.EE);
      expect(eeItem.LookupOptions.HideEventNumberField).toBeTrue();
      expect(eeItem.LookupOptions.ShowFacilitySearch).toBeTrue();
      expect(eeItem.LookupOptions.LookupTitle).toBeDefined();
    });

    it('should set ReadOnly true on inquiry items (REGI)', () => {
      const patInfo = menu.find((m) => m.FunctionCode === MidasFunctions.REG);
      const regiItem = patInfo.SubMenus.find((s) => s.FunctionCode === MidasFunctions.REGI);
      expect(regiItem.LookupOptions.ReadOnly).toBeTrue();
    });

    // AB#1728745: Blood Bank Patient Lookup configuration should have HideEventNumberField and ShowFacilitySearch
    it('should configure Blood Bank Entry (BE) with HideEventNumberField and ShowFacilitySearch', () => {
      const cdmMenu = menu.find((m) => m.FunctionCode === MidasFunctions.MICE);
      const beItem = cdmMenu.SubMenus.find((s) => s.FunctionCode === MidasFunctions.BE);
      expect(beItem.LookupOptions.HideEventNumberField).toBeTrue();
      expect(beItem.LookupOptions.ShowFacilitySearch).toBeTrue();
      expect(beItem.LookupOptions.FormLevel).toBe('Encounter');
      expect(beItem.LookupOptions.EventLabel).toBeUndefined(); // Should NOT have EventLabel
    });

    it('should configure Blood Bank Inquiry (BI) with HideEventNumberField, ShowFacilitySearch, and ReadOnly', () => {
      const cdmMenu = menu.find((m) => m.FunctionCode === MidasFunctions.MICE);
      const biItem = cdmMenu.SubMenus.find((s) => s.FunctionCode === MidasFunctions.BI);
      expect(biItem.LookupOptions.HideEventNumberField).toBeTrue();
      expect(biItem.LookupOptions.ShowFacilitySearch).toBeTrue();
      expect(biItem.LookupOptions.ReadOnly).toBeTrue();
      expect(biItem.LookupOptions.FormLevel).toBe('Encounter');
      expect(biItem.LookupOptions.EventLabel).toBeUndefined(); // Should NOT have EventLabel
    });

    // Infection Control Patient Lookup configuration should have HideEventNumberField and ShowFacilitySearch
    it('should configure Infection Control Entry (IE) with HideEventNumberField and ShowFacilitySearch', () => {
      const cdmMenu = menu.find((m) => m.FunctionCode === MidasFunctions.MICE);
      const ieItem = cdmMenu.SubMenus.find((s) => s.FunctionCode === MidasFunctions.IE);
      expect(ieItem.LookupOptions.HideEventNumberField).toBeTrue();
      expect(ieItem.LookupOptions.ShowFacilitySearch).toBeTrue();
      expect(ieItem.LookupOptions.FormLevel).toBe('Encounter');
      expect(ieItem.LookupOptions.EventLabel).toBeUndefined(); // Should NOT have EventLabel
    });

    it('should configure Infection Control Inquiry (II) with HideEventNumberField, ShowFacilitySearch, and ReadOnly', () => {
      const cdmMenu = menu.find((m) => m.FunctionCode === MidasFunctions.MICE);
      const iiItem = cdmMenu.SubMenus.find((s) => s.FunctionCode === MidasFunctions.II);
      expect(iiItem.LookupOptions.HideEventNumberField).toBeTrue();
      expect(iiItem.LookupOptions.ShowFacilitySearch).toBeTrue();
      expect(iiItem.LookupOptions.ReadOnly).toBeTrue();
      expect(iiItem.LookupOptions.FormLevel).toBe('Encounter');
      expect(iiItem.LookupOptions.EventLabel).toBeUndefined(); // Should NOT have EventLabel
    });

    it('should copy all template properties via Object.assign', () => {
      const patInfo = menu.find((m) => m.FunctionCode === MidasFunctions.REG);
      const navItem = patInfo.SubMenus.find((s) => s.FunctionCode === MidasFunctions.NAV);
      expect(navItem.ClickAction).toBe('openPatientLookup');
      expect(navItem.LookupOptions.HideOptionOnlyFieldsWithData).toBeTrue();
    });
  });
});
