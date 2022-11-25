import { Component, ChangeDetectionStrategy, ChangeDetectorRef, Input } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { InfectionControl } from 'projects/cm-midas-api';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import _cloneDeep from 'lodash/cloneDeep';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { hasValue, updateFormValidity } from 'src/cm-core/classes/utilities';

@Component({
  selector: 'cm-infection-control-organisms',
  templateUrl: './organisms.component.html',
  styleUrls: ['./organisms.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrganismsComponent extends MidasTabPushComponent<InfectionControl> {
  /** organism dictionary array. */
  @Input() organismDataDict: DictLookupAndLookupResults;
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
  @Input() sensitivitiesTemplate;

  /** antimicrobials dictionary array. */
  @Input() antimicrobialsDataDict: DictLookupAndLookupResults;
  @Input() antimicrobialsRouteDataDict: DictLookupAndLookupResults;
  /** antimicrobials grid Template */
  @Input() antimicrobialsTemplate;

  /** isolations dictionary array. */
  @Input() isolationsDataDict: DictLookupAndLookupResults;
  /** isolations grid Template */
  @Input() isolationsTemplate;

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);

    this.initialNumOfRows.set('Organisms', 3);
    this.initialNumOfRows.set('Antimicrobials', 3);
    this.initialNumOfRows.set('Isolations', 3);
    this.initialNumOfRows.set('Sensitivities', 3);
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

  /**to disaplay showMore or less button for sensitivities grid */
  public showMoreOrLessSensitivitiesGrid(index: number): boolean {
    return (
      ((this.theForm?.get('Organisms') as UntypedFormArray)?.at(index)?.get('Sensitivities') as UntypedFormArray)?.length >
      this.initialNumOfRows.get('Sensitivities')
    );
  }
}
