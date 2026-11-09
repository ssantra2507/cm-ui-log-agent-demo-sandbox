import {
  constantRDE,
  constantRDEParameter,
  constantNumber,
  constantFocusDefinition,
  constantSubTabs,
  quickMenu,
  deleteFMsg,
  warningMessages,
  fieldsTabComponentText,
  placeHolderText,
  defTypeArray,
  pageNotFound,
  TrackingLinkMessages,
  constantMedicalRecordsDefinition,
} from './constant';

describe('constant classes', () => {
  // -------------------------------------------------------
  // constantRDE
  // -------------------------------------------------------
  describe('constantRDE', () => {
    it('should have riskRDE', () => {
      expect(constantRDE.riskRDE).toBe('Risk Remote Data Entry Definition');
    });

    it('should have employeeHealthRDE', () => {
      expect(constantRDE.employeeHealthRDE).toBe('Employee Health Remote Data Entry Definition');
    });

    it('should have patrelRDE', () => {
      expect(constantRDE.patrelRDE).toBe('Pat Rel Remote Data Entry Definition');
    });

    it('should have UserFieldDefinition', () => {
      expect(constantRDE.UserFieldDefinition).toBe('User Field Definition');
    });

    it('should have FocusDefnRisk', () => {
      expect(constantRDE.FocusDefnRisk).toBe('FocusDefnRisk');
    });

    it('should have FocusDefnEmpHealth', () => {
      expect(constantRDE.FocusDefnEmpHealth).toBe('FocusDefnEmpHealth');
    });

    it('should have FocusDefinition', () => {
      expect(constantRDE.FocusDefinition).toBe('Focus Definition');
    });

    it('should have FocusDefnPatRelations', () => {
      expect(constantRDE.FocusDefnPatRelations).toBe('FocusDefnPatRelations');
    });

    it('should have DuplicateMessage', () => {
      expect(constantRDE.DuplicateMessage).toBe(' is an existing Remote Data Entry name. Use another name.');
    });

    it('should have Name', () => {
      expect(constantRDE.Name).toBe('Name');
    });

    it('should have Validcharacter', () => {
      expect(constantRDE.Validcharacter).toBe('Enter the valid character.');
    });

    it('should have SucessSave', () => {
      expect(constantRDE.SucessSave).toBe('Successfully saved.');
    });

    it('should have CloseMessage', () => {
      expect(constantRDE.CloseMessage).toBe('Would you like to save your changes before closing this page?');
    });

    it('should have UnsavedChanges', () => {
      expect(constantRDE.UnsavedChanges).toBe('Unsaved Changes');
    });

    it('should have defaultPromptValue', () => {
      expect(constantRDE.defaultPromptValue).toBe(120);
    });

    it('should have RdeNameToolTip', () => {
      expect(constantRDE.RdeNameToolTip).toContain('(Mandatory)');
    });

    it('should have patterns', () => {
      expect(constantRDE.patterns).toBe('Please enter only positive numbers');
    });

    it('should have required', () => {
      expect(constantRDE.required).toBe('Required');
    });

    it('should have invalidURL', () => {
      expect(constantRDE.invalidURL).toBe('Invalid URL');
    });

    it('should have passwordWarning', () => {
      expect(constantRDE.passwordWarning).toContain('Care Management will be closed');
    });

    it('should have passwordChanged', () => {
      expect(constantRDE.passwordChanged).toBe('Password Changed');
    });

    it('should have passwordChangedMessage', () => {
      expect(constantRDE.passwordChangedMessage).toContain('Your password has been changed');
    });

    it('should have asterisksMessage', () => {
      expect(constantRDE.asterisksMessage).toBe('Asterisks indicate required fields.');
    });
  });

  // -------------------------------------------------------
  // constantRDEParameter
  // -------------------------------------------------------
  describe('constantRDEParameter', () => {
    it('should have fieldValue array with two items', () => {
      expect(constantRDEParameter.fieldValue.length).toBe(2);
      expect(constantRDEParameter.fieldValue[0].key).toBe('false');
      expect(constantRDEParameter.fieldValue[0].text).toBe('Drop Down Select');
      expect(constantRDEParameter.fieldValue[1].key).toBe('true');
      expect(constantRDEParameter.fieldValue[1].text).toBe('Dictionary Lookup');
    });

    it('should have facility array with three items', () => {
      expect(constantRDEParameter.facility.length).toBe(3);
      expect(constantRDEParameter.facility[0].key).toBe('Facility');
      expect(constantRDEParameter.facility[1].key).toBe('EventDt');
      expect(constantRDEParameter.facility[2].key).toBe('AffectedInv');
    });

    it('should have string constants', () => {
      expect(constantRDEParameter.rdeParameter).toBe('Remote Data Entry Parameters');
      expect(constantRDEParameter.SucessSave).toBe('Successfully saved.');
      expect(constantRDEParameter.CloseMessage).toBe('Would you like to save your changes before closing this page?');
      expect(constantRDEParameter.UnsavedChanges).toBe('Unsaved Changes');
      expect(constantRDEParameter.risk).toBe('Risk');
      expect(constantRDEParameter.patRelation).toBe('Patient Relations');
      expect(constantRDEParameter.empHealth).toBe('Employee Health');
      expect(constantRDEParameter.helpText).toBe('Help Text');
      expect(constantRDEParameter.facilityLookup).toBe('Facility Lookup Style');
      expect(constantRDEParameter.field).toBe('Field');
    });
  });

  // -------------------------------------------------------
  // constantNumber
  // -------------------------------------------------------
  describe('constantNumber', () => {
    it('should have all numeric constants', () => {
      expect(constantNumber.thousandTwoHundred).toBe(1200);
      expect(constantNumber.thousandFiveHundred).toBe(1500);
      expect(constantNumber.twoThousand).toBe(2000);
      expect(constantNumber.thousand).toBe(1000);
      expect(constantNumber.thousandFortyTwo).toBe(1042);
      expect(constantNumber.fourSeventyFour).toBe(474);
      expect(constantNumber.twoThirty).toBe(230);
      expect(constantNumber.eightForty).toBe(840);
      expect(constantNumber.eightTen).toBe(810);
      expect(constantNumber.fiveThirtyFive).toBe(535);
    });
  });

  // -------------------------------------------------------
  // constantFocusDefinition
  // -------------------------------------------------------
  describe('constantFocusDefinition', () => {
    it('should have FocusDefinitionToolTip', () => {
      expect(constantFocusDefinition.FocusDefinitionToolTip).toContain('existing Focus Definition');
    });

    it('should have PrimaryLabel', () => {
      expect(constantFocusDefinition.PrimaryLabel).toBe('Focus');
    });

    it('should have SecondaryLabel', () => {
      expect(constantFocusDefinition.SecondaryLabel).toBe('Name');
    });

    it('should have missedTypewarningmsg', () => {
      expect(constantFocusDefinition.missedTypewarningmsg).toContain('Type field');
    });

    it('should have duplicateFocusDefinitionEntryMsg', () => {
      expect(constantFocusDefinition.duplicateFocusDefinitionEntryMsg).toContain('existing Focus name');
    });
  });

  // -------------------------------------------------------
  // constantSubTabs
  // -------------------------------------------------------
  describe('constantSubTabs', () => {
    it('should have all sub tab constants', () => {
      expect(constantSubTabs.catagorical).toBe('CATAGORICAL');
      expect(constantSubTabs.categorical).toBe('CATEGORICAL');
      expect(constantSubTabs.checkbox).toBe('CHECKBOX');
      expect(constantSubTabs.combinedDateTime).toBe('COMBINED DATE/TIME');
      expect(constantSubTabs.computed).toBe('COMPUTED');
      expect(constantSubTabs.date).toBe('DATE');
      expect(constantSubTabs.dropDownSingleSelect).toBe('DROP DOWN SINGLE SELECT');
      expect(constantSubTabs.elapsedCombinedDaysTime).toBe('ELAPSED COMBINED DAYS/TIME');
      expect(constantSubTabs.elapsedDays).toBe('ELAPSED DAYS');
      expect(constantSubTabs.elapsedTime).toBe('ELAPSED TIME');
      expect(constantSubTabs.group).toBe('GROUP');
      expect(constantSubTabs.numeric).toBe('NUMERIC');
      expect(constantSubTabs.radioGroup).toBe('RADIO GROUP');
      expect(constantSubTabs.selectSingle).toBe('SELECT SINGLE');
      expect(constantSubTabs.space).toBe('SPACE');
      expect(constantSubTabs.text).toBe('TEXT');
      expect(constantSubTabs.time).toBe('TIME');
      expect(constantSubTabs.yesNo).toBe('YES/NO');
      expect(constantSubTabs.yesNoBlank).toBe('YES/NO/BLANK');
      expect(constantSubTabs.yesNoNABlank).toBe('YES/NO/NA/BLANK');
      expect(constantSubTabs.yesNoUnknown).toBe('YES/NO/UNKNOWN');
      expect(constantSubTabs.yesNoUnknownBlank).toBe('YES/NO/UNKNOWN/BLANK');
      expect(constantSubTabs.comments).toBe('COMMENTS');
      expect(constantSubTabs.grid).toBe('GRID');
      expect(constantSubTabs.selectMultiple).toBe('SELECT MULTIPLE');
      expect(constantSubTabs.wordProcessing).toBe('WORD PROCESSING');
      expect(constantSubTabs.multiText).toBe('MULTI-TEXT');
      expect(constantSubTabs.htmlCode).toBe('HTML CODE');
      expect(constantSubTabs.image).toBe('IMAGE');
      expect(constantSubTabs.label).toBe('LABEL');
      expect(constantSubTabs.set).toBe('SET');
      expect(constantSubTabs.tab).toBe('TAB');
    });
  });

  // -------------------------------------------------------
  // quickMenu
  // -------------------------------------------------------
  describe('quickMenu', () => {
    it('should have qcDisplay', () => {
      expect(quickMenu.qcDisplay).toBe('Qualifying criteria for ');
    });
  });

  // -------------------------------------------------------
  // deleteFMsg
  // -------------------------------------------------------
  describe('deleteFMsg', () => {
    it('should have all delete message constants', () => {
      expect(deleteFMsg.messageDel).toBe(' Delete ');
      expect(deleteFMsg.messageDelEnd).toBe('?');
      expect(deleteFMsg.messageNotDel).toBe(' not deleted.');
      expect(deleteFMsg.caseStMsg).toBe(' Data from ');
      expect(deleteFMsg.caseMidMsg).toBe(' associated with ');
      expect(deleteFMsg.caseEMsg).toBe(' will be deleted. Continue?');
      expect(deleteFMsg.indStartMsg).toBe('You must delete the indicator definitions ');
      expect(deleteFMsg.indEndMsg).toBe(' before you can delete ');
    });
  });

  // -------------------------------------------------------
  // warningMessages
  // -------------------------------------------------------
  describe('warningMessages', () => {
    it('should have warningStart', () => {
      expect(warningMessages.warningStart).toBe('Field name ');
    });

    it('should have responseTypeChangeWarning', () => {
      expect(warningMessages.responseTypeChangeWarning).toContain('response type');
    });

    it('should have responseDeleteWarning', () => {
      expect(warningMessages.responseDeleteWarning).toContain('delete it');
    });

    it('should have activeChangeWarning', () => {
      expect(warningMessages.activeChangeWarning).toContain('deactivate it');
    });

    it('should have computaionStart', () => {
      expect(warningMessages.computaionStart).toBe('Cannot enter a ');
    });

    it('should have computaionChangeWarning', () => {
      expect(warningMessages.computaionChangeWarning).toContain('Save the Focus Definition first');
    });

    it('should have nonDraftModeWarning', () => {
      expect(warningMessages.nonDraftModeWarning).toContain('non-Draft mode');
    });

    it('should have DBFieldWarning', () => {
      expect(warningMessages.DBFieldWarning).toBe('You can deactivate but not delete a member of a grid.');
    });

    it('should have selectTermChange', () => {
      expect(warningMessages.selectTermChange).toContain('Terms Radio Button');
    });

    it('should have PatientExplorerWarningMessage', () => {
      expect(warningMessages.PatientExplorerWarningMessage).toContain('Patient Explorer');
    });

    it('should have ProviderExplorerWarningMessage', () => {
      expect(warningMessages.ProviderExplorerWarningMessage).toContain('Provider Explorer');
    });

    it('should have ProcessWarningMessage', () => {
      expect(warningMessages.ProcessWarningMessage).toContain('process focus');
    });

    it('should have elapsWaringSave', () => {
      expect(warningMessages.elapsWaringSave).toContain('calculated fields');
    });

    it('should have concurrentReviewMandatoryWarningPart1', () => {
      expect(warningMessages.concurrentReviewMandatoryWarningPart1).toContain('entry in the');
    });

    it('should have concurrentReviewMandatoryWarningPart2', () => {
      expect(warningMessages.concurrentReviewMandatoryWarningPart2).toContain('not saved');
    });

    it('should have concurrentNextReviewDatePart1', () => {
      expect(warningMessages.concurrentNextReviewDatePart1).toBe('The review of ');
    });

    it('should have concurrentNextReviewDatePart2', () => {
      expect(warningMessages.concurrentNextReviewDatePart2).toBe('will be deleted.');
    });

    it('should have closeModel constants', () => {
      expect(warningMessages.closeModelTitle).toBe('Unsaved Changes');
      expect(warningMessages.closeModelMessage).toBe('Would you like to save your changes before closing this page?');
    });

    it('should have responseButtons constants', () => {
      expect(warningMessages.responseButtonsCancelText).toBe('Cancel');
      expect(warningMessages.responseButtonsCancelValue).toBe('Cancel');
      expect(warningMessages.responseButtonsDiscardText).toBe('Discard Changes');
      expect(warningMessages.responseButtonsDiscardValue).toBe('Discard');
      expect(warningMessages.responseButtonsSaveText).toBe('Save Changes');
      expect(warningMessages.responseButtonsSaveValue).toBe('Save');
    });

    it('should have avoidNoTypeData', () => {
      expect(warningMessages.avoidNoTypeData).toContain('empty row');
    });

    it('should have avoidDenidDelete', () => {
      expect(warningMessages.avoidDenidDelete).toContain('Avoidable/Denied type');
    });
  });

  // -------------------------------------------------------
  // fieldsTabComponentText
  // -------------------------------------------------------
  describe('fieldsTabComponentText', () => {
    it('should have getModalOptionsMessage1', () => {
      expect(fieldsTabComponentText.getModalOptionsMessage1).toBe('Field Name ');
    });

    it('should have getModalOptionsMessage2', () => {
      expect(fieldsTabComponentText.getModalOptionsMessage2).toContain('unique across all active');
    });

    it('should have criteriaWarningMessage', () => {
      expect(fieldsTabComponentText.criteriaWarningMessage).toContain('Field Name');
    });

    it('should have responseWarningMessage', () => {
      expect(fieldsTabComponentText.responseWarningMessage).toContain('Response Type');
    });
  });

  // -------------------------------------------------------
  // placeHolderText
  // -------------------------------------------------------
  describe('placeHolderText', () => {
    it('should have quality', () => {
      expect(placeHolderText.quality).toBe('Add the qualifying criteria for your focus study');
    });

    it('should have description', () => {
      expect(placeHolderText.description).toContain('fall events');
    });
  });

  // -------------------------------------------------------
  // defTypeArray
  // -------------------------------------------------------
  describe('defTypeArray', () => {
    it('should map RDEDR to Risk Remote Data Entry Definition', () => {
      expect(defTypeArray.RDEDR).toBe('Risk Remote Data Entry Definition');
    });

    it('should map RDEDRI to Risk Remote Data Entry Definition', () => {
      expect(defTypeArray.RDEDRI).toBe('Risk Remote Data Entry Definition');
    });

    it('should map RDEEHE to Employee Health Remote Data Entry Definition', () => {
      expect(defTypeArray.RDEEHE).toBe('Employee Health Remote Data Entry Definition');
    });

    it('should map RDEEHEI to Employee Health Remote Data Entry Definition', () => {
      expect(defTypeArray.RDEEHEI).toBe('Employee Health Remote Data Entry Definition');
    });

    it('should map RDEDP to Pat Rel Remote Data Entry Definition', () => {
      expect(defTypeArray.RDEDP).toBe('Pat Rel Remote Data Entry Definition');
    });

    it('should map RDEDPI to Pat Rel Remote Data Entry Definition', () => {
      expect(defTypeArray.RDEDPI).toBe('Pat Rel Remote Data Entry Definition');
    });

    it('should map ESD to User Fields Definition', () => {
      expect(defTypeArray.ESD).toBe('User Fields Definition');
    });

    it('should map ESDI to User Fields Definition', () => {
      expect(defTypeArray.ESDI).toBe('User Fields Definition');
    });

    it('should map FD to Focus Definition', () => {
      expect(defTypeArray.FD).toBe('Focus Definition');
    });

    it('should not carry an FDI key — Focus Definition Import never routes to a screen', () => {
      expect((Object.keys(defTypeArray as any))).not.toContain('FDI');
    });
  });

  // -------------------------------------------------------
  // pageNotFound
  // -------------------------------------------------------
  describe('pageNotFound', () => {
    it('should have code 404', () => {
      expect(pageNotFound.code).toBe(404);
    });

    it('should have header', () => {
      expect(pageNotFound.header).toBe('File or directory not found.');
    });

    it('should have detail', () => {
      expect(pageNotFound.detail).toContain('resource you are looking for');
    });
  });

  // -------------------------------------------------------
  // TrackingLinkMessages
  // -------------------------------------------------------
  describe('TrackingLinkMessages', () => {
    it('should have InvalidURL', () => {
      expect(TrackingLinkMessages.InvalidURL).toBe('The tracking URL entered for this carrier is invalid');
    });

    it('should have EmptyURL', () => {
      expect(TrackingLinkMessages.EmptyURL).toBe('This carrier does not have a tracking URL');
    });

    it('should have EmptyTrackingNumber', () => {
      expect(TrackingLinkMessages.EmptyTrackingNumber).toBe('Please enter a tracking number to track this shipment');
    });
  });

  // -------------------------------------------------------
  // constantMedicalRecordsDefinition (engg-task 11.12)
  // -------------------------------------------------------
  describe('constantMedicalRecordsDefinition', () => {
    it('should have title "Medical Records Definition" (D-17)', () => {
      expect(constantMedicalRecordsDefinition.title).toBe('Medical Records Definition');
    });

    it('should have duplicateEntryMsg with the D-17 noun', () => {
      expect(constantMedicalRecordsDefinition.duplicateEntryMsg).toBe(
        'is an existing Medical Records Definition name. Use another name.'
      );
    });

    it('should have maxCriteriaPerResponseType set to 99 (U10, Q5)', () => {
      expect(constantMedicalRecordsDefinition.maxCriteriaPerResponseType).toBe(99);
    });

    it('responseTypeLimitMsg should build the message with the response type', () => {
      const msg = constantMedicalRecordsDefinition.responseTypeLimitMsg('YES/NO');
      expect(msg).toContain('99');
      expect(msg).toContain('YES/NO');
      expect(msg).toContain('Medical Records Definition');
    });

    it('responseTypeLimitMsg should match legacy wording (FocusDefinition.vb:3525-3527)', () => {
      const msg = constantMedicalRecordsDefinition.responseTypeLimitMsg('NUMERIC');
      expect(msg).toBe(
        'You are only allowed to enter a maximum of 99 NUMERIC fields. ' +
        'You may want to continue this on a new Medical Records Definition.'
      );
    });
  });
});
