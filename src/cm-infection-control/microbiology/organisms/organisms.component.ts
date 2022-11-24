import { Component, ChangeDetectionStrategy, ChangeDetectorRef, Input } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MicrobiologyResults } from 'projects/cm-midas-api';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import _cloneDeep from 'lodash/cloneDeep';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { hasValue, updateFormValidity } from 'src/cm-core/classes/utilities';

@Component({
  selector: 'cm-microbiology-organisms',
  templateUrl: './organisms.component.html',
  styleUrls: ['./organisms.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MicrobiologyOrganismsComponent extends MidasTabPushComponent<MicrobiologyResults> {
  /** organism dictionary array. */
  @Input() organismDataDict: DictLookupAndLookupResults;
  @Input() organismMethodDataDict: DictLookupAndLookupResults;
  /** organism grid Template */
  @Input()
  private _organismTemplate;
  public get organismTemplate() {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return _cloneDeep(this._organismTemplate);
  }
  public set organismTemplate(value) {
    this._organismTemplate = value;
  }

  @Input() labAntimicrobialDataDict: DictLookupAndLookupResults;
  @Input() sensitivitiesDataDict: DictLookupAndLookupResults;
  @Input() susceptibilitiesTemplate;

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);

    this.initialNumOfRows.set('Organisms', 3);
    this.initialNumOfRows.set('Susceptibilities', 3);
  }
  /**add item to Organisms grid (this is a nested array grid) */
  public addOrganismsGridRow(gridIndex: number, item: UntypedFormGroup): void {
    this.currentRow = gridIndex;
    this.insertItem(gridIndex, item, this.organismTemplate);
  }

  /**to fill last item of Organisms grid on click of control */
  public fillLastItemOrganismsGrid(item): void {
    const items = item._parent as UntypedFormArray;
    if (items?.length < 1 || hasValue(items?.controls[items?.controls?.length - 1] as UntypedFormControl)) {
      const fb = new UntypedFormBuilder();
      items.insert(items.length, fb.group(this.organismTemplate));
      this.addOrDeleteItems.next();
    }
    updateFormValidity(items);
  }

  /**to disaplay showMore or less button for susceptibilities grid */
  public showMoreOrLessSusceptibilitiesGrid(index: number): boolean {
    return (
      ((this.theForm?.get('Organisms') as UntypedFormArray)?.at(index)?.get('Susceptibilities') as UntypedFormArray)?.length >
      this.initialNumOfRows.get('Susceptibilities')
    );
  }
}
