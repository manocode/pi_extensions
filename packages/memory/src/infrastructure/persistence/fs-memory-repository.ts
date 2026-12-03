import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import yaml from 'js-yaml';
import { IMemoryRepository } from '../../domain/repositories/memory-repository.interface.js';
import { MemoryEntry, MemoryType, SemanticMemory, EpisodicMemory } from '../../domain/entities/memory-entry.js';

/**
 * File-system based implementation of memory repository using markdown files with YAML headers.
 */
export class FileSystemMemoryRepository implements IMemoryRepository {
    private readonly baseDir: string;

    constructor(baseDir: string) {
        this.baseDir = baseDir;
    }

    private getDirForType(type: MemoryType): string {
        return path.join(this.baseDir, 'memory', type);
    }

    private sanitizeName(name: string): string {
        if (!name || typeof name !== 'string')
            return 'unknown';
        return name.replace(/[<>:"/\\|?*]/g, '_').replace(/\.{2,}/g, '_');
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
            timestamp: entry.timestamp
        });
        const finalContent = `---\n${header}---\n${entry.content}`;
        await fs.writeFile(this.getFilePath(type, entry.name), finalContent, 'utf8');
    }

    async getByName(type: MemoryType, name: string): Promise<MemoryEntry | null> {
        try {
            const filePath = this.getFilePath(type, name);
            const fileContent = await fs.readFile(filePath, 'utf8');
            const parts = fileContent.split('---');
            if (parts.length < 3)
                return null;
            const metadata = yaml.load(parts[1]) as any;
            if (!metadata || typeof metadata !== 'object')
                return null;
            const content = parts.slice(2).join('---').trim();
            if (type === 'semantic') {
                return new SemanticMemory(metadata.name, metadata.description, content, metadata.timestamp);
            } else {
                return new EpisodicMemory(metadata.name, metadata.description, content, metadata.timestamp);
            }
        } catch (error) {
            return null;
        }
    }

    async delete(type: MemoryType, name: string): Promise<void> {
        try {
            await fs.unlink(this.getFilePath(type, name));
        } catch (error) {
            // Ignore if file doesn't exist
        }
    }

    async listAll(type: MemoryType): Promise<MemoryEntry[]> {
        const dir = this.getDirForType(type);
        try {
            const files = await fs.readdir(dir);
            const entries: MemoryEntry[] = [];
            for (const file of files) {
                if (file.endsWith('.md')) {
                    const name = path.basename(file, '.md');
                    const entry = await this.getByName(type, name);
                    if (entry)
                        entries.push(entry);
                }
            }
            return entries;
        } catch (error) {
            return [];
        }
    }
}
