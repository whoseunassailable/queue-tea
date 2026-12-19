// Signs the built app ad hoc, after it's packed. An Apple Silicon Mac won't run
// an unsigned app, and this build tool's own ad hoc option doesn't reach it.
const { execFileSync } = require('node:child_process')
const { join } = require('node:path')

exports.default = async context => {
  // codesign is macOS only. Throwing here on Windows stops the build before it
  // writes the exe's name and icon, which leaves a stock Electron exe behind.
  if (context.electronPlatformName !== 'darwin') return
  const app = join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`)
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' })
}
