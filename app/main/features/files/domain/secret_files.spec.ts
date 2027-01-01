import { expect, it } from 'vitest'

import { holdsSecrets } from './secret_files'

it('knows the files that usually hold keys, wherever they are', () => {
  for (const path of ['.env', 'app/.env.local', '.ssh/work_key', 'home/.ssh/config', '.claude/.credentials.json', '.codex/auth.json', '.queue-tea/chat/a.json', '.aws/credentials', '.aws/config', '.gnupg/secring.gpg', '.config/gh/hosts.yml']) expect(holdsSecrets(path), path).toBe(true)
  for (const path of ['.env.example', '.claude/settings.json', '.codex/config.toml', 'docs/ssh.md', 'src/auth.json.ts', 'src/queue-tea/a.ts']) expect(holdsSecrets(path), path).toBe(false)
})
