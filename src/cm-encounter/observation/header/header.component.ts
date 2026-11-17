import { CUSTOM_ELEMENTS_SCHEMA, Component, EventEmitter, Input, Output, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsModalService } from 'ngx-bootstrap/modal';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { HelpService } from 'src/cm-help/service/help.service';
import { OutSideClickDirective } from 'src/cm-core/directives/hide-on-click-outside.directive';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { HeaderTestIds } from './header.testids';
@Component({
  selector: 'cm-app-header',
  standalone: true,
  imports: [CmCoreModule, OutSideClickDirective, GenerateDocumentsComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './header.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  readonly testIds: Readonly<Record<string, string>> = HeaderTestIds;


  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;
  @Input() moduleInfo: ModuleInfo;
  @Input() documentLength: number;
  @Output() documentListToastEmitter = new EventEmitter<string>();
  @Output() validateFormEvent = new EventEmitter<string>();
  protected showReview = false;
  /** Inquiry mode (always false) */
  isInquiryMode = false;
  /** Observation Form */
  theForm: UntypedFormGroup = this.getDefaultForm();

  @Input() isInquiry: boolean;
  @Input() disableFields: boolean;

  @Output() toggleSidebarEvent = new EventEmitter();

  constructor(
    protected modalService: BsModalService,
    protected fb: UntypedFormBuilder,
    protected helpService: HelpService
  ) {}

  /** getDefaultForm - Returns the default form, so it can be moved out of the variable declarations above
   * @return Returns the default form
   */
  private getDefaultForm() {
    return this.fb.group({
      Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
    });
  }

  /**
   * Loads Help Documentation
   */
  public loadHelpDocument(): void {
    this.helpService?.loadHelpDocument('Encounter_Encounter');
  }

  public emitSidebarChange() {
    this.toggleSidebarEvent.emit();
  }

  validateForm(event: string): void {
    this.validateFormEvent.emit(event);
  }

  documentListToast() {
    this.documentListToastEmitter.emit();
  }
}
