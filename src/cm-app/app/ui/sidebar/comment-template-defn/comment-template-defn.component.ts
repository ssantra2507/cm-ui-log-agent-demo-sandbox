import { CommonModule } from '@angular/common';
import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  inject,
} from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { DictTerm } from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import {
  CommentTemplatePromptRow,
  CommentTemplateSidebarDetails,
  SidebarCommentsService,
} from 'src/cm-services/app/sidebar-comments.service';
import { SubSink } from 'subsink';

/**
 * Field limits for the Comments Template drawer. Declared here and applied to the form controls rather
 * than left to the `maxlength`/`min`/`max` attributes in the template, which Angular silently turns into
 * validators — a rule that decides whether Save works belongs where it can be read and tested.
 * A prompt that skips no lines is stored as 0, so 0 is the floor.
 */
export const COMMENT_TEMPLATE_LIMITS = {
  nameMaxLength: 100,
  codeMaxLength: 50,
  promptTextMaxLength: 255,
  promptLinesMin: 0,
  promptLinesMax: 999,
};

/**
 * The Comments Template Definition drawer — the form the sidebar shows when a template is opened for
 * editing from the Comments Template Definition screen.
 *
 * It owns the whole of the template being edited: the form and its limits, the applicable-areas list,
 * the code request for a newly named template and the save handed back through SidebarCommentsService.
 * The sidebar owns only the chrome around it — whether the drawer is on screen at all, and whether it is
 * popped out over the page — because both are properties of the sidebar rather than of this form. Hence
 * `popOut` in and `popOutRequested` / `closed` out, rather than this component reaching for either.
 */
@Component({
  selector: 'cm-app-comment-template-defn',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './comment-template-defn.component.html',
  styleUrl: './comment-template-defn.component.scss',
})
export class CommentTemplateDefnComponent implements OnInit, OnDestroy {
  /** The drawer is popped out over the page rather than sitting in the sidebar column. */
  @Input() popOut: boolean = false;

  /** Pop out and close are the sidebar's to carry out — it holds the page-level classes and the status. */
  @Output() popOutRequested = new EventEmitter<void>();
  @Output() closed = new EventEmitter<void>();

  public commentTemplateDetails: CommentTemplateSidebarDetails | null = null;
  public commentTemplateForm: FormGroup;

  /** Applicable areas chosen in the drawer. Kept outside the form — it is a list, not an input. */
  public commentTemplateFunctions: DictTerm[] = [];

  /** Exposed so the drawer's inputs cap typing at the same limits the form validates against. */
  public readonly commentTemplateLimits = COMMENT_TEMPLATE_LIMITS;

  /** A code has already been asked for on the open template — one request per drawer open. */
  private commentTemplateCodeRequested = false;

  /** Handle for the applicable-areas lookup. */
  private bsModalRef: BsModalRef;

  private readonly subSink = new SubSink();
  private readonly fb = inject(FormBuilder);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly modalService = inject(BsModalService);
  private readonly toastService = inject(ToastrService);
  private readonly sidebarCommentStatus = inject(SidebarCommentsService);

  ngOnInit(): void {
    this.commentTemplateForm = this.buildCommentTemplateForm();

    // The details are published through a replaying subject and always ahead of the open status, so a
    // drawer created for a template reads that template here as it starts up. A null is the screen
    // clearing up behind itself on close and must not blank out a form that is still on screen.
    this.subSink.sink = this.sidebarCommentStatus
      .getCommentTemplateDetails()
      .subscribe((details: CommentTemplateSidebarDetails | null) => {
        if (!details) {
          return;
        }
        this.commentTemplateDetails = details;
        this.commentTemplateFunctions = [...details.functions];
        this.commentTemplateForm = this.buildCommentTemplateForm(details);
        // A fresh template is a fresh chance to be assigned a code, whatever happened on the last one.
        this.commentTemplateCodeRequested = false;
      });

    // Code assigned for a newly named template. Applied only while the field is still blank, so a code
    // typed in between the request and the response is never overwritten by the one it raced. A blank
    // is the screen reporting it could not get one, which re-arms the request for the next blur.
    this.subSink.sink = this.sidebarCommentStatus.commentTemplateCodeAssigned$.subscribe((code: string) => {
      if (!code) {
        this.commentTemplateCodeRequested = false;
        return;
      }
      const control = this.commentTemplateForm?.get('Code');
      if (!control || ((control.value as string) ?? '').trim()) {
        return;
      }
      control.setValue(code);
      this.cdr.detectChanges();
    });
  }

  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }

  /**
   * Asks for a code as soon as a new template has been named, so the field is filled in on screen
   * rather than silently populated by the save. Only for inserts, and only while Code is blank —
   * an existing template already holds one, and a typed code is the user's to keep.
   *
   * Once per drawer open, tracked rather than inferred from the Code field being empty: the field is
   * still empty while the request is in flight, and every later blur of the name would otherwise fire
   * another call at an API that increments a count each time it is asked.
   */
  onCommentTemplateNameBlur(): void {
    if (!this.commentTemplateIsNew || this.commentTemplateCodeRequested) {
      return;
    }
    const name = ((this.commentTemplateForm?.get('Name').value as string) ?? '').trim();
    const code = ((this.commentTemplateForm?.get('Code').value as string) ?? '').trim();
    if (!name || code) {
      return;
    }
    this.commentTemplateCodeRequested = true;
    this.sidebarCommentStatus.requestCommentTemplateCode();
  }

  private buildCommentTemplateForm(details?: CommentTemplateSidebarDetails | null): FormGroup {
    return this.fb.group({
      Name: [details?.name ?? '', [Validators.required, Validators.maxLength(COMMENT_TEMPLATE_LIMITS.nameMaxLength)]],
      Code: [details?.code ?? '', Validators.maxLength(COMMENT_TEMPLATE_LIMITS.codeMaxLength)],
      Prompts: this.fb.array((details?.prompts ?? []).map((prompt) => this.buildCommentTemplatePrompt(prompt))),
    });
  }

  /** One content card. Used for both stored prompts and the ones "+ Add" appends. */
  private buildCommentTemplatePrompt(prompt?: CommentTemplatePromptRow): FormGroup {
    return this.fb.group({
      Comments: [prompt?.Comments ?? '', Validators.maxLength(COMMENT_TEMPLATE_LIMITS.promptTextMaxLength)],
      Lines: [
        prompt?.Lines ?? '',
        [
          Validators.min(COMMENT_TEMPLATE_LIMITS.promptLinesMin),
          Validators.max(COMMENT_TEMPLATE_LIMITS.promptLinesMax),
        ],
      ],
    });
  }

  /** Heading and save-button label both key off whether the drawer was opened for a new template. */
  get commentTemplateIsNew(): boolean {
    return this.commentTemplateDetails?.mode === 'new';
  }

  get commentTemplatePromptsArray(): FormArray {
    return this.commentTemplateForm?.get('Prompts') as FormArray;
  }

  getCommentTemplatePromptControls(): AbstractControl[] {
    return this.commentTemplatePromptsArray?.controls ?? [];
  }

  addCommentTemplatePrompt(): void {
    this.commentTemplatePromptsArray.push(this.buildCommentTemplatePrompt());
  }

  removeCommentTemplatePrompt(index: number): void {
    this.commentTemplatePromptsArray.removeAt(index);
  }

  removeCommentTemplateFunction(oid: number): void {
    this.commentTemplateFunctions = this.commentTemplateFunctions.filter((fn) => fn.OID !== oid);
  }

  /** Opens the multi-select areas lookup and appends whatever comes back that is not already chosen. */
  openCommentTemplateAreasLookup(): void {
    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: DictionaryEnum.CommentsTmplLocations,
        lookuptitle: null,
        fieldLabelText: 'Applicable areas',
        filter: 'CareManagement',
        selectionMode: 'multiple',
        searchSelectors: ['Code', 'Description'],
        ignoreList: this.commentTemplateFunctions.map((fn) => fn.OID).filter((oid): oid is number => oid != null),
      },
      'dictionary-lookup-modal',
      false
    );
    this.bsModalRef = this.modalService.show(DictLookupComponent, modalOptions);

    const sub = this.modalService.onHide.subscribe(() => {
      sub.unsubscribe();
      const selected: DictTerm[] = (this.bsModalRef as BsModalRef<DictLookupComponent>).content?.selectedData ?? [];
      if (!selected.length) {
        return;
      }
      const known = new Set(this.commentTemplateFunctions.map((fn) => fn.OID));
      this.commentTemplateFunctions = [
        ...this.commentTemplateFunctions,
        ...selected.filter((fn) => fn?.OID != null && !known.has(fn.OID)),
      ];
      this.cdr.detectChanges();
    });
  }

  /** Hands the edited template to the Comments Template Definition screen, which owns persistence. */
  saveCommentTemplate(): void {
    if (this.commentTemplateForm.invalid) {
      this.commentTemplateForm.markAllAsTouched();
      // The footer is pinned while the fields scroll, so the offending control is usually off screen.
      // Without saying something here the Save button just looks dead.
      this.toastService.error(this.commentTemplateInvalidMessage());
      this.cdr.detectChanges();
      return;
    }
    this.sidebarCommentStatus.requestCommentTemplateSave({
      name: (this.commentTemplateForm.get('Name').value as string) ?? '',
      code: (this.commentTemplateForm.get('Code').value as string) ?? '',
      functions: [...this.commentTemplateFunctions],
      prompts: this.getCommentTemplatePromptControls().map((control) => ({
        Comments: (control.get('Comments').value as string) ?? '',
        Lines: (control.get('Lines').value as string)?.toString() ?? '',
      })),
    });
  }

  /**
   * Names the first control blocking the save. Any of the fields can hold the form invalid, and the
   * content cards scroll out of sight behind the pinned footer, so blaming the template name outright
   * sent people looking at a field that was already filled in.
   */
  private commentTemplateInvalidMessage(): string {
    const limits = COMMENT_TEMPLATE_LIMITS;
    if (this.commentTemplateForm.get('Name').invalid) {
      return this.commentTemplateForm.get('Name').hasError('required')
        ? 'Enter a template name before saving.'
        : `The template name is limited to ${limits.nameMaxLength} characters.`;
    }
    if (this.commentTemplateForm.get('Code').invalid) {
      return `The code is limited to ${limits.codeMaxLength} characters.`;
    }
    const prompts = this.getCommentTemplatePromptControls();
    const index = prompts.findIndex((control) => control.invalid);
    if (index >= 0) {
      const detail = prompts[index].get('Lines').invalid
        ? `empty lines must be a whole number from ${limits.promptLinesMin} to ${limits.promptLinesMax}.`
        : `the comment text is limited to ${limits.promptTextMaxLength} characters.`;
      return `Content ${index + 1}: ${detail}`;
    }
    return 'Review the highlighted fields before saving.';
  }

  /** Pop out and close both belong to the sidebar; this only reports that they were asked for. */
  popOutPanel(): void {
    this.popOutRequested.emit();
  }

  closePanel(): void {
    this.closed.emit();
  }
}
