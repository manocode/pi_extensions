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
}

export interface WorkflowContext {
    input: string;
    outputs: Record<string, unknown>;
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

export type StepStatus = 'Pending' | 'Running' | 'Completed' | 'Failed';

export interface WorkflowStepState {
    status: StepStatus;
    startTime?: Date;
    endTime?: Date;
    durationMs?: number;
    error?: string;
    output?: string;
}

export interface WorkflowTUIState {
    workflowId: string;
    workflowName: string;
    steps: Record<string, WorkflowStepState>;
    overallStatus: StepStatus;
}
