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
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
import { NgSelectComponent } from '@ng-select/ng-select';
import { constantRDE } from 'src/cm-core/classes/constant';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';

@Component({
  standalone: false,
  selector: 'cm-app-rde-save-options-tab',
  templateUrl: './rde-save-options-tab.component.html',
  styleUrls: ['./rde-save-options-tab.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RdeSaveOptionsTabComponent implements OnInit, OnChanges {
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
    // D-10 (Task 11.11): typing a URL checks and enables Append Pt. Name; clearing it unchecks and disables
    // it and the Label. A load patches with `emitEvent: false`, so the saved flag wins on open.
    this.saveOptionForm
      ?.get('RDESaveLinkUrl')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((url) => {
        const ptName = this.saveOptionForm?.get('RDESaveLinkPtName');
        const hasUrl = !!String(url ?? '').trim();
        // Only on the empty <-> non-empty transition, so a user who unchecked the box keeps it unchecked
        // while editing the URL.
        const hadUrl = !!ptName?.enabled;
        if (hasUrl !== hadUrl) {
          ptName?.setValue(hasUrl, { emitEvent: false });
          ptName?.markAsDirty();
        }
        this.applyLinkEnablement();
        this.cdRef.markForCheck();
      });
    this.applyLinkEnablement();
  }

  /**
   * D-10 (e): Append Pt. Name and Label are enabled only while the URL is non-empty. The URL's own
   * `validateURL` error does not disable them. The save reads `getRawValue()`, so a disabled box's value
   * is still persisted (CF-018).
   */
  private applyLinkEnablement(): void {
    const hasUrl = !!String(this.saveOptionForm?.get('RDESaveLinkUrl')?.value ?? '').trim();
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
      // S1: a load / pill restore must not fire the D-10 URL subscription, so the saved flag wins.
      this.saveOptionForm?.patchValue(this.theModel ?? {}, { emitEvent: false });
      this.checkedCheckbox = this.theModel?.RDESaveLinkPtName;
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
