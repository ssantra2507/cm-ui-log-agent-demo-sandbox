import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RdeParameterLookupComponent } from './rde-parameter-lookup.component';

describe('OpenremotedataentryparameterComponent', () => {
  let component: RdeParameterLookupComponent;
  let fixture: ComponentFixture<RdeParameterLookupComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ RdeParameterLookupComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RdeParameterLookupComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
