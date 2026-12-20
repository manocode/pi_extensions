import { readdir, readFile } from 'node:fs/promises';
import yaml from 'js-yaml';
import type { Agent } from '../domain/agent.js';
import type { AgentRepository } from '../domain/agent-repo.js';
import { assertResourceName, resolveWithin } from '../utils.js';

type Frontmatter = Record<string, unknown>;

// Implements agent storage by parsing AGENT.md files from the filesystem.
export class FileAgentRepository implements AgentRepository {
    constructor(private readonly baseDir: string) {}

    // Retrieves an agent by its name (directory name).
    async findById(type: string): Promise<Agent | null> {
        assertResourceName(type, 'agent');
        const filePath = resolveWithin(this.baseDir, type, 'AGENT.md');
        try {
            const content = await readFile(filePath, 'utf-8');
            return this.parseMarkdown(content, type);
        } catch (error) {
            if (this.isNotFound(error)) return null;
            throw error;
        }
    }

    // Lists all agents found in the base directory.
    async findAll(): Promise<Agent[]> {
        try {
            const entries = await readdir(this.baseDir, { withFileTypes: true });
            const directories = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);

            const agents = await Promise.all(
                directories.map(async (type) => {
                    try {
                        assertResourceName(type, 'agent');
                        const filePath = resolveWithin(this.baseDir, type, 'AGENT.md');
                        const content = await readFile(filePath, 'utf-8');
                        return this.parseMarkdown(content, type);
                    } catch (error) {
                        if (this.isNotFound(error)) return null;
                        throw error;
                    }
                }),
            );

            return agents.filter((agent): agent is Agent => agent !== null);
        } catch (error) {
            if (this.isNotFound(error)) return [];
            throw error;
        }
    }

    // Parses an AGENT.md file into an Agent object.
    private parseMarkdown(content: string, defaultName: string): Agent {
        const frontmatterMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);

        if (frontmatterMatch) {
            const metadata = this.parseFrontmatter(frontmatterMatch[1]);
            const context = content.slice(frontmatterMatch[0].length).trim();

            return {
                name: defaultName,
                description: this.stringValue(metadata.description) ?? '',
                context,
                model: this.stringValue(metadata.model),
                systemPrompt: this.stringValue(metadata.systemPrompt),
                allowedTools: this.stringArrayValue(metadata.allowedTools ?? metadata.allowed_tools),
            };
        }

        const lines = content
            .split('\n')
            .map((line) => line.trim())
            .filter((line) => line.length > 0);
        let description = '';
        let currentLine = 0;

        if (currentLine < lines.length && lines[currentLine].startsWith('# ')) {
            currentLine++;
            if (currentLine < lines.length) {
                description = lines[currentLine];
                currentLine++;
            } else {
                description = lines[currentLine - 1].replace(/^#\s+/, '');
            }
        } else if (currentLine < lines.length) {
            description = lines[currentLine];
            currentLine++;
        }

        const context = currentLine < lines.length ? lines.slice(currentLine).join('\n\n') : '';

        return {
            name: defaultName,
            description,
            context,
        };
    }

    private parseFrontmatter(source: string): Frontmatter {
        const parsed: unknown = yaml.load(source);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return {};
        }
        return parsed as Frontmatter;
    }

    private isNotFound(error: unknown): boolean {
        return (
            typeof error === 'object' &&
            error !== null &&
            'code' in error &&
            (error as NodeJS.ErrnoException).code === 'ENOENT'
        );
    }

    private stringValue(value: unknown): string | undefined {
        return typeof value === 'string' ? value : undefined;
    }

    private stringArrayValue(value: unknown): string[] | undefined {
        if (!Array.isArray(value)) return undefined;
        const values = value.filter((item): item is string => typeof item === 'string');
        return values.length > 0 ? values : undefined;
    }
}
