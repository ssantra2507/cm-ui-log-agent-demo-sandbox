import { Injectable, inject } from '@angular/core';
import { DatavisionNode } from 'src/cm-model/datavision-navigator';
import { ActionButton, DATAVISION_ACTION_BUTTONS } from 'src/cm-model/datavision-actions';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';

export { ActionButton } from 'src/cm-model/datavision-actions';

@Injectable({
  providedIn: 'root'
})
export class DatavisionActionVisibilityService {
  private authService = inject(AuthenticationService);

  /**
   * Get visible actions for a selected node based on level and conditions
   */
  getVisibleActions(node: DatavisionNode | null): ActionButton[] {
    if (!node) {
      return [];
    }

    const actions: ActionButton[] = [];
    const level = node.Level?.toUpperCase()?.trim() || '';
    const hasDVRAccess = this.hasUserDVRAccess();

    // Match level - handle both camelCase API values and single letters
    if (level === 'TOP' || level === 'T') {
      return [];
    } else if (level === 'CLINICALTOPIC' || level === 'CLINICAL TOPIC' || level === 'C') {
      // Zynx Database when Anchor (Indicator.Code) is non-empty
      if (node.Indicator?.Code) {
        actions.push(DATAVISION_ACTION_BUTTONS['zynx-database']);
      }
    } else if (level === 'EXTENDEDTOPIC' || level === 'EXTENDED TOPIC' || level === 'E') {
      actions.push(DATAVISION_ACTION_BUTTONS['indicator-profile']);
    } else if (level === 'PROFILE' || level === 'P') {
      // Indicator Profile + Detail Profile (when DocumentCode != "MDC")
      if (node.DocumentCode !== 'MDC') {
        actions.push(DATAVISION_ACTION_BUTTONS['indicator-profile']);
        actions.push(DATAVISION_ACTION_BUTTONS['detail-profile']);
      }
      // Comparative Reports (when DocumentCode starts with "ICD" or "MDC" AND has DVR access)
      if (hasDVRAccess && (node.DocumentCode?.startsWith('ICD') || node.DocumentCode?.startsWith('MDC'))) {
        actions.push(DATAVISION_ACTION_BUTTONS['comparative-reports']);
      }
      // Radar Graph (when Indicator.Code starts with "CME" AND has DVR access)
      if (hasDVRAccess && this.isCMEIndicator(node)) {
        actions.push(DATAVISION_ACTION_BUTTONS['radar-graph']);
      }
    } else if (level === 'RATE' || level === 'R') {
      actions.push(DATAVISION_ACTION_BUTTONS['indicator-graph']);
      actions.push(DATAVISION_ACTION_BUTTONS['report-toolpack']);
      actions.push(DATAVISION_ACTION_BUTTONS['report-data-transfer']);
      // Comparative Reports (when has DVR access)
      if (hasDVRAccess) {
        actions.push(DATAVISION_ACTION_BUTTONS['comparative-reports']);
      }
      // Radar Graph (when Indicator.Code starts with "CME" AND has DVR access)
      if (hasDVRAccess && this.isCMEIndicator(node)) {
        actions.push(DATAVISION_ACTION_BUTTONS['radar-graph']);
      }
      actions.push(DATAVISION_ACTION_BUTTONS['measure-definition']);
    } else if (level === 'INDICATOR' || level === 'I') {
      actions.push(DATAVISION_ACTION_BUTTONS['indicator-graph']);
      actions.push(DATAVISION_ACTION_BUTTONS['report-toolpack']);
      actions.push(DATAVISION_ACTION_BUTTONS['report-data-transfer']);
      // Radar Graph (when Indicator.Code starts with "CME" AND has DVR access)
      if (hasDVRAccess && this.isCMEIndicator(node)) {
        actions.push(DATAVISION_ACTION_BUTTONS['radar-graph']);
      }
    } else if (level === 'USERSELECTABLE' || level === 'USER SELECTABLE' || level === 'U' || level === 'UNKNOWN') {
      actions.push(DATAVISION_ACTION_BUTTONS['indicator-graph']);
      actions.push(DATAVISION_ACTION_BUTTONS['report-toolpack']);
      actions.push(DATAVISION_ACTION_BUTTONS['report-data-transfer']);
      // Radar Graph (when Indicator.Code starts with "CME" AND has DVR access)
      if (hasDVRAccess && this.isCMEIndicator(node)) {
        actions.push(DATAVISION_ACTION_BUTTONS['radar-graph']);
      }
    } else if (level === 'DYNAMICREPORTING' || level === 'DYNAMIC REPORTING' || level === 'D') {
      return [];
    } else if (level === 'INTERMEDIATE') {
      // Default for Intermediate level: show Indicator Graph
      actions.push(DATAVISION_ACTION_BUTTONS['indicator-graph']);
      actions.push(DATAVISION_ACTION_BUTTONS['report-toolpack']);
      actions.push(DATAVISION_ACTION_BUTTONS['report-data-transfer']);
      // Radar Graph (when Indicator.Code starts with "CME" AND has DVR access)
      if (hasDVRAccess && this.isCMEIndicator(node)) {
        actions.push(DATAVISION_ACTION_BUTTONS['radar-graph']);
      }
    }

    return actions;
  }

  /**
   * Check if user has DVR (Data Vision Reporting) access
   * DVR access: sublevel is Full, EntryOnly, or EntryView
   */
  private hasUserDVRAccess(): boolean {
    try {
      const user = this.authService.getUser();
      if (!user) return false;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const dvrSublevel = (user.AuthFunctionsObj as Record<string, number>)?.DVR;

      // Sublevels 0/1/2 grant access (Full/EntryOnly/EntryView); 3 (or absent) is no access
      return dvrSublevel !== undefined && dvrSublevel !== null && dvrSublevel >= 0 && dvrSublevel <= 2;
    } catch {
      return false;
    }
  }

  /**
   * Get action button by ID
   */
  getActionButton(actionId: string): ActionButton | undefined {
    return DATAVISION_ACTION_BUTTONS[actionId];
  }

  /**
   * Check if node is a CME indicator (indicator code starts with "CME")
   * Checks both Indicator.Code and Anchor (three-tier fallback logic)
   */
  private isCMEIndicator(node: DatavisionNode | null): boolean {
    if (!node) return false;

    // Tier 1: Check Indicator.Code first (most common for Radar Graph)
    if (node.Indicator?.Code) {
      return node.Indicator.Code.substring(0, 3).toUpperCase() === 'CME';
    }

    // Tier 2: Check Anchor as fallback (for nodes without Indicator object)
    if (node.Anchor) {
      return node.Anchor.substring(0, 3).toUpperCase() === 'CME';
    }

    return false;
  }
}
