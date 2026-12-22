import { type AngieSessionInfo } from '../session-info';

const ESCAPED_CHARACTERS: Record< string, string > = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&#39;',
};

const escapeHtml = ( value: string ) => value.replace( /[&<>"']/g, ( character ) => ESCAPED_CHARACTERS[ character ] );

export const getUsagePercent = ( used: number, quota: number ) => {
	if ( quota <= 0 ) {
		return 0;
	}

	return Math.min( 100, ( used / quota ) * 100 );
};

const formatPlan = ( plan: string ) => plan.charAt( 0 ).toUpperCase() + plan.slice( 1 );

const formatUsageLabel = ( { used, quota }: NonNullable< AngieSessionInfo[ 'credits' ] > ) => {
	const percent = getUsagePercent( used, quota );

	if ( percent > 0 && percent < 1 ) {
		return `${ used.toLocaleString( 'en-US' ) } / ${ quota.toLocaleString( 'en-US' ) }`;
	}

	return `${ Math.round( percent ) }%`;
};

const APP_SCRIPT = `
const send = ( message ) => parent.postMessage( { jsonrpc: '2.0', ...message }, '*' );
const reportSize = () => {
	const height = document.body.scrollHeight;
	if ( height > 0 ) {
		send( { method: 'ui/notifications/size-changed', params: { height } } );
	}
};
window.addEventListener( 'message', ( event ) => {
	if ( event.data?.id !== 1 ) {
		return;
	}
	send( { method: 'ui/notifications/initialized' } );
	new ResizeObserver( reportSize ).observe( document.documentElement );
	reportSize();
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
.empty { padding: 0; font-size: 13px; line-height: 20px; color: #69727d; }
`;

const EMPTY_STATE_MESSAGE = "Account details aren't available yet. Reload the page and try again.";

export const buildProfileMenuHtml = ( { user, credits }: AngieSessionInfo ) => {
	const percent = credits ? getUsagePercent( credits.used, credits.quota ) : 0;
	const email = user?.email ? `<span class="email">${ escapeHtml( user.email ) }</span>` : '';
	const plan = credits?.plan ? `<span class="chip">${ escapeHtml( formatPlan( credits.plan ) ) }</span>` : '';
	const identity = email || plan ? `<div class="identity">${ email }${ plan }</div>` : '';
	const usage = credits
		? `<div class="title">Credits usage</div>
<div class="usage"><div class="bar"><i style="width:${ Math.max(
				percent,
				percent > 0 ? 1 : 0
		  ) }%"></i></div><span class="percent">${ formatUsageLabel( credits ) }</span></div>`
		: '';
	const content = identity || usage ? `${ identity }${ usage }` : `<div class="empty">${ EMPTY_STATE_MESSAGE }</div>`;

	return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>${ STYLES }</style></head>
<body><div class="box">${ content }</div><script>${ APP_SCRIPT }</script></body></html>`;
};
