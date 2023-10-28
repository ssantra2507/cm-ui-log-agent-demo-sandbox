import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  HostBinding,
  Input,
  OnDestroy,
  OnInit,
  Output,
  QueryList,
  ViewChild,
  ViewChildren,
  ViewEncapsulation,
} from '@angular/core';
import { UntypedFormBuilder, NG_VALUE_ACCESSOR, AbstractControl } from '@angular/forms';
import { delay, filter } from 'rxjs/operators';
import { BaseFieldTypes } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { of } from 'rxjs';
import { UIControlComponent } from '../uicontrol.component';
@Component({
  selector: 'cm-app-textarea-character-count',
  templateUrl: './textarea-character-count.component.html',
  styleUrls: ['./textarea-character-count.component.scss'],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: TextareaCharacterCountComponent,
      multi: true,
    },
  ],
  encapsulation: ViewEncapsulation.None,
})
export class TextareaCharacterCountComponent
  extends UIControlComponent<string>
  implements OnInit, AfterViewInit, OnDestroy
{
  protected textOverflow = false;
  protected spellCheckID = new Date();
  private viewTextArea = false;
  private maxlen: number = 32500;
  public clikedsaveForm: boolean = false;

  public commentForm = this.fb.group({
    NewComment: ['', [this.customValidators.noInvalidCacheCharacters()]],
  });

  @Input()
  private fieldDataType: BaseFieldTypes = BaseFieldTypes.Comments;
  @Output() public validated: EventEmitter<boolean> = new EventEmitter();
  @Output() updateCharCount: EventEmitter<string> = new EventEmitter<string>();
  @ViewChildren('textarea') commentTextAreas: QueryList<ElementRef>;
  @HostBinding('attr.inquire') private _inquire: boolean = null;
  @Input() public commentRows = 2;
  @Input() public placeHolder = '';
  @ViewChild('newCommentView') newCommentView: QueryList<ElementRef>;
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

  /** control on change event
   * @param event - any
   */
  private onChange(event) {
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
    if (this._value !== val) {
      this._value = val;
      if (this.commentForm.dirty) {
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

  /**
   * constructor for the comment control. Calls superclass constructor
   * @param fb - FormBuilder
   * @param customValidators - The custom validators class
   * @param commonProperties is the instance of CommonPropertiesService
   */
  constructor(
    private fb: UntypedFormBuilder,
    private customValidators: CMValidators,
    private commonProperties: CommonPropertiesService,
    public rulesService: RulesService,
    private cdRef: ChangeDetectorRef
  ) {
    super();
  }

  ngOnInit(): void {
    this.subSink.sink = this.commonProperties.commentTextArea
      .pipe(filter((textboxarea) => this.commentTextAreas?.some((el) => el.nativeElement?.id === textboxarea.id)))
      .subscribe((textboxarea) => {
        this.updateModelOnSpellCorrection(textboxarea);
      });
    this.rulesService?.formsaveclickedStatus?.subscribe((data) => (this.clikedsaveForm = data));
    this.viewTextArea = true;
  }

  private updateModelOnSpellCorrection(textboxarea: HTMLTextAreaElement) {
    if (textboxarea.id.startsWith('newComment_')) {
      this.commentForm?.get('NewComment')?.setValue(textboxarea.value);
    }
  }

  ngAfterViewInit(): void {
    super.ngAfterViewInit();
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
   * @param comment - string - The full comment text to convert into an array
   */
  public createArray(comment: string) {
    this.commentForm?.get('NewComment')?.setValue(comment);
    if (this.viewTextArea) {
      this.viewDataCharcount();
    }
  }

  protected updateValues(): void {
    if (this.commentForm?.get('NewComment')) {
      this.value = this.commentForm?.get('NewComment')?.value;
    }
  }

  public onKeyUp(): void {
    this.changed.emit();
    this.subSink.sink = of({})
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
    } else if (this.commentForm?.get('NewComment')?.value === '') {
      let iframedata: HTMLElement = document.querySelector('iframe')?.contentDocument.body;
      if (iframedata.textContent !== '' && iframedata.innerText.slice(0, -2).length >= this.maxlen) {
        this.commentForm?.get('NewComment')?.setValue(iframedata.innerText.slice(0, -2).substring(0, this.maxlen));
      } else if (iframedata.textContent !== '') {
        this.commentForm?.get('NewComment')?.setValue(iframedata.innerText.slice(0, -2));
      }
    }
  }

  public viewDataCharcount() {
    this.onValueChange();
    let iframedata: HTMLElement = document.querySelector('iframe')?.contentDocument.body;
    let count = this.commentForm?.get('NewComment')?.value?.length
      ? this.commentForm?.get('NewComment')?.value?.length
      : iframedata.innerText.slice(0, -2).length;
    this.updateCharCount.emit(count + '/' + this.maxlen + ' characters');
  }

  public validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel);
  }

  ngOnDestroy() {
    this.subSink?.unsubscribe();
  }
}
