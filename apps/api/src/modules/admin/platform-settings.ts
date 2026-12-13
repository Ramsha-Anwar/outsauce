export const JOB_SOURCE_SETTINGS = [
  { key: 'remoteok', label: 'RemoteOK' },
  { key: 'himalayas', label: 'Himalayas' },
  { key: 'skillzdunya', label: 'SkillzDunya' },
  { key: 'remotive', label: 'Remotive' },
  { key: 'jobicy', label: 'Jobicy' },
  { key: 'arbeitnow', label: 'Arbeitnow' },
] as const;

export interface PlatformSettings {
  enabledSources: Record<string, boolean>;
  maxJobsPerSync: number;
}

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  enabledSources: Object.fromEntries(JOB_SOURCE_SETTINGS.map(({ key }) => [key, true])),
  maxJobsPerSync: 20,
};

export function normalizePlatformSettings(value?: Partial<PlatformSettings> | null): PlatformSettings {
  const enabledSources = { ...DEFAULT_PLATFORM_SETTINGS.enabledSources };
  for (const { key } of JOB_SOURCE_SETTINGS) {
    if (typeof value?.enabledSources?.[key] === 'boolean') {
      enabledSources[key] = value.enabledSources[key];
    }
  }
  const maxJobsPerSync = Number(value?.maxJobsPerSync);
  return {
    enabledSources,
    maxJobsPerSync: Number.isInteger(maxJobsPerSync)
      ? Math.min(100, Math.max(1, maxJobsPerSync))
      : DEFAULT_PLATFORM_SETTINGS.maxJobsPerSync,
  };
}
