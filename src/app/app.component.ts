import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { Location } from '@angular/common';
import { HostManagerService } from './services/host-manager.service';
import { MatDialog } from '@angular/material/dialog';
import { WelcomeDialogComponent } from './components/welcome-dialog/welcome-dialog.component';
import { filter } from 'rxjs/operators';

declare const gtag: Function;

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
  standalone: false,
})
export class AppComponent implements OnInit {
  title = 'server-manager';
  constructor(
    private route: ActivatedRoute,
    private hostManager: HostManagerService,
    private location: Location,
    private dialog: MatDialog,
    private router: Router
  ) {}

  ngOnInit() {
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        // Send page_view to Google Analytics (gtag)
        if (typeof gtag === 'function') {
          gtag('config', 'G-7LMMM98DW5', {
            page_path: event.urlAfterRedirects,
          });
        }

        const params = this.route.snapshot.queryParams;
        const rawHost = params['host'] ? String(params['host']).trim() : '';
        const rawPort = params['port'] ? String(params['port']).trim() : '';
        if (rawHost) {
          let targetHost = rawHost.replace(/\/+$/, '');
          if (rawPort) {
            const hasPort = targetHost.startsWith('[')
              ? /\]:\d+$/.test(targetHost)
              : /:\d+$/.test(targetHost.replace(/^https?:\/\//, ''));
            if (!hasPort) {
              targetHost = `${targetHost}:${rawPort}`;
            }
          }
          this.hostManager.addNewHost(targetHost);
          if (targetHost !== this.hostManager.getSelectedHost()) {
            this.hostManager.switchHost(targetHost);
          }
        } else {
          // if host is default, show dialog to add new server
          if (this.hostManager.getSelectedHost() === '127.0.0.1:43210') {
            const dialogRef = this.dialog.open(WelcomeDialogComponent);
            dialogRef.afterClosed().subscribe(() => {
              this.router.navigate(['/switch-server']);
            });
          }
        }
      });
  }

  refresh(): void {
    this.location.go(this.location.path());
    location.reload();
  }
}
