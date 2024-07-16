import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { RdeEncounterComponentComponent } from './rde-encounter-component.component';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { CmCoreModule } from 'src/app/cm-core/public_api';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';

describe('RdeEncounterComponentComponent', () => {
  let component: RdeEncounterComponentComponent;
  let fixture: ComponentFixture<RdeEncounterComponentComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        RouterTestingModule,
        CmCoreModule,
        FormsModule,
        ReactiveFormsModule,
        NgIdleKeepaliveModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [RdeEncounterComponentComponent],
      providers: [],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(RdeEncounterComponentComponent);
    component = fixture.componentInstance;
    component.patientResults = {};
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });
});
