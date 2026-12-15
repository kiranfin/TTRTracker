export type ChangelogItemType = 'new' | 'improved' | 'fixed' | 'design';

export type ChangelogItem = {
  type: ChangelogItemType;
  de: string;
  en: string;
};

export type ChangelogRelease = {
  version: string;
  // ISO date (YYYY-MM-DD), empty as long as the version is not released yet (see getReleaseDate).
  date: string;
  items: ChangelogItem[];
};
