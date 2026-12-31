import { type AngieSessionCredits, type AngieSessionInfo } from '../session-info';

const FREE_PLAN = 'free';
export const HIGHEST_PLAN = 'one';
const CTA_USAGE_THRESHOLD_PERCENT = 80;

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
	Boolean( credits && typeof credits.used === 'number' && typeof credits.quota === 'number' );

const isPlan = ( credits: AngieSessionCredits | undefined, plan: string ) => credits?.plan.toLowerCase() === plan;

export const getUsagePercent = ( used: number, quota: number ) => {
	if ( quota <= 0 ) {
		return 0;
	}

	return Math.min( 100, ( used / quota ) * 100 );
};

const formatPlan = ( plan: string ) => plan.charAt( 0 ).toUpperCase() + plan.slice( 1 );

const formatUsageLabel = ( used: number, quota: number ) => {
	const percent = getUsagePercent( used, quota );

	if ( percent > 0 && percent < 1 ) {
		return `${ used.toLocaleString( 'en-US' ) } / ${ quota.toLocaleString( 'en-US' ) }`;
	}

	return `${ Math.round( percent ) }%`;
};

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
.title { margin-top: 4px; font-size: 14px; font-weight: 500; line-height: 22px; }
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
	const hasUsage = hasQuotaUsage( credits );
	const isFree = isPlan( credits, FREE_PLAN );
	const showUsage = hasUsage && ! isFree;
	const percent = hasUsage ? getUsagePercent( credits.used, credits.quota ) : 0;
	const email = user?.email ? `<span class="email">${ escapeHtml( user.email ) }</span>` : '';
	const plan = credits?.plan ? `<span class="chip">${ escapeHtml( formatPlan( credits.plan ) ) }</span>` : '';
	const identity = email || plan ? `<div class="identity">${ email }${ plan }</div>` : '';
	const usage = showUsage
		? `<div class="title">Credits usage</div>
<div class="usage"><div class="bar"><i style="width:${ Math.max(
				percent,
				percent > 0 ? 1 : 0
		  ) }%"></i></div><span class="percent">${ formatUsageLabel( credits.used, credits.quota ) }</span></div>`
		: '';
	const isAtLimit = hasUsage && percent >= 100;
	const isNearLimit = hasUsage && percent >= CTA_USAGE_THRESHOLD_PERCENT;
	const canUpgrade = ! isPlan( credits, HIGHEST_PLAN ) && ( isFree ? isAtLimit : isNearLimit );
	const canTopup = ! isFree && isNearLimit;
	const upgradeCta =
		canUpgrade && isSafeHttpUrl( credits?.upgradeUrl )
			? renderCtaLink( credits.upgradeUrl, isFree ? 'Go Pro' : 'Upgrade', 'upgrade' )
			: '';
	const topupCta =
		canTopup && isSafeHttpUrl( credits?.topupUrl ) ? renderCtaLink( credits.topupUrl, 'Buy credits', 'topup' ) : '';
	const actions = upgradeCta || topupCta ? `<div class="actions">${ upgradeCta }${ topupCta }</div>` : '';
	const content =
		identity || usage || actions
			? `${ identity }${ usage }${ actions }`
			: `<div class="empty">${ EMPTY_STATE_MESSAGE }</div>`;

	return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>${ STYLES }</style></head>
<body><div class="box">${ content }</div><script>${ APP_SCRIPT }</script></body></html>`;
};
