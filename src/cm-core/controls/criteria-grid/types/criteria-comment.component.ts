import { ChangeDetectionStrategy, Component, ViewChild } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { CommentComponent } from 'src/cm-core/controls/comment/comment.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CriteriaCell } from './criteria-cell';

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
      [commentsCSS]="requiredMessage() ? 'form-control form-icon-field-invalid' : 'form-control'"
      [viewonly]="isReadonly"
      [commentRows]="2"
      [externalErrorMessage]="requiredMessage()"
      (onblur)="emitBlur()"></cm-comment>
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
export class CriteriaCommentComponent extends CriteriaCell {
  @ViewChild(CommentComponent) private commentCmp?: CommentComponent;

  /** "Required" only after a save attempt (submittedInvalid), and only while the LIVE text — not the
   *  outer control's blur-synced value — is still empty. */
  requiredMessage(): string {
    if (!this.showMessage || !this.cell.required || !this.state.submittedInvalid()) {
      return '';
    }
    const live = (this.commentCmp?.commentForm?.get('NewComment')?.value as string) ?? this.control?.value ?? '';
    return live ? '' : 'Required';
  }
}
