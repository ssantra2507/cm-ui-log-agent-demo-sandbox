import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, input } from '@angular/core';

/**
 * An inline information / warning band (`cm-rip-note`) for the help-derived notes (BR-3, BR-6, BR-8/9),
 * the Delete callouts (BR-4/BR-5) and the legacy Focus note.
 *
 * Hand-drawn rather than `sympl-message-bar` because that component renders an **empty** element until its
 * `show()` method is called (its internal `visible` state starts false), which does not fit bands that
 * appear and disappear with the selected option under `@if`; the Patient Data Management warning banner is
 * the in-repo precedent for a local band. Colours are Alloy status tokens.
 */
@Component({
  selector: 'cm-rip-note',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="rip-note d-flex align-items-start gap-2"
      [class.rip-note--warning]="type() === 'warning'"
      [attr.role]="type() === 'warning' ? 'alert' : 'note'"
      [attr.data-testid]="testId()"
    >
      <sympl-icon [name]="type() === 'warning' ? 'si-alert-triangle' : 'si-info'" size="sm" class="rip-note__icon"></sympl-icon>
      <span class="flex-grow-1 rip-note__text">{{ message() }}</span>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .rip-note {
        border: 1px solid var(--alloy-alias-color-status-info-midtone);
        background: var(--alloy-alias-color-status-info-subtle);
        border-radius: 0.25rem;
        padding: 0.5rem 0.75rem;
        margin-bottom: 0.75rem;
      }
      .rip-note--warning {
        border-color: var(--alloy-alias-color-status-warning-midtone);
        background: var(--alloy-alias-color-status-warning-subtle);
      }
      .rip-note__icon {
        padding-top: 0.125rem;
      }
    `,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class RipNoteComponent {
  readonly message = input.required<string>();
  readonly type = input<'info' | 'warning'>('info');
  readonly testId = input<string>('rip-note');
}
