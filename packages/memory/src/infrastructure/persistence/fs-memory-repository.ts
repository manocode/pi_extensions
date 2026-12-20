import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import yaml from 'js-yaml';
import {
    EpisodicMemory,
    type MemoryEntry,
    type MemoryType,
    SemanticMemory,
} from '../../domain/entities/memory-entry.js';
import type { MemoryRepository } from '../../domain/repositories/memory-repository.js';

interface MemoryFrontmatter {
    name?: string;
    description?: string;
    timestamp?: string | Date;
}

/**
 * File-system based implementation of memory repository using markdown files with YAML headers.
 */
export class FileSystemMemoryRepository implements MemoryRepository {
    private readonly baseDir: string;
    private readonly writeQueues = new Map<string, Promise<void>>();

    constructor(baseDir: string) {
        this.baseDir = baseDir;
    }

    private getDirForType(type: MemoryType): string {
        return path.join(this.baseDir, 'memory', type);
    }

    private sanitizeName(name: string): string {
        if (!name || typeof name !== 'string') {
            throw new Error('Memory name is required.');
        }

        const sanitized = name
            .trim()
            .replace(/[^A-Za-z0-9._-]+/g, '_')
            .replace(/\.{2,}/g, '_')
            .replace(/^[._-]+|[._-]+$/g, '')
            .slice(0, 120);

        if (!sanitized || sanitized === '.' || sanitized === '..') {
            throw new Error(`Invalid memory name '${name}'.`);
        }

        return sanitized;
    }

    private getFilePath(type: MemoryType, name: string): string {
        return path.join(this.getDirForType(type), `${this.sanitizeName(name)}.md`);
    }

    async save(type: MemoryType, entry: MemoryEntry): Promise<void> {
        const dir = this.getDirForType(type);
        await fs.mkdir(dir, { recursive: true });

        const header = yaml.dump({
            name: entry.name,
            description: entry.description,
            timestamp: entry.timestamp.toISOString(),
        });
        const finalContent = `---\n${header}---\n${entry.content}`;
        const filePath = this.getFilePath(type, entry.name);
        const tempPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;

        const write = async () => {
            try {
                await fs.writeFile(tempPath, finalContent, 'utf8');
                try {
                    await fs.rename(tempPath, filePath);
                } catch {
                    // Windows may refuse to overwrite an existing destination.
                    await fs.rm(filePath, { force: true });
                    await fs.rename(tempPath, filePath);
                }
            } catch (error) {
                await fs.rm(tempPath, { force: true });
                throw error;
            }
        };

        // Serialize writes to the same file so concurrent saves cannot race the Windows fallback.
        const previous = this.writeQueues.get(filePath) ?? Promise.resolve();
        const current = previous.catch(() => undefined).then(write);
        this.writeQueues.set(filePath, current);
        try {
            await current;
        } finally {
            if (this.writeQueues.get(filePath) === current) {
                this.writeQueues.delete(filePath);
            }
        }
    }

    async getByName(type: MemoryType, name: string): Promise<MemoryEntry | null> {
        const filePath = this.getFilePath(type, name);
        let fileContent: string;

        try {
            fileContent = await fs.readFile(filePath, 'utf8');
        } catch (error) {
            if (this.isNotFound(error)) return null;
            throw error;
        }

        const match = fileContent.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
        if (!match) return null;

        const metadata = yaml.load(match[1]) as MemoryFrontmatter | null;
        if (!metadata || typeof metadata !== 'object') return null;

        const content = fileContent.slice(match[0].length).trim();
        const timestamp = metadata.timestamp ? new Date(metadata.timestamp) : new Date();

        if (type === 'semantic') {
            return new SemanticMemory(metadata.name ?? name, metadata.description ?? '', content, timestamp);
        }

        return new EpisodicMemory(metadata.name ?? name, metadata.description ?? '', content, timestamp);
    }

    async delete(type: MemoryType, name: string): Promise<void> {
        try {
            await fs.unlink(this.getFilePath(type, name));
        } catch (error) {
            if (!this.isNotFound(error)) throw error;
        }
    }

    async listAll(type: MemoryType): Promise<MemoryEntry[]> {
        const dir = this.getDirForType(type);
        let files: string[];

        try {
            files = await fs.readdir(dir);
        } catch (error) {
            if (this.isNotFound(error)) return [];
            throw error;
        }

        const entries: MemoryEntry[] = [];
        for (const file of files) {
            if (!file.endsWith('.md')) continue;
            const name = path.basename(file, '.md');
            const entry = await this.getByName(type, name);
            if (entry) entries.push(entry);
        }
        return entries;
    }

    private isNotFound(error: unknown): boolean {
        return (
            typeof error === 'object' &&
            error !== null &&
            'code' in error &&
            (error as NodeJS.ErrnoException).code === 'ENOENT'
        );
    }
}
