import { inject, Injectable, signal } from '@angular/core';
import { ConfigurationPlatform } from '@models/configuration-platform';
import { Controller } from '@models/controller';
import { catchError, Observable, shareReplay, tap, throwError } from 'rxjs';
import { HttpController } from './http-controller.service';

/** The platforms the server supports, fetched once per controller; a failed fetch is not cached. */
@Injectable({ providedIn: 'root' })
export class ConfigurationPlatformsService {
  private readonly http = inject(HttpController);
  private readonly cache = new Map<string, Observable<ConfigurationPlatform[]>>();
  private readonly captureOnlyNames = signal(new Map<string, ReadonlySet<string>>());

  /** The platform is only restored through boot media. False until `list` answered: the server checks again. */
  captureOnly(controller: Controller, platform?: string | null): boolean {
    return !!platform && !!this.captureOnlyNames().get(String(controller.id))?.has(platform);
  }

  list(controller: Controller): Observable<ConfigurationPlatform[]> {
    const key = String(controller.id);
    let platforms = this.cache.get(key);
    if (!platforms) {
      platforms = this.http.get<ConfigurationPlatform[]>(controller, '/startup-configurations/platforms').pipe(
        tap((list) =>
          this.captureOnlyNames.update((current) =>
            new Map(current).set(key, new Set(list.filter((item) => !item.restorable).map((item) => item.name))),
          ),
        ),
        catchError((error) => {
          this.cache.delete(key);
          return throwError(() => error);
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
      this.cache.set(key, platforms);
    }
    return platforms;
  }
}
