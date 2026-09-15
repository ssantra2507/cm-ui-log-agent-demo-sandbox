import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { CmCoreModule } from 'src/cm-core/cm-core.module';

import { CriteriaCell } from './criteria-cell';

/** `(onblur)`, not `(blur)`: blur does not bubble and the host is never the focused element, so a
 *  plain `(blur)` on the host tag never fires. */
@Component({
  standalone: true,
  selector: 'cm-criteria-comment',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, CmCoreModule],
  template: `
    <cm-comment
      [formControl]="control"
      [id]="'criteriaComment' + cell.index"
      [secure]="false"
      [override]="state.secureOverride()"
      commentsCSS="form-control"
      [viewonly]="isReadonly"
      [commentRows]="2"
      (onblur)="emitBlur()"></cm-comment>
    @if (showMessage && hasError()) {
      <span class="criteria-validation-message text-invalid">{{ message() }}</span>
    }
  `,
  styles: `
    /* A long response scrolls inside its own box rather than expanding the row. */
    :host ::ng-deep textarea {
      height: 5.5rem;
      min-height: 5.5rem;
      max-height: 5.5rem;
      overflow-y: auto;
      resize: none;
    }
  `,
})
export class CriteriaCommentComponent extends CriteriaCell {}
