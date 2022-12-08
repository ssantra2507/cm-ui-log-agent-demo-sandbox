import { ComponentFixture, fakeAsync, TestBed } from '@angular/core/testing';

import { OrganismsComponent } from './organisms.component';

import { ChangeDetectorRef, Directive, NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef, BsModalService,ModalModule } from 'ngx-bootstrap/modal';

describe('OrganismsComponent', () => {
  let component: OrganismsComponent;
  let fixture: ComponentFixture<OrganismsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ OrganismsComponent ],
      schemas: [NO_ERRORS_SCHEMA],
      imports:[
        ModalModule.forRoot()
      ],
      providers: [
        BsModalService,
        ChangeDetectorRef,
        BsModalRef
      ],
    })
    .compileComponents();
  });

  beforeEach(fakeAsync(() => {
    fixture = TestBed.createComponent(OrganismsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
