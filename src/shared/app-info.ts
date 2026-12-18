import {t,type Language} from './i18n'

export type ReleaseChannel='alpha'|'beta'|'stable'|'development'
export interface ApplicationInfo {version:string;build:string|null;channel:ReleaseChannel;electron:string;chromium:string;node:string;platform:string;arch:string;translated?:boolean;language:Language}
export function releaseChannel(version:string):ReleaseChannel {
 if(/-alpha(?:[.-]|$)/i.test(version))return'alpha'
 if(/-beta(?:[.-]|$)/i.test(version))return'beta'
 return/^\d+\.\d+\.\d+(?:\+[\w.-]+)?$/.test(version)?'stable':'development'
}
export function platformName(platform:string):string {return({darwin:'macOS',win32:'Windows',linux:'Linux'} as Record<string,string>)[platform]??platform}
export function architectureName(info:Pick<ApplicationInfo,'platform'|'arch'|'translated'|'language'>,language:Language=info.language):string {
 if(info.platform!=='darwin')return info.arch
 if(info.arch==='arm64')return t('about.architecture.appleSilicon',{},language)
 if(info.arch!=='x64')return info.arch
 if(info.translated)return`${t('about.architecture.intelRosetta',{},language)} ${t('about.architecture.downloadAppleSilicon',{},language)}`
 return t('about.architecture.intel',{},language)
}
export function releasePageUrl(version:string):string {return`https://github.com/ruzer/freyalab/releases/tag/${encodeURIComponent('v'+version)}`}
export function formatApplicationInfo(info:ApplicationInfo):string {
 const label=(key:string)=>t(key,{},info.language)
 return[
  `FreyaLab ${info.version}`,
  `${label('about.build')}: ${info.build??label('about.development')}`,
  `${label('about.channel')}: ${label(`about.channel.${info.channel}`)}`,
  `${label('about.electron')}: ${info.electron}`,
  `${label('about.chromium')}: ${info.chromium}`,
  `${label('about.node')}: ${info.node}`,
  `${label('about.system')}: ${platformName(info.platform)}`,
  `${label('about.architecture')}: ${architectureName(info)}`,
  `${label('about.language')}: ${info.language}`,
 ].join('\n')
}
