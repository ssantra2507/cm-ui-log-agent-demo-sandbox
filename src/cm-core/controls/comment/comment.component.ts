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
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  QueryList,
  Renderer2,
  signal,
  ViewChild,
  ViewChildren,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { UntypedFormBuilder, NG_VALUE_ACCESSOR, FormArray, FormControl } from '@angular/forms';
import { filter, finalize, mergeMap, tap } from 'rxjs/operators';
import {
  BaseFieldTypes,
  CommentTemplateFunction,
  DictFilter,
  Dictionary,
  DictLookupResults,
} from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { AuthenticationService, DictionaryService } from 'src/cm-services/public-api';
import { RulesService } from 'src/cm-services/core/rules.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { CommentTemplateOptions } from 'src/cm-core/classes/constant';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { ActivatedRoute } from '@angular/router';
import { EMPTY, timer } from 'rxjs';
import { UIControlComponent } from '../uicontrol.component';
export interface secureOldComment {
  Header: string;
  OriginalHeader: string;
  CommentText: string;
  OriginalText: string;
  IsEditMode: boolean;
}

/** component declaration for the dictionary common control */
@Component({
  standalone: false,
  selector: 'cm-comment',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => CommentComponent),
      multi: true,
    },
  ],
  templateUrl: './comment.component.html',
  styleUrls: ['./comment.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  encapsulation: ViewEncapsulation.None, // Set encapsulation mode here
})

/** TextComponent is a common component which allows for reuse of common styling in the CM application */
export class CommentComponent
  extends UIControlComponent<string>
  implements OnInit, AfterViewInit, OnChanges, OnDestroy
{
  /** validated event emitter. */
  @Output() public validated: EventEmitter<boolean> = new EventEmitter();

  @ViewChild('oldCommentSection') private oldCommentsSection;

  private resizeOb;

  /** Watches this control's host subtree for RapidSpell's overlay iframe appearing/reappearing, so the
   * Alloy color token patch (`Utilities.patchKeyotiIframeColorToken`, AB#1765552/AB#1776081) can be
   * reapplied the moment it's needed instead of guessing a delay with setTimeout/setInterval. */
  private keyotiHostObserver?: MutationObserver;

  /** RapidSpell iframes with a `load` listener already attached — avoids attaching a duplicate one every
   * time the host observer re-scans. */
  private readonly keyotiWatchedIframes = new WeakSet<HTMLIFrameElement>();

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

  public commentStyles: string = '';

  public inSidebar: boolean = false;

  /** store comment compoent id value */
  private commentComponentID: string;

  private FunctionCode: string;

  private EncounterOID: string;

  private PatientOID: string;

  private EpisodeOID: string;

  /**
   * showNewCommentLabel value consider maintain old comments state when switch module to module.
   *
   * Also settable directly as an input: the setTemplateParams() path is a single BehaviorSubject, so a
   * form with several inline comment fields can only ever register one of them — the rest fell back to
   * the hardcoded "Add Comment" label. Declaring it an @Input lets a template opt in per control
   * (alongside [templateText]); setTemplateParams() still overwrites it for registered ids, so every
   * existing consumer is unaffected.
   */
  @Input() public showNewCommentLabel: boolean = false;

  public elemDetails;

  /** Below 4 variables are used for Qualifying Criteria */
  /** spellCheckerInit - boolean to determine whether or not to run spellchecker */
  spellCheckerInit = false;
  private readonly _isFocusStudy = Utilities.isFocusStudyRoute();
  private _focusInterval: ReturnType<typeof setInterval>;
  private _userClickedAway = false;
  protected maxlen: number = 32500;
  private charachtersCount: number;
  protected counter = signal(`0/${this.maxlen} characters`);
  private retrunVal: boolean = false;
  public maxValue: number;

  /** The form containing new and any pre-existing comments */
  public commentForm = this.fb.group({
    NewComment: ['', [this.customValidators?.noInvalidCacheCharacters()]],
    OldComment: this.fb.array([
      this.fb.group({
        Header: '',
        OriginalHeader: '',
        CommentText: ['', [this.customValidators?.noInvalidCacheCharacters()]],
        OriginalText: '',
        IsEditMode: false,
      }),
    ]),
  });

  /** fullheight allows for a custom care management class. */
  @HostBinding('attr.fullheight') protected _fullHeight = false;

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

  @Input() showCounter: boolean = true;
  /** Optional per-instance character cap (e.g. 300); when unset the control keeps its default 32,500 / 240 limit. */
  @Input() documentList: boolean = false;

  /** Defines if select template option should be available */
  showTemplateSelection: boolean = false;

  /** Defines which dictionary to get the templates from */
  templateOrigin: Dictionary;

  /** Defines what values to list based on the tab */
  filterTemplates: DictFilter;

  /** Selected template's OID */
  public selectedTemplateOID!: number;

  public templateOptions: { key: number; text: number }[] = [];

  /** Combined with OID of template, define for which template to fetch the data from */
  templateFunction: CommentTemplateFunction;

  /**  Override indicates whether the end-user may modify older comments  */
  @HostBinding('attr.override') protected _override: boolean = null;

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
  @HostBinding('attr.viewonly') protected _viewOnly: boolean = null;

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
  @HostBinding('attr.inquire') protected _inquire: boolean = null;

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
  @HostBinding('attr.secure') protected _secure: boolean = null;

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

  /** maxCharacters - set maximum number of characters to maxlen */
  @Input()
  public set maxCharacters(value: number) {
    this.maxlen = (value != null && value > 0) ? value : 32500;
  }

  /** Comment Rows */
  @Input() public commentRows = 2;
  /** Comments CSS */
  @Input() public commentsCSS = null;

  @Input() public templateText = '';

  @Input() public placeHolder = '';

  @Input() nospell: boolean;

  /** Flag for comment maintain state management */
  @Input() public IsCommentMaintainState = false;

  /** Caller-computed message (e.g. a "Required" error the caller owns, since this component has no
   *  concept of required) to show in the same error slot as the internal invalid-character message,
   *  so a mandatory comment reads its error in one place, like every other input. Empty string
   *  (default) leaves every other caller's rendering untouched. */
  @Input() public externalErrorMessage = '';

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
      this.spellCheckFocusStudyValue();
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
  clikedcancelForm: boolean = false;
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
    private cdRef: ChangeDetectorRef,
    private dictService: DictionaryService,
    private coreService: CoreService,
    private uiControlService: UIControlComponentService,
    private sidebarCommentStatus: SidebarCommentsService,
    private elementRef: ElementRef,
    private renderer: Renderer2,
    protected route: ActivatedRoute
  ) {
    super();
  }

  ngOnChanges() {
    this.commentStyles = this.getCommentStyle();
  }

  ngOnDestroy(): void {
    if (this.inSidebar && !(this.viewonly || this.disabled)) this.resizeOb?.disconnect();
    this.subSink.unsubscribe();
    this.keyotiHostObserver?.disconnect();
  }

  ngOnInit() {
    //Bug -381094 changes to identify the associated formcontrol with textarea and updated the value on spell correction
    //subscribe to commentTextArea subject which pass the textarea

    this.FunctionCode = this.route.snapshot.paramMap.get('FunctionCode');
    this.EncounterOID = this.route.snapshot.paramMap.get('EncounterOID');
    this.PatientOID = this.route.snapshot.paramMap.get('PatientOID');
    this.EpisodeOID = this.route.snapshot.paramMap.get('EpisodeOID');
    //For static comment section we need this on page load then rapid shell will be integrated with text area. otherwise static textarea will get issue.
    // Focus study skips this: every refresh re-checks every textbox on the page, so one per comment on load
    // multiplies the spell-check API calls. Its comments are wired by spellCheckFocusStudyValue / onChanging.
    this.subSink.sink = this.uiControlService.GenericUF.subscribe((skipForDeferedModule) => {
      if (!skipForDeferedModule && !this._isFocusStudy) {
        Utilities.refreshKeyotiControls();
      }
    });
    this.subSink.sink = this.commonProperties.commentTextArea
      .pipe(filter((tb) => this.commentTextAreas.some((el) => el.nativeElement.id === tb.id)))
      .subscribe((tb) => {
        this.updateModelOnSpellCorrection(tb);
      });
    this.subSink.sink = this.commentForm?.get('NewComment')?.statusChanges?.subscribe(() => {
      this.commentStyles = this.getCommentStyle();
      this.applyFocusShadow(this.isFocused);
      this.commentStyles = this.getCommentStyle();
    });
    this.subSink.sink = this.uiControlService
      ?.getTemplateParams()
      .pipe(
        filter((data: CommentTemplateOptions) => !!(this.id === data?.id)),
        mergeMap((data: CommentTemplateOptions) => {
          // To maintain comment component id purpose
          this.commentComponentID = data?.id;
          this.inSidebar = data?.inSidebar ?? false;
          this.showTemplateSelection = data?.showTemplateSelection ?? false;
          this.templateOrigin = data?.templateOrigin;
          this.filterTemplates = data?.filterTemplates;
          this.templateFunction = data?.templateFunction;
          this.showNewCommentLabel = data?.showNewCommentLabel ?? false;
          this.EncounterOID = data?.encounterOID ?? this.EncounterOID;
          this.FunctionCode = data?.functionCode ?? this.FunctionCode;
          this.EpisodeOID = data?.episodeOID ?? this.EpisodeOID;
          this.PatientOID = data?.patientOID ?? this.PatientOID;

          if (data?.showTemplateSelection && data?.templateOrigin && data?.filterTemplates) {
            return this.dictService?.getDictionary(this.templateOrigin, { Filter: this.filterTemplates });
          } else {
            setTimeout(() => {
              this.elemDetails = this.sidebarCommentStatus?.adjustCommentSectionHeight(
                this.elementRef?.nativeElement?.parentElement?.parentElement
              );
              this.adjustCommentHeight();
            }, 10);
            return EMPTY;
          }
        })
      )
      .subscribe((dictRes: DictLookupResults) => {
        this.templateOptions = dictRes?.Results?.Dict?.map((data) => {
          return {
            key: data?.OID,
            text: data?.DisplayValue,
          };
        });
        this.elemDetails = this.sidebarCommentStatus?.adjustCommentSectionHeight(
          this.elementRef?.nativeElement?.parentElement?.parentElement
        );
        this.adjustCommentHeight();
      });
    this.subSink.sink = this.rulesService?.formsaveclickedStatus?.subscribe((data) => {
      this.clikedsaveForm = data;
      if (this.clikedsaveForm) {
        // Clear session value once click saveform
        this.clearOldCommentSession();
      }
    });
    this.subSink.sink = this.rulesService?.formcancelclickedStatus?.subscribe((data) => {
      this.clikedcancelForm = data;
      if (this.clikedcancelForm) {
        this.clearOldCommentSession();
      }
    });
    this.maximumCharacters(-1);
  }

  /**
   * Focus study: spell-check a comment that gets a value without being focused — the value it loads with, or
   * one a rule/template fills in later. Enables spell check on it (an empty comment starts with nospell) and
   * queues the shared refresh, so N comments filled together cost one refresh. One that is being typed into
   * was already wired on focus by onChanging.
   */
  private spellCheckFocusStudyValue(): void {
    if (!this._isFocusStudy || this.spellCheckerInit || this.isFocused || !this._value) {
      return;
    }
    this.spellCheckerInit = true;
    this.nospell = false;
    Utilities.requestKeyotiRefresh();
  }

  public onChanging() {
    if (this._isFocusStudy) {
      // Swap to the Keyoti iframe on focus (not on input, which flickers the caret), but only for an editable
      // comment: a readonly/disabled one takes no typing, so refreshing for it just re-runs the check API.
      if (this.disabled || this.viewonly) {
        return;
      }
      this.nospell = false;
      if (!this.spellCheckerInit) {
        // This refresh also covers the prefilled comments a pending load-time request was for; letting that one
        // fire too would rebuild the iframes while the interval below is placing focus/caret.
        Utilities.cancelPendingKeyotiRefresh();
        Utilities.refreshKeyotiControls();
        this.spellCheckerInit = true;
        this._userClickedAway = false;
        const onMouseDown = (e: MouseEvent) => {
          if (!this.elementRef?.nativeElement.contains(e.target)) {
            this._userClickedAway = true;
          }
        };
        document.addEventListener('mousedown', onMouseDown);
        let attempts = 0;
        const maxAttempts = 8;
        this._focusInterval = setInterval(() => {
          attempts++;
          if (this._userClickedAway) {
            clearInterval(this._focusInterval);
            this._focusInterval = null;
            document.removeEventListener('mousedown', onMouseDown);
            return;
          }
          const iframe = this.elementRef?.nativeElement.querySelector('iframe') as HTMLIFrameElement;
          if (iframe) {
            const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
            if (iframeDoc?.body) {
              iframeDoc.body.focus();
            }
          }
          if (attempts >= maxAttempts) {
            clearInterval(this._focusInterval);
            this._focusInterval = null;
            document.removeEventListener('mousedown', onMouseDown);
            const textarea = this.elementRef?.nativeElement.querySelector('textarea:not([readonly])') as HTMLTextAreaElement;
            if (textarea) {
              const pos = textarea.value?.length || 0;
              textarea.focus();
              textarea.setSelectionRange(pos, pos);
            }
          }
        }, 300);
      }
    } else {
      this.nospell = false;
      if (!this.spellCheckerInit) {
        Utilities.refreshKeyotiControls();
        this.spellCheckerInit = true;
        timer(700).subscribe(() => {
          const iframe = this.elementRef?.nativeElement.querySelector('.new-comment > iframe') as HTMLIFrameElement;
          const iframeDoc = iframe?.contentDocument || iframe?.contentWindow?.document;
          const editable = iframeDoc?.body;

          if (!editable || !iframeDoc) {
            return;
          }

          editable.focus();

          const selection = iframeDoc.getSelection();
          const range = iframeDoc.createRange();
          if (selection && range && editable) {
            range.selectNodeContents(editable);
            range.collapse(false);
            selection.removeAllRanges();
            selection.addRange(range);
          }
        });
      }
    }
  }

  private clearOldCommentSession(): void {
    // Clear session value once click saveform
    let oldcommentref = this.commentForm?.get('OldComment') as FormArray;
    let oldcommentsessionname: string;

    oldcommentref.controls.forEach((value, index) => {
      oldcommentsessionname = this.oldcommentsessionnameFn(index);
      if (sessionStorage.getItem(oldcommentsessionname)) {
        sessionStorage.removeItem(oldcommentsessionname);
      }
    });
  }

  private oldcommentsessionnameFn(index?: number): string {
    let oldcommentsessionname: string;
    if (this.commentComponentID === undefined) {
      oldcommentsessionname =
        'Old_Comment_' +
        this.FunctionCode +
        '_' +
        (this.PatientOID === null || this.PatientOID === undefined || this.PatientOID === '' ? '' : this.PatientOID) +
        '_' +
        (this.EncounterOID === null || this.EncounterOID === undefined || this.EncounterOID === ''
          ? ''
          : this.EncounterOID) +
        '_' +
        (this.EpisodeOID === null || this.EpisodeOID === undefined || this.EpisodeOID === '' ? '' : this.EpisodeOID) +
        (index !== null && index !== undefined ? '_' + index : '');
    } else {
      oldcommentsessionname =
        'Old_' +
        this.commentComponentID +
        '_' +
        this.FunctionCode +
        '_' +
        (this.PatientOID === null || this.PatientOID === undefined || this.PatientOID === '' ? '' : this.PatientOID) +
        '_' +
        (this.EncounterOID === null || this.EncounterOID === undefined || this.EncounterOID === ''
          ? ''
          : this.EncounterOID) +
        '_' +
        (this.EpisodeOID === null || this.EpisodeOID === undefined || this.EpisodeOID === '' ? '' : this.EpisodeOID) +
        (index !== null && index !== undefined ? '_' + index : '');
    }
    return oldcommentsessionname;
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
        (this.commentForm?.get('OldComment') as FormArray)?.at(index)?.get('CommentText')?.setValue(tb.value);
      }
    }
  }

  ngAfterViewInit(): void {
    super.ngAfterViewInit();
    // eslint-disable-next-line @typescript-eslint/dot-notation
    (window as unknown)['angularComponentReference'] = {
      component: this,
      zone: this.ngZone,
      updateTBModel: (tb: HTMLTextAreaElement) => this.commonProperties.setCommentTextArea(tb),
    };
    if (this.inSidebar && !(this.viewonly || this.disabled)) this.adjustResize();
    this.watchKeyotiIframes();
  }

  /**
   * Starts watching this control's own host subtree for RapidSpell's overlay iframe, re-applying the
   * Alloy color token patch (AB#1765552/AB#1776081) whenever that iframe (re)appears, instead of polling
   * on a timer. A `MutationObserver` childList/subtree watch reacts the moment the iframe element itself
   * is (re)created — which is how RapidSpell swaps it, e.g. on focus/blur or when a saved comment's text
   * is cleared — and is disconnected in `ngOnDestroy`.
   */
  private watchKeyotiIframes(): void {
    if (this.keyotiHostObserver || !this.elementRef?.nativeElement) {
      return;
    }
    const scanForIframe = () => {
      const iframe = this.elementRef.nativeElement.querySelector('iframe') as HTMLIFrameElement;
      if (iframe) {
        this.watchKeyotiIframe(iframe);
      }
    };
    this.keyotiHostObserver = new MutationObserver(scanForIframe);
    this.keyotiHostObserver.observe(this.elementRef.nativeElement, { childList: true, subtree: true });
    scanForIframe();
  }

  /**
   * Patches a single RapidSpell iframe immediately, then watches it for any later content rebuild —
   * e.g. switching an emptied (previously saved) field over to showing its placeholder on blur — so the
   * patch is reapplied the moment that happens, with no setTimeout/setInterval guesswork. Two layers,
   * since RapidSpell doesn't consistently rebuild the same way:
   * - A `MutationObserver` on the iframe's own `documentElement` (`subtree: true`) catches any in-place
   *   DOM change inside that same document — a `<head>`/`<body>` rebuild that never fires `load` at all.
   * - A `load` listener (not `{ once: true }`) catches a full `document.open()/write()/close()` rewrite
   *   or real navigation, which replaces `documentElement` outright — anything the observer above, now
   *   watching a detached node, can no longer see — and re-attaches a fresh observer on the new document.
   * Each iframe instance is only wired once.
   */
  private watchKeyotiIframe(iframe: HTMLIFrameElement): void {
    Utilities.patchKeyotiIframeColorToken(iframe);
    const attachDocObserver = () => {
      const doc = iframe.contentDocument;
      if (!doc?.documentElement) {
        return;
      }
      const docObserver = new MutationObserver(() => Utilities.patchKeyotiIframeColorToken(iframe));
      docObserver.observe(doc.documentElement, { childList: true, subtree: true });
    };
    attachDocObserver();
    if (this.keyotiWatchedIframes.has(iframe)) {
      return;
    }
    this.keyotiWatchedIframes.add(iframe);
    iframe.addEventListener('load', () => {
      Utilities.patchKeyotiIframeColorToken(iframe);
      attachDocObserver();
    });
  }

  adjustCommentHeight() {
    if (this.elemDetails.hostElem) {
      this.renderer.setStyle(this.elemDetails.hostElem, 'top', `${this.elemDetails.elemHeight}px`);
      this.renderer.setStyle(this.elemDetails.hostElem, 'width', `${this.elemDetails.elemWidth}px`);
      this.renderer.setStyle(this.elemDetails.hostElem, 'opacity', 1);
    }
  }

  /** onFocus - event emitter for onFocus event
   * @param event - any - the event to emit.
   */
  public onFocus(event): void {
    this.onfocus.emit(event);
    this.isFocused = true;
    this.applyFocusShadow(true);
    this.commentStyles = this.getCommentStyle();
  }

  /** onBlur - event emitter for onBlur event
   * @param event - any - the event to emit.
   */
  public onBlur(event): void {
    this.onblur.emit(event);
    this.isFocused = false;
    this.applyFocusShadow(false);
    this.commentStyles = this.getCommentStyle();
  }

  /** createArray - Create local array of comments from input string
   * @param fullText - string - The full comment text to convert into an array
   */
  public createArray(fullText: string): void {
    /** while creating QM events from Risk, check to see if the comments are copied from Risk to QM and notified,
     * if yes, then directly set the comment field with the value**/
    if (fullText?.includes('QMCOMMENTS')) {
      const commentsText = fullText?.split('|')?.[1]?.toString();
      this.commentForm?.get('NewComment')?.setValue(commentsText);
      return;
    }

    const oldcommentref = this.commentForm?.get('OldComment') as FormArray;
    const newCommentRef = this.commentForm?.get('NewComment') as FormControl;
    if (this.firstTime === undefined) {
      this.commentForm.get('NewComment')?.setValue('');
    }
    if (!fullText || fullText === '') {
      oldcommentref.clear();
      // Also clear NewComment so InvisibleAndDelete leaves no residual comment text
      this.commentForm.get('NewComment')?.setValue('', { emitEvent: false });
    }
    if (this.secure) {
      let newComment = '';
      if (fullText?.charCodeAt(0) === 4 && !newCommentRef.value.startsWith('---')) {
        const lines = fullText?.split('\n');
        for (let ii = 1; ii < lines.length; ii++) {
          if (lines[ii].substring(0, 4) === '--- ') {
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
        this.commentForm?.get('NewComment')?.setValue(newComment);
      }

      if (fullText && fullText !== '' && this.firstTime === undefined) {
        let header = '';
        let areaText = '';
        let count = -1;
        if (this.firstTime === undefined) {
          this.firstTime = true;
          this.headers = new Array();
          this.comments = new Array();
        }
        oldcommentref.clear();
        if (fullText) {
          const lines = fullText.split('\n');
          for (let line of lines) {
            const line1 = line.trim();
            if (line.substring(0, 3) === '---') {
              if (areaText?.trim() !== '') {
                count++;
                if (this.firstTime) {
                  if (!this.headers[count]) {
                    this.headers[count] = header;
                  }
                  if (!this.comments[count]) {
                    this.comments[count] = areaText;
                  }
                }
                let oldCommentMode: boolean;
                let oldcommentsessionname: string;
                oldcommentsessionname = this.oldcommentsessionnameFn(count);
                if (sessionStorage.getItem(oldcommentsessionname)) {
                  // Current Old Comment IsEditMode value update from session value
                  oldCommentMode = JSON.parse(sessionStorage.getItem(oldcommentsessionname)).IsEditMode;
                } else {
                  // Future compare reason - Header, OriginalHeader, CommentText, OriginalText values stored along with IsEditMode in the session object as a string value
                  sessionStorage.setItem(
                    oldcommentsessionname,
                    JSON.stringify({
                      Header: header,
                      OriginalHeader: this.headers[count],
                      CommentText: areaText,
                      OriginalText: this.comments[count],
                      IsEditMode: false,
                    })
                  );
                  // Default OldComment IsEditMode value set False
                  oldCommentMode = false;
                }

                this.updateOldCommentFormGroup(
                  oldcommentref,
                  header,
                  this.headers[count],
                  [areaText, this.customValidators?.noInvalidCacheCharacters()],
                  this.comments[count],
                  oldCommentMode
                );
                areaText = '';
              }
              header = line1.split('---')[1];
            } else {
              if (areaText !== '') {
                areaText += '\n';
              }
              if (line1 !== '---') {
                areaText += line1;
              }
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
            let oldCommentMode: boolean;
            let oldcommentsessionname: string;
            oldcommentsessionname = this.oldcommentsessionnameFn(count);
            if (sessionStorage.getItem(oldcommentsessionname)) {
              // Current Old Comment IsEditMode value update from session value
              oldCommentMode = JSON.parse(sessionStorage.getItem(oldcommentsessionname)).IsEditMode;
            } else {
              // Future compare reason - Header, OriginalHeader, CommentText, OriginalText values stored along with IsEditMode in the session object as a string value
              sessionStorage.setItem(
                oldcommentsessionname,
                JSON.stringify({
                  Header: header,
                  OriginalHeader: this.headers[count],
                  CommentText: areaText,
                  OriginalText: this.comments[count],
                  IsEditMode: false,
                })
              );
              // Default OldComment IsEditMode value set False
              oldCommentMode = false;
            }
            this.updateOldCommentFormGroup(
              oldcommentref,
              header,
              this.headers[count],
              [areaText, this.customValidators?.noInvalidCacheCharacters()],
              this.comments[count],
              oldCommentMode
            );
          }
        }
        this.firstTime = false;
      }
    } else {
      let newComment = '';
      oldcommentref.clear();
      if (fullText) {
        const lines = fullText.split('\n');
        if (lines) {
          if (lines[0].charCodeAt(0) === 4) {
            lines[0] = lines[0].substring(1);
          }

          newComment = lines.join('\n');
        }
      }

      this.commentForm.get('NewComment').setValue(newComment);
    }
    this.maximumCharacters(-1);
  }

  private updateOldCommentFormGroup(
    formarrayref: FormArray,
    header: string,
    originalheader: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    commentext: any,
    originaltext: string,
    iseditmode: boolean
  ): void {
    formarrayref.push(
      this.fb.group({
        Header: header,
        OriginalHeader: originalheader,
        CommentText: commentext,
        OriginalText: originaltext,
        IsEditMode: iseditmode,
      })
    );
  }

  /** toggleTextArea: open only the requested area
   * it also call Keyoti spell checker to enable it for newly visible Textareas
   * @param index - number - The index in the text array to toggle
   */
  protected toggleTextArea(index: number): void {
    const oldcommentref = this.commentForm?.get('OldComment') as FormArray;
    let oldcommentcontrol = oldcommentref?.controls[index];
    oldcommentcontrol?.get('IsEditMode')?.setValue(!oldcommentcontrol?.get('IsEditMode')?.value);
    // Update latest change information in the respective session value.
    let oldcommentsessionname: string;
    oldcommentsessionname = this.oldcommentsessionnameFn(index);
    sessionStorage.setItem(
      oldcommentsessionname,
      JSON.stringify({
        Header: oldcommentcontrol?.get('Header')?.value,
        OriginalHeader: oldcommentcontrol?.get('OriginalHeader')?.value,
        CommentText: oldcommentcontrol?.get('CommentText')?.value,
        OriginalText: oldcommentcontrol?.get('OriginalText')?.value,
        IsEditMode: oldcommentcontrol?.get('IsEditMode')?.value,
      })
    );
    this.valueChange = true;
    this.onChangeFn(this.value);
    this.changed.emit(this.value);
    this.updateValues();
    Utilities.refreshKeyotiControls();
    setTimeout(() => {
      this.elemDetails = this.sidebarCommentStatus?.adjustCommentSectionHeight(
        this.elementRef?.nativeElement?.parentElement?.parentElement
      );
      this.adjustCommentHeight();
    }, 10);
  }

  /** getDisplayText - Display text
   * @param item is the current object
   * @returns the display text for the current object
   */
  protected getDisplayText(item): string {
    let text: string = item.controls.CommentText.value;
    text = text?.replace(/\n/g, '<br/>');
    return text;
  }

  /** updateValues - On blur of any component, rebuild the storable image */
  protected updateValues(): void {
    if (this.secure) {
      this.firstTime = false;
      let spacer = '';
      let newVal = '';
      // This section pre-pends a control character to the "new comment".
      // The Cache code ensures that this particular control character can never occur in the value of the comment.
      // This control character signals to the Secure Comment initializer that we have entered a new comment.
      // This is necessary to detect unsaved changes when switching between tabs in a form.
      // Before saving the Secure Comment, this control character needs to be removed (if present).
      if (this.commentForm.get('NewComment').value !== '') {
        this.valueChange = true;
        newVal = newVal + String.fromCharCode(4) + this.authenticationService?.getSecureCommentsHeader();
        let newCommentValue = this.commentForm?.get('NewComment')?.value;
        //fix for bug 1178165 , when use enters --- as starting char , it got disppear.
        if (newCommentValue.startsWith('---')) {
          newCommentValue = ' ' + newCommentValue;
        }
        const lastNewlineIndex = newCommentValue?.lastIndexOf('\n');
        if (lastNewlineIndex !== -1 && lastNewlineIndex === newCommentValue.length - 1) {
          newCommentValue = newCommentValue.slice(0, -1);
        }
        newVal += newCommentValue;
        spacer = '\n\n';
      }
      if (this.valueChange) {
        // Something has changed at some point, either in the old comments or in the new comments.
        const oldcommentref = this.commentForm?.get('OldComment') as FormArray;
        for (let oldcommentcontrol of oldcommentref.controls) {
          /** When comment is reinitialized, the new value is being retained as old comment.
           * Ignoring comment if the old value has special character used to identify new comments.  */
          if (oldcommentcontrol.get('CommentText')?.value?.[0] === String.fromCharCode(4)) continue;
          newVal += spacer;
          let hdr = oldcommentcontrol?.get('OriginalHeader')?.value;
          if (
            oldcommentcontrol?.get('CommentText')?.value?.trim() !==
              oldcommentcontrol?.get('OriginalText')?.value?.trim() &&
            oldcommentcontrol?.get('IsEditMode')?.value
          ) {
            hdr = hdr.split(' -')[0];
            // All secure comments should have a header unless saved previously in non-secure state
            // Update header so future saves will reflect security change

            if (hdr.trim() === '') {
              hdr = 'Prior comments (entered as unsecured)';
            }
            hdr += this.authenticationService?.getSecureCommentsHeader(true);
          }
          newVal += '--- ' + hdr + ' ---\n';
          newVal += oldcommentcontrol?.get('CommentText')?.value?.trim();

          spacer = '\n\n';
        }
        this.value = newVal;
      }
    } else {
      if (this.commentForm?.get('NewComment')) {
        this.value = this.commentForm?.get('NewComment')?.value;
      }
    }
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

  /** Determine how many characters can be typed into the curret text area
   * The maximum for all components of this Secure Comment is 32,500 characters
   * (that is all headers + all texts; old + new)
   * @param: index of text-area (-1 for new comment)
   * @returns: flag that indicates whether the box is visible
   */
  public maximumCharacters(index: number): number {
    let startAmount = this.maxlen || (this.fieldDataType === BaseFieldTypes.WordProcessing ? 240 : this.maxlen);
    let currentLength = 0;
    this.textOverflow = false;
    const oldcommentref = this.commentForm?.get('OldComment') as FormArray;
    for (let ii = 0; ii < oldcommentref?.length; ii++) {
      this.textOverflow = false;
      currentLength = oldcommentref?.controls[ii]?.get('CommentText')?.value?.length - 1;
      this.textOverflow = currentLength > startAmount;
    }

    if (index === -1) {
      currentLength = this.commentForm?.get('NewComment')?.value?.length;
      this.textOverflow = currentLength > startAmount;
      this.counter.set(`${currentLength}/${startAmount} characters`);
    }

    if (index === -2) {
      currentLength = this.inp?.nativeElement?.value?.length;
      this.textOverflow = currentLength > startAmount;
      this.counter.set(`${currentLength}/${startAmount} characters`);
    }
    this.maxValue = startAmount;
    return startAmount;
  }

  /** showPencil - Method to determine whether or not to show the edit icon (a pencil) for a given index
   * @param - index: number - The index in the text array that may be editable
   * @return - boolean - Whether or not to display the pencil
   */
  protected showPencil(index: number): boolean {
    if (this.disabled || this.viewonly) return false;
    let showIt = this._override === null ? true : this._override;
    const textBox = document.getElementById('Old_' + this.id + '_Text_' + index);
    if (textBox) {
      if (textBox.style.display === 'none') {
        showIt = false;
      }
    }
    return showIt;
  }

  /** gets the old comment form array
   * @return FormArray to match the OldComment
   */
  public getOldComment(): FormArray {
    return this.commentForm?.get('OldComment') as FormArray;
  }

  /** Determine whether there are any comments
   *  if not, the text "No Comments" is displayed
   * @returns flag that indicates that there are no comments
   */
  public noComment(): boolean {
    let noComment = true;
    const old = this.commentForm?.get('OldComment') as FormArray;
    if (old.length > 0) {
      noComment = false;
    }
    if (this.commentForm?.get('NewComment').value !== '') {
      noComment = false;
    }
    if (!this.inquire) {
      noComment = false;
    }
    return noComment;
  }

  /**
   * Emits key up event
   */
  public onKeyUp(formIndex: number = -1): void {
    this.changed.emit(this.value);
    // Timeout is necessary because the valid status of the commentForm is not updated quickly enough.
    setTimeout(() => {
      this.validated.emit(this.commentForm.valid);
    }, 10);
    this.onValueChange(formIndex);
  }

  public onPaste($event, seq): void {
    this.subSink.sink = timer(400).subscribe(() => {
      if (seq === -1) {
        this.commentForm.get('NewComment').setValue($event?.target?.value);
      } else {
        const Oldref = this.commentForm?.get('OldComment') as FormArray;
        Oldref?.controls[seq]?.get('CommentText')?.setValue($event?.target?.value);
      }
      this.maximumCharacters(-2);
    });
  }

  public onInput() {
    this.maximumCharacters(-1);
    this.commonProperties?.inlineError?.next(this.commentForm?.get('NewComment')?.status === 'INVALID' ? true : false);
    this.uiControlService.onUIControlValueChange('NewComments', this.commentForm?.get('NewComment')?.status);
  }

  /**
   * Bug 353606: Patient relations/Risk event : Twisty Icon is retained value while user has removed value.
   * Using change event we can resolve this
   */

  public onValueChange(index: number = 0): void {
    let startAmount = this.maxlen || 32500;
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
      this.textOverflow = false;
      ref?.controls[index]?.setErrors({ maxLength: true });
      this.commentsCSS = 'form-icon-field-invalid';
    } else {
      ref?.controls[index]?.setErrors({ maxLength: null });
      this.commentsCSS = '';
    }
    this.cdRef.detectChanges();
  }

  getCommentStyle() {
    let someClass: string = this.commentsCSS || 'textarea-default';
    if (this.commentForm?.get('NewComment')?.value && this.commentForm?.get('NewComment')?.valid) {
      someClass = someClass?.split('form-icon-field-invalid')?.join('');
    } else if (this.commentForm.get('NewComment')?.value && this.commentForm?.get('NewComment')?.invalid) {
      someClass += ' form-icon-field-invalid';
    }
    return someClass;
  }

  applyFocusShadow(focused: boolean) {
    let fieldInvalid = this.commentStyles?.includes('form-icon-field-invalid');
    this.commentsCSS = this.commentsCSS?.split(' invalid-focus-shadow')?.join('');
    this.commentsCSS = this.commentsCSS?.split(' focus-shadow')?.join('');
    if (focused) {
      this.commentsCSS += fieldInvalid ? ' invalid-focus-shadow' : ' focus-shadow';
    }
  }

  public templateValueChange(event) {
    this.selectedTemplateOID = (event?.detail as number) ?? undefined;
  }

  public addTemplateToComment() {
    if (this.templateFunction && this.selectedTemplateOID) {
      this.subSink.sink = this.coreService
        ?.getCommentTemplateData(this.templateFunction, this.selectedTemplateOID)
        .pipe(
          tap((data: string) => {
            this.commentForm
              ?.get('NewComment')
              ?.patchValue(
                this.commentForm?.get('NewComment')?.value
                  ? this.commentForm?.get('NewComment')?.value + data.split('\r').join('')
                  : data.split('\r').join('')
              );
            this.commentForm?.updateValueAndValidity();
            this.updateValues();
          }),
          finalize(() => {
            this.selectedTemplateOID = undefined;
          })
        )
        .subscribe();
    }
  }

  private adjustResize() {
    this.resizeOb = new ResizeObserver(() => {
      setTimeout(() => {
        this.elemDetails = this.sidebarCommentStatus?.adjustCommentSectionHeight(
          this.elementRef?.nativeElement?.parentElement?.parentElement
        );
        this.adjustCommentHeight();
      }, 10);
    });
    if (this.oldCommentsSection?.nativeElement) this.resizeOb.observe(this.oldCommentsSection.nativeElement);
  }
}
