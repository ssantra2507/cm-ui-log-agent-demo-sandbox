import { MidasFunctions } from 'projects/cm-midas-api';
import {
  CareManagementFunctions,
  CMFunctionsTree,
  CMModuleFunction,
  FeatureLevel,
} from './care-management-functions';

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

  describe('getViewFunctions', () => {
    it('exposes the same viewFunctions array the constructor collected', () => {
      expect(cmFunctions.getViewFunctions()).toBe(cmFunctions.viewFunctions);
      expect(cmFunctions.getViewFunctions()).toContain(MidasFunctions.RI);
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
      expect(fdEntry.DisplayName).toBe('Focus Study Definition');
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

    it('lists one combined RDE Definition entry under Form Designer instead of the three per-type entries', () => {
      const menu = cmFunctions.getMegaMenuSMNavigationMenu();
      const formDesigner = menu.find((item) => item.FunctionCode === MidasFunctions.FD);
      const codes = formDesigner.SubMenus.map((sub) => sub.FunctionCode);
      expect(codes).toContain(MidasFunctions.RDED);
      expect(codes).not.toContain(MidasFunctions.RDEDR);
      expect(codes).not.toContain(MidasFunctions.RDEDP);
      expect(codes).not.toContain(MidasFunctions.RDEEHE);
      const rded = formDesigner.SubMenus.find((sub) => sub.FunctionCode === MidasFunctions.RDED);
      expect(rded.ClickAction).toBe('openDefaultRouteFunction');
    });
  });

  describe('Remote Data Entry Definition function list entries', () => {
    it('registers the grouped RDED code as a development-gated default-route function', () => {
      const rded = cmFunctions.getFavoriteListDataForItem(MidasFunctions.RDED);
      expect(rded?.DisplayName).toBe('Remote Data Entry Definition');
      expect(rded?.ClickAction).toBe('openDefaultRouteFunction');
      expect(rded?.AlternateFunctionCodes).toBeUndefined();
      expect(cmFunctions.getFunctionDevelopmentStatus(MidasFunctions.RDED)).toBe('Development');
    });

    it('routes the per-type favorites through openRdeDefinition (the combined listing)', () => {
      for (const code of [MidasFunctions.RDEDR, MidasFunctions.RDEDP, MidasFunctions.RDEEHE]) {
        expect(cmFunctions.getFavoriteListDataForItem(code)?.ClickAction).toBe('openRdeDefinition');
      }
    });

    it('declares no inquiry (IDView) code for any RDE Definition module function', () => {
      for (const code of [MidasFunctions.RDED, MidasFunctions.RDEDR, MidasFunctions.RDEDP, MidasFunctions.RDEEHE]) {
        expect(cmFunctions.editFunctions).toContain(code);
        expect(cmFunctions.getViewFromEdit(code)).toBe('' as MidasFunctions);
      }
      expect(CMFunctionsTree.RdeDefinition.IDView).toBeUndefined();
      expect(CMFunctionsTree.RdeDefinitionRisk.IDView).toBeUndefined();
      expect(CMFunctionsTree.RdeDefinitionPat.IDView).toBeUndefined();
      expect(CMFunctionsTree.RdeDefinitionEmployee.IDView).toBeUndefined();
    });
  });

  // ---- CMFunctionsTree: every module entry's GetPillKey / GetRouteParams ----------------------

  /**
   * Each of the ~48 `CMModuleFunction` entries on `CMFunctionsTree` carries its own `GetPillKey`
   * and `GetRouteParams` closure, and the two are **not** uniform across the tree — the arg order a
   * module puts into its route params is per-module (`PatientRisk` emits
   * `encounterOID, patientOID, episodeOID`, most others emit `patientOID, encounterOID, …`), and a
   * pill key is composed from however many OIDs that feature level actually addresses.
   *
   * Enumerating the statics rather than listing them by name is deliberate: a module added to the
   * tree later is exercised by these specs the day it lands, so a new entry cannot ship with a
   * closure that throws or ignores an argument it declares.
   */
  describe('CMFunctionsTree module entries', () => {
    const ARGS = {
      functionCode: MidasFunctions.RE,
      patientOID: 111,
      encounterOID: 222,
      episodeOID: 333,
      formOID: 444,
      nonpatientName: 'NONPT',
    };

    const entries: [string, CMModuleFunction][] = Object.getOwnPropertyNames(CMFunctionsTree)
      .filter((key) => !['length', 'name', 'prototype'].includes(key))
      .map((key): [string, CMModuleFunction] => [
        key,
        CMFunctionsTree[key as keyof typeof CMFunctionsTree] as CMModuleFunction,
      ])
      .filter(([, value]) => !!value && typeof value === 'object' && 'FeatureLevel' in value);

    it('enumerates the whole tree (guards against the filter silently matching nothing)', () => {
      expect(entries.length).toBeGreaterThanOrEqual(48);
    });

    for (const [name, moduleFunction] of entries) {
      describe(name, () => {
        it('declares a route and a feature level', () => {
          expect(moduleFunction.DefaultRoute).toBeTruthy();
          expect(Object.values(FeatureLevel)).toContain(moduleFunction.FeatureLevel);
        });

        it('builds a pill key that leads with the function code and contains every OID it consumes', () => {
          const key = moduleFunction.GetPillKey(
            ARGS.functionCode,
            ARGS.patientOID,
            ARGS.encounterOID,
            ARGS.episodeOID,
            ARGS.formOID
          );
          expect(typeof key).toBe('string');
          expect(key.startsWith(ARGS.functionCode)).toBe(true);
          // Only the args the closure actually declares appear, so assert on arity rather than on a
          // fixed shape: every segment past the leading code must be one of the OIDs we passed in.
          // System-level entries (FeatureLevel.System — Indicator, ScheduledReports, HcmMaintenance,
          // …) address no patient at all, so their key is the bare function code with no segments.
          const segments = key.split('|').slice(1);
          if (moduleFunction.FeatureLevel === FeatureLevel.System) {
            expect(key).toBe(ARGS.functionCode);
          } else {
            expect(segments.length).toBeGreaterThan(0);
          }
          for (const segment of segments) {
            expect([
              String(ARGS.patientOID),
              String(ARGS.encounterOID),
              String(ARGS.episodeOID),
              String(ARGS.formOID),
              'undefined',
            ]).toContain(segment);
          }
        });

        it('builds route params that lead with the base route and the function code', () => {
          const params = moduleFunction.GetRouteParams(
            '/base',
            ARGS.functionCode,
            ARGS.patientOID,
            ARGS.encounterOID,
            ARGS.episodeOID,
            ARGS.formOID,
            ARGS.nonpatientName
          );
          expect(Array.isArray(params)).toBe(true);
          // A few entries append a child segment to the base they were handed (FocusDefinitionDef
          // routes to `<base>/entry` once a formOID is present), so the base is a prefix, not the
          // whole first element.
          expect(String(params[0]).startsWith('/base')).toBe(true);
          expect(params[1]).toBe(ARGS.functionCode);
          expect(params.length).toBeGreaterThanOrEqual(2);
        });
      });
    }

    /**
     * `FocusDefinitionDef` is the one entry whose closures fork on `formOID`: 0 means "the listing
     * pill", which must resolve to a single pill and the bare listing route no matter what
     * patient/encounter slots the caller happened to pass. The enumeration specs above always supply
     * a formOID, so both zero-branches are pinned here.
     */
    describe('FocusDefinitionDef formOID fork', () => {
      it('collapses to one listing pill when formOID is 0, ignoring the OID slots', () => {
        expect(CMFunctionsTree.FocusDefinitionDef.GetPillKey(MidasFunctions.FD, 111, 222, 333, 0)).toBe('FD|');
      });

      it('keys the entry pill by patient, encounter, form and episode when a formOID is present', () => {
        expect(CMFunctionsTree.FocusDefinitionDef.GetPillKey(MidasFunctions.FD, 111, 222, 333, 444)).toBe(
          'FD|111|222|444|333'
        );
      });

      it('routes to the bare listing route when formOID is 0', () => {
        expect(CMFunctionsTree.FocusDefinitionDef.GetRouteParams('/formdefinition', MidasFunctions.FD, 111, 222, 333, 0))
          .toEqual(['/formdefinition', MidasFunctions.FD]);
      });

      it('routes to the /entry child route when a formOID is present', () => {
        expect(
          CMFunctionsTree.FocusDefinitionDef.GetRouteParams('/formdefinition', MidasFunctions.FD, 111, 222, 333, 444)
        ).toEqual(['/formdefinition/entry', MidasFunctions.FD, 111, 222, 444, 333]);
      });
    });

    /**
     * `RdeDefinition` (grouped `RDED`) forks on `formOID` the same way: 0 is the combined listing
     * (`/formdefinition/rde/RDED`, one pill per code), anything else the editor under `/entry`.
     */
    describe('RdeDefinition formOID fork', () => {
      it('collapses to one listing pill when formOID is 0, ignoring the OID slots', () => {
        expect(CMFunctionsTree.RdeDefinition.GetPillKey(MidasFunctions.RDED, 111, 222, 333, 0)).toBe('RDED|');
      });

      it('keys the entry pill by patient, encounter, form and episode when a formOID is present', () => {
        expect(CMFunctionsTree.RdeDefinition.GetPillKey(MidasFunctions.RDEDR, 111, 222, 333, 444)).toBe(
          'RDEDR|111|222|444|333'
        );
      });

      it('routes to the combined /rde listing route when formOID is 0', () => {
        expect(
          CMFunctionsTree.RdeDefinition.GetRouteParams('/formdefinition', MidasFunctions.RDED, 111, 222, 333, 0)
        ).toEqual(['/formdefinition/rde', MidasFunctions.RDED]);
      });

      it('routes to the /entry child route when a formOID is present', () => {
        expect(
          CMFunctionsTree.RdeDefinition.GetRouteParams('/formdefinition', MidasFunctions.RDEDP, 111, 222, 333, 444)
        ).toEqual(['/formdefinition/entry', MidasFunctions.RDEDP, 111, 222, 444, 333]);
      });

      it('defaults to the /formdefinition base route at episode feature level', () => {
        expect(CMFunctionsTree.RdeDefinition.DefaultRoute).toBe('/formdefinition');
        expect(CMFunctionsTree.RdeDefinition.FeatureLevel).toBe(FeatureLevel.Episode);
        expect(CMFunctionsTree.RdeDefinition.IDEdit).toBe(MidasFunctions.RDED);
      });
    });

    /**
     * Workers Comp defaults its episode slot to 0 rather than letting `undefined` reach the key or the
     * route — WorkersCompOID 0 is the legitimate "new case" value, so the slot is always occupied.
     * Omitting the argument is the path a new-case launch actually takes.
     */
    describe('WorkersComp episode-slot default', () => {
      it('substitutes 0 for a missing episode OID in the pill key', () => {
        expect(CMFunctionsTree.WorkersComp.GetPillKey(MidasFunctions.WKCPE, 111, 222, undefined)).toBe('WKCPE|111|0');
      });

      it('substitutes 0 for a missing episode OID in the route params', () => {
        expect(
          CMFunctionsTree.WorkersComp.GetRouteParams(
            '/risk-mgmt/workers-compensation',
            MidasFunctions.WKCPE,
            111,
            222,
            undefined,
            0,
            'DOE, JANE'
          )
        ).toEqual(['/risk-mgmt/workers-compensation', MidasFunctions.WKCPE, 111, 0, 'DOE, JANE']);
      });
    });

    it('orders PatientRisk route params encounter-before-patient, unlike the tree default', () => {
      // The one entry whose arg order is genuinely inverted — pinned explicitly so a "tidy-up" that
      // normalises it to the common order fails here instead of silently routing to the wrong event.
      expect(
        CMFunctionsTree.PatientRisk.GetRouteParams('/risk-mgmt/event', MidasFunctions.RE, 111, 222, 333, 444, 'NONPT')
      ).toEqual(['/risk-mgmt/event', MidasFunctions.RE, 222, 111, 333, 'NONPT']);
    });
  });

  // ---- CMFunctionsTree: every module entry's GetPillKey / GetRouteParams ----------------------

  /**
   * Each of the ~48 `CMModuleFunction` entries on `CMFunctionsTree` carries its own `GetPillKey`
   * and `GetRouteParams` closure, and the two are **not** uniform across the tree — the arg order a
   * module puts into its route params is per-module (`PatientRisk` emits
   * `encounterOID, patientOID, episodeOID`, most others emit `patientOID, encounterOID, …`), and a
   * pill key is composed from however many OIDs that feature level actually addresses.
   *
   * Enumerating the statics rather than listing them by name is deliberate: a module added to the
   * tree later is exercised by these specs the day it lands, so a new entry cannot ship with a
   * closure that throws or ignores an argument it declares.
   */
  describe('CMFunctionsTree module entries', () => {
    const ARGS = {
      functionCode: MidasFunctions.RE,
      patientOID: 111,
      encounterOID: 222,
      episodeOID: 333,
      formOID: 444,
      nonpatientName: 'NONPT',
    };

    const entries: [string, CMModuleFunction][] = Object.getOwnPropertyNames(CMFunctionsTree)
      .filter((key) => !['length', 'name', 'prototype'].includes(key))
      .map((key): [string, CMModuleFunction] => [
        key,
        CMFunctionsTree[key as keyof typeof CMFunctionsTree] as CMModuleFunction,
      ])
      .filter(([, value]) => !!value && typeof value === 'object' && 'FeatureLevel' in value);

    it('enumerates the whole tree (guards against the filter silently matching nothing)', () => {
      expect(entries.length).toBeGreaterThanOrEqual(48);
    });

    for (const [name, moduleFunction] of entries) {
      describe(name, () => {
        it('declares a route and a feature level', () => {
          expect(moduleFunction.DefaultRoute).toBeTruthy();
          expect(Object.values(FeatureLevel)).toContain(moduleFunction.FeatureLevel);
        });

        it('builds a pill key that leads with the function code and contains every OID it consumes', () => {
          const key = moduleFunction.GetPillKey(
            ARGS.functionCode,
            ARGS.patientOID,
            ARGS.encounterOID,
            ARGS.episodeOID,
            ARGS.formOID
          );
          expect(typeof key).toBe('string');
          expect(key.startsWith(ARGS.functionCode)).toBe(true);
          // Only the args the closure actually declares appear, so assert on arity rather than on a
          // fixed shape: every segment past the leading code must be one of the OIDs we passed in.
          // System-level entries (FeatureLevel.System — Indicator, ScheduledReports, HcmMaintenance,
          // …) address no patient at all, so their key is the bare function code with no segments.
          const segments = key.split('|').slice(1);
          if (moduleFunction.FeatureLevel === FeatureLevel.System) {
            expect(key).toBe(ARGS.functionCode);
          } else {
            expect(segments.length).toBeGreaterThan(0);
          }
          for (const segment of segments) {
            expect([
              String(ARGS.patientOID),
              String(ARGS.encounterOID),
              String(ARGS.episodeOID),
              String(ARGS.formOID),
              'undefined',
            ]).toContain(segment);
          }
        });

        it('builds route params that lead with the base route and the function code', () => {
          const params = moduleFunction.GetRouteParams(
            '/base',
            ARGS.functionCode,
            ARGS.patientOID,
            ARGS.encounterOID,
            ARGS.episodeOID,
            ARGS.formOID,
            ARGS.nonpatientName
          );
          expect(Array.isArray(params)).toBe(true);
          // A few entries append a child segment to the base they were handed (FocusDefinitionDef
          // routes to `<base>/entry` once a formOID is present), so the base is a prefix, not the
          // whole first element.
          expect(String(params[0]).startsWith('/base')).toBe(true);
          expect(params[1]).toBe(ARGS.functionCode);
          expect(params.length).toBeGreaterThanOrEqual(2);
        });
      });
    }

    /**
     * `FocusDefinitionDef` is the one entry whose closures fork on `formOID`: 0 means "the listing
     * pill", which must resolve to a single pill and the bare listing route no matter what
     * patient/encounter slots the caller happened to pass. The enumeration specs above always supply
     * a formOID, so both zero-branches are pinned here.
     */
    describe('FocusDefinitionDef formOID fork', () => {
      it('collapses to one listing pill when formOID is 0, ignoring the OID slots', () => {
        expect(CMFunctionsTree.FocusDefinitionDef.GetPillKey(MidasFunctions.FD, 111, 222, 333, 0)).toBe('FD|');
      });

      it('keys the entry pill by patient, encounter, form and episode when a formOID is present', () => {
        expect(CMFunctionsTree.FocusDefinitionDef.GetPillKey(MidasFunctions.FD, 111, 222, 333, 444)).toBe(
          'FD|111|222|444|333'
        );
      });

      it('routes to the bare listing route when formOID is 0', () => {
        expect(CMFunctionsTree.FocusDefinitionDef.GetRouteParams('/formdefinition', MidasFunctions.FD, 111, 222, 333, 0))
          .toEqual(['/formdefinition', MidasFunctions.FD]);
      });

      it('routes to the /entry child route when a formOID is present', () => {
        expect(
          CMFunctionsTree.FocusDefinitionDef.GetRouteParams('/formdefinition', MidasFunctions.FD, 111, 222, 333, 444)
        ).toEqual(['/formdefinition/entry', MidasFunctions.FD, 111, 222, 444, 333]);
      });
    });

    /**
     * Workers Comp defaults its episode slot to 0 rather than letting `undefined` reach the key or the
     * route — WorkersCompOID 0 is the legitimate "new case" value, so the slot is always occupied.
     * Omitting the argument is the path a new-case launch actually takes.
     */
    describe('WorkersComp episode-slot default', () => {
      it('substitutes 0 for a missing episode OID in the pill key', () => {
        expect(CMFunctionsTree.WorkersComp.GetPillKey(MidasFunctions.WKCPE, 111, 222, undefined)).toBe('WKCPE|111|0');
      });

      it('substitutes 0 for a missing episode OID in the route params', () => {
        expect(
          CMFunctionsTree.WorkersComp.GetRouteParams(
            '/risk-mgmt/workers-compensation',
            MidasFunctions.WKCPE,
            111,
            222,
            undefined,
            0,
            'DOE, JANE'
          )
        ).toEqual(['/risk-mgmt/workers-compensation', MidasFunctions.WKCPE, 111, 0, 'DOE, JANE']);
      });
    });

    it('orders PatientRisk route params encounter-before-patient, unlike the tree default', () => {
      // The one entry whose arg order is genuinely inverted — pinned explicitly so a "tidy-up" that
      // normalises it to the common order fails here instead of silently routing to the wrong event.
      expect(
        CMFunctionsTree.PatientRisk.GetRouteParams('/risk-mgmt/event', MidasFunctions.RE, 111, 222, 333, 444, 'NONPT')
      ).toEqual(['/risk-mgmt/event', MidasFunctions.RE, 222, 111, 333, 'NONPT']);
    });
  });
});
