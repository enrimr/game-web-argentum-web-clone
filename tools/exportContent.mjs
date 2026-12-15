/**
 * Exports the web client's base content (items, spells, monsters, NPCs, classes) as JSON
 * into the server's content/base/ folder. The server is the source of truth from then on:
 * it loads these files, applies data mods and serves the result at GET /api/content.
 *
 *   node tools/exportContent.mjs ../calima-online-server
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const webRoot = resolve(new URL('..', import.meta.url).pathname);
const serverRoot = process.argv[2];
if (!serverRoot) { console.error('Usage: node tools/exportContent.mjs <server-repo>'); process.exit(1); }
const outDir = join(resolve(serverRoot), 'content', 'base');
mkdirSync(outDir, { recursive: true });

const load = async (file, key) => (await import(pathToFileURL(join(webRoot, file)).href))[key];
const SOURCES = {
  items: ['js/systems/ItemTypes.js', 'BASE_ITEM_TYPES'],
  spells: ['js/systems/SpellTypes.js', 'SPELLS'],
  monsters: ['js/entities/EnemyTypes.js', 'ENEMY_STATS'],
  npcs: ['js/entities/NPCTypes.js', 'NPC_DEFINITIONS'],
  classes: ['js/systems/Classes.js', 'CHARACTER_CLASSES']
};
for (const [name, [file, key]] of Object.entries(SOURCES)) {
  const data = JSON.parse(JSON.stringify(await load(file, key))); // drops functions
  writeFileSync(join(outDir, `${name}.json`), JSON.stringify(data, null, 2) + '\n');
  console.log(`${name}: ${Object.keys(data).length} entries`);
}
