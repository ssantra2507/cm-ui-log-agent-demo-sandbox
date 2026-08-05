import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, UntypedFormGroup } from '@angular/forms';
import { MicrobiologyResults } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  standalone: true,
  selector: 'cm-micro-comments-tab',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  templateUrl: './comments-tab.component.html',
  styleUrls: ['./comments-tab.component.scss'],
})
export class CommentsTabComponent {
  theForm = input.required<UntypedFormGroup>();
  theModel = input<MicrobiologyResults>();
  isInquiry = input(false);
  isInterfaced = input(false);

  /** Comments are always editable, even for interfaced results (unless inquiry mode) */
  isReadonly = computed(() => this.isInquiry());
}
