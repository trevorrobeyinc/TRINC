import { join } from "path";
import { existsSync } from "fs";

/**
 * Resolve paths within the TRINC workspace.
 */
export class PathResolver {
  constructor(private trincPath: string) {}

  get workflowsDir(): string {
    return join(this.trincPath, "workspace", "workflows");
  }

  get missionsDir(): string {
    return join(this.trincPath, "workspace", "missions");
  }

  get researchOutputDir(): string {
    return join(this.trincPath, "workspace", "research-output");
  }

  get templatesDir(): string {
    return join(this.trincPath, "config", "workflow-templates");
  }

  get runWorkflowScript(): string {
    return join(this.trincPath, "scripts", "run-workflow.js");
  }

  workflowStateFile(workflowId: string): string {
    return join(this.workflowsDir, workflowId, "workflow.json");
  }

  missionStatusFile(missionId: string): string {
    return join(this.missionsDir, missionId, "status.json");
  }

  agentOutputFile(taskId: string): string {
    return join(this.researchOutputDir, taskId, "output.md");
  }

  agentMetadataFile(taskId: string): string {
    return join(this.researchOutputDir, taskId, "metadata.json");
  }

  isValid(): boolean {
    return existsSync(this.runWorkflowScript);
  }
}
