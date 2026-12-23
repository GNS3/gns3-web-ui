/** A value of `config_platform` (`GET /v3/startup-configurations/platforms`). */
export interface ConfigurationPlatform {
  name: string;
  /** What users see. */
  title: string;
  /** Node types the server accepts the platform on. */
  node_types: string[];
  /** False when a configuration can only be delivered as boot media. */
  restorable: boolean;
}

/** Read-only `configuration` of a node: how the server handles it, whatever decided that. */
export interface NodeConfiguration {
  platform: string | null;
  delivery: 'native' | 'media' | 'console';
}
