import type {ApplicationInfo} from './app-info'

export function shouldShowRosettaNotice(info:Pick<ApplicationInfo,'platform'|'translated'>,dismissals:number):boolean {
 return info.platform==='darwin'&&info.translated===true&&dismissals<3
}
export function nextRosettaDismissal(dismissals:number):number {return Math.min(3,dismissals+1)}
