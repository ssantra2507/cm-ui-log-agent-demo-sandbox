import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, Input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { UserDefinitionLookupItem, UserDefnRecord } from 'src/cm-model/user-definition';
import { UserDefinitionTestIds } from 'src/cm-system-management/user-definition/user-definition.testids';
import { AccessGridComponent } from '../../shared-components/access-grid/access-grid.component';

/**
 * Tab 7 — **E-mail Groups**. Shared with Role Definition (18.22).
 *
 * Legacy's `grdEmailGroup`, on `Dictionary.SysMgrGrpsPswds_2065`, column caption "E-mail Group".
 *
 * **It persists to `UserDefn.PasswordGroups`**, not to any member with "Email" in its name — legacy's own
 * binding is `mhtControls("PasswordGroups") = .grdEmailGroup` (UserDefinition.vb:3598). The mismatch is
 * historical and is the contract; renaming it in the payload would write the groups nowhere and the legacy
 * client would show the user's e-mail groups as empty after the first web save (CF-027).
 *
 * No "All" toggle — there is no `AllPasswordGroups` flag to persist one into.
 */
@Component({
  selector: 'cm-user-definition-email-groups-tab',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './email-groups-tab.component.html',
  imports: [CommonModule, ReactiveFormsModule, AccessGridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class UserDefinitionEmailGroupsTabComponent extends MidasTabComponent<UserDefnRecord> {
  readonly testIds = UserDefinitionTestIds.emailGroupsTab;

  @Input() emailGroups: UserDefinitionLookupItem[] = [];

  protected onEmailGroupsChange(oids: number[]): void {
    const control = this.theForm?.get('EmailGroupOIDs');
    if (!control) {
      return;
    }
    control.setValue(oids);
    control.markAsDirty();
  }
}
