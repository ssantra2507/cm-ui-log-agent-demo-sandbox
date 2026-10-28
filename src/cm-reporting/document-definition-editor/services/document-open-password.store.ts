import { Injectable } from '@angular/core';

/**
 * The password to open each password-encrypted template (Word "Encrypt with Password") this tab has opened, by name.
 * Memory only — never pill/session storage — so it survives pill switches (the editor component may be torn down)
 * and is gone on reload. The editor forgets an entry when its definition closes.
 */
@Injectable({ providedIn: 'root' })
export class DocumentOpenPasswordStore {
  private readonly passwords = new Map<string, string>();

  get(name: string): string | null {
    return this.passwords.get(DocumentOpenPasswordStore.key(name)) ?? null;
  }

  set(name: string, password: string): void {
    this.passwords.set(DocumentOpenPasswordStore.key(name), password);
  }

  forget(name: string): void {
    this.passwords.delete(DocumentOpenPasswordStore.key(name));
  }

  /** A rename moves the body file (D9), so the password follows it. */
  move(oldName: string, newName: string): void {
    const password = this.get(oldName);
    if (password !== null) {
      this.forget(oldName);
      this.set(newName, password);
    }
  }

  /** Names are case-insensitive in MIDAS+ (`_WORDDOC.DOC` lookup). */
  private static key(name: string): string {
    return (name ?? '').trim().toUpperCase();
  }
}
