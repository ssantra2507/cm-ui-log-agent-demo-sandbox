import {
  AfterViewInit,
  Component,
  Input,
  OnChanges,
  OnInit,
  SimpleChanges,
  ViewChild,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CommentComponent } from 'src/cm-core/controls/comment/comment.component';
import { QualifyingCriteriaTabTestIds } from './qualifying-criteria-tab.testids';
@Component({
  standalone: false,
  selector: 'cm-app-qualifying-criteria-tab',
  templateUrl: './qualifying-criteria-tab.component.html',
  styleUrls: ['./qualifying-criteria-tab.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  encapsulation: ViewEncapsulation.None,
})
export class QualifyingCriteriaTabComponent implements OnInit, AfterViewInit, OnChanges {
  readonly testIds: Readonly<Record<string, string>> = QualifyingCriteriaTabTestIds;


  @Input() description: string;
  private maxlen: number = 32500;
  public charCounter: string = `0/${this.maxlen} characters`;
  @Input() theModel;
  @Input() theForm: FormGroup;
  @Input() placeHolder: string;
  /** Secure comment (Task 11.11, 3.8): `FOCUSCRITERIADEFN.QUALIFYINGCRITERIA` is configured secure. */
  @Input() secure = false;
  /** The user holds `ESCM` (may override a secure comment). */
  @Input() override = false;
  /** Whether this tab is the one currently showing. `form-definition.component.html` renders every
   * `sympl-tab`'s content regardless of selection (only CSS hides the inactive ones), so `ngAfterViewInit`
   * fires on page load even when this tab isn't the visible one — most of the time, since the shell
   * defaults `activeIndex` to `'Fields'`. Without this gate the initial focus grab below steals focus from
   * whatever the user is actually looking at. */
  @Input() active: boolean;
  @ViewChild('qualifyingComment') private qualifyingComment: CommentComponent;
  constructor(protected fb: FormBuilder, protected customValidators: CMValidators) {}

  /** Run spellcheck on init */
  ngOnInit(): void {
    this.checkSpelling();
  }

  /** Put the cursor in the comment box on load so the user can type straight away — but only when this
   * tab is actually the one on screen; see the `active` doc above. */
  ngAfterViewInit(): void {
    // Marking the spell checker as already initialized stops cm-comment's first-focus handler from
    // pulling focus into the RapidSpell overlay, which has no placeholder and would drop focus again.
    // This tab refreshes the spell checker itself, in ngOnInit and on every (changed).
    if (this.qualifyingComment) {
      this.qualifyingComment.spellCheckerInit = true;
    }
    if (this.active) {
      this.focusComment();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes?.theModel) {
      this.theForm?.get('qualifyingCriteria')?.patchValue(this.theModel);
      this.theForm?.markAsPristine();
      this.checkSpelling();
    }
    // Covers the tab switching to active *after* this component was created inactive — `ngAfterViewInit`
    // only catches the case where it's already active on creation. `!isFirstChange` skips the redundant
    // call `ngAfterViewInit` already made for that first-render case.
    if (changes?.active?.currentValue && !changes?.active?.isFirstChange()) {
      this.focusComment();
    }
  }

  private focusComment(): void {
    setTimeout(() => {
      this.qualifyingComment?.inp?.nativeElement?.focus();
    });
  }
  updateCharCount($event) {
    this.charCounter = $event;
  }
  /** check spelling */
  checkSpelling() {
    Utilities.refreshKeyotiControls();
  }
}
