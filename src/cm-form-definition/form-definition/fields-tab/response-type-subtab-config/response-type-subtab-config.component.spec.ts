import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ResponseTypeSubtabConfigComponent } from './response-type-subtab-config.component';

describe('ResponseTypeSubtabConfigComponent', () => {
  let component: ResponseTypeSubtabConfigComponent;
  let fixture: ComponentFixture<ResponseTypeSubtabConfigComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ ResponseTypeSubtabConfigComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ResponseTypeSubtabConfigComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
