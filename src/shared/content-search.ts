import {z} from 'zod'
import type {Kind} from './types'

export const CONTENT_SEARCH_BYTES=10_000_000,CONTENT_SEARCH_MATCHES=1000
export const contentSearchRequestSchema=z.strictObject({root:z.string().min(1).max(32768),query:z.string().max(500),exact:z.boolean(),generation:z.number().int().nonnegative()})
export type ContentSearchRequest=z.infer<typeof contentSearchRequestSchema>
export type ContentTableSnapshot={bytes:Uint8Array}|{tooLarge:true}
export interface ContentMatch {from:number;to:number;line:number;preview:string;highlightFrom:number;highlightTo:number}
export interface ContentSearchFile {path:string;name:string;relativePath?:string;kind:Kind;matches:ContentMatch[]}
export interface ContentSearchUpdate {generation:number;root:string;files:ContentSearchFile[];removed?:string[];total:number;scanned:number;omittedSize:number;omittedRead:number;omittedDirectories:number;limited:boolean;done:boolean;cancelled:boolean}
