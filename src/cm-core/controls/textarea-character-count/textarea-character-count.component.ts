import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  forwardRef,
  HostBinding,
  Input,
  NgZone,
  OnInit,
  Output,
  QueryList,
  ViewChildren,
  ViewEncapsulation,
} from '@angular/core';
import { UntypedFormArray, UntypedFormBuilder, NG_VALUE_ACCESSOR, Validators, AbstractControl } from '@angular/forms';
import { delay, filter } from 'rxjs/operators';
import { BaseFieldTypes } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { of } from 'rxjs';
import { UIControlComponent } from '../uicontrol.component';

/** component declaration for the dictionary common control */
@Component({
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'cm-app-textarea-character-count',
  templateUrl: './textarea-character-count.component.html',
  styleUrls: ['./textarea-character-count.component.scss'],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => TextareaCharacterCountComponent),
      multi: true,
    },
  ],
  encapsulation: ViewEncapsulation.None, // Set encapsulation mode here
})

/** TextComponent is a common component which allows for reuse of common styling in the CM application */
export class TextareaCharacterCountComponent extends UIControlComponent<string> implements OnInit, AfterViewInit {
  /** validated event emitter. */
  @Output() public validated: EventEmitter<boolean> = new EventEmitter();
  /** Override may change as viewonly changes */
  public originalOverride: boolean;

  /** Issue warning when maximum number of chaacters is exceeded */
  protected textOverflow = false;

  /** Spell Check ID */
  protected spellCheckID = new Date();
  private viewTextArea = false;

  /** Value Change tracks whether a user changed a value. */
  private valueChange = false;

  /** Initial Value */
  private initialValue: string;

  /** Flag that indicates whether this is the first time we parse the value of the complete string
   * (we don't want to add multiple "updated by" string in one session)
   */
  public firstTime: boolean;

  /** Array of original header texts */
  public headers: Array<string>;

  /** Array of original comment texts */
  public comments: Array<string>;

  /** Below 4 variables are used for Qualifying Criteria */
  /** spellCheckerInit - boolean to determine whether or not to run spellchecker */
  spellCheckerInit = false;
  private maxlen: number = 32500;
  private charachtersCount: number;
  private counter: string = `0/${this.maxlen} characters`;
  private retrunVal: boolean = false;
  private characterCount: number = 0;
  private constLen: number = this.maxlen;
  @Output() updateCharCount: EventEmitter<string> = new EventEmitter<string>();
  /** The form containing new and any pre-existing comments */
  public commentForm = this.fb.group({
    NewComment: ['', [this.customValidators.noInvalidCacheCharacters(), Validators.maxLength(32500)]],
  });

  /** fullheight allows for a custom care management class. */
  @HostBinding('attr.fullheight') private _fullHeight = false;

  /** fullheight allows for a custom care management class. */
  @Input()
  public set fullheight(value: boolean) {
    this._fullHeight = value;
  }

  /** fullheight getter
   * @return string - private variable for fullheight
   */
  public get fullheight(): boolean {
    return this._fullHeight;
  }

  /**  Override indicates whether the end-user may modify older comments  */
  @HostBinding('attr.override') private _override: boolean = null;

  /** Override indicates whether the end-user may modify older comments */
  @Input()
  public set override(value: boolean) {
    this._override = value;
    this.originalOverride = value;
    if (this.viewonly) {
      this._override = false;
    }
  }

  /** Override indicates whether the end-user may modify older comments
   * @return any - private variable for override field
   */
  public get override(): boolean {
    return this._override;
  }

  /**  ViewOnly indicates whether the end-user may enter any data  */
  @HostBinding('attr.viewonly') private _viewOnly: boolean = null;

  /** ViewOnly indicates whether the end-user may enter any data */
  @Input()
  public set viewonly(value: boolean) {
    this._viewOnly = value;
    if (this._viewOnly) {
      this._override = false;
    } else {
      if (this.originalOverride) {
        this._override = true;
      }
    }
  }

  /** ViewOnly indicates whether the end-user may enter any data
   * @return any - private variable for viewonly field
   */
  public get viewonly(): boolean {
    return this._viewOnly;
  }

  /**  Inquire is used for the special case where "No Comments Entered" should be displayed despite the field being disabled  */
  @HostBinding('attr.inquire') private _inquire: boolean = null;

  /** Inquire is used for the special case where "No Comments Entered" should be displayed despite the field being disabled */
  @Input()
  public set inquire(value: boolean) {
    this._inquire = value;
  }

  /** Inquire is used for the special case where "No Comments Entered" should be displayed despite the field being disabled
   * @return any - private variable for inquire field
   */
  public get inquire(): boolean {
    return this._inquire;
  }

  /** Secure indicates whether the comments are secure */
  @HostBinding('attr.secure') private _secure: boolean = null;

  /** Secure indicates whether the comments are secure */
  @Input()
  public set secure(value: boolean) {
    this._secure = value;
    this.createArray(this.value);
  }

  /** Secure indicates whether the comments are secure
   * @return any - private variable for secure field
   */
  public get secure(): boolean {
    return this._secure;
  }

  /** Comment Rows */
  @Input() public commentRows = 2;
  /** Comments CSS */
  @Input() public commentsCSS = null;

  @Input() public placeHolder = '';

  /** control on change event
   * @param event - any
   */
  public onChange(event) {
    this.value = event.srcElement.value;
  }

  /** value getter
   * @return - any - private variable for value of component
   */
  public get value() {
    return this._value;
  }

  /** value setter
   * @param - val - value for component
   */
  public set value(val: string) {
    if (this.initialValue === undefined || this.initialValue === null) {
      this.initialValue = val;
    }
    if (this._value !== val) {
      this._value = val;
      if (this._value !== this.initialValue || this.commentForm.dirty) {
        this.onChangeFn(val);
        this.changed.emit(val);
        if (!this.isFocused) {
          this.cdRef.detectChanges();
        }
      }
    }
    this.createArray(val);
    this.onTouchedFn();
  }

  //get reference of all the texarea
  @ViewChildren('textarea') commentTextAreas: QueryList<ElementRef>;
  clikedsaveForm: boolean = false;
  /**
   * constructor for the comment control. Calls superclass constructor
   * @param fb - FormBuilder
   * @param customValidators - The custom validators class
   * @param commonProperties is the instance of CommonPropertiesService
   * @param ngZone is the instance of ngZone
   */
  constructor(
    private fb: UntypedFormBuilder,
    private customValidators: CMValidators,
    private commonProperties: CommonPropertiesService,
    private ngZone: NgZone,
    public rulesService: RulesService,
    private cdRef: ChangeDetectorRef
  ) {
    super();
  }

  ngOnInit(): void {
    //Bug -381094 changes to identify the associated formcontrol with textarea and updated the value on spell correction
    //subscribe to commentTextArea subject which pass the textarea
    this.subSink.sink = this.commonProperties.commentTextArea
      .pipe(filter((tb) => this.commentTextAreas.some((el) => el.nativeElement.id === tb.id)))
      .subscribe((tb) => {
        this.updateModelOnSpellCorrection(tb);
      });
    this.rulesService.formsaveclickedStatus.subscribe((data) => (this.clikedsaveForm = data));
    this.viewTextArea = true;
  }

  @Input()
  public fieldDataType: BaseFieldTypes = BaseFieldTypes.Comments;

  /**
   * update the formcontrol value on spell correction
   * @param tb - textarea which get corrected by RapidSpell check
   */
  private updateModelOnSpellCorrection(tb: HTMLTextAreaElement) {
    // id for new comment textarea is in the format "newComment_{{ this.id }}_{{ spellCheckID }}"
    if (tb.id.startsWith('newComment_')) {
      this.commentForm.get('NewComment').setValue(tb.value);
    }
    // id for old comment textarea is in the format "Comment_{{ this.id }}_{{ seq }}_{{ spellCheckID }}"
    else if (tb.id.startsWith('Comment_')) {
      let idSubStr = tb.id.split('_');
      if (idSubStr.length > 2 && !isNaN(+idSubStr[2])) {
        let index = +idSubStr[2]; //getting the seq
        (this.commentForm.get('OldComment') as UntypedFormArray)?.at(index)?.get('CommentText')?.setValue(tb.value);
      }
    }
  }

  ngAfterViewInit(): void {
    super.ngAfterViewInit();
    // eslint-disable-next-line @typescript-eslint/dot-notation
    (window as unknown)['angularComponentReference'] = {
      component: this,
      zone: this.ngZone,
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      updateTBModel: (tb: HTMLTextAreaElement) => this.commonProperties.setCommentTextArea(tb),
    };
  }

  /** onFocus - event emitter for onFocus event
   * @param event - any - the event to emit.
   */
  public onFocus(event): void {
    this.onfocus.emit(event);
    this.isFocused = true;
  }

  /** onBlur - event emitter for onBlur event
   * @param event - any - the event to emit.
   */
  public onBlur(event): void {
    this.onblur.emit(event);
    this.isFocused = false;
  }

  /** createArray - Create local array of comments from input string
   * @param fullText - string - The full comment text to convert into an array
   */
  public createArray(fullText: string): void {
    /** while creating QM events from Risk, check to see if the comments are copied from Risk to QM and notified,
     * if yes, then directly set the comment field with the value**/
    if (fullText?.includes('QMCOMMENTS')) {
      const commentsText = fullText.split('|')?.[1]?.toString();
      this.commentForm.get('NewComment')?.setValue(commentsText);
      return;
    }

    if (this.firstTime === undefined) {
      this.commentForm.get('NewComment')?.setValue('');
    }
    let newComment = '';
    if (fullText) {
      const lines = fullText.split('\n');
      if (lines) {
        if (lines[0].charCodeAt(0) === 4) {
          lines[0] = lines[0].substr(1);
        }

        newComment = lines.join('\n');
      }
    }
    // this.commentForm.get('NewComment').setValue(newComment);
    // this.viewDataCharcount(newComment);
    newComment = newComment.trim();
    this.commentForm.get('NewComment').setValue(newComment);
    if (this.viewTextArea) {
      this.viewDataCharcount(newComment);
    }
  }

  protected updateValues(): void {
    if (this.commentForm.get('NewComment')) {
      this.value = this.commentForm.get('NewComment').value;
    }
  }

  public onKeyUp(): void {
    this.changed.emit();
    of({})
      .pipe(delay(10))
      .subscribe(() => {
        this.validated.emit(this.commentForm.valid);
      });
  }

  public onValueChange(): void {
    if (
      this.commentForm?.get('NewComment')?.value !== '' &&
      this.commentForm?.get('NewComment')?.value?.length >= this.maxlen
    ) {
      const newComment = this.commentForm?.get('NewComment')?.value?.substring(0, this.maxlen);
      this.commentForm?.get('NewComment')?.setValue(newComment);
    }
  }

  onCharupdates(event) {
    this.updateCharacterCount(event);
  }

  private updateCharacterCount(event) {
    this.viewTextArea = false;
    const textareaValue = event?.target?.value;
    this.characterCount = textareaValue?.length;
    if (Utilities.isIPadScreen(window.outerWidth)) {
      event.target.value = textareaValue.replace(/\n+/g, '\n');
      this.characterCount = event?.target?.value?.length;
      const lineCount = textareaValue?.match(/\n/g)?.length || 0;
      this.maxlen = this.constLen + lineCount;
      this.characterCount += (textareaValue.match(/\n/g) || []).length;
      this.counter = `${this.characterCount - lineCount}/${this.constLen} characters`;
    } else {
      this.counter = `${this.characterCount}/${this.maxlen} characters`;
    }
    this.updateCharCount.emit(this.counter);
  }

  // private viewDataCharcount(textAreaValue) {
  //   textAreaValue = textAreaValue.trim();
  //   let regex = /^\s*$(?:\r\n?|\n)/gm;
  //   let removeEmptyLines = textAreaValue.replace(regex, '');
  //   const lineCount = removeEmptyLines?.match(/\n/g)?.length || 0;
  //   this.characterCount = removeEmptyLines?.length;
  //   this.counter = `${this.characterCount - lineCount}/${this.maxlen} characters`;
  //   this.updateCharCount.emit(this.counter);
  // }

  private viewDataCharcount(textAreaValue) {
    console.log('Charcount before trim-Vcount', textAreaValue.length);
    let regex = /^\s*$(?:\r\n?|\n)/gm;
    let removeEmptyLines = textAreaValue?.replace(regex, '');
    this.characterCount = removeEmptyLines?.length;
    this.counter = `${this.characterCount}/${this.maxlen} characters`;
    this.commentForm.get('NewComment').setValue(removeEmptyLines);
    console.log('Charcount after trim-Vcount', this.characterCount);
    console.log('ViewCounter', this.counter);
    this.updateCharCount.emit(this.counter);
  }
  public validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel);
  }
}
