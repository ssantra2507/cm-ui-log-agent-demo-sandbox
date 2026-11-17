import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DocumentPrompt } from '../../services/document-items';
import { PromptsInsertPanelTestIds } from './prompts-insert-panel.testids';

/** Prompts right-rail panel (prototype `DocumentDefinitionPage.tsx:542-591`) — places a defined prompt; the host owns the rail claim. */
@Component({
  selector: 'cm-app-dde-prompts-insert-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './prompts-insert-panel.component.html',
  styleUrl: './prompts-insert-panel.component.scss',
})
export class PromptsInsertPanelComponent {
  readonly prompts = input<DocumentPrompt[]>([]);
  readonly readOnly = input<boolean>(false);

  readonly insert = output<DocumentPrompt>();
  readonly edit = output<void>();
  readonly closed = output<void>();

  readonly testIds = PromptsInsertPanelTestIds;
}
