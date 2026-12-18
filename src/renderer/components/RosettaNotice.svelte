<script lang="ts">
 import {t} from '../lib/i18n.svelte'
 let{ondownload,ondismiss}:{ondownload:()=>void;ondismiss:()=>void}=$props()
</script>
<div class="rosetta-notice" data-rosetta-notice role="status" aria-live="polite">
 <p>{t('rosetta.notice')}</p>
 <div class="actions"><button onclick={ondownload}>{t('rosetta.download')}</button><button onclick={ondismiss}>{t('rosetta.later')}</button></div>
</div>
<style>
 .rosetta-notice{flex:none;display:flex;align-items:center;flex-wrap:wrap;gap:8px 16px;padding:12px 16px;background:var(--panel);color:var(--text);border-bottom:1px solid var(--border);border-left:3px solid var(--accent)}
 p{flex:1 1 280px;margin:0;line-height:1.5}.actions{display:flex;flex-wrap:wrap;gap:8px}.actions button{white-space:normal;text-align:left;min-height:32px}
 @media(forced-colors:active){.rosetta-notice{border-color:CanvasText}}
</style>
