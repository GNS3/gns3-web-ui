export class Image {
  filename: string;
  path: string;
  reference?: string;
  image_type: string;
  image_size: number;
  checksum: string;
  checksum_algorithm: string;
  created_at: string;
  updated_at: string;
  availability?: 'unknown' | 'available' | 'missing' | 'unavailable' | 'invalid';
  last_seen_at?: string;
  last_verified_at?: string;
  last_error?: string;
  /** Number of templates using this image (3.1+, computed at read time). */
  templates_count?: number;
  /** Whether a node in any project (opened or closed) references this image (3.1+, computed at read time). */
  used_by_projects?: boolean;
}

export interface ImageSyncJob {
  job_id: string;
  status: 'queued' | 'running' | 'completed' | 'partial' | 'failed' | 'cancelled' | 'interrupted';
  dry_run: boolean;
  force_checksum: boolean;
  counts: Record<string, number>;
  errors: { path: string; reason: string }[];
}

export class ImageData {}

export interface ImageTemplateResult {
  status: 'created' | 'skipped';
  name?: string;
  reason?: string;
  template_id?: string;
}

export interface ImageApplianceMatch {
  name: string;
  version: string;
  missing_images: string[];
  downloadable_images: string[];
}

export interface ImageCompatibility {
  checksum: string;
  matches: ImageApplianceMatch[];
}

export interface ImageCompatibilityCatalog {
  image_sizes: number[];
  has_unknown_sizes: boolean;
}

/** A file image the server would delete when pruning. */
export interface ImagePruneCandidate {
  filename: string;
  path: string;
  image_size: number;
}

/**
 * Step 1 of the two-step prune: the exact candidate list plus a single-use
 * token bound to it. The token expires after five minutes; executing with an
 * expired, used or stale token fails with 409 and requires a fresh preview.
 */
export interface ImagePrunePreview {
  images: ImagePruneCandidate[];
  prune_token: string;
  expires_at: string;
}

/**
 * Step 2 result. Every candidate is re-checked before deletion, so images
 * that gained a template or project reference after the preview are reported
 * in `skipped` instead of being deleted.
 */
export interface ImagePruneResult {
  deleted: ImagePruneCandidate[];
  skipped: string[];
  bytes_freed: number;
}
