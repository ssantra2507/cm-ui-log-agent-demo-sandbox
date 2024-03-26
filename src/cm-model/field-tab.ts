export const CustomizationTabs = {
  Prompt: ['PromptAlignment', 'DataEntryPrompt', 'PromptID', 'PromptIsBlank'],
  Layout: ['PromptWidth', 'LayoutRow', 'FieldWidth', 'LayoutColumn', 'FieldHeight'],
  Instructions: ['CriteriaInstructions'],
  CategoricalFields: ['LowValue', 'HiValue', 'CodedValue', 'DisplayValue'],
  Comments: ['PromptWidth', 'LayoutRow', 'FieldWidth', 'LayoutColumn', 'FieldHeight'],
  HTML: ['HTMLCode'],
  'Single/Multi-Select': ['MidicDictionary', 'SubCriteria', 'SubCriteriaBeginWith', 'SubCriteriaEndWith'],
  Image: ['ImageFile'],
  Line: ['LineColor', 'LineWidth', 'LineAlignment'],
  RadioGroups: ['RadioButtonLabel', 'RadioButtonValue'],
  Text: ['TextValidation', 'DefaultAreaCode'],
};
export const GetCustomizationTabs = {
  Prompt: CustomizationTabs.Prompt,
  Layout: CustomizationTabs.Layout,
  Instructions: CustomizationTabs.Instructions,
  Categorical: CustomizationTabs.CategoricalFields,
  Comments: CustomizationTabs.Comments,

  HTML: CustomizationTabs.HTML,
  Image: CustomizationTabs.Image,
  Line: CustomizationTabs.Line,
  'Radio Group': CustomizationTabs.RadioGroups,
  Text: CustomizationTabs.Text,
};
