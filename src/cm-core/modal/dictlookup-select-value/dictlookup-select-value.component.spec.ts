import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DictlookupSelectValueComponent } from './dictlookup-select-value.component';

describe('DictlookupSelectValueComponent', () => {
  let component: DictlookupSelectValueComponent;
  let fixture: ComponentFixture<DictlookupSelectValueComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DictlookupSelectValueComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(DictlookupSelectValueComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
