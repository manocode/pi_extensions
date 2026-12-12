import { Box, Text, VStack, Component, TuiMouseEvent } from "@pi-extensions/pi-tui";
import { WorkflowTUIState, StepStatus } from "../../domain/types.js";

/**
 * A visual representation of a workflow's execution progress.
 */
export class WorkflowExecutionView extends Box {
  private _state: WorkflowTUIState;
  private _theme: any;

  constructor(state: WorkflowTUIState, theme: any) {
    super(1, 1, (text) => theme.bg("workflowBg", text));
    this._state = state;
    this._theme = theme;
    this.setPaddingX(0);
    this.build();
  }

  private getStatusIcon(status: StepStatus): string {
    switch (status) {
      case 'Pending': return '⚪';
      case 'Running': return '🔵';
      case 'Completed': return '🟢';
      case 'Failed': return '🔴';
      default: return '⚪';
    }
  }

  private getStatusStyle(status: StepStatus) {
    switch (status) {
      case 'Completed': return { fg: "green" };
      case 'Failed': return { fg: "red" };
      case 'Running': return { fg: "accent", bold: true };
      default: return { fg: "dim" };
    }
  }

  private build() {
    this.clear();
    
    const title = new Text(this._theme.style(` Workflow Execution: ${this._state.workflowId}`, {
      bold: true,
      underline: true,
    }), 0, 0);
    
    const stepsList = new VStack([], { gap: 0 });
    
    // Sort steps by startTime if available, otherwise use some other order
    const sortedStepIds = Object.keys(this._state.steps).sort((a, b) => {
      const startA = this._state.steps[a].startTime?.getTime() || 0;
      const startB = this._state.steps[b].startTime?.getTime() || 0;
      return startA - startB;
    });

    for (const stepId of sortedStepIds) {
      const step = this._state.steps[stepId];
      const icon = this.getStatusIcon(step.status);
      const style = this.getStatusStyle(step.status);
      
      const stepText = new Text(this._theme.style(`${icon} ${stepId}`, style), 0, 0);
      
      // If completed, show duration
      if (step.status === 'Completed' && step.durationMs) {
        const duration = (step.durationMs / 1000).toFixed(2);
        const durationText = new Text(this._theme.fg("dim", ` (${duration}s)`), 0, 0);
        
        const row = new Box(1, 1, () => "").setPaddingX(0);
        row.addChild(new VStack([stepText, durationText], { gap: 0 })); // Wait, should be horizontal? 
        // Let's use a simple text concat instead of nested boxes if possible, or use something that supports horizontal layout.
        // Since I don't have a HStack, I'll just use one Text for the row.
      }
      
      // Redoing the row to be simpler
      const durationPart = (step.status === 'Completed' && step.durationMs) 
        ? this._theme.fg("dim", ` (${(step.durationMs / 1000).toFixed(2)}s)`)
        : "";
      
      const rowText = new Text(this._theme.style(`${icon} ${stepId}`, style) + durationPart, 0, 0);
      stepsList.addChild(rowText);
    }

    this.addChild(new VStack([title, stepsList], { gap: 0 }));
  }

  // Method to update the state and rebuild the view
  updateState(newState: WorkflowTUIState) {
    this._state = newState;
    this.build();
  }

  override handleMouse(event: TuiMouseEvent): any {
    if (event.type !== 'click') return { handled: false };
    
    // Find which step was clicked based on Y coordinate
    // This is a simplified implementation
    const stepHeight = 1;
    const index = Math.floor(event.y / stepHeight);
    const sortedStepIds = Object.keys(this._state.steps).sort((a, b) => {
      const startA = this._state.steps[a].startTime?.getTime() || 0;
      const startB = this._state.steps[b].startTime?.getTime() || 0;
      return startA - startB;
    });
    
    const stepId = sortedStepIds[index];
    if (stepId) {
      // Emit a global event or call a handler to scroll to the step
      console.log(`WorkflowExecutionView: Scroll to step ${stepId}`);
      // In a real integration, this would use a TUI event bus or a scroll-to method on the main window
    }
    
    return { handled: true };
  }
}
