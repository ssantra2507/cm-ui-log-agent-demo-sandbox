export interface DropdownOption {
  key: string;
  text: string;
}

export const FONT_FAMILY_OPTIONS: DropdownOption[] = [
  // Sans-serif fonts (recommended for charts)
  { key: 'Lato', text: 'Lato' },
  { key: 'Arial', text: 'Arial' },
  { key: 'Helvetica', text: 'Helvetica' },
  { key: 'Helvetica Neue', text: 'Helvetica Neue' },
  { key: 'Verdana', text: 'Verdana' },
  { key: 'Tahoma', text: 'Tahoma' },
  { key: 'Trebuchet MS', text: 'Trebuchet MS' },
  { key: 'Segoe UI', text: 'Segoe UI' },
  { key: 'Arial Black', text: 'Arial Black' },
  { key: 'Impact', text: 'Impact' },
  { key: 'Calibri', text: 'Calibri' },
  { key: 'Century Gothic', text: 'Century Gothic' },
  { key: 'Futura', text: 'Futura' },
  { key: 'Gill Sans', text: 'Gill Sans' },
  { key: 'Geneva', text: 'Geneva' },

  // Serif fonts
  { key: 'Times New Roman', text: 'Times New Roman' },
  { key: 'Georgia', text: 'Georgia' },
  { key: 'Garamond', text: 'Garamond' },
  { key: 'Palatino', text: 'Palatino' },
  { key: 'Baskerville', text: 'Baskerville' },
  { key: 'Cambria', text: 'Cambria' },
  { key: 'Book Antiqua', text: 'Book Antiqua' },
  { key: 'Didot', text: 'Didot' },
  { key: 'Bodoni MT', text: 'Bodoni MT' },

  // Monospace fonts
  { key: 'Courier New', text: 'Courier New' },
  { key: 'Courier', text: 'Courier' },
  { key: 'Lucida Console', text: 'Lucida Console' },
  { key: 'Monaco', text: 'Monaco' },
  { key: 'Consolas', text: 'Consolas' },

  // Display fonts
  { key: 'Comic Sans MS', text: 'Comic Sans MS' },
  { key: 'Brush Script MT', text: 'Brush Script MT' },
  { key: 'Papyrus', text: 'Papyrus' },
];

export const ALIGNMENT_OPTIONS: DropdownOption[] = [
  { key: 'left', text: 'LeftOrBottom' },
  { key: 'center', text: 'Center' },
  { key: 'right', text: 'RightOrTop' },
];

export const FONT_STYLE_OPTIONS: DropdownOption[] = [
  { key: 'regular', text: 'Regular' },
  { key: 'bold', text: 'Bold' },
  { key: 'italic', text: 'Italic' },
  { key: 'boldItalic', text: 'Bold Italic' },
];

export const ANGLE_OPTIONS: DropdownOption[] = [
  { key: '0', text: 'Horizontal' },
  { key: '45', text: 'Degrees_45' },
  { key: '90', text: 'Vertical' },
];

export const FORMAT_OPTIONS: DropdownOption[] = [
  { key: 'number', text: 'Number' },
  { key: 'percentage', text: 'Percentage' },
  { key: 'currency', text: 'Currency' },
  { key: 'scientific', text: 'Scientific' },
];

export interface DescriptionItem {
  title: string;
  text: string;
}

export interface DescriptionMap {
  [field: string]: DescriptionItem;
}

export const TITLE_DESCRIPTIONS: DescriptionMap = {
  text_0: { title: 'Title 1', text: 'Determines first line of axis title.' },
  text_1: { title: 'Title 2', text: 'Determines second line of axis title.' },
  text_2: { title: 'Title 3', text: 'Determines third line of axis title.' },
  alignment: { title: 'Alignment', text: 'Determines alignment of title text.' },
  textColor: { title: 'Text Color', text: 'Determines color of title text.' },
  fontFamily: { title: 'Font', text: 'Determines font of title text.' },
  fontStyle: { title: 'Font Style', text: 'Determines font style of title text.' },
  fontSize: { title: 'Size', text: 'Determines font size of title text.' },
  bold: { title: 'Bold', text: 'Determines if title text is bold.' },
  italic: { title: 'Italic', text: 'Determines if title text is italic.' },
  underline: { title: 'Underline', text: 'Determines if title text is underlined.' },
  strikeout: { title: 'Strikeout', text: 'Determines if title text has strikeout effect.' },
};

export const LABEL_DESCRIPTIONS: DescriptionMap = {
  angle: { title: 'Angle', text: 'Determines the angle of the axis labels.' },
  staggered: { title: 'Staggered', text: 'Determines if axis labels are staggered.' },
  fontFamily: { title: 'Font Family', text: 'Determines font family of axis labels.' },
  fontStyle: { title: 'Font Style', text: 'Determines font of axis labels Text' },
  fontSize: { title: 'Font Size', text: 'Determines font size of axis labels.' },
  bold: { title: 'Bold', text: 'Determines if axis label text is bold.' },
  italic: { title: 'Italic', text: 'Determines if axis label text is italic.' },
  underline: { title: 'Underline', text: 'Determines if axis label text is underlined.' },
  strikeout: { title: 'Strikeout', text: 'Determines if axis label text has strikeout effect.' },
  textColor: { title: 'Text Color', text: 'Determines color of axis label Text.' },
};

export const SCALE_DESCRIPTIONS: DescriptionMap = {
  automaticScaling: {
    title: 'Automatic Scaling',
    text: 'Determines if scale properties are determined automatically.',
  },
  minimum: { title: 'Minimum', text: 'Determines minimum value on axis.' },
  maximum: { title: 'Maximum', text: 'Determines maximum value on axis.' },
  step: { title: 'Step', text: 'Determines the increment value for each tick of the axis.' },
  decimals: { title: 'Decimals', text: 'Determines the number of decimal if the axis value is numeric.(0-10)' },
  format: { title: 'Format', text: 'Determines format of axis value.' },
};
