import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureDir, readUtf8, toPosixPath, writeUtf8 } from '../utils/fs-helpers.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BUILTIN_SKILLS_DIR = path.resolve(__dirname, '../../.agents/skills');

const SKILL_NAMES = [
  'context-onboarding',
  'conversation-distiller',
  'vault-privacy-guard',
];

/**
 * Link an external Personal Context Vault and universal Agent Skills into any project directory.
 * @param {object} options
 * @param {string} options.projectDir
 * @param {string} options.vaultDir
 * @param {boolean} [options.force=false]
 * @returns {{
 *   projectDir: string,
 *   vaultDir: string,
 *   copiedSkills: string[],
 *   bridgeFile: string,
 *   configFile: string,
 *   warnings: string[]
 * }}
 */
export function runLink({ projectDir, vaultDir, force = false }) {
  if (!projectDir) {
    throw new Error('Missing required argument: <project-dir>');
  }
  if (!vaultDir) {
    throw new Error('Missing required option: --vault <vault-dir>');
  }

  const resolvedProject = path.resolve(projectDir);
  const resolvedVault = path.resolve(vaultDir);

  if (!fs.existsSync(resolvedProject) || !fs.statSync(resolvedProject).isDirectory()) {
    throw new Error(`Project directory not found: ${resolvedProject}`);
  }
  if (!fs.existsSync(resolvedVault) || !fs.statSync(resolvedVault).isDirectory()) {
    throw new Error(`Vault directory not found: ${resolvedVault}`);
  }

  const warnings = [];
  if (!fs.existsSync(path.join(resolvedVault, 'AI_CONSTITUTION.md'))) {
    warnings.push('Target vault is missing AI_CONSTITUTION.md (run `pcos audit` to verify structure).');
  }

  const targetAgentsDir = path.join(resolvedProject, '.agents');
  const configFile = path.join(targetAgentsDir, 'pcos-vault.json');
  const bridgeFile = path.join(targetAgentsDir, 'PERSONAL_CONTEXT.md');

  if (fs.existsSync(configFile) && !force) {
    throw new Error(
      `Project is already linked (${configFile}). Pass --force to overwrite the existing link.`
    );
  }

  ensureDir(targetAgentsDir);

  const copiedSkills = [];
  for (const skillName of SKILL_NAMES) {
    const srcSkill = path.join(BUILTIN_SKILLS_DIR, skillName, 'SKILL.md');
    if (fs.existsSync(srcSkill)) {
      const destSkill = path.join(targetAgentsDir, 'skills', skillName, 'SKILL.md');
      writeUtf8(destSkill, readUtf8(srcSkill));
      copiedSkills.push(skillName);
    }
  }

  const vaultPosix = toPosixPath(resolvedVault);
  const configPayload = {
    schemaVersion: 1,
    vaultPath: resolvedVault,
    vaultPathPosix: vaultPosix,
    linkedAt: new Date().toISOString(),
    writeBoundary: '00-inbox/',
    readOrder: [
      'AI_CONSTITUTION.md',
      'MANIFEST.md',
      'ONBOARDING.md',
      '04-principles/INDEX.md (minimal) or 06-principles/INDEX.md (full)',
      '03-decisions/INDEX.md (minimal) or 08-timeline/INDEX.md + 11-decision-log/INDEX.md (full)',
    ],
  };
  writeUtf8(configFile, `${JSON.stringify(configPayload, null, 2)}\n`);

  const bridgeContent = `# Personal Context Vault Link

> **Cold-Read Context**: This project is linked to an external, local **Personal Context OS** vault so coding agents (Antigravity, Claude Code, Codex, Cursor, Gemini CLI) can share the user's preferences, principles, and decision history without mixing personal notes into this code repository.

## Linked Vault Location
- **Local Path**: \`${resolvedVault}\`
- **Write Boundary**: Canonical vault folders are **read-only** by default. Write new drafts or handoffs **only** to \`00-inbox/\` unless the user explicitly approves canonical edits.

## Mandatory Cold-Read Order
1. \`${vaultPosix}/AI_CONSTITUTION.md\`
2. \`${vaultPosix}/MANIFEST.md\`
3. \`${vaultPosix}/ONBOARDING.md\`
4. Preferences & Principles (\`04-principles/INDEX.md\` or \`06-principles/INDEX.md\`)
5. Decisions & Timeline (\`03-decisions/INDEX.md\` or \`08-timeline/INDEX.md\` + \`11-decision-log/INDEX.md\`)

## Quick Commands
- Search vault (derived SQLite index):
  \`pcos search "${resolvedVault}" "<keyword>"\`
- Audit vault before syncing/sharing:
  \`pcos audit "${resolvedVault}"\`

## Git Tip for Shared Team Repos
If this code repository is shared with teammates, add the local pointer files to \`.gitignore\`:
\`\`\`gitignore
.agents/pcos-vault.json
.agents/PERSONAL_CONTEXT.md
\`\`\`
`;
  writeUtf8(bridgeFile, bridgeContent);

  return {
    projectDir: resolvedProject,
    vaultDir: resolvedVault,
    copiedSkills,
    bridgeFile,
    configFile,
    warnings,
  };
}

/**
 * Format `pcos link` CLI output.
 * @param {ReturnType<typeof runLink>} result
 * @returns {string}
 */
export function formatLinkReport(result) {
  const lines = [];
  lines.push('PCOS Cross-Project Link Complete');
  lines.push(`Project: ${result.projectDir}`);
  lines.push(`Vault:   ${result.vaultDir}`);
  lines.push(`Skills:  ${result.copiedSkills.join(', ')}`);
  lines.push(`Config:  ${result.configFile}`);
  lines.push(`Bridge:  ${result.bridgeFile}`);
  if (result.warnings.length > 0) {
    lines.push('');
    for (const w of result.warnings) {
      lines.push(`[WARN] ${w}`);
    }
  }
  lines.push('');
  lines.push('Tip: For shared team repos, add `.agents/pcos-vault.json` and `.agents/PERSONAL_CONTEXT.md` to `.gitignore`.');
  return lines.join('\n');
}
