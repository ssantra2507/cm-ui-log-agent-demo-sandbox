// import { Component, EventEmitter, Input, Output } from '@angular/core';
// import { ControlContainer, FormGroup } from '@angular/forms';
// import { Utilities } from 'src/cm-core/classes/utilities';
// import { RulesService } from 'src/cm-services/core/rules.service';

// @Component({
//   selector: 'cm-app-textarea-character-count',
//   templateUrl: './textarea-character-count.component.html',
//   styleUrls: ['./textarea-character-count.component.scss'],
// })
// export class TextareaCharacterCountComponent {
//   private characterCount: number = 0;
//   public maxlen: number = 32500;
//   private constLen: number = this.maxlen;
//   private counter: string = `0/${this.maxlen} characters`;
//   @Output() updateCharCount: EventEmitter<string> = new EventEmitter<string>();
//   @Input() placeHolder = '';
//   constructor(public controlContainer: ControlContainer, private rulesService: RulesService) {
//     this.rulesService.getQualifyingCret().subscribe((data) => {
//       this.getChildControls().patchValue({
//         textareaChar: data,
//       });
//       if (data) {
//         this.viewDataCharcount(data);
//       }
//     });
//   }

//   getChildControls() {
//     return this.controlContainer.control as FormGroup;
//   }

//   onCharupdates(event) {
//     this.updateCharacterCount(event);
//   }

//   private viewDataCharcount(textAreaValue) {
//     textAreaValue = textAreaValue.trim();
//     let regex = /^\s*$(?:\r\n?|\n)/gm;
//     let removeEmptyLines = textAreaValue.replace(regex, '');
//     this.getChildControls().patchValue({
//       textareaChar: removeEmptyLines,
//     });
//     const lineCount = removeEmptyLines?.match(/\n/g)?.length || 0;
//     this.characterCount = removeEmptyLines?.length;
//     this.counter = `${this.characterCount - lineCount}/${this.maxlen} characters`;
//     this.updateCharCount.emit(this.counter);
//   }

//   private updateCharacterCount(event) {
//     const textareaValue = event?.target?.value;
//     this.characterCount = textareaValue?.length;
//     if (Utilities.isIPadScreen(window.outerWidth)) {
//       event.target.value = textareaValue.replace(/\n+/g, '\n');
//       this.characterCount = event?.target?.value?.length;
//       const lineCount = textareaValue?.match(/\n/g)?.length || 0;
//       this.maxlen = this.constLen + lineCount;
//       this.characterCount += (textareaValue.match(/\n/g) || []).length;
//       this.counter = `${this.characterCount - lineCount}/${this.constLen} characters`;
//     } else {
//       this.counter = `${this.characterCount}/${this.maxlen} characters`;
//     }
//     this.updateCharCount.emit(this.counter);
//   }
// }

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
import { UntypedFormArray, UntypedFormBuilder, NG_VALUE_ACCESSOR, FormArray } from '@angular/forms';
import { filter } from 'rxjs/operators';
import { BaseFieldTypes } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { AuthenticationService } from 'src/cm-services/public-api';
import { RulesService } from 'src/cm-services/core/rules.service';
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
    NewComment: ['', [this.customValidators.noInvalidCacheCharacters()]],
    OldComment: this.fb.array([
      this.fb.group({
        Header: '',
        OriginalHeader: '',
        CommentText: ['', [this.customValidators.noInvalidCacheCharacters()]],
        OriginalText: '',
      }),
    ]),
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
   * @param authenticationService - AuthenticationService for user credentialling
   * @param commonProperties is the instance of CommonPropertiesService
   * @param ngZone is the instance of ngZone
   */
  constructor(
    private fb: UntypedFormBuilder,
    private customValidators: CMValidators,
    private authenticationService: AuthenticationService,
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

    const ref = this.commentForm.get('OldComment') as UntypedFormArray;
    if (this.firstTime === undefined) {
      this.commentForm.get('NewComment')?.setValue('');
    }
    if (!fullText || fullText === '') {
      ref.clear();
    }
    if (this.secure) {
      let newComment = '';
      if (fullText?.charCodeAt(0) === 4) {
        const lines = fullText.split('\n');
        for (let ii = 1; ii < lines.length; ii++) {
          if (lines[ii].substr(0, 4) === '--- ') {
            fullText = lines[ii];
            for (let i2 = ii; i2 < lines.length; i2++) {
              fullText += '\n' + lines[i2];
            }
            break;
          } else {
            if (newComment !== '') {
              newComment += '\n';
            }
            newComment += lines[ii];
          }
        }
        this.commentForm.get('NewComment').setValue(newComment);
      } else if (fullText?.trim() !== '' && !fullText?.includes('---')) {
        let newComment1 = '';
        ref.clear();
        if (fullText) {
          const lines = fullText.split('\n');
          if (lines) {
            if (lines[0].charCodeAt(0) === 4) {
              lines[0] = lines[0].substr(1);
            }
            newComment1 = lines.join('\n');
          }
        }
        this.commentForm.get('NewComment').setValue(newComment1);
      }

      if (fullText && fullText !== '' && this.firstTime === undefined) {
        if (!fullText.includes('Risk Comments') || !fullText.includes('Other Outcomes')) {
          if (fullText.substr(0, 4) !== '--- ') {
            fullText = '';
          }
        }
        let header = '';
        let areaText = '';
        let count = -1;
        if (this.firstTime === undefined) {
          this.firstTime = true;
          this.headers = new Array();
          this.comments = new Array();
        }
        ref.clear();
        if (fullText) {
          const lines = fullText.split('\n');
          for (let line of lines) {
            const line1 = line.trim();
            if (line.substr(0, 3) === '---') {
              if (areaText.trim() !== '') {
                count++;
                if (this.firstTime) {
                  if (!this.headers[count]) {
                    this.headers[count] = header;
                  }
                  if (!this.comments[count]) {
                    this.comments[count] = areaText;
                  }
                }
                ref.push(
                  this.fb.group({
                    Header: header,
                    OriginalHeader: this.headers[count],
                    CommentText: [areaText, this.customValidators.noInvalidCacheCharacters()],
                    OriginalText: this.comments[count],
                  })
                );
                areaText = '';
              }
              header = line1.split('---')[1];
            } else {
              if (areaText !== '') {
                areaText += '\n';
              }
              areaText += line1;
            }
          }
          if (areaText.trim() !== '') {
            count++;
            if (this.firstTime) {
              if (!this.headers[count]) {
                this.headers[count] = header;
              }
              if (!this.comments[count]) {
                this.comments[count] = areaText;
              }
            }
            ref.push(
              this.fb.group({
                Header: header,
                OriginalHeader: this.headers[count],
                CommentText: [areaText, this.customValidators.noInvalidCacheCharacters()],
                OriginalText: this.comments[count],
              })
            );
          }
        }
        this.firstTime = false;
      }
    } else {
      let newComment = '';
      ref.clear();
      if (fullText) {
        const lines = fullText.split('\n');
        if (lines) {
          if (lines[0].charCodeAt(0) === 4) {
            lines[0] = lines[0].substr(1);
          }

          newComment = lines.join('\n');
        }
      }
      this.commentForm.get('NewComment').setValue(newComment);
      this.viewDataCharcount(newComment);
    }
  }

  /** toggleTextArea: open only the requested area
   * it also call Keyoti spell checker to enable it for newly visible Textareas
   * @param index - number - The index in the text array to toggle
   */
  protected toggleTextArea(index: number): void {
    this.valueChange = true;
    this.onChangeFn(this.value);
    this.changed.emit(this.value);
    document.getElementById('Old_' + this.id + '_Text_' + index).style.display = 'none';
    document.getElementById('Old_' + this.id + '_' + index).style.display = 'inline';
    Utilities.refreshKeyotiControls();
  }

  /** getDisplayText - Display text
   * @param item is the current object
   * @returns the display text for the current object
   */
  protected getDisplayText(item): string {
    let text: string = item.controls.CommentText.value;
    text = text.replace(/\n/g, '<br/>');
    return text;
  }

  /** updateValues - On blur of any component, rebuild the storable image */
  protected updateValues(): void {
    if (this.secure) {
      this.firstTime = false;
      const timestamp = this.getTimeStamp();
      let username = 'anonymous';
      let spacer = '';
      if (this.commonProperties.getMidasUser()) {
        const user = this.authenticationService.getUser();
        username = user.Code !== 'RRDE' ? user.Name : user.Employee.Name;
      }
      let newVal = '';
      // This section pre-pends a control character to the "new comment".
      // The Cache code ensures that this particular control character can never occur in the value of the comment.
      // This control character signals to the Secure Comment initializer that we have entered a new comment.
      // This is necessary to detect unsaved changes when switching between tabs in a form.
      // Before saving the Secure Comment, this control character needs to be removed (if present).
      if (this.commentForm.get('NewComment').value !== '') {
        this.valueChange = true;
        newVal = newVal + String.fromCharCode(4) + '--- ' + timestamp + ' by ' + username + ' ---\n';
        newVal += this.commentForm.get('NewComment').value.trim();
        spacer = '\n\n';
      }
      if (this.valueChange) {
        // Something has changed at some point, either in the old comments or in the new comments.
        const ref = this.commentForm.get('OldComment') as UntypedFormArray;
        for (let control of ref.controls) {
          newVal += spacer;
          let hdr = control.get('OriginalHeader').value;
          if (control.get('CommentText').value.trim() !== control.get('OriginalText').value.trim()) {
            hdr = hdr.split(' -')[0];
            hdr += ' - updated by ' + username + ' ' + timestamp;
          }
          newVal += '--- ' + hdr + ' ---\n';
          newVal += control.get('CommentText').value.trim();
          spacer = '\n\n';
        }
        this.value = newVal;
      }
    } else {
      if (this.commentForm.get('NewComment')) {
        this.value = this.commentForm.get('NewComment').value;
      }
    }
  }

  /** getTimeStamp - Timestamp for additions and modifications
   * @return string - The Timestamp as a string
   */
  private getTimeStamp(): string {
    const now = new Date();
    let timestamp = now.getMonth() + 1 + '/' + now.getDate() + '/' + now.getFullYear();
    let hour = now.getHours();
    let ampm = 'AM';
    if (hour === 0) {
      hour = 12;
    } else {
      if (hour > 11) {
        hour -= 12;
        ampm = 'PM';
      }
    }
    const minutes = now.getMinutes();
    let hourString = '' + hour;
    if (hourString.length < 2) {
      hourString = '0' + hourString;
    }
    let minuteString = '' + minutes;
    if (minuteString.length < 2) {
      minuteString = '0' + minuteString;
    }
    timestamp = timestamp + ' ' + hourString + ':' + minuteString + ' ' + ampm;
    return timestamp;
  }

  /** Determine whether the specified text-area is visible
   * @param: index of text-area
   * @returns: flag that indicates whether the box is visible
   */
  protected isBoxVisible(index: number): boolean {
    let isVisible = false;
    const box = document.getElementById('Old_' + this.id + '_' + index);
    if (box) {
      if (box.style.display === 'inline') {
        isVisible = true;
      }
    }
    return isVisible;
  }

  /** gets the old comment form array
   * @return FormArray to match the OldComment
   */
  public getOldComment(): UntypedFormArray {
    return this.commentForm.get('OldComment') as UntypedFormArray;
  }

  /** Determine whether there are any comments
   *  if not, the text "No Comments" is displayed
   * @returns flag that indicates that there are no comments
   */
  public noComment(): boolean {
    let noComment = true;
    const old = this.commentForm.get('OldComment') as UntypedFormArray;
    if (old.length > 0) {
      noComment = false;
    }
    if (this.commentForm.get('NewComment').value !== '') {
      noComment = false;
    }
    if (this.disabled && !this.inquire) {
      noComment = false;
    }
    return noComment;
  }

  /**
   * Emits key up event
   */
  public onKeyUp(): void {
    this.changed.emit();
    // Timeout is necessary because the valid status of the commentForm is not updated quickly enough.
    setTimeout(() => {
      this.validated.emit(this.commentForm.valid);
    }, 10);
  }

  /**
   * Bug 353606: Patient relations/Risk event : Twisty Icon is retained value while user has removed value.
   * Using change event we can resolve this
   */

  public onValueChange(index: number = 0): void {
    let startAmount = 32500;
    if (this.commentForm?.get('NewComment')?.value === '') {
      this.valueChange = true;
    }
    if (
      this.commentForm?.get('NewComment')?.value !== '' &&
      this.commentForm?.get('NewComment')?.value?.length >= startAmount
    ) {
      const newComment = this.commentForm?.get('NewComment')?.value?.substring(0, startAmount);
      this.commentForm?.get('NewComment')?.setValue(newComment);
    }
    const ref = this.commentForm?.get('OldComment') as FormArray;
    if (
      ref?.controls[index]?.get('CommentText')?.value !== '' &&
      ref?.controls[index]?.get('CommentText')?.value?.length >= startAmount
    ) {
      const newComment = ref?.controls[index]?.get('CommentText')?.value?.substring(0, startAmount);
      ref?.controls[index]?.get('CommentText')?.setValue(newComment);
    }
  }

  onCharupdates(event) {
    this.updateCharacterCount(event);
  }

  private updateCharacterCount(event) {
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
    if (this.commentForm?.get('NewComment')) {
      this.value = this.commentForm.get('NewComment')?.value;
    }
  }
  private viewDataCharcount(textAreaValue) {
    textAreaValue = textAreaValue.trim();
    let regex = /^\s*$(?:\r\n?|\n)/gm;
    let removeEmptyLines = textAreaValue.replace(regex, '');
    const lineCount = removeEmptyLines?.match(/\n/g)?.length || 0;
    this.characterCount = removeEmptyLines?.length;
    this.counter = `${this.characterCount - lineCount}/${this.maxlen} characters`;
    this.updateCharCount.emit(this.counter);
  }
}
