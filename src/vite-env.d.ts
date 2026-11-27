interface ImportMetaEnv {
  readonly NG_APP_BASE_API_URL?: string;
  readonly NG_APP_GOOGLE_MAPS_API_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
