/**
 * Privacy & secret detection rules for `pcos audit`.
 * Each rule has: id, label, severity ('HIGH' | 'MEDIUM'), pattern (RegExp with /g),
 * and an optional validate(matchText, line) filter to eliminate false positives.
 */

/**
 * Standard Luhn check to confirm credit card candidates.
 * @param {string} raw
 * @returns {boolean}
 */
function passesLuhn(raw) {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) {
    return false;
  }
  // Reject trivial repeated digits like 0000-0000-0000-0000
  if (/^(\d)\1+$/.test(digits)) {
    return false;
  }
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

/**
 * Mask a matched secret so audit output never prints full credentials in logs.
 * @param {string} value
 * @returns {string}
 */
export function maskSnippet(value) {
  const trimmed = value.trim();
  if (trimmed.length <= 8) {
    return '***';
  }
  return `${trimmed.slice(0, 4)}...${trimmed.slice(-4)}`;
}

export const PRIVACY_RULES = [
  {
    id: 'private-key-header',
    label: 'Private Key Header',
    severity: 'HIGH',
    pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/g,
  },
  {
    id: 'openai-api-key',
    label: 'OpenAI API Key',
    severity: 'HIGH',
    pattern: /\bsk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{20,}\b/g,
  },
  {
    id: 'anthropic-api-key',
    label: 'Anthropic API Key',
    severity: 'HIGH',
    pattern: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g,
  },
  {
    id: 'github-token',
    label: 'GitHub Personal Access Token',
    severity: 'HIGH',
    pattern: /\b(?:(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g,
  },
  {
    id: 'aws-access-key',
    label: 'AWS Access Key ID',
    severity: 'HIGH',
    pattern: /\bAKIA[0-9A-Z]{16}\b/g,
  },
  {
    id: 'google-api-key',
    label: 'Google API Key',
    severity: 'HIGH',
    pattern: /\bAIza[0-9A-Za-z\-_]{35}\b/g,
  },
  {
    id: 'slack-token',
    label: 'Slack Token',
    severity: 'HIGH',
    pattern: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g,
  },
  {
    id: 'cloudflare-token-assign',
    label: 'Cloudflare API Token Assignment',
    severity: 'HIGH',
    pattern: /\b(?:CLOUDFLARE_API_TOKEN|CF_API_TOKEN)\s*[:=]\s*['"]?[A-Za-z0-9_-]{20,}['"]?/gi,
  },
  {
    id: 'generic-secret-assign',
    label: 'Hardcoded Secret / Password Assignment',
    severity: 'HIGH',
    pattern: /\b(?:api[_-]?key|secret[_-]?key|access[_-]?token|client[_-]?secret|password|passwd)\s*[:=]\s*['"]?(?!\[REDACTED\]|<|your[_-]|example|placeholder|dummy|xxx)[A-Za-z0-9_\-\/+]{16,}['"]?/gi,
  },
  {
    id: 'credit-card-number',
    label: 'Possible Credit Card Number',
    severity: 'HIGH',
    pattern: /\b(?:\d[ -]*?){16}\b/g,
    validate: (matchText) => passesLuhn(matchText),
  },
  {
    id: 'us-ssn',
    label: 'Possible US SSN',
    severity: 'MEDIUM',
    pattern: /\b(?!000|666|9\d{2})\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/g,
  },
  {
    id: 'phone-number',
    label: 'Possible Phone Number',
    severity: 'MEDIUM',
    pattern: /(?:\+\d{1,3}[\s.-]?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{4}|\b1[3-9]\d{9}\b)/g,
    validate: (matchText) => {
      // Ignore standard fictional 555-01xx numbers
      if (/555[\s.-]?01\d{2}/.test(matchText)) {
        return false;
      }
      return true;
    },
  },
  {
    id: 'email-address',
    label: 'Email Address',
    severity: 'MEDIUM',
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    validate: (matchText) => {
      const lower = matchText.toLowerCase();
      return !(
        lower.endsWith('@example.com') ||
        lower.endsWith('@example.org') ||
        lower.endsWith('@example.net') ||
        lower.endsWith('@placeholder.local')
      );
    },
  },
];

/**
 * Scan text content line by line against all privacy rules.
 * @param {string} content
 * @returns {{ line: number, ruleId: string, label: string, severity: string, snippet: string }[]}
 */
export function scanContentForPrivacy(content) {
  const findings = [];
  const lines = content.split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const lineText = lines[i];
    if (!lineText || lineText.includes('[REDACTED]')) {
      continue;
    }

    for (const rule of PRIVACY_RULES) {
      rule.pattern.lastIndex = 0;
      let match;
      while ((match = rule.pattern.exec(lineText)) !== null) {
        const matched = match[0];
        if (typeof rule.validate === 'function' && !rule.validate(matched, lineText)) {
          continue;
        }
        findings.push({
          line: i + 1,
          ruleId: rule.id,
          label: rule.label,
          severity: rule.severity,
          snippet: maskSnippet(matched),
        });
      }
    }
  }

  return findings;
}
