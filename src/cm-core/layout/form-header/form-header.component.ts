import { Component, computed, CUSTOM_ELEMENTS_SCHEMA, inject, input, output, ChangeDetectionStrategy } from '@angular/core';
import { HelpService } from 'src/cm-help/service/help.service';

/**
 * Shared form top bar (title + tools) for module entry forms.
 *
 * Replaces the per-module `cm-app-header` copies. Existing modules keep their own copy for now;
 * new modules should use this component.
 *
 * The stable tools (Document list, Comments, Help) are declarative inputs. Tools that live in
 * feature modules above `cm-core` — `cm-app-generate-documents` (src/cm-app), `app-hcm-careport-launch`
 * and history/list dropdowns — are **projected**, never imported: importing them would create a
 * `cm-core` -> `cm-app` / `cm-case-management` dependency cycle. Slots render in the order the
 * existing headers use:
 *
 *   title -> [titleAfter] ... [toolsStart] -> [toolsMain] -> Document list -> Comments -> [toolsEnd] -> Help
 */
@Component({
  selector: 'cm-form-header',
  standalone: true,
  imports: [],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './form-header.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './form-header.component.scss',
})
export class FormHeaderComponent {
  private helpService = inject(HelpService, { optional: true });

  /** Form title rendered at the left of the top bar */
  public title = input.required<string>();

  /**
   * Applies the global `form-top-bar` class (fixed 40px height). Set false for forms whose tools
   * group wraps and needs an auto-height bar (Discharge Planning, Support Services use plain
   * `container-fluid`).
   */
  public useTopBarHeight = input<boolean>(true);

  /** Adds `flex-wrap` to the tools group, for forms whose tools wrap at tablet widths */
  public wrapTools = input<boolean>(false);

  /** Document count shown in the Document list label. Null hides the button. */
  public documentLength = input<number | null>(null);

  /** Shows the Comments button */
  public showComments = input<boolean>(false);

  /** Shows the Help button */
  public showHelp = input<boolean>(false);

  /**
   * Help topic passed to `HelpService.loadHelpDocument` (e.g. `'HCMCertification_HCMCert'`).
   * When omitted, clicking Help emits `helpRequested` instead so the consumer can handle it.
   */
  public helpDocumentKey = input<string | null>(null);

  /** Emits when the Document list button is clicked */
  public documentList = output<void>();

  /** Emits when the Comments button is clicked */
  public toggleComments = output<void>();

  /** Emits when Help is clicked and no `helpDocumentKey` was supplied */
  public helpRequested = output<void>();

  /** True when the Document list button should render */
  protected readonly showDocumentList = computed(() => this.documentLength() !== null);

  /** Document list button label, with the count */
  protected readonly documentListLabel = computed(() => `Document list (${this.documentLength()})`);

  /** Emits the document-list toggle */
  protected onDocumentList(): void {
    this.documentList.emit();
  }

  /** Emits the comments-sidebar toggle */
  protected onToggleComments(): void {
    this.toggleComments.emit();
  }

  /** Loads the help topic when one is configured, otherwise delegates to the consumer */
  protected onHelp(): void {
    const topic = this.helpDocumentKey();

    if (topic) {
      this.helpService?.loadHelpDocument(topic);
      return;
    }

    this.helpRequested.emit();
  }
}
