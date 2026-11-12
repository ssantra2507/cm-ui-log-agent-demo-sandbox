import { CommonModule } from '@angular/common';
import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  inject,
  ChangeDetectionStrategy
} from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Subscription, debounceTime, distinctUntilChanged } from 'rxjs';
import { Dictionary, DictTerm } from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { CMValidators } from 'src/cm-core/classes/validators';
import {
  CommentTemplatePromptRow,
  CommentTemplateSaveRequest,
  CommentTemplateSidebarDetails,
  SidebarCommentsService,
} from 'src/cm-services/app/sidebar-comments.service';
import { DictionaryService } from 'src/cm-services/public-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SubSink } from 'subsink';

/**
 * Field limits for the Comments Template drawer. Declared here and applied to the form controls rather
 * than left to the `maxlength`/`min`/`max` attributes in the template, which Angular silently turns into
 * validators — a rule that decides whether Save works belongs where it can be read and tested.
 * A prompt that skips no lines is stored as 0, so 0 is the floor.
 */
export const COMMENT_TEMPLATE_LIMITS = {
  nameMaxLength: 50,
  codeMaxLength: 15,
  promptTextMaxLength: 500,
  promptLinesMin: 0,
  promptLinesMax: 99,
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
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [CMValidators],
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

  /** Whether "All Services" checkbox is checked (QM templates only) */
  public allServicesChecked: boolean = false;

  /** Whether to show the Services/Areas validation error */
  public showServicesError: boolean = false;

  /** Whether to show the Content validation error */
  public showContentError: boolean = false;

  /** AB#1789377: A Save was attempted against the current data and failed validation. Round-tripped
   * through the service so the messages survive a pill switch that tears down and rebuilds this drawer. */
  private hasFailedValidation = false;

  /** Exposed so the drawer's inputs cap typing at the same limits the form validates against. */
  public readonly commentTemplateLimits = COMMENT_TEMPLATE_LIMITS;

  /** A code has already been asked for on the open template — one request per drawer open. */
  private commentTemplateCodeRequested = false;

  /** Handle for the applicable-areas lookup. */
  private bsModalRef: BsModalRef;

  /**
   * The last state this drawer published, held to recognise it coming straight back. The service replays
   * what it is given to every subscriber including us, and rebuilding the form on that echo would replace
   * every control mid-edit: the focused input loses focus and `touched` resets, taking the inline
   * validation message with it. Matched by reference rather than by a flag, so a publish that is never
   * echoed cannot leave the next genuine template being ignored.
   */
  private lastPublishedState: CommentTemplateSidebarDetails | null = null;

  /** Kept apart from `subSink` so a rebuilt form can drop the subscription belonging to the old one. */
  private formChangesSub?: Subscription;

  private readonly subSink = new SubSink();
  private readonly fb = inject(FormBuilder);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly modalService = inject(BsModalService);
  private readonly sidebarCommentStatus = inject(SidebarCommentsService);
  private readonly customValidators = inject(CMValidators);
  private readonly dictionaryService = inject(DictionaryService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef);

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
        // Our own state on its way back: nothing here that the form does not already hold, and rebuilding
        // it would throw away what is being typed into it — see `lastPublishedState`.
        if (details === this.lastPublishedState) {
          return;
        }
        this.commentTemplateFunctions = [...details.functions];
        this.allServicesChecked = details.allServices ?? false;
        this.commentTemplateForm = this.buildCommentTemplateForm(details);
        // Reset validation error flags when opening/switching templates
        this.showServicesError = false;
        this.showContentError = false;
        // AB#1789377: A pill switch tears down and rebuilds this component, which would otherwise
        // silently drop a Save that already failed validation — the rebuilt form is pristine, so the
        // inline messages never re-fire even though the data is still invalid. Re-run the same check
        // Save does and re-touch the form, so the messages come back exactly as the user left them.
        this.hasFailedValidation = details.showValidationErrors ?? false;
        if (this.hasFailedValidation) {
          this.evaluateCommentTemplateValidation();
          this.commentTemplateForm.markAllAsTouched();
        }
        // A fresh template is a fresh chance to be assigned a code, whatever happened on the last one.
        this.commentTemplateCodeRequested = false;

        // AB#1749793 (pill-switching fix): Subscribe to form changes AFTER building the form
        // This ensures changes are published back to service as user types
        this.subscribeToFormChanges();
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
    // AB#1749793: Final publish on destroy as a safety net
    // (Primary sync happens via subscribeToFormChanges, but this ensures cleanup)
    this.publishCurrentStateToService();
    this.formChangesSub?.unsubscribe();
    this.subSink.unsubscribe();
  }

  /**
   * AB#1749793 (pill-switching fix): Subscribe to form value changes and publish back to service.
   * This ensures changes are captured in real-time as user types, not just on destroy.
   * The parent component's subscription will receive these updates and save to session storage.
   */
  private subscribeToFormChanges(): void {
    if (!this.commentTemplateForm) {
      return;
    }

    // One subscription per form. The previous one belongs to controls that are no longer on screen, and
    // left in place it would publish stale values alongside the live form's.
    this.formChangesSub?.unsubscribe();

    // Listen to all form changes (name, code, prompts)
    this.formChangesSub = this.commentTemplateForm.valueChanges
      .pipe(
        debounceTime(300), // Wait 300ms after user stops typing
        distinctUntilChanged()
      )
      .subscribe(() => {
        this.publishCurrentStateToService();
      });
  }

  /**
   * AB#1749793: Extract current form state and publish to service.
   * Called on form changes and on destroy.
   */
  private publishCurrentStateToService(): void {
    if (!this.commentTemplateDetails || !this.commentTemplateForm) {
      return;
    }

    const currentState: CommentTemplateSidebarDetails = {
      mode: this.commentTemplateDetails.mode,
      name: (this.commentTemplateForm.get('Name')?.value as string) ?? '',
      code: (this.commentTemplateForm.get('Code')?.value as string) ?? '',
      functions: [...this.commentTemplateFunctions],
      prompts: this.getCommentTemplatePromptControls().map((control) => ({
        Comments: (control.get('Comments')?.value as string) ?? '',
        Lines: (control.get('Lines')?.value as string)?.toString() ?? '',
      })),
      // Preserve the multi-select configuration flags from the initial state
      showMultiSelect: this.commentTemplateDetails.showMultiSelect,
      multiSelectLabel: this.commentTemplateDetails.multiSelectLabel,
      allServices: this.allServicesChecked,
      // AB#1789377: carried through so a pill-switch restore knows to re-show the inline messages.
      showValidationErrors: this.hasFailedValidation,
    };
    this.lastPublishedState = currentState;
    this.sidebarCommentStatus.setCommentTemplateDetails(currentState);
  }

  /**
   * Checks the three save-blocking rules (name, applicable areas/services, content) and sets the
   * matching error flags. Shared by `saveCommentTemplate()` and the pill-restore path (AB#1789377) so
   * the same rules produce the same messages whether the user just clicked Save or is seeing them
   * again after navigating back.
   */
  private evaluateCommentTemplateValidation(): { hasErrors: boolean; firstErrorMessage: string } {
    this.showServicesError = false;
    this.showContentError = false;

    let hasErrors = false;
    let firstErrorMessage = '';

    // 1. Check Template Name (form validation)
    const nameControl = this.commentTemplateForm.get('Name');
    if (nameControl?.invalid) {
      hasErrors = true;
      firstErrorMessage = 'Template name is required.';
    }

    // 2. Check Services/Areas validation (only if multi-select is enabled)
    const requiresMultiSelect = this.commentTemplateDetails?.showMultiSelect === true;
    const hasAllServices = this.allServicesChecked === true;
    const hasSpecificSelections = this.commentTemplateFunctions && this.commentTemplateFunctions.length > 0;

    if (requiresMultiSelect && !hasAllServices && !hasSpecificSelections) {
      this.showServicesError = true;
      hasErrors = true;
      // Only set as first error message if no earlier error
      if (!firstErrorMessage) {
        const label = this.commentTemplateDetails?.multiSelectLabel || 'applicable area';
        firstErrorMessage = `You must either select "All Services" or choose at least one ${label.toLowerCase()} before data can be saved.`;
      }
    }

    // 3. Check that at least one Content field has non-empty text
    const prompts = this.getCommentTemplatePromptControls();
    const hasContent = prompts.some((prompt) => {
      const comments = ((prompt.get('Comments')?.value as string) ?? '').trim();
      return comments.length > 0;
    });

    if (!hasContent) {
      this.showContentError = true;
      hasErrors = true;
      // Only set as first error message if no earlier error
      if (!firstErrorMessage) {
        firstErrorMessage = 'At least one Content text field is required.';
      }
    }

    // 4. Check remaining form fields (Code validation, etc.)
    if (!firstErrorMessage && this.commentTemplateForm.invalid) {
      hasErrors = true;
      firstErrorMessage = 'Correct the fields marked in red, then save again.';
    }

    return { hasErrors, firstErrorMessage };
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
    const form = this.fb.group({
      Name: [
        details?.name ?? '',
        [
          Validators.required,
          Validators.maxLength(COMMENT_TEMPLATE_LIMITS.nameMaxLength),
          this.customValidators.noInvalidCacheCharacters(),
        ],
      ],
      Code: [
        details?.code ?? '',
        [
          Validators.maxLength(COMMENT_TEMPLATE_LIMITS.codeMaxLength),
          this.customValidators.noInvalidCacheCharacters(),
        ],
      ],
      Prompts: this.fb.array((details?.prompts ?? []).map((prompt) => this.buildCommentTemplatePrompt(prompt))),
    });

    // AB#1749709: Disable all form controls when in read-only mode (locked by another user)
    if (details?.mode === 'readonly') {
      form.disable();
    }

    return form;
  }

  /** One content card. Used for both stored prompts and the ones "+ Add" appends. */
  private buildCommentTemplatePrompt(prompt?: CommentTemplatePromptRow): FormGroup {
    return this.fb.group({
      Comments: [
        prompt?.Comments ?? '',
        [
          Validators.maxLength(COMMENT_TEMPLATE_LIMITS.promptTextMaxLength),
          this.customValidators.noInvalidCacheCharacters(),
        ],
      ],
      Lines: [
        prompt?.Lines ?? '',
        [
          Validators.min(COMMENT_TEMPLATE_LIMITS.promptLinesMin),
          Validators.max(COMMENT_TEMPLATE_LIMITS.promptLinesMax),
        ],
      ],
    });
  }

  /**
   * Whether a field's inline message is due. `dirty` as well as `touched`: a plain input or textarea only
   * turns touched on blur, so gating on touched alone held the message back until the user left the field —
   * the invalid character had already been typed and nothing said so. `cm-text` does not show this because
   * its own value setter marks the control touched on every keystroke.
   */
  showCommentTemplateError(control: AbstractControl | null): boolean {
    return !!control && (control.touched || control.dirty);
  }

  /** Heading and save-button label both key off whether the drawer was opened for a new template. */
  get commentTemplateIsNew(): boolean {
    return this.commentTemplateDetails?.mode === 'new';
  }

  /** AB#1749709: Check if template is opened in read-only mode (locked by another user) */
  get commentTemplateIsReadOnly(): boolean {
    return this.commentTemplateDetails?.mode === 'readonly';
  }

  get commentTemplatePromptsArray(): FormArray {
    return this.commentTemplateForm?.get('Prompts') as FormArray;
  }

  getCommentTemplatePromptControls(): AbstractControl[] {
    return this.commentTemplatePromptsArray?.controls ?? [];
  }

  addCommentTemplatePrompt(): void {
    this.commentTemplatePromptsArray.push(this.buildCommentTemplatePrompt());
    // Reset content error when user adds a prompt
    this.showContentError = false;
  }

  removeCommentTemplatePrompt(index: number): void {
    this.commentTemplatePromptsArray.removeAt(index);
  }

  removeCommentTemplateFunction(oid: number): void {
    this.commentTemplateFunctions = this.commentTemplateFunctions.filter((fn) => fn.OID !== oid);
    // AB#1749793: Publish updated state after removing a function
    this.publishCurrentStateToService();
  }

  /** Toggle the "All Services" checkbox state */
  toggleAllServices(): void {
    this.allServicesChecked = !this.allServicesChecked;
    // When "All Services" is checked, clear the selected services
    if (this.allServicesChecked) {
      this.commentTemplateFunctions = [];
    }
    // Reset services error when user toggles "All Services"
    this.showServicesError = false;
    this.publishCurrentStateToService();
    this.cdr.detectChanges();
  }

  /** Opens the multi-select areas lookup and appends whatever comes back that is not already chosen. */
  openCommentTemplateAreasLookup(): void {
    // Derive dictionary from label
    const label = this.commentTemplateDetails?.multiSelectLabel || 'Areas where available';
    const dictionary = label === 'Services' ? DictionaryEnum.Services : DictionaryEnum.CommentsTmplLocations;

    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary,
        lookuptitle: null,
        fieldLabelText: label,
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
      // Reset services error when user adds functions
      this.showServicesError = false;
      // AB#1749793: Publish updated state after adding functions
      this.publishCurrentStateToService();
      this.cdr.detectChanges();
    });
  }

  /**
   * Hands the edited template to the Comments Template Definition screen, which owns persistence.
   * A blank Code is filled in here rather than left for the save to fail on or silently drop — the
   * blur-triggered request (`onCommentTemplateNameBlur`) only fires once and never re-arms once the
   * field is cleared, so Save is the one point guaranteed to run before every save.
   */
  saveCommentTemplate(): void {
    // Mark all form controls as touched so validation errors will display
    this.commentTemplateForm.markAllAsTouched();

    const { hasErrors, firstErrorMessage } = this.evaluateCommentTemplateValidation();

    // If ANY validation failed, show the first error in toast and stop
    if (hasErrors) {
      // AB#1789377: Remember that this attempt failed, so a pill switch that tears down and rebuilds
      // this drawer can re-show the same messages instead of silently dropping them.
      this.hasFailedValidation = true;
      this.publishCurrentStateToService();
      this.cdr.detectChanges();
      this.revealFirstInvalidCommentTemplateField();
      this.toastService.ErrorToast('Unable to save the template', firstErrorMessage);
      return;
    }
    this.hasFailedValidation = false;
    const codeControl = this.commentTemplateForm.get('Code');
    const code = ((codeControl.value as string) ?? '').trim();
    if (code) {
      this.dispatchCommentTemplateSave(code);
      return;
    }
    this.subSink.sink = this.dictionaryService.getAutoAssignCode(Dictionary.HCMCommentsTemplates531).subscribe({
      next: (assigned) => {
        codeControl.setValue(assigned);
        this.cdr.detectChanges();
        this.dispatchCommentTemplateSave(assigned ?? '');
      },
      // No code could be assigned — save anyway with a blank Code rather than block the user; the
      // Comments Template Definition screen's own save path makes one more attempt to resolve it.
      error: () => this.dispatchCommentTemplateSave(''),
    });
  }

  /**
   * Brings the first field that failed validation into view and puts the caret in it. Queried off the
   * DOM rather than walked over the controls: the answer wanted is which field is highest on screen, and
   * document order is that answer. cm-text is matched on its host — the form control is bound there, so
   * that is where Angular puts `ng-invalid`, not on the input inside it.
   */
  private revealFirstInvalidCommentTemplateField(): void {
    const offender = this.hostElement.nativeElement.querySelector<HTMLElement>(
      'input.ng-invalid, textarea.ng-invalid, cm-text.ng-invalid'
    );
    if (!offender) {
      return;
    }
    offender.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const focusTarget = offender.matches('input, textarea')
      ? offender
      : offender.querySelector<HTMLElement>('input, textarea');
    focusTarget?.focus();
  }

  private dispatchCommentTemplateSave(code: string): void {
    const request: CommentTemplateSaveRequest = {
      name: (this.commentTemplateForm.get('Name').value as string) ?? '',
      code,
      functions: [...this.commentTemplateFunctions],
      prompts: this.getCommentTemplatePromptControls().map((control) => ({
        Comments: (control.get('Comments').value as string) ?? '',
        Lines: (control.get('Lines').value as string)?.toString() ?? '',
      })),
      allServices: this.allServicesChecked,
    };
    this.sidebarCommentStatus.requestCommentTemplateSave(request);
  }

  /** Pop out and close both belong to the sidebar; this only reports that they were asked for. */
  popOutPanel(): void {
    this.popOutRequested.emit();
  }

  closePanel(): void {
    // Request close via service so main component can check for unsaved changes
    this.sidebarCommentStatus.requestCommentTemplateClose();
  }
}
