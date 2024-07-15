import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { PillEntity } from 'src/app/cm-model/public-api';
import { OpenitemsService } from 'src/app/cm-services/public-api';
import { OpenComponent } from './opencomponent';

class ConcreteOpenItems extends OpenComponent<PillEntity> {
  initializePageTracking() {
    return true;
  }
  getDataToStore() {
    return null;
  }
}

describe('Openitems', () => {
  let testOpenItems: ConcreteOpenItems;
  let openItemsService: OpenitemsService;
  let modalService: BsModalService;
  let router: Router;

  beforeEach(() => {
    testOpenItems = new ConcreteOpenItems(openItemsService, modalService, router);
  });

  it('should not create an instance', () => {
    expect(testOpenItems).toBeTruthy();
  });
});
