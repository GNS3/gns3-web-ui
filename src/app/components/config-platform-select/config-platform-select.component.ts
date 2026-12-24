import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { ConfigurationPlatform } from '@models/configuration-platform';
import { Controller } from '@models/controller';
import { ConfigurationPlatformsService } from '@services/configuration-platforms.service';

/**
 * "Configuration platform" select of the QEMU and Docker editors: what startup configurations and configuration
 * export treat the node as. '' lets the server decide (Docker) or means none (QEMU). A value missing from the
 * server's list, or a list that cannot be read, keeps the current value.
 */
@Component({
  selector: 'app-config-platform-select',
  standalone: true,
  imports: [MatFormFieldModule, MatSelectModule],
  templateUrl: './config-platform-select.component.html',
  styleUrl: './config-platform-select.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfigPlatformSelectComponent {
  readonly value = model('');
  readonly nodeType = input.required<'qemu' | 'docker'>();
  readonly controller = input<Controller>(undefined);
  readonly subscriptSizing = input<'fixed' | 'dynamic'>('fixed');

  private readonly service = inject(ConfigurationPlatformsService);
  private readonly platforms = signal<ConfigurationPlatform[]>([]);

  readonly emptyLabel = computed(() => (this.nodeType() === 'docker' ? 'Automatic' : 'None'));
  readonly options = computed(() => {
    const options = this.platforms().filter((platform) => platform.node_types.includes(this.nodeType()));
    const value = this.value();
    return value && !options.some((platform) => platform.name === value)
      ? [{ name: value, title: value }, ...options]
      : options;
  });
  /** What the select shows, for summaries of the editor. */
  readonly label = computed(
    () => this.options().find((platform) => platform.name === this.value())?.title ?? this.emptyLabel(),
  );

  constructor() {
    effect((onCleanup) => {
      const controller = this.controller();
      if (!controller) return;
      const subscription = this.service.list(controller).subscribe({
        next: (platforms) => this.platforms.set(platforms),
        error: () => this.platforms.set([]),
      });
      onCleanup(() => subscription.unsubscribe());
    });
  }
}
