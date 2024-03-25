import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CategoricalTabComponent } from './categorical-tab.component';

describe('CategoricalTabComponent', () => {
  let component: CategoricalTabComponent;
  let fixture: ComponentFixture<CategoricalTabComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [CategoricalTabComponent]
    });
    fixture = TestBed.createComponent(CategoricalTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
