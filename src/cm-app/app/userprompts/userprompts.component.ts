import { Component, OnInit, OnDestroy, SecurityContext, Output, EventEmitter, ChangeDetectionStrategy } from '@angular/core';
import { FormControl, FormGroup, ValidationErrors, ValidatorFn } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { DomSanitizer } from '@angular/platform-browser';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { MidasFunctions } from 'projects/cm-midas-api';
export const USER_PROMPT_VALUE_MAX_LENGTH = 80;
/** component declarator for the prompt control. */
@Component({
  standalone: false,
  // tslint:disable-next-line: component-selector
  selector: 'cm-userprompts',
  templateUrl: './userprompts.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./userprompts.component.scss'],
})

/** Export class definition for prompt */
export class UserpromptsComponent extends CleanUpComponent implements OnInit, OnDestroy {
  /** title for window */
  title: string;
  /**function code */
  functionCode: string;
  /** Error Message */
  errorMessage = '';
  /**Prompts */
  prompts;
  /** Answers to prefill, keyed by prompt (document definition editor's Back path). */
  answers: Record<string, string> = {};

   readonly maxLength = USER_PROMPT_VALUE_MAX_LENGTH;
  /** Form data object */

  userPromptForm!: FormGroup;
  @Output() save = new EventEmitter();

  /** Construct modal panel for prompt feature
   * @param userPromptsRef is the modal panel for prompt
   * @param fb is the formbuilder
   */
  constructor(
    public userPromptsRef: BsModalRef,
    private santizer: DomSanitizer,
    protected customValidators: CMValidators,
    protected helpService: HelpService,
  ) {
    super();
  }

  /** Initialize prompt panel */
  ngOnInit() {
    this.userPromptForm = this.createForm(this.prompts);
  }
  /**
   * @param prompts dynamic fields coming as prompts
   * @returns FormGroup
   */
  createForm(prompts): FormGroup {
    const group = {};
    prompts.forEach(field => {
      group[field] = new FormControl(this.answers?.[field] ?? '', [this.customValidators?.noInvalidCacheCharacters()]);
    });
    return new FormGroup(group, { validators: this.atLeastOnePromptFilled(prompts) });
  }

  /** Legacy `UserPrompts.vb:133-137`: at least one prompt must be filled before the user can proceed. */
  private atLeastOnePromptFilled(prompts: string[]): ValidatorFn {
    return (group): ValidationErrors | null => {
      const hasValue = prompts.some(field => !!(group.get(field)?.value ?? '').toString().trim());
      return hasValue ? null : { atLeastOnePromptRequired: true };
    };
  }
  /** Destroy method clears anything that needs to go away when the page closes */
  ngOnDestroy() {
    super.ngOnDestroy();
  }

  /** Save prompt
   * @return handle to authentication service
   */
  public sendPrompts(): void {
    this.save.emit(this.userPromptForm.value);
    this.userPromptsRef.hide();
  }

  /** Close prompt panel */
  public close(): void {
    this.userPromptsRef.hide();
  }

  /** Sanitizes the input to reove ant html */
  public sanitizeHTML(data) {
    return this.santizer.sanitize(SecurityContext?.HTML, data);
  }

  /**
  * Loads Help Documentation
  * pass the paramters based on the function code
  */
  public loadHelpDocument(): void {
    if (this.functionCode === MidasFunctions.RE) {
      // Risk Management
      this.helpService.getFieldHelp('Risk Event Entry', 'UserPrompts', 'CareMgmt');
    } else if (this.functionCode === MidasFunctions.EE) {
      this.helpService.getFieldHelp(null, null, null);
    } else {
      // fallback: call with empty strings
      this.helpService.getFieldHelp('', '', 'CareMgmt');
    }
  }
}
