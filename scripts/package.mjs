import {Arch, Platform, archFromString, build} from 'electron-builder'
import {configureBuildCommand, createYargs, normalizeOptions} from 'electron-builder/out/builder.js'

const macDownloads={
 arm64:{slug:'apple-silicon',label:'Apple silicon'},
 x64:{slug:'intel',label:'Intel'},
}

// Isolate the config for each architecture: electron-builder shares target options
// within a build, and DMG titles cannot expand custom architecture labels.
export function packagingBuilds(options,hostArch=process.arch){
 const builds=[]
 for(const [platform,targets] of options.targets){
  if(platform!==Platform.MAC){
   builds.push({...options,targets:new Map([[platform,targets]])})
   continue
  }
  const selected=targets.size?targets:new Map([[archFromString(hostArch),[]]])
  for(const [arch,names] of selected){
   const download=macDownloads[Arch[arch]]
   if(!download)throw new Error(`Unsupported macOS download architecture: ${Arch[arch]}`)
   const config=typeof options.config==='string'?{extends:options.config}:options.config??{}
   builds.push({...options,targets:new Map([[platform,new Map([[arch,names]])]]),config:{
    ...config,
    mac:{...config.mac,artifactName:`FreyaLab-\${version}-mac-${download.slug}.\${ext}`},
    dmg:{...config.dmg,title:`FreyaLab \${version} (${download.label})`},
   }})
  }
 }
 return builds
}

if(import.meta.main){
 const args=configureBuildCommand(createYargs()).help().strict().parse(process.argv.slice(2))
 for(const options of packagingBuilds(normalizeOptions(args)))await build(options)
}
