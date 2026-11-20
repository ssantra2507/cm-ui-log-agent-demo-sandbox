import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import {
  UserDefnRecord,
  UserDefnSystemSecurity,
  UserDefnTreeNodeDefinition,
} from 'src/cm-model/user-definition';
import { UserDefinitionTestIds } from 'src/cm-system-management/user-definition/user-definition.testids';
import { SystemSecurityTreeComponent } from './system-security-tree/system-security-tree.component';

/**
 * Tab 2 — **System**. Shared in structure with Role Definition (18.22), which renders the same two
 * checkboxes over the same {@link SystemSecurityTreeComponent}.
 *
 * ### The System Manager checkbox: a replacement on save, a select-all on screen
 * Legacy does not treat "System Manager" as a tree node. When `chkSystemManager` is checked the save
 * writes the **single** OID-1 security and discards whatever the tree held
 * (`SystemManager/UserDefinition.vb:3419-3432`); when it is unchecked the save walks the tree instead. The
 * parent's payload builder implements exactly that either/or and is **unchanged** — what persists is still
 * legacy's.
 *
 * What changed is the screen. The tree used to be hidden while the box was checked, precisely so that a
 * fully ticked tree could not be mistaken for "this is what gets saved". That cost more than it bought: the
 * tree is also the only way to step down from "everything" to a specific set, and hiding it meant unchecking
 * the box dropped the user onto an empty tree — one save away from a user with no securities at all. The box
 * is now a select-all over the tree, matching how every other "All" affordance in this module behaves
 * (`cm-access-grid`, `cm-permission-access-grid`), and the message bar states what is stored.
 *
 * The three rules, and where each lives:
 *  1. **Check the box** -> every tree item ticks ({@link onSystemManagerToggle}). The set comes from the
 *     tree's own `visibleSecurityOIDs()`, so an excluded branch is never ticked.
 *  2. **Uncheck the box** -> the tree keeps its ticks ({@link onSystemManagerToggle} deliberately does
 *     nothing on the way down). The selection still showing becomes the explicit list the save walks, which
 *     is what stops the step-down from silently revoking everything.
 *  3. **Untick any one item while the box is checked** -> the box clears ({@link onSecuritiesChange}).
 *     "All but one" is not System Manager, and this is the same rule the access grids already apply.
 *
 * {@link syncSelectAllOnLoad} extends rule 1 to a record that *arrives* with System Manager set, where the
 * parent patches `SecurityOIDs` to `[]` (there is nothing else to patch — legacy stored only OID 1 on such a
 * record). Without it the tree would render empty next to a ticked box, and rule 2 would then hand that
 * empty list to the save. It runs once from `ngAfterViewInit`, and again on every `refreshTrigger` bump —
 * the second path is what covers Duplicate, whose `forkJoin` source load resolves after the view-init pass.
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
  styleUrls: ['./system-tab.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, SystemSecurityTreeComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class UserDefinitionSystemTabComponent extends MidasTabComponent<UserDefnRecord> implements OnChanges {
  readonly testIds = UserDefinitionTestIds.systemTab;

  private readonly cdRef = inject(ChangeDetectorRef);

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

  /**
   * True only in Role context, for the one distributed Role flagged `RoleDefinesEmergencyAccess`
   * (`UserDefinition.vb:3321-3322`: `MakeControlReadOnly(chkAllowEmergencyAccess, True)`). Legacy locks this
   * checkbox on that record specifically — the role that gets *granted* during Emergency Access has no use
   * for being flagged eligible to self-activate it.
   */
  @Input() isDistributedEARole = false;

  /** Passed straight through to the tree — see that Input's own doc comment (AB#1809346). */
  @Input() initialExpandedPositions: string[] | null = null;

  /** Passed straight through to the tree — see that Input's own doc comment (AB#1809346). */
  @Input() active = false;

  /**
   * Bumped by the parent (`formPatchRevision`) after every `patchForm()` — including the Duplicate flow's
   * `forkJoin({target, source})` load, which resolves after this tab's own `ngAfterViewInit` has already
   * run its one-shot {@link syncSelectAllOnLoad} check. Without this, a duplicated record whose source had
   * System Manager checked patches `SystemManager: true` too late for that one-shot check to see it, and
   * the tree renders unticked next to a ticked box.
   */
  @Input() set refreshTrigger(value: number) {
    if (value > 0) {
      setTimeout(() => this.syncSelectAllOnLoad());
    }
  }

  /** Raised with the offending node name so the parent shows legacy's incomplete-tree modal. */
  @Output() treeBuildIncomplete = new EventEmitter<string>();

  /** Relayed straight from the tree — see that Output's own doc comment (AB#1809346). */
  @Output() expandedPositionsChange = new EventEmitter<string[]>();

  /**
   * The reference-data load (`securities`/`treeDefinitions`) is a separate HTTP round trip from the user
   * load that drives `refreshTrigger`, so either can resolve second. When reference data is the one that
   * lands last, the tree does not even exist to read `visibleSecurityOIDs()` from at the time
   * `refreshTrigger` fired — so this input change is the sync's other trigger, covering that ordering.
   */
  ngOnChanges(changes: SimpleChanges): void {
    if (changes?.securities || changes?.treeDefinitions) {
      setTimeout(() => this.syncSelectAllOnLoad());
    }
    if (changes?.isDistributedEARole) {
      this.applyDistributedEARoleLock();
    }
  }

  /**
   * CF-014 — a `[disabled]` attribute binding on a `formControlName`'d element is inert; Angular manages
   * the DOM `disabled` property from the control's own state, not the template expression. The checkbox's
   * `[disabled]="isInquiry || isDistributedEARole"` binding only works for the `isInquiry` half because the
   * whole form is separately `.disable()`d elsewhere for inquiry mode — `isDistributedEARole` has no such
   * form-level mechanism, so this control must be disabled directly.
   */
  private applyDistributedEARoleLock(): void {
    const control = this.theForm?.get('AllowEmergencyAccess');
    if (!control) {
      return;
    }
    if (this.isDistributedEARole) {
      control.disable({ emitEvent: false });
    } else if (!this.isInquiry) {
      control.enable({ emitEvent: false });
    }
  }

  /**
   * The rendered tree, for its `visibleSecurityOIDs()`. Optional on purpose: the tree is not rendered for a
   * password-only administrator, and every read goes through {@link treeSecurityOIDs}, which treats a missing
   * tree as an empty set rather than throwing. Public so the parent component can access `getSecurity(oid)` to
   * read SubLevelSecurity values when building the save payload.
   */
  @ViewChild(SystemSecurityTreeComponent) public tree?: SystemSecurityTreeComponent;

  /**
   * Rule 3 — a revoke inside the tree clears System Manager.
   *
   * Tested by "is every visible OID still granted", not by comparing lengths: unticking a parent revokes a
   * whole branch in one event, and a length test would also fire on a *grant* that happened to shrink
   * nothing. When the box is not checked this is a plain write, unchanged.
   */
  protected onSecuritiesChange(oids: number[]): void {
    const control = this.theForm?.get('SecurityOIDs');
    if (!control) {
      return;
    }
    control.setValue(oids);
    control.markAsDirty();

    const systemManager = this.theForm?.get('SystemManager');
    if (systemManager?.value !== true) {
      return;
    }

    const granted = new Set(oids ?? []);
    const stillAll = this.treeSecurityOIDs().every((oid) => granted.has(oid));
    if (!stillAll) {
      systemManager.setValue(false);
      systemManager.markAsDirty();
    }
  }

  /**
   * Rule 1 on the way up, rule 2 on the way down.
   *
   * Bound to the input's own `change`, which fires AFTER `formControlName` has written the new value, so the
   * control is read rather than the event. Checking ticks the whole tree; unchecking is deliberately a no-op
   * — see the class doc for why the ticks are left in place.
   */
  protected onSystemManagerToggle(): void {
    if (this.theForm?.get('SystemManager')?.value !== true) {
      return;
    }
    this.grantAllVisibleSecurities(true);
  }

  /**
   * Extends rule 1 to a record loaded with System Manager already set — see the class doc.
   *
   * Deferred a turn: the tree builds during the same change-detection pass this runs in, so its node map is
   * only populated afterwards, and writing a form value mid-pass is the NG0100 case. `markDirty: false`
   * matters just as much — this is reflecting what the record already means, not an edit, and a pristine
   * record that opens dirty would prompt "unsaved changes" on the way out of a screen nobody touched.
   */
  override ngAfterViewInit(): void {
    super.ngAfterViewInit();
    setTimeout(() => this.syncSelectAllOnLoad());
  }

  private syncSelectAllOnLoad(): void {
    if (this.theForm?.get('SystemManager')?.value !== true) {
      return;
    }
    const current = (this.theForm?.get('SecurityOIDs')?.value as number[]) ?? [];
    if (current.length > 0) {
      return;
    }
    this.grantAllVisibleSecurities(false);
  }

  /**
   * Writes the tree's whole visible OID set onto `SecurityOIDs`. No-op until the tree has built.
   *
   * `markForCheck()` matters here specifically: every caller of this method runs from a `setTimeout`
   * (`ngAfterViewInit`, `refreshTrigger`, `ngOnChanges`'s deferred re-check) rather than from a template
   * event bound to this OnPush component, so nothing else schedules the check that would let the tree's
   * `[selectedSecurityOIDs]` binding (a plain `theForm.get(...)` read, not a signal) pick up the new value
   * — the FormControl updates but the checkboxes stay visually unticked without it.
   */
  private grantAllVisibleSecurities(markDirty: boolean): void {
    const control = this.theForm?.get('SecurityOIDs');
    const oids = this.treeSecurityOIDs();
    if (!control || oids.length === 0) {
      return;
    }
    control.setValue(oids);
    if (markDirty) {
      control.markAsDirty();
    }
    this.cdRef.markForCheck();
  }

  /**
   * The tree's own set of checkable OIDs. Asked of the built tree rather than derived from `securities`
   * here: the tree drops the System Manager OID itself, every excluded branch and every grouping-only node,
   * and a second copy of those rules in this file could tick an OID the user cannot see or clear.
   */
  private treeSecurityOIDs(): number[] {
    return this.tree?.visibleSecurityOIDs() ?? [];
  }

}