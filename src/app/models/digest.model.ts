export type SignalSource = 'jira' | 'servicenow';

export type SignalCategory =
  | 'actionable'
  | 'blocked'
  | 'stale'
  | 'drift'
  | 'abandoned';

export type Severity = 'P1' | 'P2' | 'P3' | 'P4';

export interface DigestSignal {
  id: string;
  source: SignalSource;
  category: SignalCategory;
  severity: Severity;
  title: string;
  externalId: string;
  externalUrl: string;
  whyFlagged: string;
  nextAction: string;
  juniorContext?: string;
  concepts?: string[];
  lastUpdated: string;
}

export interface Digest {
  generatedAt: string;
  user: string;
  requestedUser: string;
  totalCount: number;
  signals: DigestSignal[];
}

export type ConfidenceLevel = 'new' | 'learning' | 'confident';

export interface Concept {
  id: string;
  name: string;
  oneLiner: string;
  confidence: ConfidenceLevel;
  lastSeenAt: string;
  relatedSignalIds: string[];
}

export interface ConceptsStore {
  concepts: Concept[];
}

export type DeveloperMode = 'junior' | 'senior';

export interface Preferences {
  mode: DeveloperMode;
  digestFrequency: 'daily' | 'twice-daily' | 'off';
  severityThreshold: Severity;
  quietHours: { start: string; end: string } | null;
  mutedSources: SignalSource[];
  jiraUsername: string;
  projectPath: string;
  teamMembers: string;
}
