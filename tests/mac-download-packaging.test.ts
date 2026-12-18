import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdtemp, mkdir, readFile, readdir, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join, resolve} from 'node:path'
import {Arch, Platform, type MacPackager} from 'electron-builder'
import {normalizeOptions} from 'electron-builder/out/builder.js'
import {getConfig} from 'app-builder-lib/out/util/config/config.js'
import {PlatformPackager} from 'app-builder-lib/out/platformPackager.js'
import {DmgTarget} from 'dmg-builder/out/dmg.js'
import {createBlockmap} from 'app-builder-lib/out/targets/differentialUpdateInfoBuilder.js'
import {expect, it} from 'vitest'
import {packagingBuilds} from '../scripts/package.mjs'

const project=resolve('.')
const manifest=JSON.parse(await readFile(join(project,'package.json'),'utf8'))
const version=manifest.version as string
async function packager(options: ReturnType<typeof packagingBuilds>[number], platform: typeof Platform.MAC | typeof Platform.WINDOWS | typeof Platform.LINUX){
 const config=await getConfig(project,null,options.config as Parameters<typeof getConfig>[2])
 const packager=Object.create(PlatformPackager.prototype) as MacPackager
 Object.defineProperties(packager,{
  info:{value:{config,options}},platform:{value:platform},platformSpecificBuildOptions:{value:config[platform===Platform.MAC?'mac':platform===Platform.WINDOWS?'win':'linux']},
  appInfo:{value:{version,productName:'FreyaLab',productFilename:'FreyaLab',sanitizedProductName:'FreyaLab',name:'freyalab'}}
 })
 return packager
}

it.each([
 ['arm64',Arch.arm64,'apple-silicon','Apple silicon'],
 ['x64',Arch.x64,'intel','Intel'],
] as const)('el builder genera DMG, volumen y ZIP legibles para %s',async(flag,arch,slug,label)=>{
 const options=packagingBuilds(normalizeOptions({mac:[],[flag]:true,publish:'never'}))[0]
 expect(options.targets?.get(Platform.MAC)?.has(arch)).toBe(true)
 const mac=await packager(options,Platform.MAC),dmg=new DmgTarget(mac,join(project,'release'))
 expect.soft(mac.expandArtifactNamePattern(dmg.options,'dmg',arch)).toBe(`FreyaLab-${version}-mac-${slug}.dmg`)
 expect.soft(dmg.computeVolumeName(arch,dmg.options.title)).toBe(`FreyaLab ${version} (${label})`)
 expect.soft(mac.expandArtifactNamePattern(null,'zip',arch)).toBe(`FreyaLab-${version}-mac-${slug}.zip`)
 expect(mac.platformSpecificBuildOptions.identity).toBe('-')
})

it('separa Apple silicon e Intel conservando opciones del empaquetador sin mutar el original',()=>{
 const options=normalizeOptions({mac:['dmg'],arm64:true,x64:true,publish:'never',config:{mac:{identity:'-',minimumSystemVersion:'14.0'},dmg:{writeUpdateInfo:false}}})
 const original=structuredClone(options),builds=packagingBuilds(options)
 expect(builds.map(build=>Array.from(build.targets!.get(Platform.MAC)!.keys()))).toEqual([[Arch.x64],[Arch.arm64]])
 expect(builds.every(build=>build.publish==='never')).toBe(true)
 expect(builds.every(build=>typeof build.config==='object'&&build.config?.dmg?.writeUpdateInfo===false)).toBe(true)
 expect(options).toEqual(original)
})

it.each(['arm64','x64'] as const)('sin bandera usa la arquitectura anfitriona %s, sin cambiar la ruta interna de la app',async arch=>{
 const options=packagingBuilds(normalizeOptions({mac:[],publish:'never'}),arch)[0]
 const mac=await packager(options,Platform.MAC)
 expect(Array.from(options.targets!.get(Platform.MAC)!.keys())).toEqual([Arch[arch]])
 const output=(mac as unknown as {computeAppOutDir(directory:string,arch:Arch):string}).computeAppOutDir(join(project,'release'),Arch[arch])
 expect(output).toBe(join(project,'release',arch==='arm64'?'mac-arm64':'mac'))
})

it.each([
 [Platform.WINDOWS,'win','exe','x64'],
 [Platform.LINUX,'linux','deb','amd64'],
 [Platform.LINUX,'linux','AppImage','x86_64'],
] as const)('conserva el nombre publicado de %s %s %s',async(platform,flag,ext,suffix)=>{
 const original=normalizeOptions({[flag]:[],x64:true,publish:'never'}),options=packagingBuilds(original)[0]
 expect(options).toEqual(original)
 const target=await packager(options,platform)
 expect(target.expandArtifactNamePattern(null,ext,Arch.x64)).toBe(`FreyaLab-${version}-${flag}-${suffix}.${ext}`)
})

it('rechaza una arquitectura macOS sin descarga definida',()=>{
 expect(()=>packagingBuilds(normalizeOptions({mac:[],universal:true}))).toThrow(/macOS.*universal/)
})

it.each([['arm64',Arch.arm64,'apple-silicon'],['x64',Arch.x64,'intel']] as const)('el blockmap de %s conserva el nombre definitivo del DMG',async(flag,arch,slug)=>{
 const directory=await mkdtemp(join(tmpdir(),'freyalab-dsc1-blockmap-'))
 try{
  const mac=await packager(packagingBuilds(normalizeOptions({mac:[],[flag]:true,publish:'never'}))[0],Platform.MAC)
  const dmg=new DmgTarget(mac,directory),name=mac.expandArtifactNamePattern(dmg.options,'dmg',arch),file=join(directory,name)
  const events:{file:string}[]=[]
  mac.info.emitArtifactBuildCompleted=async event=>{events.push(event)}
  await writeFile(file,'synthetic artifact for blockmap naming')
  await createBlockmap(file,dmg,mac,mac.computeSafeArtifactName(name,'dmg'))
  expect(events.map(event=>event.file)).toEqual([join(directory,`FreyaLab-${version}-mac-${slug}.dmg.blockmap`)])
  expect((await readdir(directory)).sort()).toEqual([`FreyaLab-${version}-mac-${slug}.dmg`,`FreyaLab-${version}-mac-${slug}.dmg.blockmap`])
 }finally{await rm(directory,{recursive:true,force:true})}
})

it('SHA256SUMS y candidate.json conservan los nombres definitivos que acepta package-smoke',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'freyalab-dsc1-sums-'))
 try{
  await mkdir(join(directory,'release'))
  execFileSync('git',['init','--quiet',directory])
  execFileSync('git',['-C',directory,'-c','user.name=Packaging test','-c','user.email=packaging@example.invalid','-c','commit.gpgsign=false','commit','--quiet','--allow-empty','-m','fixture'])
  const names=[`FreyaLab-${version}-mac-apple-silicon.dmg`,`FreyaLab-${version}-mac-intel.dmg`]
  for(const name of names)await writeFile(join(directory,'release',name),`fixture ${name}`)
  execFileSync(process.execPath,[join(project,'scripts/checksums.mjs')],{cwd:directory,stdio:'pipe'})
  const sums=await readFile(join(directory,'release/SHA256SUMS.txt'),'utf8')
  expect(sums).toBe(names.map(name=>`${createHash('sha256').update(`fixture ${name}`).digest('hex')}  ${name}`).join('\n')+'\n')
  expect(JSON.parse(await readFile(join(directory,'release/candidate.json'),'utf8')).artifacts).toEqual(names)
  expect((await readdir(join(directory,'release'))).filter(name=>name.endsWith('.dmg')).sort()).toEqual(names)
  expect(await readFile(join(project,'scripts/package-smoke.mjs'),'utf8')).toContain("files.filter(name => name.endsWith('.dmg'))")
  expect(await readFile(join(project,'.github/workflows/candidate.yml'),'utf8')).toContain('release/*.dmg')
 }finally{await rm(directory,{recursive:true,force:true})}
})

it('npm dist usa la configuración por arquitectura después de compilar',()=>{
 expect(manifest.scripts.dist).toBe('npm run build && node scripts/package.mjs')
})
