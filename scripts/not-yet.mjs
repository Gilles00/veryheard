// Placeholder for a root script whose target arrives in a later work item (AGENTS.md §6).
// It fails on purpose, so no check can pass by doing nothing.
const [script = 'this script', item = 'a later work item'] = process.argv.slice(2);
console.error(`pnpm ${script}: not available yet; it arrives with ${item}.`);
process.exit(1);
