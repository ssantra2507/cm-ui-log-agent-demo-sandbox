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
    let returnString =
      functionCode === 'FEE' || functionCode === 'FPE' || functionCode === 'FPRE'
        ? 'Focus Entry'
        : functionCode === 'FCI' || functionCode === 'FPRI'
        ? 'Focus Lookup'
        : buttonText;
    // Append Focus Name, if applicable
    if (focusName !== '') {
      returnString = returnString + ' - ' + focusName;
    }
    return returnString;
  }

  /** Get the focus text of a favorite item
   * @param functionItem - FunctionListItem - is a favorite item (object)
   * @return string -  name of the item in focus
   */
  public getFocusText(functionItem: FunctionListItem): string {
    return functionItem?.Focus?.Name || '';
  }
}
