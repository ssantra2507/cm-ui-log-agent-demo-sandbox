import {
  Component,
  ViewEncapsulation,
  OnInit,
  Input,
  OnChanges,
  SimpleChanges,
  ElementRef,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  DestroyRef,
  inject,
  ViewChild,
  AfterViewInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { merge } from 'rxjs';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
import { NgSelectComponent } from '@ng-select/ng-select';
import { constantRDE } from 'src/cm-core/classes/constant';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { RdeSaveOptionsTabTestIds } from './rde-save-options-tab.testids';

@Component({
  standalone: false,
  selector: 'cm-app-rde-save-options-tab',
  templateUrl: './rde-save-options-tab.component.html',
  styleUrls: ['./rde-save-options-tab.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RdeSaveOptionsTabComponent implements OnInit, OnChanges, AfterViewInit {
  readonly testIds: Readonly<Record<string, string>> = RdeSaveOptionsTabTestIds;

  rDESaveButtonDisplay: string;
  enableCheck: boolean = false;
  PasteEvent: boolean = false;
  checkboxContainer: string = '';
  customLinkURL: string = '';
  showError: boolean = false;
  @Input() rdeSaveForm: FormGroup;
  @Input() theModel;
  /** Secure comment (Task 11.11, 3.8): `FOCUSCRITERIADEFN.RDESAVETEXT` is configured secure. */
  @Input() secure = false;
  /** The user holds `ESCM` (may override a secure comment). */
  @Input() override = false;

  private maxlen: number = 32500;
  public charCounter: string = `0/${this.maxlen} characters`;
  public saveOptionForm = this.getDefaultFormDefinition();
  public validationError = Utilities.validationError;
  /** constantRDE - constant file for constant values */
  constantRDE = constantRDE;
  searchSelectors = [];
  checkedCheckbox: boolean;
  urlTooltip: boolean = true;
  labelTooltip: boolean = true;
  @ViewChild('ptNameBox') ptNameBox: ElementRef;
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdRef = inject(ChangeDetectorRef);
  constructor(protected fb: FormBuilder, protected customValidators: CMValidators, private elementRef: ElementRef) {}
  isIOSDevice = isIOSDevice;

  ngOnInit(): void {
    this.searchSelectors = [
      {
        text: 'Close RDE',
        key: 'CloseRDE',
      },
      {
        text: 'Make Another Entry',
        key: 'MakeAnotherEntry',
      },
      {
        text: 'Make Another Entry & Close RDE',
        key: 'MakeAnotherEntryCloseRDE',
      },
    ];
    this.rdeSaveOptions?.addControl('rdeSaveOptions', new FormGroup(this.saveOptionForm.controls));
    this.classToggleRDE(this.isIOSDevice());
    const urlControl = this.saveOptionForm?.get('RDESaveLinkUrl');
    // Enablement follows the URL on every change (user edit or load). `setInquiryMode` enables/disables
    // the whole of `theForm` after load, which would otherwise undo it (Label/Append editable in
    // read-only, or enabled with no URL) - hence `statusChanges` too.
    merge(urlControl?.valueChanges, urlControl?.statusChanges)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.applyLinkEnablement();
        this.cdRef.markForCheck();
      });
    this.applyLinkEnablement();
  }

  ngAfterViewInit(): void {
    this.syncPtNameBox();
  }

  /**
   * D-10 (Task 11.11), legacy `txtSaveLinkUrl_TextChanged` (`Focus/UserFormDefinition.vb:22109`): every user
   * edit that leaves the URL non-empty checks Append Pt. Name; clearing the URL entirely unchecks it (AC:
   * "Remove URL after it has been entered"). Bound to the native `input` event (typing, paste, delete) rather
   * than `valueChanges`, because `cm-text` also pushes a value change when a load writes the saved URL into
   * it, and a load must show the saved flag.
   */
  onUrlInput(): void {
    this.setPtName(!!String(this.saveOptionForm?.get('RDESaveLinkUrl')?.value ?? '').trim(), true);
    this.applyLinkEnablement();
  }

  /** Sets Append Pt. Name on the control and on the `sympl-check-box` element itself. */
  private setPtName(checked: boolean, markDirty: boolean): void {
    const control = this.saveOptionForm?.get('RDESaveLinkPtName');
    if (control?.value !== checked) {
      control?.setValue(checked, { emitEvent: false });
      if (markDirty) {
        control?.markAsDirty();
      }
    }
    this.syncPtNameBox();
    this.cdRef.markForCheck();
  }

  /**
   * The `[value]` binding alone does not reliably reach the Stencil element (it skips a re-bind of an
   * unchanged expression even after the box was clicked), so the element is written directly as well.
   */
  private syncPtNameBox(): void {
    const box = this.ptNameBox?.nativeElement;
    if (box) {
      box.value = !!this.saveOptionForm?.get('RDESaveLinkPtName')?.value;
    }
  }

  /**
   * D-10 (e): Append Pt. Name and Label are enabled only while the URL is non-empty and the URL itself is
   * enabled (a disabled URL means the form is read-only). The URL's own `validateURL` error does not
   * disable them. The save reads `getRawValue()`, so a disabled box's value is still persisted (CF-018).
   */
  private applyLinkEnablement(): void {
    const urlControl = this.saveOptionForm?.get('RDESaveLinkUrl');
    const hasUrl = !urlControl?.disabled && !!String(urlControl?.value ?? '').trim();
    ['RDESaveLinkPtName', 'RDESaveLinkLabel'].forEach((name) => {
      const control = this.saveOptionForm?.get(name);
      if (hasUrl && control?.disabled) {
        control.enable({ emitEvent: false });
      } else if (!hasUrl && control?.enabled) {
        control.disable({ emitEvent: false });
      }
    });
  }
  Closedropdown(select: NgSelectComponent) {
    select.close();
  }
  capturePotrait() {
    if (window.innerWidth < window.innerHeight) {
      return true;
    } else {
      return false;
    }
  }
  classToggleRDE(tabdevice) {
    this.checkboxContainer = tabdevice ? '' : 'checkbox-text-web';
    this.customLinkURL = tabdevice ? '' : 'customLinkWidth-web';
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes?.theModel) {
      this.saveOptionForm?.patchValue(this.theModel ?? {}, { emitEvent: false });
      // On load the box shows exactly the saved `RDESaveLinkPtName` (set last, after the URL write).
      const saved = this.theModel?.RDESaveLinkPtName;
      this.checkedCheckbox = saved === true || saved === 'true' || saved === 'Y';
      this.setPtName(this.checkedCheckbox, false);
      this.applyLinkEnablement();
      if (this.theModel === undefined) {
        /*Set Default value*/
        this.saveOptionForm?.get('RDESaveButtonDisplay')?.setValue('MakeAnotherEntry');
      }
      this.rdeSaveForm?.markAsPristine();
    }
    this.showError = true;
  }
  protected getDefaultFormDefinition(): FormGroup {
    return this.fb.group({
      // D-12: the URL is free text written to Cache, so it gets the invalid-character check too.
      RDESaveLinkUrl: new FormControl('', [
        this.customValidators.validateURL(),
        this.customValidators.noInvalidCacheCharacters(),
      ]),
      RDESaveLinkLabel: new FormControl('', {
        validators: [this.customValidators.noInvalidCacheCharacters()],
      }),
      RDESaveButtonDisplay: new FormControl(null),
      RDESaveText: ['', [this.customValidators.noInvalidCacheCharacters()]],
      RDESaveLinkPtName: new FormControl(false),
    });
  }
  get rdeSaveOptions() {
    return this.rdeSaveForm?.get('rdeSaveOptions') as FormGroup;
  }

  /** `sympl-check-box` `(symplvalue)`; legacy `MakeFormDirty` on every toggle. */
  checkbox(event) {
    const checked = event?.detail?.value ?? event?.detail ?? event?.currentTarget?.checked;
    const control = this.saveOptionForm?.get('RDESaveLinkPtName');
    control?.setValue(!!checked);
    control?.markAsDirty();
  }
  checkSpelling() {
    Utilities.refreshKeyotiControls();
  }

  disableTooltip(type, selector) {
    let cm_TooltipElement = this.elementRef?.nativeElement?.querySelector('.' + selector);
    if (type === 'url') {
      this.urlTooltip = cm_TooltipElement?.offsetWidth >= cm_TooltipElement?.scrollWidth;
    } else {
      this.labelTooltip = cm_TooltipElement?.offsetWidth >= cm_TooltipElement?.scrollWidth;
    }
  }

  public saveOptionsSelected(event, controlLabel) {
    if (this.saveOptionForm?.controls[controlLabel]?.value !== event?.detail) {
      const fa = this.saveOptionForm?.controls?.[controlLabel];
      fa?.setValue(event?.detail);
      fa?.markAsTouched();
      fa?.markAsDirty();
    }
  }
}
