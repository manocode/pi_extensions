import type { SubAgent } from "./sub-agent.js";

export interface ISubAgentRepository {
  findById(type: string): Promise<SubAgent | null>;
  findAll(): Promise<SubAgent[]>;
}
