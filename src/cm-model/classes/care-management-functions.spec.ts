import { MidasFunctions } from 'projects/cm-midas-api';
import { CareManagementFunctions, CMFunctionsTree, FeatureLevel } from './care-management-functions';

describe('CareManagementFunctions', () => {
  let cmFunctions: CareManagementFunctions;

  beforeEach(() => {
    cmFunctions = new CareManagementFunctions();
  });

  describe('constructor / traverseModuleFunctions', () => {
    it('collects every IDEdit into editFunctions', () => {
      expect(cmFunctions.editFunctions).toContain(MidasFunctions.RE);
      expect(cmFunctions.editFunctions).toContain(MidasFunctions.REG);
    });

    it('collects every IDView into viewFunctions', () => {
      expect(cmFunctions.viewFunctions).toContain(MidasFunctions.RI);
      expect(cmFunctions.viewFunctions).toContain(MidasFunctions.REGI);
    });

    it('maps an edit code to its view code', () => {
      expect(cmFunctions.getViewFromEdit(MidasFunctions.RE)).toBe(MidasFunctions.RI);
    });

    it('maps a view code back to its edit code', () => {
      expect(cmFunctions.getEditFromView(MidasFunctions.RI)).toBe(MidasFunctions.RE);
    });

    it('resolves the full CMModuleFunction for either an edit or a view code', () => {
      expect(cmFunctions.getFunctionFromFunctionCode(MidasFunctions.RE)).toBe(CMFunctionsTree.PatientRisk);
      expect(cmFunctions.getFunctionFromFunctionCode(MidasFunctions.RI)).toBe(CMFunctionsTree.PatientRisk);
    });

    it('leaves functions with no IDEdit out of editFunctions (view-only entries)', () => {
      // PatientExplorer has only an IDView.
      expect(cmFunctions.editFunctions).not.toContain(MidasFunctions.NAV);
      expect(cmFunctions.viewFunctions).toContain(MidasFunctions.NAV);
    });
  });

  describe('getViewFromEdit', () => {
    it('returns an empty string for a code with no mapped view', () => {
      expect(cmFunctions.getViewFromEdit('NOT-A-CODE' as MidasFunctions)).toBe('' as MidasFunctions);
    });
  });

  describe('getEditFromView', () => {
    it('returns an empty string for a code with no mapped edit', () => {
      expect(cmFunctions.getEditFromView('NOT-A-CODE' as MidasFunctions)).toBe('');
    });
  });

  describe('getFunctionFromFunctionCode', () => {
    it('returns undefined for an unknown code', () => {
      expect(cmFunctions.getFunctionFromFunctionCode('NOT-A-CODE' as MidasFunctions)).toBeUndefined();
    });
  });

  describe('isInList', () => {
    it('is true for a code in the supported function list', () => {
      expect(cmFunctions.isInList(MidasFunctions.REG)).toBeTrue();
    });

    it('is false for a code not in the list', () => {
      expect(cmFunctions.isInList('NOT-A-CODE')).toBeFalse();
    });
  });

  describe('getFunctionDevelopmentStatus', () => {
    it('defaults to Production for a function with no status flag', () => {
      expect(cmFunctions.getFunctionDevelopmentStatus(MidasFunctions.REG)).toBe('Production');
    });

    it('returns the flagged status for a function under development', () => {
      expect(cmFunctions.getFunctionDevelopmentStatus(MidasFunctions.ESD)).toBe('Development');
    });

    it('defaults to Production for a code not in the list at all', () => {
      expect(cmFunctions.getFunctionDevelopmentStatus('NOT-A-CODE')).toBe('Production');
    });
  });

  describe('getFavoriteListDataForItem', () => {
    it('returns the matching entry', () => {
      expect(cmFunctions.getFavoriteListDataForItem(MidasFunctions.REG)?.DisplayName).toBe('Registration Entry');
    });

    it('returns null for a code with no entry', () => {
      expect(cmFunctions.getFavoriteListDataForItem('NOT-A-CODE' as MidasFunctions)).toBeNull();
    });
  });

  describe('getMegaMenuNavigationMenu', () => {
    it('fills in each leaf submenu item from the master function list', () => {
      const menu = cmFunctions.getMegaMenuNavigationMenu();
      const patientInfo = menu.find((item) => item.FunctionCode === MidasFunctions.REG);
      const regEntry = patientInfo.SubMenus.find((sub) => sub.FunctionCode === MidasFunctions.REG);
      expect(regEntry.ClickAction).toBe('openPatientLookup');
      expect(regEntry.DisplayName).toBe('Registration');
    });

    it('strips " Entry" and " Inquiry" from the display name', () => {
      const menu = cmFunctions.getMegaMenuNavigationMenu();
      const patientInfo = menu.find((item) => item.FunctionCode === MidasFunctions.REG);
      const regInquiry = patientInfo.SubMenus.find((sub) => sub.FunctionCode === MidasFunctions.REGI);
      expect(regInquiry.DisplayName).toBe('Registration');
    });

    it('renames "Quality Management" to "Quality Event" in the display name', () => {
      const menu = cmFunctions.getMegaMenuNavigationMenu();
      const qm = menu.find((item) => item.FunctionCode === MidasFunctions.QAE);
      const qmEntry = qm.SubMenus.find((sub) => sub.FunctionCode === MidasFunctions.QAE);
      expect(qmEntry.DisplayName).toBe('Quality Event');
    });

    it('defaults LookupTitle to the display name when none is set on the source entry', () => {
      const menu = cmFunctions.getMegaMenuNavigationMenu();
      const patientInfo = menu.find((item) => item.FunctionCode === MidasFunctions.REG);
      const regEntry = patientInfo.SubMenus.find((sub) => sub.FunctionCode === MidasFunctions.REG);
      expect(regEntry.LookupOptions.LookupTitle).toBe(regEntry.DisplayName);
    });

    it('creates a LookupOptions object when the source entry has none at all', () => {
      const menu = cmFunctions.getMegaMenuNavigationMenu();
      const focusStudy = menu.find((item) => item.FunctionCode === MidasFunctions.ANGFE);
      const focusEntry = focusStudy.SubMenus.find((sub) => sub.FunctionCode === MidasFunctions.ANGFE);
      expect(focusEntry.LookupOptions?.LookupTitle).toBe('Focus Study');
    });

    it('recurses into nested SubMenus before formatting a leaf', () => {
      const menu = cmFunctions.getMegaMenuNavigationMenu();
      const reporting = menu.find((item) => item.FunctionCode === MidasFunctions.CMDL);
      const grpt = reporting.SubMenus.find((sub) => sub.FunctionCode === MidasFunctions.GRPT);
      // AlternateFunctionCodes on the source tree node must survive being merged with the template.
      expect(grpt.AlternateFunctionCodes).toEqual([MidasFunctions.RSPRE, MidasFunctions.SR]);
      expect(grpt.DisplayName).toBe('Reports');
    });
  });

  describe('getMegaMenuSMNavigationMenu', () => {
    it('fills in each leaf submenu item from the master function list', () => {
      const menu = cmFunctions.getMegaMenuSMNavigationMenu();
      const formDesigner = menu.find((item) => item.FunctionCode === MidasFunctions.FD);
      const fdEntry = formDesigner.SubMenus.find((sub) => sub.FunctionCode === MidasFunctions.FD);
      expect(fdEntry.DisplayName).toBe('Focus Definition');
    });

    it('takes AlternateFunctionCodes from the master function-list template, not the tree leaf', () => {
      // The tree leaf under CMFunctionsTree.HcmMaintenance carries its own AlternateFunctionCodes, but
      // applyFunctionProperty's Object.assign(cmFunction, template) overwrites it with the master
      // functionList entry's version once a leaf is formatted.
      const menu = cmFunctions.getMegaMenuSMNavigationMenu();
      const hcm = menu.find((item) => item.FunctionCode === MidasFunctions.URCES);
      const leaf = hcm.SubMenus.find((sub) => sub.FunctionCode === MidasFunctions.URCES);
      expect(leaf.AlternateFunctionCodes).toEqual([
        MidasFunctions.URET,
        MidasFunctions.URMDS,
        MidasFunctions.CSA,
        MidasFunctions.SRF,
        MidasFunctions.URSD,
      ]);
    });
  });
});
