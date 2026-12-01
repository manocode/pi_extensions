import { readFile, readdir } from "node:fs/promises";
import { join, extname } from "node:path";
import type { ISubAgentRepository } from "../domain/sub-agent-repo.js";
import type { SubAgent } from "../domain/sub-agent.js";

export class FileSubAgentRepository implements ISubAgentRepository {
  constructor(private readonly baseDir: string) {}

  async findById(type: string): Promise<SubAgent | null> {
    const filePath = join(this.baseDir, type, "SUBAGENT.md");
    try {
      const content = await readFile(filePath, "utf-8");
      return this.parseMarkdown(content, type);
    } catch {
      return null;
    }
  }

  async findAll(): Promise<SubAgent[]> {
    try {
      const entries = await readdir(this.baseDir, { withFileTypes: true });
      const directories = entries.filter(e => e.isDirectory()).map(e => e.name);
      
      const agents = await Promise.all(
        directories.map(async (type) => {
          const filePath = join(this.baseDir, type, "SUBAGENT.md");
          try {
            const content = await readFile(filePath, "utf-8");
            return this.parseMarkdown(content, type);
          } catch {
            return null;
          }
        })
      );
      
      return agents.filter((a): a is SubAgent => a !== null);
    } catch {
      return [];
    }
  }

  private parseMarkdown(content: string, defaultName: string): SubAgent {
    const lines = content.split("\n").map(l => l.trim()).filter(l => l.length > 0);
    
    let name = defaultName;
    let description = "";
    let context = "";

    let currentLine = 0;

    // 1. Extract Name from first H1
    if (lines[0]?.startsWith("# ")) {
      name = lines[0].slice(2).trim();
      currentLine++;
    }

    // 2. Extract Description from first non-empty line
    if (currentLine < lines.length) {
      description = lines[currentLine];
      currentLine++;
    }

    // 3. Everything else is context
    if (currentLine < lines.length) {
      context = lines.slice(currentLine).join("\n\n");
    }

    return { name, description, context };
  }
}
