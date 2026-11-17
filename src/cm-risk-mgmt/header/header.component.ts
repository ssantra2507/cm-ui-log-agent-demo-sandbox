import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  EventEmitter,
  Input,
  Output,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HelpService } from 'src/cm-help/service/help.service';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';

@Component({
  selector: 'cm-risk-mgmt-header',
  standalone: true,
  imports: [GenerateDocumentsComponent, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './header.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './header.component.scss',
})
export class RiskMgmtHeaderComponent {
  @ViewChild(GenerateDocumentsComponent) private generateDocumentsComponent!: GenerateDocumentsComponent;

  @Input() title: string = '';
  @Input() isInquiry: boolean = false;
  @Input() helpKey: string = '';
  @Input() attachmentCount: number = 0;
  @Input() documentLength: number = 0;
  @Input() moduleInfo: ModuleInfo | undefined;

  /** Show the Document List button (WC + Claims; absent on Employee Health) */
  @Input() showDocumentList: boolean = true;
  /** Show the Comments button (Claims + Employee Health; absent on Workers Comp) */
  @Input() showComments: boolean = false;
  /** Show the Delete button — parent computes the gate (OID !== 0 + permission) */
  @Input() showDeleteButton: boolean = false;
  /** Workers Comp only — Add/Edit/Review Claim button */
  @Input() showClaimButton: boolean = false;
  @Input() claimButtonIcon: string = '';
  @Input() claimButtonText: string = '';
  /** Claims Management only — Claims History button */
  @Input() showClaimsHistory: boolean = false;

  @Output() attachFilesClick = new EventEmitter<void>();
  @Output() validateFormEmitter = new EventEmitter<string>();
  @Output() documentListToastEmitter = new EventEmitter<void>();
  @Output() deleteEntryClick = new EventEmitter<void>();
  @Output() commentsSidebarClick = new EventEmitter<void>();
  @Output() claimButtonClick = new EventEmitter<void>();
  @Output() claimsHistoryClick = new EventEmitter<void>();

  constructor(private helpService: HelpService) {}

  loadHelpDocument(): void {
    this.helpService?.loadHelpDocument(this.helpKey);
  }

  loadSingleDocument(): void {
    this.generateDocumentsComponent?.loadSingleDocument();
  }

  loadGroupDocument(): void {
    this.generateDocumentsComponent?.loadGroupDocument();
  }
}
