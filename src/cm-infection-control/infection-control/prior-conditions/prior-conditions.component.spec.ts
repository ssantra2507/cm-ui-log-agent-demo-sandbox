import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PriorConditionsComponent } from './prior-conditions.component';

import { ChangeDetectorRef } from '@angular/core';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

describe('PriorConditionsComponent', () => {
  let component: PriorConditionsComponent;
  let fixture: ComponentFixture<PriorConditionsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [PriorConditionsComponent],
      imports: [ModalModule.forRoot()],
      providers: [
        BsModalService,
        ChangeDetectorRef,
        { provide: MidasTabPushComponent, useClass: PriorConditionsComponent },
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(PriorConditionsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
