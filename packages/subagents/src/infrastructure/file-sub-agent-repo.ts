import { readFile, readdir } from "node:fs/promises";
import { join, extname } from "node:path";
import type { ISubAgentRepository } from "../domain/sub-agent-repo.js";
import type { SubAgent } from "../domain/sub-agent.js";

// Implements sub-agent storage by parsing SUBAGENT.md files from the filesystem.
export class FileSubAgentRepository implements ISubAgentRepository {
  constructor(private readonly baseDir: string) {}

  // Retrieves a sub-agent by its ID (directory name).
  async findById(type: string): Promise<SubAgent | null> {
    const filePath = join(this.baseDir, type, "SUBAGENT.md");
    try {
      const content = await readFile(filePath, "utf-8");
      return this.parseMarkdown(content, type);
    } catch {
      return null;
    }
  }

  // Lists all sub-agents found in the base directory.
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

  // Parses a SUBAGENT.md file into a SubAgent object.
  private parseMarkdown(content: string, defaultName: string): SubAgent {
    const frontmatterRegex = /^---\s*\n([\s\S]*?)\n---\s*\n?/;
    const match = content.match(frontmatterRegex);

    if (match) {
      const yamlContent = match[1];
      const lines = yamlContent.split("\n");
      const metadata: Record<string, string> = {};

      for (const line of lines) {
        const [key, ...valueParts] = line.split(": ");
        if (key && valueParts.length > 0) {
          metadata[key.trim()] = valueParts.join(": ").trim();
        }
      }

      const context = content.replace(frontmatterRegex, "").trim();
      
      return {
        id: defaultName,
        name: metadata.name || defaultName,
        description: metadata.description || "",
        context: context,
        model: metadata.model,
      };
    }

    const lines = content.split("\n").map(l => l.trim()).filter(l => l.length > 0);
    let description = "";
    let currentLine = 0;

    if (currentLine < lines.length && lines[currentLine].startsWith("# ")) {
      currentLine++; 
      if (currentLine < lines.length) {
        description = lines[currentLine];
        currentLine++;
      } else {
        description = lines[currentLine - 1].replace(/^#\s+/, "");
      }
    } else if (currentLine < lines.length) {
      description = lines[currentLine];
      currentLine++;
    }

    const context = currentLine < lines.length ? lines.slice(currentLine).join("\n\n") : "";

    return { 
      id: defaultName,
      name: defaultName, 
      description, 
      context 
    };
  }
}
