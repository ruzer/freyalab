export type GateJob={id?:number;name:string;status:string;conclusion:string|null;runner_name?:string|null;runner_id?:number|null;run_id?:number;run_attempt?:number;head_sha?:string;steps?:{status?:string;conclusion?:string|null;started_at?:string|null}[]}
export type GateDecision={ok:boolean;reason:string;warning?:string}
export function evaluateGate(env:Readonly<Record<string,string|undefined>>,jobs:readonly GateJob[]):GateDecision
export function runGate(env:Readonly<Record<string,string|undefined>>,request?:typeof fetch):Promise<GateDecision>
