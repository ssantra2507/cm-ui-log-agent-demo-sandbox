import { InjectionToken, Signal } from '@angular/core';
import { FormGroup } from '@angular/forms';

/** Connective values shared by every `cm-logic-tree` host (same literals as the server's operator enums). */
export const LOGICAL_AND = 'And';
export const LOGICAL_OR = 'Or';

/**
 * What a screen supplies so `cm-logic-tree` can stay generic.
 *
 * Lifted from the Form Designer rule builder (`cm-fd-logic-group`), where these five couplings were
 * hard-wired to `RulesTabService`. Every node the tree renders is a `FormGroup` with at least
 * `Conditions` (FormArray), `LogicalOperator`, `GroupName` and `ExpandNode`; a screen adds whatever its leaf
 * needs and renders the leaf itself through the tree's `leafTemplate`.
 */
export interface LogicTreeHost {
  /** A new leaf node. `seed` is a `getRawValue()` of an existing leaf when duplicating. */
  newCondition(seed?: unknown): FormGroup;
  /** A new group node. `existingGroups` counts the groups already in the parent (for "Group N" naming). */
  newGroup(existingGroups: number, operator: string): FormGroup;
  /** True when the node is a group (rendered as a card with its own children) rather than a leaf. */
  isGroup(node: FormGroup): boolean;
  /** The message that blocks collapsing / completing a group, or `''` when the group is complete. */
  groupProblem(node: FormGroup): string;
  canMove?(moved: FormGroup, target: FormGroup, targetDepth: number): boolean;
  /** Optional: false while a leaf is still missing something mandatory (Duplicate stays disabled until then). */
  leafComplete?(node: FormGroup): boolean;
  /** Optional: false while any existing condition is incomplete (no further condition may be added). */
  canAddCondition?(): boolean;
  /** Optional repaint signal: bump it when a blocked save re-expands groups (the tree is OnPush). */
  revealErrorsTick?: Signal<number>;
}

export const LOGIC_TREE_HOST = new InjectionToken<LogicTreeHost>('LOGIC_TREE_HOST');
