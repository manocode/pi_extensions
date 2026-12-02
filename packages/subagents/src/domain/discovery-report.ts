export type DuplicateCheckStatus = 'unique' | 'redundant' | 'related';

export interface DiscoveryReport {
  goal: string;
  duplicateCheck: {
    status: DuplicateCheckStatus;
    verification: string;
  };
  scope: {
    inputs: string[];
    outputs: string[];
    boundaries: string[];
  };
}

export interface ValidationResult {
  isValid: boolean;
  feedback?: string;
  errors?: string[];
}
