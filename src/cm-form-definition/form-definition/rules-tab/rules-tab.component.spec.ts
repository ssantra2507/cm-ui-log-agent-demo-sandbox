import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';

import { RulesTabComponent } from './rules-tab.component';

xdescribe('RulesTabComponent', () => {
  let component: RulesTabComponent;
  let fixture: ComponentFixture<RulesTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ RulesTabComponent ],
      providers: [
        BsModalService,
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RulesTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
