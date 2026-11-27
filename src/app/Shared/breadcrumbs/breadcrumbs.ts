import { Component, inject, input } from '@angular/core';
import { ActivatedRoute, Router, RouterLink, UrlTree } from '@angular/router';

export type BreadcrumbItem = { label: string; href?: string };

@Component({
  selector: 'app-breadcrumbs',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './breadcrumbs.html',
  styleUrls: ['./breadcrumbs.css'],
})
export class Breadcrumbs {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly items = input<BreadcrumbItem[]>([]);

  protected resolveLink(item: BreadcrumbItem): UrlTree {
    const rawHref = item.href?.trim();
    if (item.label.trim().toLowerCase() === 'inicio') {
      return this.router.createUrlTree(['/home']);
    }

    if (!rawHref) {
      return this.router.createUrlTree(['/home']);
    }

    const selectedBranch = this.route.snapshot.queryParamMap.get('branch');
    const urlTree = this.router.parseUrl(rawHref);

    if (!selectedBranch) {
      return urlTree;
    }

    urlTree.queryParams = {
      ...urlTree.queryParams,
      branch: selectedBranch,
    };

    return urlTree;
  }
}
