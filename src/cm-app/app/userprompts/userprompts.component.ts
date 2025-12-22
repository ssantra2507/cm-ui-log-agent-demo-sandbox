import { Component, OnInit, OnDestroy, SecurityContext, Output, EventEmitter } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { DomSanitizer } from '@angular/platform-browser';
import { CMValidators } from 'src/cm-core/classes/validators';

/** component declarator for the prompt control. */
@Component({
  // tslint:disable-next-line: component-selector
  selector: 'cm-userprompts',
  templateUrl: './userprompts.component.html',
  styleUrls: ['./userprompts.component.scss'],
})

/** Export class definition for prompt */
export class UserpromptsComponent extends CleanUpComponent implements OnInit, OnDestroy {
  /** title for window */
  title: string;
  /** Error Message */
  errorMessage = '';
  /**Prompts */
  prompts;
  /** Form data object */
  userPromptForm!:FormGroup;
  @Output() save = new EventEmitter();

  /** Construct modal panel for prompt feature
   * @param userPromptsRef is the modal panel for prompt
   * @param fb is the formbuilder
   */
  constructor(
    public userPromptsRef: BsModalRef,
    private santizer: DomSanitizer,
    protected customValidators: CMValidators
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
  createForm(prompts):FormGroup{
    const group = {};
    prompts.forEach(field=>{
      group[field] = new FormControl('', [this.customValidators?.noInvalidCacheCharacters()]);
    });
    return new FormGroup(group);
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
}
