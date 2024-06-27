import { Component, OnInit, ViewChild } from '@angular/core';
import { NgModel } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DictTerm, FunctionListItem, MidasFunctions } from 'projects/cm-midas-api';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CareManagementFunctions } from 'src/cm-model/classes/care-management-functions';
import { MidasUser } from 'src/cm-model/public-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { AuthenticationService, FavoritesService } from 'src/cm-services/public-api';

/** Component declarator for the Manage Favorites Component */
@Component({
  selector: 'app-favoritelookup',
  templateUrl: './favoritelookup.component.html',
  styleUrls: ['./favoritelookup.component.scss'],
})

/** Export class for the Manage Favorites Component */
export class FavoritelookupComponent extends CleanUpComponent implements OnInit {
  /** Title for the Manage Favorites Modal ("Add Favorites" */
  title: string;
  /** Title for the first favorites lookup input box */
  primaryFavoriteTitle = 'Add Favorite';
  /** Title for the second favorites lookup input box (not always used) */
  secondaryFavoriteTitle: string;
  /** Data object to hold the dictionary data for the secondary lookup if needed. */
  secondaryLookupData: {};
  /** Data object to hold the primary selected favorite */
  primaryFavorite: DictTerm;
  /** Data object to hold the secondary selected favorite */
  secondaryFavorite: DictTerm;
  /** Boolean to determine whether or not to show the secondary lookup */
  showSecondary = '';
  /** Data object to hold currently credentialed user */
  midasUser: MidasUser;
  /** String that contains the filter for the selected primary favorite if it is Focus related */
  focusFilter = '';
  /** Object to hold user's favorites selections */
  selectedFavorites: FunctionListItem[] = [];
  /** MetaArray to manage selected favorite keys */
  selectedFavoriteKeys: string[];
  /** Initial favorite selector state */
  initialItemState = { OID: 0, Name: '', Code: '' };
  /** Variable for empty item list message */
  emptyItemListMessage =
    'Select and Add to your Favorites\nUsing the Lookup Above\n\nReorder Items Using Drag-and-Drop.';
  /** Care Management Functions class */
  cmFunctions: CareManagementFunctions;

  /**  view child used for the sortable to wrap the ssortable in */
  @ViewChild('sortable') sortable: NgModel;

  /** Constructor for Manage Favorites Component
   * @param favoriteLookupRef is the handle for the modal panel
   * @param favoriteService is the service that maintains favorites
   * @param authenticationService is the service that provides authentication - And the user singleton.
   * @param reportService is the service that maintains reports
   * @param toastr is the toaster service
   * @param helpService is the instance of Help Service.
   * @param commonProperties is the instance of CommonPropertiesService
   */
  constructor(
    public favoriteLookupRef: BsModalRef,
    private favoriteService: FavoritesService,
    private authenticationService: AuthenticationService,
    protected helpService: HelpService,
    private commonProperties: CommonPropertiesService
  ) {
    super();
  }

  /** ngOnInit for Manage Favorites Component. Establishes local variables for credentialled user and selected favorites */
  ngOnInit() {
    this.midasUser = this.authenticationService.getUser();
    this.cmFunctions = new CareManagementFunctions();
    // Instantiate key tracking array
    this.selectedFavoriteKeys = [];
    if (this.midasUser?.Favorites) {
      /**Remove concurrentreview Inquiry and ConcurrentReview History option from Favorites list
       * Update button text from 'Concurrent Review Entry' to 'Concurrent Review'
       */
      this.midasUser.Favorites.Items = this.midasUser.Favorites.Items?.filter((item) => {
        if (item?.FunctionCode === 'URE') {
          item.ButtonText = 'Concurrent Review';
        }
        return item.FunctionCode !== 'URH' && item.FunctionCode !== 'URI';
      });
      /**Ends */
      this.selectedFavorites = this.midasUser.Favorites.Items ?? [];
      // Populate array tracking keys of Favorites to determine if a new favorite can be added. **Note** this.selectedFavoriteKeys does not need to have keys in order, so reorders are irrelevant.
      this.selectedFavoriteKeys = this.getSelectedFavoriteKeys(this.selectedFavorites);
    }
  }

  /** enableSaveButton
   * determine if the save favorites list has been changed and if so, enable the save button
   * @return boolean - true or false to enable save button
   */
  enableSaveButton(isTouched: boolean) {
    const save = this.itemsChanged();
    if (save && isTouched) {
      return true;
    }
    return false;
  }

  /** getSelectedFavoriteKeys - Called to get selected favorite keys. */
  getSelectedFavoriteKeys(selectedFavorites: FunctionListItem[]): string[] {
    const selectedFavoriteKeys: string[] = [];
    for (let i = 0; i < selectedFavorites.length; i++) {
      selectedFavoriteKeys[i] = this.getItemKey(selectedFavorites[i]);
    }
    return selectedFavoriteKeys;
  }

  /** primaryChange - Called when the value in the primaryFavorite field changes. Evaluates whether or not to hide other favorite inputs or check for displaying the secondaryFavorite input. */
  primaryChange() {
    if (this.showSecondary !== '') {
      this.secondaryFavorite = null;
    }
    if (this.primaryFavorite) {
      this.secondaryFavoriteTitle = this.getSecondTitle();
      this.evaluateSecondaryLookup();
    } else {
      this.showSecondary = '';
    }
  }

  /** evaluateSecondaryLookup - Called when a value is present for the primaryFavorite. */
  evaluateSecondaryLookup() {
    if (this.primaryFavorite) {
      if (
        this.primaryFavorite.Name.startsWith('Focus Entry') ||
        this.primaryFavorite.Name.startsWith('Focus Inquiry')
      ) {
        this.getFocusReports();
      } else {
        this.showSecondary = '';
      }
    } else {
      this.showSecondary = '';
    }
  }

  /** getSecondTitle - Called to calculate the title of the secondary input.
   * @return Secondary Input Title (could be empty string)
   */
  getSecondTitle(): string {
    let returnString = '';
    if (this.primaryFavorite) {
      if (
        this.primaryFavorite.Name.startsWith('Standard Reports') ||
        this.primaryFavorite.Name === 'User Report Processing'
      ) {
        returnString = 'Report Name';
      } else if (this.primaryFavorite.Name.startsWith('Focus')) {
        returnString = 'Focus Name';
      }
    }
    return returnString;
  }

  /** setFocusFilter - Called to set the filter string for the focus dictionary lookup.
   *  @param focusItemName The name of the primaryFilter selected.
   */
  setFocusFilter(focusItemName: string) {
    switch (focusItemName) {
      case 'Focus Entry - Patient Level': {
        this.focusFilter = 'P^' + this.midasUser.OID;
        break;
      }
      case 'Focus Entry - Encounter Level': {
        this.focusFilter = 'E^' + this.midasUser.OID;
        break;
      }
      case 'Focus Entry - Provider': {
        this.focusFilter = 'PROV^' + this.midasUser.OID;
        break;
      }
      case 'Focus Inquiry - Patient': {
        this.focusFilter = 'P,E^' + this.midasUser.OID;
        break;
      }
      case 'Focus Entry - Process': {
        this.focusFilter = 'PR^' + this.midasUser.OID;
        break;
      }
      case 'Focus Inquiry - Process': {
        this.focusFilter = 'PR^' + this.midasUser.OID;
        break;
      }
      case 'Focus Entry - Organization': {
        this.focusFilter = 'ORG^' + this.midasUser.OID;
        break;
      }
      default: {
        this.focusFilter = '';
        break;
      }
    }
  }

  /** itemsExistedForUser - A support method to determine if the user stored in memory has favorites items.
   * @return boolean indicating whether or not the user in session has items.
   */
  itemsExistedForUser(): boolean {
    try {
      if (this.midasUser.Favorites.Items) {
        return true;
      } else {
        return false;
      }
    } catch {
      return false;
    }
  }

  /** save - Called to save the favorites if there are changes. */
  save() {
    const save = this.itemsChanged();

    if (save) {
      this.saveDataToDB(this.selectedFavorites);
    }
  }

  /** items changed
   * @return boolean - returns true if items have changed, false if not
   */
  itemsChanged() {
    if (this.itemsExistedForUser()) {
      if (JSON.stringify(this.midasUser.Favorites.Items) !== JSON.stringify(this.selectedFavorites)) {
        return true;
      }
    } else if (this.selectedFavorites.length !== 0) {
      return true;
    }
    return false;
  }

  /** close - Closes the modal. */
  close() {
    this.favoriteLookupRef.hide();
  }

  /** clearSearchTerms - Clears all input boxes and hides secondary and tertiary input boxes. */
  clearSearchTerms() {
    this.primaryFavorite = null;
    this.secondaryFavorite = null;
    this.showSecondary = '';
  }

  /** getFocusReports - Calls setFocusFilter and displays the secondary input as a Focus Name box. */
  getFocusReports() {
    this.setFocusFilter(this.primaryFavorite.Name);
    this.initializeSecondary('Focus');
  }

  /** canAddSelectedFavorite - Checks to see if favorite has a valid value that isn't already in the sortable favorites list. */
  canAddSelectedFavorite() {
    // If there is no valid primary favorite value there can be no other favorites, so add should be disabled.
    if (!this.favoriteHasValue(this.primaryFavorite)) {
      return false;
    }
    // If there is a primary favorite and no items in the favorites list, add should be enabled.
    if (this.favoriteHasValue(this.primaryFavorite) && this.selectedFavorites.length === 0) {
      return true;
    }
    // selectKey calculation mirrors code in this.getItemKey
    let selectKey = '';
    if (this.primaryFavorite) {
      selectKey += this.primaryFavorite.OID;
    }
    if (this.favoriteHasValue(this.secondaryFavorite)) {
      selectKey += '|' + this.secondaryFavorite.OID;
    }
    if (this.selectedFavoriteKeys?.indexOf(selectKey) < 0) {
      return !this.blockSelectedFavoriteGroups();
    } else {
      return false;
    }
  }

  /** Checks to see if favorite is already in the sortable favorites list under a different name (focus group).
   * @returns boolean value if primary focus favorite should be excluded from list
   */
  blockSelectedFavoriteGroups() {
    let returnValue = false;
    // define groups
    const group1: string[] = ['Focus Entry - Patient Level', 'Focus Entry - Encounter Level', 'Focus Entry - Process'];
    const group2: string[] = ['Focus Inquiry - Patient', 'Focus Inquiry - Process'];
    // Only required to check selected favorites that have no secondary favorite
    if (!this.favoriteHasValue(this.secondaryFavorite)) {
      // Loop selected favorite list
      for (const selectedFavorite of this.selectedFavorites) {
        const selectedFavoriteName = selectedFavorite.ButtonText;
        // group 1: block if both selected favorite list item and currently selected favorite are in group
        if (group1.indexOf(selectedFavoriteName) >= 0 && group1.indexOf(this.primaryFavorite.Name) >= 0) {
          returnValue = true;
        }
        // group 2: block if both selected favorite list item and currently selected favorite are in group
        if (group2.indexOf(selectedFavoriteName) >= 0 && group2.indexOf(this.primaryFavorite.Name) >= 0) {
          returnValue = true;
        }
      }
    }
    return returnValue;
  }

  /** isMultiLineFavorite - Checks to determine if a favorite item in the sortable list has multiple lines to display.
   * @param item The item in the sortable display.
   * @return boolean indicating whether or not there are multiple lines to display
   */
  isMultiLineFavorite(item): boolean {
    if (item?.value?.ButtonText) {
      if (item.value.ButtonText.indexOf('~') >= 0) {
        return true;
      } else {
        return false;
      }
    }
  }

  /** isGenericFocus - Checks to determine if a favorite item is for a generic focus entry / lookup function.
   * @param item The item in the sortable display.
   * @return boolean indicating whether or not there the function is a generic focus entry / lookup function.
   */
  isGenericFocus(item): boolean {
    let result = false;
    if (!item?.value?.Focus) {
      const FunctionCode = item.value.FunctionCode;
      result =
        FunctionCode === 'FEE' ||
        FunctionCode === 'FPE' ||
        FunctionCode === 'FPRE' ||
        FunctionCode === 'FCI' ||
        FunctionCode === 'FPRI'
          ? true
          : false;
    }
    return result;
  }

  /** Determine how many lines need to fit into the box
   * @param item The item in the sortable array
   * @returns the name of the class for the number of lines
   */
  HowManyLines(item): string {
    let classname = 'single-line';
    if (this.isMultiLineFavorite(item)) {
      classname = !this.authenticationService.isFunctionSupported(item?.value?.FunctionCode)
        ? 'triple-line'
        : this.isGenericFocus(item)
        ? 'triple-line'
        : 'double-line';
    } else {
      classname = !this.authenticationService.isFunctionSupported(item?.value?.FunctionCode)
        ? 'double-line'
        : this.isGenericFocus(item)
        ? 'double-line'
        : 'single-line';
    }
    return classname;
  }

  /** Determine how high the box needs to be
   * @param item The item in the sortable array
   * @returns the name of the class for the number of lines
   */
  HowHigh(item): string {
    let height = 'two-line';
    if (this.isMultiLineFavorite(item)) {
      height = !this.authenticationService.isFunctionSupported(item?.value?.FunctionCode)
        ? 'three-line'
        : this.isGenericFocus(item)
        ? 'three-line'
        : 'two-line';
    }
    return height;
  }

  /** getFavoriteText - Gathers the display line of the favorite item in the sortable.
   * @param item The item in the sortable display.
   * @param line The line number of the display to show.
   * @return The text of the line requested, or an empty string.
   */
  getFavoriteText(item, line: number): string {
    let returnString = '';
    if (item?.value?.ButtonText) {
      /**Update button text from 'Concurrent Review Entry' to 'Concurrent Review'*/
      if (item?.value?.FunctionCode === 'URE') {
        item.value.ButtonText = 'Concurrent Review';
      }
      /**End */
      returnString = item.value.ButtonText as string;
      const returnStringArray = returnString.split('~');
      const focusName = this.favoriteService.getFocusText(item.value);
      if (returnStringArray.length >= line) {
        returnString = returnStringArray[line - 1].replace('\\/', '/');
        returnString = this.favoriteService.getFavoriteText(returnString, item.value.FunctionCode, focusName);
      } else {
        returnString = '';
      }
    }
    return returnString;
  }

  /** saveDataToDB - Makes a database call to set the changed favorites to the user in the database, then updates the user variable in session.
   * @param additionalParameters A JSON object to handle any additional parameters needed to pass into the database call.
   * @return A boolean value indicating whether or not the save was successful.
   */
  saveDataToDB(additionalParameters?: Array<FunctionListItem>): void {
    this.subSink.sink = this.favoriteService.userFavoritesSet(additionalParameters).subscribe((response) => {
      this.midasUser.Favorites = response;
      this.commonProperties.setMidasUser(this.midasUser);
      this.close();
    });
  }

  /** removeItem - Called when the "X" is clicked on an item in the sortable module. Removes the item from the sortable favorites array and from the metadata tracking array.
   * @param item - The value of the item being removed.
   */
  removeItem(item) {
    const itemKey = this.getItemKey(item);
    for (let i = 0; i < this.selectedFavorites.length; i++) {
      if (this.getItemKey(this.selectedFavorites[i]) === itemKey) {
        this.selectedFavoriteKeys.splice(this.selectedFavoriteKeys.indexOf(itemKey), 1);
        this.selectedFavorites.splice(i, 1);
      }
    }
    this.selectedFavorites = [...this.selectedFavorites];
    this.sortable.control.markAsTouched();
  }

  /** getItemKey - Calculates the unique key for the item in question. Used to uniquely identify items in the sortable favorites array
   * @param item - The item to calculate the unique key of.
   * @return - The unique key for the item as a pipe delimited string.
   */
  getItemKey(item: FunctionListItem): string {
    let itemKey = item.FunctionOID.toString();
    if (item.Focus) {
      itemKey += '|' + item.Focus.OID.toString();
    }
    if (item.SubreportOID) {
      itemKey += '|' + item.SubreportOID.toString();
    }
    return itemKey;
  }

  /** addFavorite - Add a selected favorite to the sortable box. The favorite is added at the top of the list. Inserts key into metadata tracking table. */
  addFavorite() {
    // Build unique key for this favorite to be added. **Note** this.selectedFavoriteKeys does not need to have keys in order, so reorders are irrelevant.
    let selectedFavoriteKey = this.primaryFavorite.OID.toString();
    if (this.favoriteHasValue(this.secondaryFavorite)) {
      selectedFavoriteKey += '|' + this.secondaryFavorite.OID.toString();
    }

    this.selectedFavoriteKeys.push(selectedFavoriteKey);

    // Calculate the Button Text
    let buttonText = '';
    if (this.primaryFavorite.Name.startsWith('Standard Reports') && this.favoriteHasValue(this.secondaryFavorite)) {
      buttonText = this.getSecondaryText('REPORT - ');
    } else if (
      this.primaryFavorite.Name === 'User Report Processing' &&
      this.favoriteHasValue(this.secondaryFavorite)
    ) {
      buttonText = this.getSecondaryText('User Report - ');
    } else if (
      (this.primaryFavorite.Name.startsWith('Focus Entry') || this.primaryFavorite.Name.startsWith('Focus Inquiry')) &&
      this.favoriteHasValue(this.secondaryFavorite)
    ) {
      buttonText = this.getSecondaryText('');
    } else {
      buttonText = this.primaryFavorite.Name;
    }

    // Build new favorite item
    let newItem: FunctionListItem = {
      ButtonText: buttonText.replace('\\/', '/'),
      FunctionCode: this.primaryFavorite.Code as MidasFunctions,
      FunctionMenuText: this.primaryFavorite.Name.replace('\\/', '/'),
      FunctionOID: this.primaryFavorite.OID,
    };

    // Calculate Focus if needed
    const focus = this.secondaryFavorite?.OID ? { Focus: { Name: buttonText, OID: this.secondaryFavorite.OID } } : null;
    if (focus) {
      newItem = { ...newItem, ...focus };
    }

    // Splice in the new favorite item
    this.selectedFavorites.splice(0, 0, newItem);
    this.selectedFavorites = [...this.selectedFavorites];

    this.sortable.control.markAsTouched();

    // Reset the input fields
    this.clearSearchTerms();
  }

  /** Helper function to initialize the secondary lookup
   * @param init - The string indicating the lookup function
   */
  initializeSecondary(init: string) {
    this.showSecondary = init;
    this.secondaryFavorite = this.initialItemState; // Initialize value so changes trigger change event.
  }

  /** favoriteHasValue - Helper function to determine if a favorite exists and has a value other than the initialization value
   * @return boolean indicating whether or not the favorite has a valid value.
   */
  favoriteHasValue(favorite): boolean {
    if (favorite && JSON.stringify(favorite) !== JSON.stringify(this.initialItemState)) {
      return true;
    }
    return false;
  }

  /** getSecondaryText - Helper function to calculate secondary text for an item to insert it into the sortable favorites array
   * @param text - The text of the favorites item so far.
   * @return The favorite item text with secondary text appended
   */
  getSecondaryText(text: string): string {
    if (this.secondaryFavorite) {
      text += this.secondaryFavorite.Name;
    } else {
      text = '';
    }
    return text;
  }

  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('ManageFavorites_ManageFunctions');
  }
}
