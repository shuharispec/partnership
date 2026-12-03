import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);

  const isApiRequest = req.url.startsWith('/api/');
  const isAuthEndpoint = req.url.startsWith('/api/v1/auth/login') || req.url.startsWith('/api/v1/auth/register');

  let outgoing = req;
  if (isApiRequest && !isAuthEndpoint) {
    const token = auth.getAccessToken();
    if (token) {
      outgoing = req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      });
    }
  }

  return next(outgoing).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && isApiRequest && !isAuthEndpoint) {
        auth.logout(true);
      }
      return throwError(() => error);
    })
  );
};
