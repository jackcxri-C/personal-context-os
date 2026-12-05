import fs from 'node:fs';
import path from 'node:path';
import { isValidUtf8Buffer, readUtf8, walkMarkdownFiles } from '../utils/fs-helpers.mjs';
import { scanContentForPrivacy } from '../utils/privacy-patterns.mjs';

const REQUIRED_ROOT_FILES = ['AI_CONSTITUTION.md', 'MANIFEST.md'];
const RECOMMENDED_ROOT_FILES = ['ONBOARDING.md'];

/**
 * Audit a vault directory for structural health, UTF-8 validity, and privacy/secret leaks.
 * @param {string} vaultDir
 * @returns {{
 *   vaultDir: string,
 *   scannedFiles: number,
 *   structureErrors: string[],
 *   structureWarnings: string[],
 *   utf8Errors: string[],
 *   highFindings: object[],
 *   mediumFindings: object[],
 *   exitCode: number
 * }}
 */
export function runAudit(vaultDir) {
  if (!vaultDir) {
    throw new Error('Missing required argument: <vault-dir>');
  }

  const resolvedVault = path.resolve(vaultDir);
  if (!fs.existsSync(resolvedVault) || !fs.statSync(resolvedVault).isDirectory()) {
    throw new Error(`Vault directory not found: ${resolvedVault}`);
  }

  const structureErrors = [];
  const structureWarnings = [];
  const utf8Errors = [];
  const highFindings = [];
  const mediumFindings = [];

  for (const fileName of REQUIRED_ROOT_FILES) {
    if (!fs.existsSync(path.join(resolvedVault, fileName))) {
      structureErrors.push(`Missing required root file: ${fileName}`);
    }
  }

  for (const fileName of RECOMMENDED_ROOT_FILES) {
    if (!fs.existsSync(path.join(resolvedVault, fileName))) {
      structureWarnings.push(`Missing recommended root file: ${fileName}`);
    }
  }

  // Check numbered top-level folders for INDEX.md
  const topEntries = fs.readdirSync(resolvedVault, { withFileTypes: true });
  topEntries.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  for (const entry of topEntries) {
    if (entry.isDirectory() && /^\d{2}-/.test(entry.name)) {
      const indexPath = path.join(resolvedVault, entry.name, 'INDEX.md');
      if (!fs.existsSync(indexPath)) {
        structureWarnings.push(`Missing folder index: ${entry.name}/INDEX.md`);
      }
    }
  }

  const mdFiles = walkMarkdownFiles(resolvedVault);

  for (const file of mdFiles) {
    const rawBuf = fs.readFileSync(file.absPath);
    if (!isValidUtf8Buffer(rawBuf)) {
      utf8Errors.push(`Invalid UTF-8 byte sequence in ${file.relPath}`);
      continue;
    }

    const content = readUtf8(file.absPath);
    const findings = scanContentForPrivacy(content);
    for (const item of findings) {
      const entry = {
        file: file.relPath,
        ...item,
      };
      if (item.severity === 'HIGH') {
        highFindings.push(entry);
      } else {
        mediumFindings.push(entry);
      }
    }
  }

  const hasFatalIssues = highFindings.length > 0 || utf8Errors.length > 0;
  return {
    vaultDir: resolvedVault,
    scannedFiles: mdFiles.length,
    structureErrors,
    structureWarnings,
    utf8Errors,
    highFindings,
    mediumFindings,
    exitCode: hasFatalIssues ? 1 : 0,
  };
}

/**
 * Format an audit report for terminal display.
 * @param {ReturnType<typeof runAudit>} report
 * @returns {string}
 */
export function formatAuditReport(report) {
  const lines = [];
  lines.push(`PCOS Vault Audit: ${report.vaultDir}`);
  lines.push(`Markdown files scanned: ${report.scannedFiles}`);
  lines.push('');

  lines.push('1) Structural Health');
  if (report.structureErrors.length === 0 && report.structureWarnings.length === 0) {
    lines.push('   [OK] All required root docs and numbered folder INDEX.md files are present.');
  } else {
    for (const err of report.structureErrors) {
      lines.push(`   [ERROR] ${err}`);
    }
    for (const warn of report.structureWarnings) {
      lines.push(`   [WARN]  ${warn}`);
    }
  }
  lines.push('');

  lines.push('2) UTF-8 Integrity');
  if (report.utf8Errors.length === 0) {
    lines.push('   [OK] All scanned Markdown files are valid UTF-8.');
  } else {
    for (const err of report.utf8Errors) {
      lines.push(`   [ERROR] ${err}`);
    }
  }
  lines.push('');

  lines.push('3) Privacy & Secret Scan');
  if (report.highFindings.length === 0 && report.mediumFindings.length === 0) {
    lines.push('   [OK] No secrets or sensitive patterns detected.');
  } else {
    for (const item of report.highFindings) {
      lines.push(
        `   [HIGH]   ${item.file}:${item.line} — ${item.label} (${item.ruleId}) [${item.snippet}]`
      );
    }
    for (const item of report.mediumFindings) {
      lines.push(
        `   [MEDIUM] ${item.file}:${item.line} — ${item.label} (${item.ruleId}) [${item.snippet}]`
      );
    }
  }
  lines.push('');

  const status = report.exitCode === 0 ? 'PASS' : 'FAIL';
  lines.push(
    `Result: ${status} (high=${report.highFindings.length}, medium=${report.mediumFindings.length}, structureErrors=${report.structureErrors.length}, utf8Errors=${report.utf8Errors.length})`
  );

  return lines.join('\n');
}
