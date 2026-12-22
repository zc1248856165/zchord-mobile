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
  // RNFS 2.20 only emits DownloadResumable when iOS provides resume data. Without
  // a resume callback our pause/retry queue must get a rejection on every stop.
  [
    path.join(rootPath, 'node_modules/react-native-fs/Downloader.m'),
    '_resumeData = error.userInfo[NSURLSessionDownloadTaskResumeData];',
    '_resumeData = _params.resumableCallback ? error.userInfo[NSURLSessionDownloadTaskResumeData] : nil;',
  ],
  [
    path.join(rootPath, 'node_modules/react-native-fs/Downloader.m'),
    'if (resumeData != nil) {',
    'if (self->_params.resumableCallback && resumeData != nil) {',
  ],
  [
    path.join(rootPath, 'node_modules/react-native-fs/FS.common.js'),
    'return Promise.reject(e);',
    'subscriptions.forEach(sub => sub.remove()); return Promise.reject(e);',
  ],
]

;(async() => {
  for (const [filePath, fromStr, toStr] of patchs) {
    console.log(`Patching ${filePath.replace(rootPath, '')}`)
    try {
      const file = (await fs.promises.readFile(filePath)).toString()
      if (file.includes(toStr)) continue
      if (!file.includes(fromStr)) throw new Error('Expected dependency code was not found')
      await fs.promises.writeFile(filePath, file.replace(fromStr, toStr))
    } catch (err) {
      console.error(`Patch ${filePath.replace(rootPath, '')} failed: ${err.message}`)
      process.exitCode = 1
    }
  }
  console.log('\nDependencies patch finished.\n')
})()

