import { type AngieSessionCredits, type AngieSessionInfo } from '../session-info';

const FREE_PLAN = 'free';

const ESCAPED_CHARACTERS: Record< string, string > = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&#39;',
};

const escapeHtml = ( value: string ) => value.replace( /[&<>"']/g, ( character ) => ESCAPED_CHARACTERS[ character ] );

const isSafeHttpUrl = ( url?: string ): url is string => typeof url === 'string' && /^https:\/\//i.test( url );

const hasQuotaUsage = (
	credits?: AngieSessionCredits
): credits is AngieSessionCredits & { used: number; quota: number } =>
	Boolean(
		credits &&
			credits.plan.toLowerCase() !== FREE_PLAN &&
			typeof credits.used === 'number' &&
			typeof credits.quota === 'number'
	);

export const getUsagePercent = ( used: number, quota: number ) => {
	if ( quota <= 0 ) {
		return 0;
	}

	return Math.min( 100, ( used / quota ) * 100 );
};

const formatPlan = ( plan: string ) => plan.charAt( 0 ).toUpperCase() + plan.slice( 1 );

const formatUsageCounts = ( used: number, quota: number ) =>
	`${ used.toLocaleString( 'en-US' ) } / ${ quota.toLocaleString( 'en-US' ) }`;

const formatUsageLabel = ( used: number, quota: number ) => `${ Math.round( getUsagePercent( used, quota ) ) }%`;

const renderCtaLink = ( href: string, label: string, variant: 'upgrade' | 'topup' ) =>
	`<a class="cta cta--${ variant }" href="${ escapeHtml(
		href
	) }" target="_blank" rel="noopener noreferrer">${ label }</a>`;

const APP_SCRIPT = `
const send = ( message ) => parent.postMessage( { jsonrpc: '2.0', ...message }, '*' );
const reportSize = () => {
	const height = document.body.scrollHeight;
	if ( height > 0 ) {
		send( { method: 'ui/notifications/size-changed', params: { height } } );
	}
};
window.addEventListener( 'message', ( event ) => {
	if ( event.source !== parent || event.data?.id !== 1 ) {
		return;
	}
	send( { method: 'ui/notifications/initialized' } );
	new ResizeObserver( reportSize ).observe( document.documentElement );
	reportSize();
} );
let nextId = 2;
document.addEventListener( 'click', ( event ) => {
	const link = event.target.closest( 'a.cta' );
	if ( ! link ) {
		return;
	}
	event.preventDefault();
	send( { id: nextId++, method: 'ui/open-link', params: { url: link.href } } );
} );
send( { id: 1, method: 'ui/initialize', params: { appInfo: { name: 'editor-profile-menu', version: '1.0.0' }, appCapabilities: {}, protocolVersion: '2026-01-26' } } );
`;

const STYLES = `
body { margin: 0; font-family: Roboto, Helvetica, Arial, sans-serif; color: rgba(0, 0, 0, 0.87); }
.box { padding: 0 0 8px; border-bottom: 1px solid rgba(0, 0, 0, 0.12); }
.identity { display: flex; align-items: center; gap: 8px; padding: 0; }
.email { font-size: 14px; line-height: 20px; color: #9ba1a8; overflow: hidden; text-overflow: ellipsis; }
.chip { display: inline-flex; align-items: center; height: 24px; padding: 0 10px; border-radius: 16px; background: #ececec; font-size: 13px; line-height: 18px; white-space: nowrap; }
.title { display: flex; align-items: center; gap: 6px; margin-top: 4px; font-size: 14px; font-weight: 500; line-height: 22px; }
.info { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 16px; height: 16px; padding: 0; border: 1px solid rgba(0, 0, 0, 0.3); border-radius: 50%; background: transparent; color: rgba(0, 0, 0, 0.6); font-size: 11px; font-weight: 600; line-height: 1; cursor: pointer; }
.info:hover, .info:focus-visible { border-color: rgba(0, 0, 0, 0.6); color: rgba(0, 0, 0, 0.87); outline: none; }
.tooltip { display: none; position: absolute; left: calc(100% + 6px); top: 50%; transform: translateY(-50%); padding: 4px 8px; border-radius: 4px; background: #1e1e1e; color: #ffffff; font-size: 11px; font-weight: 400; line-height: 16px; white-space: nowrap; pointer-events: none; z-index: 10; }
.info:hover .tooltip, .info:focus-visible .tooltip { display: block; }
.usage { display: flex; align-items: center; gap: 24px; margin-top: 2px; }
.bar { flex: 1; height: 4px; border-radius: 2px; background: rgba(0, 0, 0, 0.12); overflow: hidden; }
.bar > i { display: block; height: 100%; border-radius: 2px; background: linear-gradient(90deg, #0c0d0e 0%, #6a296b 45%, #c945c9 100%); }
.percent { white-space: nowrap; text-align: right; font-size: 12px; line-height: 20px; letter-spacing: 0.5px; color: rgba(0, 0, 0, 0.6); }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 10px; }
.cta { display: inline-flex; align-items: center; justify-content: center; padding: 4px 10px; border-radius: 8px; font-size: 13px; font-weight: 500; line-height: 22px; letter-spacing: 0.46px; text-decoration: none; white-space: nowrap; }
.cta--upgrade { background: #c00bb9; color: #ffffff; }
.cta--upgrade:hover { background: #a809a0; }
.cta--topup { border: 1px solid rgba(0, 0, 0, 0.23); background: transparent; color: rgba(0, 0, 0, 0.87); }
.cta--topup:hover { background: rgba(0, 0, 0, 0.04); }
.empty { padding: 0; font-size: 13px; line-height: 20px; color: #69727d; }
`;

const EMPTY_STATE_MESSAGE = "Account details aren't available yet. Reload the page and try again.";

export const buildProfileMenuHtml = ( { user, credits }: AngieSessionInfo ) => {
	const showUsage = hasQuotaUsage( credits );
	const percent = showUsage ? getUsagePercent( credits.used, credits.quota ) : 0;
	const email = user?.email ? `<span class="email">${ escapeHtml( user.email ) }</span>` : '';
	const plan = credits?.plan ? `<span class="chip">${ escapeHtml( formatPlan( credits.plan ) ) }</span>` : '';
	const identity = email || plan ? `<div class="identity">${ email }${ plan }</div>` : '';
	const usageCounts = showUsage ? formatUsageCounts( credits.used, credits.quota ) : '';
	const usage = showUsage
		? `<div class="title"><span>Credits usage</span><button type="button" class="info" aria-label="${ usageCounts }">?<span class="tooltip" role="tooltip">${ usageCounts }</span></button></div>
<div class="usage"><div class="bar"><i style="width:${ Math.max(
				percent,
				percent > 0 ? 1 : 0
		  ) }%"></i></div><span class="percent">${ formatUsageLabel( credits.used, credits.quota ) }</span></div>`
		: '';
	const upgradeCta = isSafeHttpUrl( credits?.upgradeUrl )
		? renderCtaLink( credits.upgradeUrl, 'Upgrade', 'upgrade' )
		: '';
	const topupCta = isSafeHttpUrl( credits?.topupUrl )
		? renderCtaLink( credits.topupUrl, 'Buy credits', 'topup' )
		: '';
	const actions = upgradeCta || topupCta ? `<div class="actions">${ upgradeCta }${ topupCta }</div>` : '';
	const content =
		identity || usage || actions
			? `${ identity }${ usage }${ actions }`
			: `<div class="empty">${ EMPTY_STATE_MESSAGE }</div>`;

	return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>${ STYLES }</style></head>
<body><div class="box">${ content }</div><script>${ APP_SCRIPT }</script></body></html>`;
};
