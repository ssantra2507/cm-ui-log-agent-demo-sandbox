import { Injectable } from '@angular/core';
import { FunctionListFavorites, FunctionListItem, HomeService, MidasFunctions } from 'projects/cm-midas-api';
import { Observable } from 'rxjs';

/** Injectable declarator for the favorites service */
@Injectable({
  providedIn: 'root',
})

/** Export class for the favorites service */
export class FavoritesService {
  /** Constructor for current instance
   * @param apiHomeService is the Home Service
   */
  constructor(private apiHomeService: HomeService) {}

  /** Set User Favorites
   * @param addlParameters any additional parameters
   * @return FunctionListFavorites Observable (POST)
   */
  public userFavoritesSet(addlParameters: Array<FunctionListItem> = null): Observable<FunctionListFavorites> {
    const body = {
      Facility: {},
      Items: addlParameters,
      WorklistRule: '',
    };

    return this.apiHomeService.setFavorites(body);
  }

  /** Transforms Display Name for Focus Study Favorites
   * @param ButtonText is the default button text of item
   * @param FunctionCode is the function code of item
   * @param FocusName is the focus name of item.Focus, if available
   * @return transformed display name for focus study favorites
   */
  public getFavoriteText(buttonText: string, functionCode: MidasFunctions, focusName: string = ''): string {
    let returnString = this.isFocusFunction(functionCode) ? 'Focus' : buttonText;
    // Append Focus Name, if applicable
    if (focusName !== '') {
      returnString = 'Focus - ' + focusName;
    }
    return returnString;
  }

  /** isFocusFunction returns boolean value based on if Function Code is for a generic Focus Study function
   * @param functionCode is the function code
   * @returns boolean, true if function code is for generic Focus Study function
   */
  isFocusFunction(functionCode: string): boolean {
    return functionCode === 'FEE' ||
      functionCode === 'FPE' ||
      functionCode === 'FPRE' ||
      functionCode === 'FCI' ||
      functionCode === 'FPRI'
      ? true
      : false;
  }

  /** Get the focus text of a favorite item
   * @param functionItem - FunctionListItem - is a favorite item (object)
   * @return string -  name of the item in focus
   */
  public getFocusText(functionItem: FunctionListItem): string {
    return functionItem?.Focus?.Name || '';
  }

  /** Get Generic Focus Display Text for Edit Favorites modal
   *  ButtonText is modified from original Function Name for generic Focus Study entries in Edit Favorites modal
   *  This transformation is needed throughout Sidebar and Favorite Lookup for use in consolidation efforts
   @param buttonText is the Button Text
   @returns string with updated Button Text
   */
  public getFocusTextEditFavorites(buttonText: string): string {
    return buttonText.replace(' Entry', ' Study').replace(' Inquiry', ' Study').replace(' Level', '');
  }
}
