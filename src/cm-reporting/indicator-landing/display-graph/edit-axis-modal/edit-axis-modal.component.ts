import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  OnInit,
  Output,
  EventEmitter,
  ViewChild,
} from '@angular/core';
import {
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  FONT_FAMILY_OPTIONS,
  ALIGNMENT_OPTIONS,
  FONT_STYLE_OPTIONS,
  ANGLE_OPTIONS,
  FONT_SIZE_UNIT_OPTIONS,
  FORMAT_OPTIONS,
  TITLE_DESCRIPTIONS,
  LABEL_DESCRIPTIONS,
  SCALE_DESCRIPTIONS,
  DescriptionItem,
} from './edit-axis-modal.constants';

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
  fontSizeUnit: string;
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
  labelFontSizeUnit: string;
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
  fontSizeUnit: FormControl<string | null>;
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
  labelFontSizeUnit: FormControl<string | null>;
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
  @ViewChild('modal') modalRef!: ElementRef<HTMLSymplModalElement>;
  @Output() saveData = new EventEmitter<EditAxisTabData[]>();

  activeTabIndex = 0;
  public validationError = Utilities.validationError;

  // Dynamic description state
  titleDesc: DescriptionItem = { title: 'Alignment', text: 'Determines alignment of title text.' };
  labelDesc: DescriptionItem = { title: 'Angle', text: 'Determines the angle of the axis labels.' };
  scaleDesc: DescriptionItem = { title: 'Automatic Scaling', text: 'Determines if scale properties are determined automatically.' };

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

  fontFamilyOptions = FONT_FAMILY_OPTIONS;
  alignmentOptions = ALIGNMENT_OPTIONS;
  fontStyleOptions = FONT_STYLE_OPTIONS;
  angleOptions = ANGLE_OPTIONS;
  fontSizeUnitOptions = FONT_SIZE_UNIT_OPTIONS;
  formatOptions = FORMAT_OPTIONS;

  private static readonly DEFAULT_TITLE: AxisTitleData = {
    text: '',
    alignment: 'center',
    textColor: '#292e35',
    fontFamily: 'Tahoma',
    fontStyle: 'regular',
    fontSize: '8.25',
    fontSizeUnit: 'point',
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
      labelFontSize: '8.25',
      labelFontSizeUnit: 'point',
      labelBold: false,
      labelItalic: false,
      labelUnderline: false,
      labelStrikeout: false,
      labelTextColor: '#292e35',
      automaticScaling: true,
      scaleMinimum: '',
      scaleMaximum: '',
      scaleTickInterval: '',
      scaleDecimals: '',
      scaleFormat: 'number',
    };
  }

  initialData: EditAxisTabData[] = [
    EditAxisModalComponent.defaultTabData(),
    EditAxisModalComponent.defaultTabData(),
  ];

  tabForms: FormGroup<TabFormControls>[] = [];

  constructor(
    private fb: FormBuilder,
    private toastService: ToastNotificationService
  ) {
    this.tabForms = this.tabs.map(() => this.createTabForm());
  }

  private createTabForm(): FormGroup<TabFormControls> {
    return this.fb.group({
      titles: this.fb.array(
        Array.from({ length: 3 }, () => this.createTitleGroup())
      ),
      labelAngle: ['0'],
      labelStaggered: [false],
      labelFontFamily: ['Tahoma'],
      labelFontStyle: ['regular'],
      labelFontSize: ['8.25'],
      labelFontSizeUnit: ['point'],
      labelBold: [false],
      labelItalic: [false],
      labelUnderline: [false],
      labelStrikeout: [false],
      labelTextColor: ['#292e35'],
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
      textColor: [d.textColor],
      fontFamily: [d.fontFamily],
      fontStyle: [d.fontStyle],
      fontSize: [d.fontSize],
      fontSizeUnit: [d.fontSizeUnit],
      bold: [d.bold],
      italic: [d.italic],
      underline: [d.underline],
      strikeout: [d.strikeout],
    });
  }

  ngOnInit(): void {
    this.tabForms.forEach((form, index) => {
      const data =
        this.initialData[index] ||
        EditAxisModalComponent.defaultTabData();

      // Rebuild titles FormArray
      const titlesArray = form.controls.titles;
      titlesArray.clear();
      (data.titles || EditAxisModalComponent.defaultTitles()).forEach(
        (titleData: AxisTitleData) => {
          titlesArray.push(this.createTitleGroup(titleData));
        }
      );

      // Patch non-title fields
      form.patchValue({
        labelAngle: data.labelAngle,
        labelStaggered: data.labelStaggered,
        labelFontFamily: data.labelFontFamily,
        labelFontStyle: data.labelFontStyle,
        labelFontSize: data.labelFontSize,
        labelFontSizeUnit: data.labelFontSizeUnit,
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

  updateTitleFormValue(
    tabIndex: number,
    titleIndex: number,
    controlName: string,
    value: string
  ): void {
    const titlesArray = this.tabForms[tabIndex].controls.titles;
    const titleGroup = titlesArray.at(titleIndex);
    titleGroup.get(controlName)?.setValue(value);
    this.tabForms[tabIndex].markAsDirty();
  }

  updateAllTitlesFormat(
    tabIndex: number,
    controlName: string,
    value: string
  ): void {
    const titlesArray = this.tabForms[tabIndex].controls.titles;
    titlesArray.controls.forEach((titleGroup) => {
      titleGroup.get(controlName)?.setValue(value);
    });
    this.tabForms[tabIndex].markAsDirty();
  }

  updateAllTitlesCheckbox(
    tabIndex: number,
    controlName: string,
    checked: boolean
  ): void {
    const titlesArray = this.tabForms[tabIndex].controls.titles;
    titlesArray.controls.forEach((titleGroup) => {
      titleGroup.get(controlName)?.setValue(checked);
    });
    this.tabForms[tabIndex].markAsDirty();
  }

  updateFormValue(
    tabIndex: number,
    controlName: string,
    value: string
  ): void {
    const form = this.tabForms[tabIndex];
    form.get(controlName)?.setValue(value);
    form.markAsDirty();
  }

  updateCheckboxValue(
    tabIndex: number,
    controlName: string,
    checked: boolean
  ): void {
    const form = this.tabForms[tabIndex];
    form.get(controlName)?.setValue(checked);
    form.markAsDirty();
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
      this.toastService.ErrorToast(
        'Validation Error',
        'Please fix the errors in all tabs'
      );
      return;
    }

    const results: EditAxisTabData[] = this.tabForms.map((form) =>
      form.getRawValue() as EditAxisTabData
    );

    this.saveData.emit(results);
    this.modalRef.nativeElement.close();
  }

  selectedTabWithInfo(selected: { detail?: { name?: string } }): void {
    const name = selected?.detail?.name?.toLowerCase();

    this.activeTabIndex = this.tabs.findIndex(
      (tab) => tab.name.toLowerCase() === name
    );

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
}
