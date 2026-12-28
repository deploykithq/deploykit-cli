export const DEPLOYKIT_REPO = "https://github.com/deploykithq/deploykit.git";
export const DEPLOYKIT_FALLBACK_BRANCH = "master";
export const DEPLOYKIT_DIR_DEFAULT = "/opt/deploykit";
export const BACKUP_DIR = "/var/backups/deploykit";

// These mirror docker-compose.prod.yml in the DeployKit repository.
export const COMPOSE_FILE = "docker-compose.prod.yml";
export const NETWORK_NAME = "deploykit-network";
export const API_CONTAINER = "deploykit-api";
export const API_URL = "http://localhost:4000"; // from inside API_CONTAINER
export const IMAGE_PREFIX = "deploykit-";
export const DB_VOLUME = "pgdata";
export const DATA_VOLUMES = [DB_VOLUME, "redis-data", "letsencrypt"];

export const POLL_INTERVAL_MS = 3_000;
export const SERVICES_READY_ATTEMPTS = 40;
export const API_READY_ATTEMPTS = 40;
