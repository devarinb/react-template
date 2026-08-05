import { runCli } from './cli.js'
import { checkNodeVersion } from './utils.js'

checkNodeVersion()

runCli().catch((error) => {
  console.error(error)
  process.exit(1)
})
