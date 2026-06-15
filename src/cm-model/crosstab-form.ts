import { DictItem, Dictionary } from 'projects/cm-midas-api';

/**
 * Form data structure that matches API response format for easy serialization
 * This structure maintains the API shape while adding UI state management
 */
export interface CrossTabFormData {
  CrossTabCount: string;
  CrossTabDict?: DictItem;
  CrossTabDictNumber?: Dictionary;
  CrossTabEntries: Array<{
    CrossTabDictEntry?: DictItem;
    CrossTabEntry?: string;
  }>;
  CrossTabType: string;
  CrossTabVar?: DictItem;
  // UI-only field for checkbox state
  isSelected: boolean;
}
