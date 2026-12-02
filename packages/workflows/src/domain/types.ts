export interface WorkflowDefinition {
  name: string;
  description: string;
  steps: WorkflowStep[];
}

export interface WorkflowStep {
  id: string;
  agent?: string;
  prompt?: string;
  parallel?: WorkflowStep[];
  sequential: boolean;
}

export interface WorkflowContext {
  input: string;
  outputs: Record<string, any>;
}

export interface WorkflowResult {
  stepId: string;
  output: string;
}

export interface WorkflowProgress {
  workflowName: string;
  currentStepName: string;
  currentStepIndex: number;
  totalSteps: number;
}
