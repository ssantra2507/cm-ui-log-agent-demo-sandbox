import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Input,
  Output,
  ViewChild,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import {
  UserDefinitionLookupItem,
  UserDefnRecord,
  UserDefnSystemSecurity,
  UserDefnTreeNodeDefinition,
} from 'src/cm-model/user-definition';
import { UserDefinitionTestIds } from 'src/cm-system-management/user-definition/user-definition.testids';
import { AccessGridComponent } from '../../shared-components/access-grid/access-grid.component';
import { WorklistSecurityTreeComponent } from './worklist-security-tree/worklist-security-tree.component';

/**
 * Tab 6 — **Worklist**. Shared with Role Definition (18.22).
 *
 * Two surfaces:
 * - the worklist permission tree ({@link WorklistSecurityTreeComponent}), persisted to
 *   `UserDefn.WorklistAdditionalFunctions`;
 * - **Reviewer Restrictions** (`grdReviewerRestriction`, `Dictionary.Employees_7`), persisted to
 *   `UserDefn.WorklistReviewerRestrictions`.
 *
 * The tree is the *same* structure as the System tab's, from the same server call — legacy clones the
 * System nodes into it. What differs is only where the grants land, which is why the two trees are two
 * components over one implementation rather than one instance shared across tabs.
 */
@Component({
  selector: 'cm-user-definition-worklist-tab',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './worklist-tab.component.html',
  styleUrls: ['./worklist-tab.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, AccessGridComponent, WorklistSecurityTreeComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class UserDefinitionWorklistTabComponent extends MidasTabComponent<UserDefnRecord> {
  readonly testIds = UserDefinitionTestIds.worklistTab;

  @Input() securities: UserDefnSystemSecurity[] = [];
  @Input() treeDefinitions: UserDefnTreeNodeDefinition[] = [];
  @Input() excludedNamePrefixes: string[] = [];
  @Input() reviewers: UserDefinitionLookupItem[] = [];
  @Input() hasPasswordSecurityOnly = false;

  /** Passed straight through to the tree — see that Input's own doc comment (AB#1809346). */
  @Input() initialExpandedPositions: string[] | null = null;

  /** Passed straight through to the tree — see that Input's own doc comment (AB#1809346). */
  @Input() active = false;

  @Output() treeBuildIncomplete = new EventEmitter<string>();

  /** Relayed straight from the tree — see that Output's own doc comment (AB#1809346). */
  @Output() expandedPositionsChange = new EventEmitter<string[]>();

  /**
   * Exposed so the parent's payload builder can read each granted node's loaded `SubLevelSecurity` back
   * instead of writing `'0'` for all of them, which would downgrade every restriction a legacy-client
   * administrator had configured.
   */
  @ViewChild(WorklistSecurityTreeComponent) public readonly tree?: WorklistSecurityTreeComponent;

  protected onWorklistChange(oids: number[]): void {
    this.write('WorklistOIDs', oids);
  }

  protected onReviewersChange(oids: number[]): void {
    this.write('ReviewerOIDs', oids);
  }

  private write(controlName: string, oids: number[]): void {
    const control = this.theForm?.get(controlName);
    if (!control) {
      return;
    }
    control.setValue(oids);
    control.markAsDirty();
  }
}
