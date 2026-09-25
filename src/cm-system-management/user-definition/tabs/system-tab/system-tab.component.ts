import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { SystemSecurityTreeComponent } from 'src/cm-core/system-security/public_api';
import {
  UserDefnRecord,
  UserDefnSystemSecurity,
  UserDefnTreeNodeDefinition,
} from 'src/cm-model/user-definition';
import { UserDefinitionTestIds } from 'src/cm-system-management/user-definition/user-definition.testids';

/**
 * Tab 2 — **System**. Shared in structure with Role Definition (18.22), which renders the same two
 * checkboxes over the same {@link SystemSecurityTreeComponent}.
 *
 * ### The System Manager checkbox is a replacement, not a node
 * Legacy does not treat "System Manager" as a tree node. When `chkSystemManager` is checked the save
 * writes the **single** OID-1 security and discards whatever the tree held
 * (`SystemManager/UserDefinition.vb:3419-3432`); when it is unchecked the save walks the tree instead. So
 * the checkbox disables the tree rather than checking every box in it — showing every node ticked would
 * imply the tree's contents are what gets saved, which is the opposite of what happens. The parent's
 * payload builder implements the same either/or.
 *
 * The tree itself is excluded from the Seeker branch (`excludedNamePrefixes`): Seeker is out of scope for
 * this migration. An excluded security the record already holds is still round-tripped, so hiding the
 * branch does not revoke anything — the exclusion is presentational.
 */
@Component({
  selector: 'cm-user-definition-system-tab',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './system-tab.component.html',
  imports: [CommonModule, ReactiveFormsModule, AlloyFormsModule, SystemSecurityTreeComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class UserDefinitionSystemTabComponent extends MidasTabComponent<UserDefnRecord> {
  readonly testIds = UserDefinitionTestIds.systemTab;

  @Input() securities: UserDefnSystemSecurity[] = [];
  @Input() treeDefinitions: UserDefnTreeNodeDefinition[] = [];

  /**
   * Node-name prefixes excluded from the tree. Supplied by the parent so the one list of out-of-scope
   * branches is declared in one place and shared with the Worklist tab.
   */
  @Input() excludedNamePrefixes: string[] = [];

  /**
   * True when the signed-in user holds only PASSWORD CHANGE/RESET rights inside User Definition
   * (`UserDefnHasPasswordSecOnly`). Legacy hides the trees entirely in that case **and** preserves the
   * edited record's securities untouched on save (:3447-3449).
   */
  @Input() hasPasswordSecurityOnly = false;

  /** Raised with the offending node name so the parent shows legacy's incomplete-tree modal. */
  @Output() treeBuildIncomplete = new EventEmitter<string>();

  protected onSecuritiesChange(oids: number[]): void {
    const control = this.theForm?.get('SecurityOIDs');
    if (!control) {
      return;
    }
    control.setValue(oids);
    control.markAsDirty();
  }
}
