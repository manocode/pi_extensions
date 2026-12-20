/**
 * Data Transfer Object for creating or updating a memory.
 */
export interface MemoryCreateDto {
    name: string;
    description: string;
    content: string;
}

/**
 * Data Transfer Object for a retrieved memory.
 */
export interface MemoryReadDto {
    name: string;
    description: string;
    content: string;
    timestamp: Date;
}

/**
 * Data Transfer Object for listing memories (summary only).
 */
export interface MemoryListDto {
    name: string;
    description: string;
    timestamp: Date;
}
