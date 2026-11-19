import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, Input, ViewEncapsulation } from '@angular/core';

/**
 * Placeholder for a Patient / Encounter Data tab that has been **scaffolded but not implemented**
 * (divergence D-2): Change Encounter Facility (18.28), Merge Patient (18.26), Merge Encounter, and
 * Record Delete (18.25).
 *
 * One parameterised component rather than four near-identical stubs, so replacing one with its real
 * implementation is a single-line change in the shell template and leaves nothing behind.
 *
 * It says what the tab *will* do and where to do it today, rather than a bare "coming soon": a
 * data-correction utility that silently does nothing is worse than one that tells the user it is not
 * here yet and that the legacy client still has it.
 */
@Component({
  selector: 'cm-pdm-reserved-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.Emulated,
  template: `
    <div class="p-4" [attr.data-testid]="'pdm-reserved-tab-' + tabLabel">
      <!--
        message-bar-type + the message property is the real Alloy contract for this element: the text is
        an attribute, not projected content. A slotted variant renders as an empty bar, and
        CUSTOM_ELEMENTS_SCHEMA accepts any attribute so the mistake never surfaces as a build error.
      -->
      <sympl-message-bar
        lang="en"
        icon-style="standard"
        message-bar-type="information"
        overlay="false"
        persistent="true"
        [message]="message"
      ></sympl-message-bar>
    </div>
  `,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class ReservedTabComponent {
  /** The tab's caption, used in the message and in the test id. */
  @Input() tabLabel = '';

  /** The bar's text. Names the tab so the message is specific rather than a generic "coming soon". */
  get message(): string {
    return `${this.tabLabel} is not yet available in the web application. Use the MIDAS+ desktop application for this function.`;
  }
}
