export type ChangelogItemType = 'new' | 'improved' | 'fixed' | 'design';

export type ChangelogItem = {
  type: ChangelogItemType;
  de: string;
  en: string;
};

export type ChangelogRelease = {
  version: string;
  // ISO Datum (YYYY-MM-DD), leer solange die Version noch nicht veröffentlicht ist.
  date: string;
  items: ChangelogItem[];
};
