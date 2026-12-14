// 修补依赖源码以使构建的依赖恢复正常工作

const fs = require('node:fs')
const path = require('node:path')

const rootPath = path.join(__dirname, './')

// React Native CLI 12 puts the local project path in an HTTP header. Encode it
// on both sides so the status endpoint also works in non-ASCII workspaces.
const patchs = [
  [
    path.join(rootPath, 'node_modules/@react-native-community/cli-server-api/build/statusPageMiddleware.js'),
    "res.setHeader('X-React-Native-Project-Root', process.cwd());",
    "res.setHeader('X-React-Native-Project-Root', encodeURI(process.cwd()));",
  ],
  [
    path.join(rootPath, 'node_modules/@react-native/community-cli-plugin/dist/utils/isDevServerRunning.js'),
    'statusResponse.headers.get("X-React-Native-Project-Root") === projectRoot',
    '[projectRoot, encodeURI(projectRoot)].includes(statusResponse.headers.get("X-React-Native-Project-Root"))',
  ],
]

;(async() => {
  for (const [filePath, fromStr, toStr] of patchs) {
    console.log(`Patching ${filePath.replace(rootPath, '')}`)
    try {
      const file = (await fs.promises.readFile(filePath)).toString()
      if (file.includes(toStr)) continue
      if (!file.includes(fromStr)) throw new Error('Expected React Native CLI code was not found')
      await fs.promises.writeFile(filePath, file.replace(fromStr, toStr))
    } catch (err) {
      console.error(`Patch ${filePath.replace(rootPath, '')} failed: ${err.message}`)
      process.exitCode = 1
    }
  }
  console.log('\nDependencies patch finished.\n')
})()

