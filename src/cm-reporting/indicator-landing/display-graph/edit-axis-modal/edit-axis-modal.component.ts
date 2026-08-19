import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  Input,
  OnInit,
  Output,
  EventEmitter,
  ViewChild,
} from '@angular/core';
import { FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { GRAPH_COLORS } from '../graph.constants';
import {
  FONT_FAMILY_OPTIONS,
  ALIGNMENT_OPTIONS,
  FONT_STYLE_OPTIONS,
  ANGLE_OPTIONS,
  FORMAT_OPTIONS,
  TITLE_DESCRIPTIONS,
  LABEL_DESCRIPTIONS,
  SCALE_DESCRIPTIONS,
  DescriptionItem,
} from './edit-axis-modal.constants';
import { EditAxisModalTestIds } from './edit-axis-modal.testids';

interface HTMLSymplModalElement extends HTMLElement {
  open(): void;
  close(): void;
}

export interface AxisTitleData {
  text: string;
  alignment: string;
  textColor: string;
  fontFamily: string;
  fontStyle: string;
  fontSize: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikeout: boolean;
}

export interface EditAxisTabData {
  titles: AxisTitleData[];
  labelAngle: string;
  labelStaggered: boolean;
  labelFontFamily: string;
  labelFontStyle: string;
  labelFontSize: string;
  labelBold: boolean;
  labelItalic: boolean;
  labelUnderline: boolean;
  labelStrikeout: boolean;
  labelTextColor: string;
  automaticScaling: boolean;
  scaleMinimum: string;
  scaleMaximum: string;
  scaleTickInterval: string;
  scaleDecimals: string;
  scaleFormat: string;
}

export interface TabConfig {
  name: string;
  key: string;
}

interface TitleFormControls {
  text: FormControl<string | null>;
  alignment: FormControl<string | null>;
  textColor: FormControl<string | null>;
  fontFamily: FormControl<string | null>;
  fontStyle: FormControl<string | null>;
  fontSize: FormControl<string | null>;
  bold: FormControl<boolean | null>;
  italic: FormControl<boolean | null>;
  underline: FormControl<boolean | null>;
  strikeout: FormControl<boolean | null>;
}

interface TabFormControls {
  titles: FormArray<FormGroup<TitleFormControls>>;
  labelAngle: FormControl<string | null>;
  labelStaggered: FormControl<boolean | null>;
  labelFontFamily: FormControl<string | null>;
  labelFontStyle: FormControl<string | null>;
  labelFontSize: FormControl<string | null>;
  labelBold: FormControl<boolean | null>;
  labelItalic: FormControl<boolean | null>;
  labelUnderline: FormControl<boolean | null>;
  labelStrikeout: FormControl<boolean | null>;
  labelTextColor: FormControl<string | null>;
  automaticScaling: FormControl<boolean | null>;
  scaleMinimum: FormControl<string | null>;
  scaleMaximum: FormControl<string | null>;
  scaleTickInterval: FormControl<string | null>;
  scaleDecimals: FormControl<string | null>;
  scaleFormat: FormControl<string | null>;
}

@Component({
  selector: 'cm-app-edit-axis-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './edit-axis-modal.component.html',
  styleUrl: './edit-axis-modal.component.scss',
})
export class EditAxisModalComponent implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = EditAxisModalTestIds;


  @ViewChild('modal') modalRef!: ElementRef<HTMLSymplModalElement>;
  @Input() chartMinMax: { min: number; max: number; step: number } = { min: 0, max: 0, step: 0 };
  @Output() saveData = new EventEmitter<EditAxisTabData[]>();

  activeTabIndex = 0;
  public validationError = Utilities.validationError;

  // Dynamic description state
  titleDesc: DescriptionItem = { title: 'Alignment', text: 'Determines alignment of title text.' };
  labelDesc: DescriptionItem = { title: 'Angle', text: 'Determines the angle of the axis labels.' };
  scaleDesc: DescriptionItem = {
    title: 'Automatic Scaling',
    text: 'Determines if scale properties are determined automatically.',
  };

  private readonly titleDescriptions = TITLE_DESCRIPTIONS;
  private readonly labelDescriptions = LABEL_DESCRIPTIONS;
  private readonly scaleDescriptions = SCALE_DESCRIPTIONS;

  setTitleDesc(field: string, titleIndex?: number): void {
    const key = field === 'text' && titleIndex !== undefined ? `text_${titleIndex}` : field;
    this.titleDesc = this.titleDescriptions[key] || this.titleDesc;
  }

  setLabelDesc(field: string): void {
    this.labelDesc = this.labelDescriptions[field] || this.labelDesc;
  }

  setScaleDesc(field: string): void {
    this.scaleDesc = this.scaleDescriptions[field] || this.scaleDesc;
  }

  tabs: TabConfig[] = [
    { name: 'Value Axis', key: 'valueAxis' },
    { name: 'Time Line Axis', key: 'timeLineAxis' },
  ];

  fontFamilyOptions = [...FONT_FAMILY_OPTIONS].sort((a, b) => a.text.localeCompare(b.text));
  alignmentOptions = ALIGNMENT_OPTIONS;
  fontStyleOptions = FONT_STYLE_OPTIONS;
  angleOptions = ANGLE_OPTIONS;
  formatOptions = FORMAT_OPTIONS;

  private static readonly DEFAULT_TITLE: AxisTitleData = {
    text: '',
    alignment: 'center',
    textColor: GRAPH_COLORS.TEXT_PRIMARY as string,
    fontFamily: 'Tahoma',
    fontStyle: 'regular',
    fontSize: '8.25',
    bold: false,
    italic: false,
    underline: false,
    strikeout: false,
  };

  private static defaultTitles(): AxisTitleData[] {
    return Array.from({ length: 3 }, () => ({ ...EditAxisModalComponent.DEFAULT_TITLE }));
  }

  private static defaultTabData(): EditAxisTabData {
    return {
      titles: EditAxisModalComponent.defaultTitles(),
      labelAngle: '0',
      labelStaggered: false,
      labelFontFamily: 'Tahoma',
      labelFontStyle: 'regular',
      labelFontSize: '12',
      labelBold: false,
      labelItalic: false,
      labelUnderline: false,
      labelStrikeout: false,
      labelTextColor: GRAPH_COLORS.TEXT_SECONDARY as string,
      automaticScaling: true,
      scaleMinimum: '',
      scaleMaximum: '',
      scaleTickInterval: '',
      scaleDecimals: '',
      scaleFormat: 'number',
    };
  }

  initialData: EditAxisTabData[] = [EditAxisModalComponent.defaultTabData(), EditAxisModalComponent.defaultTabData()];

  tabForms: FormGroup<TabFormControls>[] = [];

  constructor(private fb: FormBuilder, private toastService: ToastNotificationService) {
    this.tabForms = this.tabs.map(() => this.createTabForm());
  }

  private createTabForm(): FormGroup<TabFormControls> {
    return this.fb.group({
      titles: this.fb.array(Array.from({ length: 3 }, () => this.createTitleGroup())),
      labelAngle: ['0'],
      labelStaggered: [false],
      labelFontFamily: ['Tahoma'],
      labelFontStyle: ['regular'],
      labelFontSize: ['12', [Validators.min(6), Validators.max(40), Validators.pattern(/^\d*\.?\d*$/)]],
      labelBold: [false],
      labelItalic: [false],
      labelUnderline: [false],
      labelStrikeout: [false],
      labelTextColor: [
        GRAPH_COLORS.TEXT_SECONDARY as string,
        [Validators.pattern(/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/)],
      ],
      automaticScaling: [true],
      scaleMinimum: ['', [Validators.pattern(/^-?\d*\.?\d*$/)]],
      scaleMaximum: ['', [Validators.pattern(/^-?\d*\.?\d*$/)]],
      scaleTickInterval: ['', [Validators.pattern(/^\d*\.?\d*$/)]],
      scaleDecimals: ['', [Validators.pattern(/^\d*$/), Validators.pattern(/^([0-9]|10)?$/)]],
      scaleFormat: ['number'],
    });
  }

  private createTitleGroup(data?: AxisTitleData): FormGroup<TitleFormControls> {
    const d = data || EditAxisModalComponent.DEFAULT_TITLE;
    return this.fb.group({
      text: [d.text, [Validators.maxLength(100)]],
      alignment: [d.alignment],
      textColor: [d.textColor, [Validators.pattern(/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/)]],
      fontFamily: [d.fontFamily],
      fontStyle: [d.fontStyle],
      fontSize: [d.fontSize, [Validators.min(6), Validators.max(40), Validators.pattern(/^\d*\.?\d*$/)]],
      bold: [d.bold],
      italic: [d.italic],
      underline: [d.underline],
      strikeout: [d.strikeout],
    });
  }

  ngOnInit(): void {
    this.tabForms.forEach((form, index) => {
      const data = this.initialData[index] || EditAxisModalComponent.defaultTabData();

      // Rebuild titles FormArray
      const titlesArray = form.controls.titles;
      titlesArray.clear();
      (data.titles || EditAxisModalComponent.defaultTitles()).forEach((titleData: AxisTitleData) => {
        titlesArray.push(this.createTitleGroup(titleData));
      });

      // Patch non-title fields
      form.patchValue({
        labelAngle: data.labelAngle,
        labelStaggered: data.labelStaggered,
        labelFontFamily: data.labelFontFamily,
        labelFontStyle: data.labelFontStyle,
        labelFontSize: data.labelFontSize,
        labelBold: data.labelBold,
        labelItalic: data.labelItalic,
        labelUnderline: data.labelUnderline,
        labelStrikeout: data.labelStrikeout,
        labelTextColor: data.labelTextColor,
        automaticScaling: data.automaticScaling,
        scaleMinimum: data.scaleMinimum,
        scaleMaximum: data.scaleMaximum,
        scaleTickInterval: data.scaleTickInterval,
        scaleDecimals: data.scaleDecimals,
        scaleFormat: data.scaleFormat,
      });

      // If automatic scaling is off, populate min/max/step from chart values
      if (!data.automaticScaling && this.chartMinMax) {
        if (!data.scaleMinimum) {
          form.get('scaleMinimum')?.setValue(String(this.chartMinMax.min));
        }
        if (!data.scaleMaximum) {
          form.get('scaleMaximum')?.setValue(String(this.chartMinMax.max));
        }
        if (!data.scaleTickInterval && this.chartMinMax.step) {
          form.get('scaleTickInterval')?.setValue(String(this.chartMinMax.step));
        }
      }

      form.markAsPristine();
      form.markAsUntouched();
    });
  }

  getTitleControls(tabIndex: number): FormGroup<TitleFormControls>[] {
    return this.tabForms[tabIndex].controls.titles.controls;
  }

  getTitleValue(tabIndex: number, titleIndex: number, field: string): string | boolean | null {
    return (this.tabForms[tabIndex].controls.titles.at(titleIndex).get(field)?.value as string | boolean) ?? null;
  }

  updateTitleFormValue(tabIndex: number, titleIndex: number, controlName: string, value: string): void {
    const titlesArray = this.tabForms[tabIndex].controls.titles;
    const titleGroup = titlesArray.at(titleIndex);
    titleGroup.get(controlName)?.setValue(value);
    this.tabForms[tabIndex].markAsDirty();
  }

  updateAllTitlesFormat(tabIndex: number, controlName: string, value: string): void {
    const titlesArray = this.tabForms[tabIndex].controls.titles;
    titlesArray.controls.forEach((titleGroup) => {
      titleGroup.get(controlName)?.setValue(value);
    });
    this.tabForms[tabIndex].markAsDirty();
  }

  updateAllTitlesCheckbox(tabIndex: number, controlName: string, checked: boolean): void {
    const titlesArray = this.tabForms[tabIndex].controls.titles;
    titlesArray.controls.forEach((titleGroup) => {
      titleGroup.get(controlName)?.setValue(checked);
    });
    this.tabForms[tabIndex].markAsDirty();
  }

  updateFormValue(tabIndex: number, controlName: string, value: string): void {
    const form = this.tabForms[tabIndex];
    form.get(controlName)?.setValue(value);
    form.markAsDirty();

    // Recalculate step when min or max changes and automatic scaling is off
    if ((controlName === 'scaleMinimum' || controlName === 'scaleMaximum') && !form.get('automaticScaling')?.value) {
      this.recalculateStep(form);
    }

    // For Time Line Axis (tab 1): If angle is set to 45 or Vertical (90), uncheck Staggered
    if (tabIndex === 1 && controlName === 'labelAngle' && (value === '45' || value === '90')) {
      form.get('labelStaggered')?.setValue(false);
    }
  }

  updateCheckboxValue(tabIndex: number, controlName: string, checked: boolean): void {
    const form = this.tabForms[tabIndex];
    form.get(controlName)?.setValue(checked);
    form.markAsDirty();

    // When automatic scaling is unchecked, populate min/max from chart values
    if (controlName === 'automaticScaling' && !checked) {
      if (this.chartMinMax) {
        form.get('scaleMinimum')?.setValue(String(this.chartMinMax.min));
        form.get('scaleMaximum')?.setValue(String(this.chartMinMax.max));
        if (this.chartMinMax.step) {
          form.get('scaleTickInterval')?.setValue(String(this.chartMinMax.step));
        }
      }
    }

    // When automatic scaling is checked, clear min/max/step
    if (controlName === 'automaticScaling' && checked) {
      form.get('scaleMinimum')?.setValue('');
      form.get('scaleMaximum')?.setValue('');
      form.get('scaleTickInterval')?.setValue('');
    }

    // For Time Line Axis (tab 1): If Staggered is checked, set angle to Horizontal (0)
    if (tabIndex === 1 && controlName === 'labelStaggered' && checked) {
      form.get('labelAngle')?.setValue('0');
    }
  }

  private recalculateStep(form: FormGroup): void {
    const min = parseFloat(form.get('scaleMinimum')?.value) || 0;
    const max = parseFloat(form.get('scaleMaximum')?.value) || 0;
    const step = this.calculateTickInterval(min, max);
    form.get('scaleTickInterval')?.setValue(String(step));
  }

  /**
   * Calculate tick interval using the same 'nice numbers' algorithm DevExtreme uses.
   * Produces ~10 evenly spaced ticks with round step values (1, 2, 2.5, 5 * 10^n).
   */
  private calculateTickInterval(min: number, max: number): number {
    const range = max - min;
    if (range <= 0) return 1;
    const desiredTicks = 10;
    const roughStep = range / desiredTicks;
    const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
    const normalized = roughStep / magnitude;
    let niceStep: number;
    if (normalized <= 1) niceStep = 1;
    else if (normalized <= 2) niceStep = 2;
    else if (normalized <= 2.5) niceStep = 2.5;
    else if (normalized <= 5) niceStep = 5;
    else niceStep = 10;
    return niceStep * magnitude;
  }

  open(): void {
    this.modalRef.nativeElement.open();
  }

  onCancel(): void {
    this.modalRef.nativeElement.close();
  }

  onSave(): void {
    const anyInvalid = this.tabForms.some((form) => form.invalid);

    if (anyInvalid) {
      this.toastService.ErrorToast('Validation Error', 'Please fix the errors in all tabs');
      return;
    }

    const results: EditAxisTabData[] = this.tabForms.map((form) => form.getRawValue() as EditAxisTabData);

    this.saveData.emit(results);
    this.modalRef.nativeElement.close();
  }

  selectedTabWithInfo(selected: { detail?: { name?: string } }): void {
    const name = selected?.detail?.name?.toLowerCase();

    this.activeTabIndex = this.tabs.findIndex((tab) => tab.name.toLowerCase() === name);

    if (this.activeTabIndex === -1) {
      this.activeTabIndex = 0;
    }
  }

  get isAnyFormDirty(): boolean {
    return this.tabForms.some((form) => form.dirty);
  }

  get areAllFormsValid(): boolean {
    return this.tabForms.every((form) => form.valid);
  }

  isStaggeredDisabled(tabIndex: number): boolean {
    // For Time Line Axis (tab 1): Disable Staggered when angle is 45 or Vertical (90)
    if (tabIndex === 1) {
      const angle = this.tabForms[tabIndex].get('labelAngle')?.value;
      return angle === '45' || angle === '90';
    }
    return false;
  }
}
