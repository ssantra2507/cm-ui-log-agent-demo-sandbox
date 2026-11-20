import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { UserDefnSystemSecurity, UserDefnTreeNodeDefinition } from 'src/cm-model/user-definition';
import { SystemSecurityTreeComponent } from '../../system-tab/system-security-tree/system-security-tree.component';

/**
 * Worklist permission tree.
 *
 * **Shared** between User Definition (18.20) and Role Definition (18.22).
 *
 * It is the **same structure** as the System tab's tree, from the same server call — legacy literally
 * clones each System node into the worklist tree (`SystemManager/UserDefinition.vb TreesBuild`,
 * :5000-5001: `awltn = CType(mtn.Clone, TreeNode)`). So this component delegates to
 * {@link SystemSecurityTreeComponent} rather than re-deriving the tree; what differs is only where the
 * checked nodes are **persisted**:
 *
 * | Tree | Persisted to |
 * |---|---|
 * | System tab | `UserDefn.SystemSecurity` (`UserDefn_SystemSecurity[]`) |
 * | Worklist tab | `UserDefn.WorklistAdditionalFunctions` (`UserDefn_WorklistAdditionalFunctions[]`) |
 *
 * The mapping is the consuming tab's job; this component only reports which OIDs are checked. Keeping it
 * as a distinct component rather than a flag on the System tree is deliberate: the two trees are edited
 * independently on two tabs and each has its own selection, so a shared instance would tie them together.
 */
@Component({
  selector: 'cm-worklist-security-tree',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <cm-system-security-tree
      [securities]="securities"
      [treeDefinitions]="treeDefinitions"
      [selectedSecurityOIDs]="selectedSecurityOIDs"
      [disabled]="disabled"
      [excludedNamePrefixes]="excludedNamePrefixes"
      [testId]="testId"
      [initialExpandedPositions]="initialExpandedPositions"
      [active]="active"
      (selectedSecurityOIDsChange)="selectedSecurityOIDsChange.emit($event)"
      (buildIncomplete)="buildIncomplete.emit($event)"
      (expandedPositionsChange)="expandedPositionsChange.emit($event)"
    ></cm-system-security-tree>
  `,
  imports: [SystemSecurityTreeComponent],
})
export class WorklistSecurityTreeComponent {
  @Input() securities: UserDefnSystemSecurity[] = [];
  @Input() treeDefinitions: UserDefnTreeNodeDefinition[] = [];
  @Input() selectedSecurityOIDs: number[] = [];
  @Input() disabled = false;
  @Input() excludedNamePrefixes: string[] = [];
  @Input() testId = '';

  /** Passed straight through to the inner tree — see that Input's own doc comment (AB#1809346). */
  @Input() initialExpandedPositions: string[] | null = null;

  /** Passed straight through to the inner tree — see that Input's own doc comment (AB#1809346). */
  @Input() active = false;

  @Output() selectedSecurityOIDsChange = new EventEmitter<number[]>();
  @Output() buildIncomplete = new EventEmitter<string>();

  /** Relayed straight from the inner tree — see that Output's own doc comment (AB#1809346). */
  @Output() expandedPositionsChange = new EventEmitter<string[]>();

  /**
   * The inner tree, so the host can read a node's loaded `SubLevelSecurity` back when building the save
   * payload — the worklist grants carry their own `SubLevelSecurity` string too
   * (`UserDefn_WorklistAdditionalFunctions.SubLevelSecurity`), and re-emitting `'0'` for all of them
   * would downgrade every restriction configured in the legacy client.
   */
  @ViewChild(SystemSecurityTreeComponent) protected readonly tree?: SystemSecurityTreeComponent;

  /** The loaded security for an OID, or undefined when the tree has not built yet. */
  public getSecurity(oid: number): UserDefnSystemSecurity | undefined {
    return this.tree?.getSecurity(oid);
  }
}
