export const CustomizationTabs = {
  Prompt: ['PromptAlignment', 'DataEntryPrompt', 'PromptID', 'PromptIsBlank'],
  Layout: ['PromptWidth', 'LayoutRow', 'FieldWidth', 'LayoutColumn', 'FieldHeight'],
  Instructions: ['CriteriaInstructions'],
  // Explorer: ['PromptWidth', 'LayoutRow', 'FieldWidth', 'LayoutColumn', 'FieldHeight'],
  Categorical: ['PromptWidth', 'LayoutRow', 'FieldWidth', 'LayoutColumn', 'FieldHeight'],
  Comments: ['PromptWidth', 'LayoutRow', 'FieldWidth', 'LayoutColumn', 'FieldHeight'],
  HTML: ['HTMLCode'],
  'Single/Multi-Select': ['MidicDictionary'],
  Image: ['ImageFile'],
  Line: ['LineColor', 'LineWidth', 'LineAlignment'],
  RadioGroup: ['PromptWidth', 'LayoutRow', 'FieldWidth', 'LayoutColumn', 'FieldHeight'],
  Text: ['TextValidation', 'DefaultAreaCode'],
};
export const GetCustomizationTabs = {
  Prompt: CustomizationTabs.Prompt,
  Layout: CustomizationTabs.Layout,
  Instructions: CustomizationTabs.Instructions,
  // Explorer: CustomizationTabs.Explorer,
  Categorical: CustomizationTabs.Categorical,
  Comments: CustomizationTabs.Comments,

  HTML: CustomizationTabs.HTML,
  Image: CustomizationTabs.Image,
  Line: CustomizationTabs.Line,
  RadioGroup: CustomizationTabs.RadioGroup,
  Text: CustomizationTabs.Text,
};
