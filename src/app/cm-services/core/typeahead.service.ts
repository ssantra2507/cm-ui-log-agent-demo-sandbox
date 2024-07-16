import { Injectable } from '@angular/core';
import { ReplaySubject, delay, tap } from 'rxjs';
import { Utilities } from 'src/app/cm-core/classes/utilities';

@Injectable({
  providedIn: 'root',
})
export class TypeaheadService {
  scrollSubject = new ReplaySubject<void>();
  delayValue = 800;
  constructor() {}

  typeAheadPosition() {
    return this.scrollSubject.pipe(
      delay(this.delayValue),
      tap(() => {
        const activeElemSides = document.activeElement?.getBoundingClientRect();
        let bottom = activeElemSides.bottom;
        let onTop = false;
        if (activeElemSides.bottom + 140 > window.innerHeight) {
          bottom = activeElemSides.top;
          onTop = true;
        }
        this.setTypeAheadPosition(activeElemSides.left, bottom, 0, onTop);
      })
    );
  }

  updateTypeAheadPosition(delayValue: number = 800) {
    this.delayValue = delayValue;
    this.scrollSubject.next();
  }

  setTypeAheadPosition(x: number, y: number, z: number, onTop: boolean = false) {
    const tAh = document.getElementsByTagName('typeahead-container') as HTMLCollectionOf<HTMLElement>;
    if (tAh?.length) {
      if (onTop) {
        y -= tAh[0]?.getBoundingClientRect().height;
      }
      Utilities.setTypeaheadAt(`${x}px`, `${y}px`, `${z}px`);
      if (tAh[0]?.getBoundingClientRect().left !== x) {
        tAh[0].classList.add('typeahead-dropdown-menu');
      }
    }
  }
}
