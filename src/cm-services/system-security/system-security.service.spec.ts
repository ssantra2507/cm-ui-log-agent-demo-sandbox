import { TestBed } from '@angular/core/testing';
import { HttpResponse } from '@angular/common/http';
import { of } from 'rxjs';
import { SystemSecurityService as ApiSystemSecurityService } from 'projects/cm-midas-api/api/systemSecurity.service';

import { SystemSecurityService } from './system-security.service';

/**
 * This service is a thin delegation wrapper over the generated `SystemSecurityService`
 * (`projects/cm-midas-api/api/systemSecurity.service.ts`), kept only so `system-security.component.ts`
 * has one stable import/method surface. Every spec here is therefore about the delegation itself —
 * the right generated method, with the right defaults — not about HTTP mechanics, which belong to the
 * generated client.
 */
describe('SystemSecurityService', () => {
  let service: SystemSecurityService;
  let api: jasmine.SpyObj<ApiSystemSecurityService>;

  beforeEach(() => {
    api = jasmine.createSpyObj('ApiSystemSecurityService', [
      'getSecurityDefinition',
      'saveSecurityDefinition',
      'getSecureComments',
      'saveSecureComments',
      'getConfidentialityStatement',
      'saveConfidentialityStatement',
      'releaseSystemSecurityLock',
    ]);

    TestBed.configureTestingModule({
      providers: [{ provide: ApiSystemSecurityService, useValue: api }],
    });

    service = TestBed.inject(SystemSecurityService);
  });

  it('delegates getSecurityDefinition to the generated client', () => {
    api.getSecurityDefinition.and.returnValue(of({ MinNumberChars: '6' } as any));

    let result: any;
    service.getSecurityDefinition().subscribe((value) => (result = value));

    expect(api.getSecurityDefinition).toHaveBeenCalledWith();
    expect(result).toEqual({ MinNumberChars: '6' });
  });

  it('delegates saveSecurityDefinition with the payload unchanged', () => {
    api.saveSecurityDefinition.and.returnValue(of(new HttpResponse<number>({ body: 0 })));
    const payload = { MinNumberChars: '6' } as any;

    service.saveSecurityDefinition(payload).subscribe();

    expect(api.saveSecurityDefinition).toHaveBeenCalledWith(payload);
  });

  it('delegates getSecureComments, defaulting the product to CM', () => {
    api.getSecureComments.and.returnValue(of({} as any));

    service.getSecureComments().subscribe();

    expect(api.getSecureComments).toHaveBeenCalledWith('CM');
  });

  it('passes through an explicit product to getSecureComments', () => {
    api.getSecureComments.and.returnValue(of({} as any));

    service.getSecureComments('SKR').subscribe();

    expect(api.getSecureComments).toHaveBeenCalledWith('SKR');
  });

  it('delegates saveSecureComments with the tree unchanged', () => {
    api.saveSecureComments.and.returnValue(of(new HttpResponse<boolean>({ body: true })));
    const tree = { Code: '' } as any;

    service.saveSecureComments(tree).subscribe();

    expect(api.saveSecureComments).toHaveBeenCalledWith(tree);
  });

  it('delegates getConfidentialityStatement, defaulting the type to SERVER', () => {
    api.getConfidentialityStatement.and.returnValue(of({} as any));

    service.getConfidentialityStatement().subscribe();

    expect(api.getConfidentialityStatement).toHaveBeenCalledWith('SERVER');
  });

  it('delegates saveConfidentialityStatement with the payload and type', () => {
    api.saveConfidentialityStatement.and.returnValue(of(new HttpResponse<number>({ body: 0 })));
    const statement = { Facilities: [] } as any;

    service.saveConfidentialityStatement(statement).subscribe();

    expect(api.saveConfidentialityStatement).toHaveBeenCalledWith(statement, 'SERVER');
  });

  it('releases a lock via releaseSystemSecurityLock', () => {
    api.releaseSystemSecurityLock.and.returnValue(of(true) as any);

    let result: boolean;
    service.releaseLock(55).subscribe((value) => (result = value));

    expect(api.releaseSystemSecurityLock).toHaveBeenCalledWith(55);
    expect(result).toBeTrue();
  });
});
