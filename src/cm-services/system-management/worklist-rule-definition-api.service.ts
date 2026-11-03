import { DictTerm, SmarTrackEmail, SmarTrackRules } from 'projects/cm-midas-api';

/*
 * The Worklist / Rule Definition editor (14.4, STDW) itself was removed from scope and deleted along with
 * `WorklistRuleDefinitionController.cs` and `src/cm-system-management/worklist-rule-definition/`. This file
 * stays at this path only because the two exports below are shared with Part A (Rule & Indicator
 * Processing, STP/STPW) — `rule-indicator-processing-api.service.ts`, `rule-indicator-processing.service.ts`,
 * and the Rule-details/Indicator-details shared modals all import from this exact path. Moving them would
 * mean touching every one of those call sites for no behavioral change, so they stay here instead.
 */

/**
 * `ServerClasses.SmarTrackRules` as the server now returns it. The generated `SmarTrackRules` model lacks
 * the three members T2 added to `Midas.Models/Server/ServerClasses.vb` (`:6798-6800`, matching legacy
 * `Globals/ServerClasses.vb:6447-6449`), so they are declared here until the client is regenerated.
 */
export interface SmarTrackRulesDetail extends SmarTrackRules {
  AssignedToProvider?: DictTerm;
  SendProviderEmail?: SmarTrackEmail;
  AutocompleteWL?: boolean;
}

/**
 * `ActionResult<string>` endpoints are written by ASP.NET Core's `StringOutputFormatter` as `text/plain`
 * (the browser's `*\/*` Accept makes the server ignore content negotiation), so they are read with
 * `responseType: 'text'`. A JSON-quoted body (a proxy or a future formatter change) is still unwrapped,
 * so both shapes yield the same plain string. `null`/`undefined` collapse to `''`, legacy's own
 * "no message" value (`If sMsg <> String.Empty`).
 */
export const unwrapTextResult = (body: string | null | undefined): string => {
  const text = body ?? '';
  if (text.length >= 2 && text.startsWith('"') && text.endsWith('"')) {
    try {
      return (JSON.parse(text) as string) ?? '';
    } catch {
      return text;
    }
  }
  return text;
};
