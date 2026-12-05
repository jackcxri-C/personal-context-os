#!/usr/bin/env node

import { runInit } from '../src/commands/init.mjs';
import { formatAuditReport, runAudit } from '../src/commands/audit.mjs';
import { formatBundleReport, runBundle } from '../src/commands/bundle.mjs';

const VERSION = '0.1.0';

function printHelp() {
  console.log(`personal-context-os (pcos) v${VERSION}

Zero-dependency CLI for plain-Markdown Personal Context Vaults.

Usage:
  pcos <command> [arguments] [options]

Commands:
  init <target-dir> [--preset minimal|full] [--lang en|zh] [--force]
      Scaffold a cold-readable Personal Context Vault with root docs,
      folder INDEX.md files, and note templates.

  audit <vault-dir>
      Check structural health, UTF-8 integrity, and scan for accidental
      privacy or secret leaks. Exits non-zero if high-severity leaks exist.

  bundle <vault-dir> --out <output-dir> [--max-kb 500]
      Merge vault Markdown files into UTF-8 consolidated volumes ready for
      NotebookLM, Google Drive, Gemini, or Claude Projects.

Options:
  -h, --help       Show this help message
  -v, --version    Show CLI version

Examples:
  pcos init ./my-vault --preset full --lang en
  pcos audit ./examples/demo-vault
  pcos bundle ./examples/demo-vault --out ./dist/bundle --max-kb 500`);
}

function parseFlags(args) {
  const positionals = [];
  const flags = {};

  for (let i = 0; i < args.length; i += 1) {
    const token = args[i];
    if (token === '--force') {
      flags.force = true;
    } else if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = args[i + 1];
      if (next === undefined || next.startsWith('--')) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i += 1;
      }
    } else {
      positionals.push(token);
    }
  }

  return { positionals, flags };
}

function main() {
  const rawArgs = process.argv.slice(2);
  if (rawArgs.length === 0 || rawArgs.includes('-h') || rawArgs.includes('--help')) {
    printHelp();
    process.exit(0);
  }

  if (rawArgs.includes('-v') || rawArgs.includes('--version')) {
    console.log(VERSION);
    process.exit(0);
  }

  const [command, ...rest] = rawArgs;
  const { positionals, flags } = parseFlags(rest);

  try {
    if (command === 'init') {
      const targetDir = positionals[0];
      const result = runInit({
        targetDir,
        preset: flags.preset ?? 'minimal',
        lang: flags.lang ?? 'en',
        force: Boolean(flags.force),
      });
      console.log(
        `Initialized Personal Context Vault (${result.preset}, lang=${result.lang}) at:\n  ${result.targetDir}\nCreated ${result.createdCount} files.`
      );
      process.exit(0);
    }

    if (command === 'audit') {
      const vaultDir = positionals[0];
      const report = runAudit(vaultDir);
      console.log(formatAuditReport(report));
      process.exit(report.exitCode);
    }

    if (command === 'bundle') {
      const vaultDir = positionals[0];
      const maxKb = flags['max-kb'] !== undefined ? Number(flags['max-kb']) : 500;
      const result = runBundle({
        vaultDir,
        outDir: flags.out,
        maxKb,
      });
      console.log(formatBundleReport(result));
      process.exit(result.allUtf8Valid ? 0 : 1);
    }

    console.error(`Unknown command: "${command}"\nRun "pcos --help" for usage.`);
    process.exit(1);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}

main();
