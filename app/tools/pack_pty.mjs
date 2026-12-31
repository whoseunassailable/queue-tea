import { chmod, cp, mkdir, readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'

// Copies what node-pty runs with, for this system, out of node_modules. The
// app keeps it as a folder of its own, outside the archive: a terminal starts
// a program in it, and an update builds with a linked node_modules, which
// can't go in the archive at all.
export const packPty = async (modules, to, platform) => {
  const from = join(modules, 'node-pty')
  const isWanted = path => !/\.(map|pdb)$|\.test\.js$/.test(path)
  await rm(to, { recursive: true, force: true })
  await mkdir(join(to, 'prebuilds'), { recursive: true })
  for (const name of ['package.json', 'LICENSE']) await cp(join(from, name), join(to, name))
  await cp(join(from, 'lib'), join(to, 'lib'), { recursive: true, filter: isWanted })
  const mine = (await readdir(join(from, 'prebuilds'))).filter(name => name.startsWith(`${platform}-`))
  for (const name of mine) {
    await cp(join(from, 'prebuilds', name), join(to, 'prebuilds', name), { recursive: true, filter: isWanted })
    // npm unpacks this one without leave to run, and every shell on a Mac starts through it.
    if (platform === 'darwin') await chmod(join(to, 'prebuilds', name, 'spawn-helper'), 0o755)
  }
}
