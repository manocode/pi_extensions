import { access, copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const source = path.join(root, '.pi', 'settings.example.json');
const target = path.join(root, '.pi', 'settings.json');

try {
    await access(target);
    console.log('.pi/settings.json already exists; leaving it unchanged.');
} catch {
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(source, target);
    console.log('Created .pi/settings.json from .pi/settings.example.json.');
}
