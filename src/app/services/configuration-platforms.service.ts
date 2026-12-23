import { inject, Injectable } from '@angular/core';
import { ConfigurationPlatform } from '@models/configuration-platform';
import { Controller } from '@models/controller';
import { catchError, Observable, shareReplay, throwError } from 'rxjs';
import { HttpController } from './http-controller.service';

/** The platforms the server supports, fetched once per controller; a failed fetch is not cached. */
@Injectable({ providedIn: 'root' })
export class ConfigurationPlatformsService {
  private readonly http = inject(HttpController);
  private readonly cache = new Map<string, Observable<ConfigurationPlatform[]>>();

  list(controller: Controller): Observable<ConfigurationPlatform[]> {
    const key = String(controller.id);
    let platforms = this.cache.get(key);
    if (!platforms) {
      platforms = this.http.get<ConfigurationPlatform[]>(controller, '/startup-configurations/platforms').pipe(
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
