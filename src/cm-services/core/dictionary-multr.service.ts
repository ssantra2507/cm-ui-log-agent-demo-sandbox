import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class DictionaryMultrService {
  //store the list of dictionaryMultr fgName
  private _dictMultrList = new Set<string>();

  //getter for list of dictionaryMultr fgName
  public get dictMultrList(): Set<string> {
    return this._dictMultrList;
  }
  //add dictionaryMultr fgname to the list
  public addDictMultrItem(dictMultrName: string) {
    this._dictMultrList.add(dictMultrName);
  }
  //clear the list
  public clearDictMultrList() {
    this._dictMultrList.clear();
  }

  //subject which emit dictionaryMultr fgName
  private dictMultrsValueChanges$ = new Subject<string>();
  //public readonly property of the dictMultrsValueChanges$
  readonly dictMultrsValueChanges = this.dictMultrsValueChanges$.asObservable();
  //emit the dictionaryMultr fgName - we have hooked this to (changed) event of dictionaryMultr component
  public onDictMultrsValueChange(dictMultrName: string) {
    this.dictMultrsValueChanges$.next(dictMultrName);
  }
}
