import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RulesTabComponent } from './rules-tab.component';

describe('RulesTabComponent', () => {
  let component: RulesTabComponent;
  let fixture: ComponentFixture<RulesTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ RulesTabComponent ]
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
