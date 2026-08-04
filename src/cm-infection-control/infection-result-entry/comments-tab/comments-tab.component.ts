import { Component, Input } from '@angular/core';
import { UntypedFormGroup } from '@angular/forms';
import { MicrobiologyResults } from 'projects/cm-midas-api';

@Component({
  standalone: false,
  selector: 'cm-micro-comments-tab',
  templateUrl: './comments-tab.component.html',
  styleUrls: ['./comments-tab.component.scss'],
})
export class CommentsTabComponent {
  @Input() theForm: UntypedFormGroup;
  @Input() theModel: MicrobiologyResults;
  @Input() isInquiry = false;
  @Input() isInterfaced = false;

  /** Comments are always editable, even for interfaced results (unless inquiry mode) */
  get isReadonly(): boolean {
    return this.isInquiry;
  }
}
