export type Convertibility = {
	/**
	 * convertible: static content and behavior, the agent rebuilds it as a saved atomic widget.
	 * not_convertible: it needs something a saved atomic widget cannot hold or run; nothing is built.
	 */
	status: 'convertible' | 'not_convertible';
	reasons: string[];
};

/**
 * Widget types whose output a saved atomic widget cannot stand in for: they query the site, submit to
 * the server, embed another site, or render content WordPress owns. Reason per type, shown to the user.
 */
const NOT_CONVERTIBLE_TYPES: Record< string, string > = {
	form: 'it submits to the server and runs form actions; a saved atomic widget has no inputs and no backend',
	login: 'it signs the user in through WordPress; a saved atomic widget has no form and no backend',
	posts: 'it queries posts live; a saved atomic widget holds static content only',
	portfolio: 'it queries posts live; a saved atomic widget holds static content only',
	archive_posts: 'it renders the archive query; a saved atomic widget holds static content only',
	'loop-grid': 'it queries posts live; a saved atomic widget holds static content only',
	'loop-carousel': 'it queries posts live; a saved atomic widget holds static content only',
	'taxonomy-filter': 'it filters a live query; a saved atomic widget holds static content only',
	search: 'it submits a search to the server; a saved atomic widget has no form',
	search_form: 'it submits a search to the server; a saved atomic widget has no form',
	sitemap: 'it lists the site structure live; a saved atomic widget holds static content only',
	'nav-menu': 'it renders a WordPress menu; a saved atomic widget holds static content only',
	'mega-menu': 'it renders a WordPress menu; a saved atomic widget holds static content only',
	'wp-widget-nav_menu': 'it renders a WordPress menu; a saved atomic widget holds static content only',
	sidebar: 'it renders a WordPress sidebar; a saved atomic widget holds static content only',
	shortcode: 'it runs a shortcode on the server; a saved atomic widget holds static content only',
	template: 'it embeds another template; convert that template instead',
	'global-widget': 'it is a global widget; convert the widget it points to',
	html: 'it runs custom HTML and scripts, which a saved atomic widget cannot hold',
	'menu-anchor': 'it is a navigation anchor with no visual part',
	google_maps: 'it embeds Google Maps in an iframe, which a saved atomic widget cannot hold',
	'facebook-embed': 'it embeds Facebook content, which a saved atomic widget cannot hold',
	'facebook-page': 'it embeds Facebook content, which a saved atomic widget cannot hold',
	'facebook-comments': 'it embeds Facebook content, which a saved atomic widget cannot hold',
	'facebook-button': 'it embeds Facebook content, which a saved atomic widget cannot hold',
	soundcloud: 'it embeds SoundCloud in an iframe, which a saved atomic widget cannot hold',
	'video-playlist': 'it embeds video players, which a saved atomic widget cannot hold',
	'media-carousel': 'it embeds video players, which a saved atomic widget cannot hold',
	'paypal-button': 'it talks to PayPal; a saved atomic widget has no backend',
	'stripe-button': 'it talks to Stripe; a saved atomic widget has no backend',
	reviews: 'it loads reviews from an external service; a saved atomic widget holds static content only',
	'table-of-contents': 'it reads the headings of the page it sits on; a saved atomic widget is page-independent',
	'share-buttons': 'it shares the page it sits on; a saved atomic widget is page-independent',
	'post-navigation': 'it depends on the current post; a saved atomic widget is page-independent',
	'post-comments': 'it renders WordPress comments; a saved atomic widget has no backend',
	'author-box': 'it reads the current post author; a saved atomic widget is page-independent',
	breadcrumbs: 'it depends on the current page; a saved atomic widget is page-independent',
	'post-info': 'it reads the current post; a saved atomic widget is page-independent',
};

const WOOCOMMERCE_PREFIXES = [ 'woocommerce-', 'wc-' ];
const THEME_PREFIXES = [ 'theme-' ];

const HOSTED_VIDEO_TYPES = new Set( [ 'hosted' ] );

const EMBED_MARKUP = /<(iframe|form|input|select|textarea|object|embed)\b/i;
const SHORTCODE_IN_VALUE = /\[[a-z][\w-]*[^\]]*\]/i;

type Settings = Array< { name: string; value: unknown } >;

const settingValue = ( settings: Settings, name: string ): unknown => settings.find( ( s ) => s.name === name )?.value;

const hasDynamicTag = ( dynamic: unknown ): boolean =>
	Boolean( dynamic ) && 'object' === typeof dynamic && Object.keys( dynamic as object ).length > 0;

const hasShortcode = ( settings: Settings ): boolean =>
	settings.some( ( s ) => 'string' === typeof s.value && SHORTCODE_IN_VALUE.test( s.value ) );

/**
 * Decides, before the agent builds anything, whether a saved atomic widget can stand in for this
 * classic widget. Static look and behavior convert; live queries, server round trips, third-party
 * embeds and page-dependent content do not.
 *
 * @param input
 * @param input.widgetType
 * @param input.settings
 * @param input.html
 * @param input.dynamic    The widget's __dynamic__ setting: dynamic tags by control name.
 */
export const classifyConvertibility = ( {
	widgetType,
	settings,
	html,
	dynamic,
}: {
	widgetType: string;
	settings: Settings;
	html: string;
	dynamic?: unknown;
} ): Convertibility => {
	const reasons: string[] = [];

	if ( NOT_CONVERTIBLE_TYPES[ widgetType ] ) {
		reasons.push( NOT_CONVERTIBLE_TYPES[ widgetType ] );
	} else if ( WOOCOMMERCE_PREFIXES.some( ( p ) => widgetType.startsWith( p ) ) ) {
		reasons.push( 'it renders WooCommerce data live; a saved atomic widget holds static content only' );
	} else if ( THEME_PREFIXES.some( ( p ) => widgetType.startsWith( p ) ) ) {
		reasons.push( 'it renders site or post data (a theme element); a saved atomic widget is page-independent' );
	}

	if ( 'video' === widgetType ) {
		const videoType = String( settingValue( settings, 'video_type' ) ?? 'youtube' );

		if ( ! HOSTED_VIDEO_TYPES.has( videoType ) ) {
			reasons.push(
				`it embeds a ${ videoType } player in an iframe, which a saved atomic widget cannot hold; only a self-hosted video converts`
			);
		}
	}

	if ( hasDynamicTag( dynamic ) ) {
		reasons.push( 'some of its content comes from dynamic tags, which a saved atomic widget cannot resolve' );
	}

	if ( hasShortcode( settings ) ) {
		reasons.push( 'some of its content is a shortcode, which runs on the server' );
	}

	if ( 0 === reasons.length && EMBED_MARKUP.test( html ) ) {
		const tag = html.match( EMBED_MARKUP )?.[ 1 ].toLowerCase();

		reasons.push( `its markup has a <${ tag }>, which a saved atomic widget cannot hold` );
	}

	return { status: reasons.length ? 'not_convertible' : 'convertible', reasons };
};

/**
 * What the agent does with a widget that cannot convert: tell the user and stop.
 *
 * @param widgetTitle
 * @param reasons
 */
export const notConvertibleInstructions = ( widgetTitle: string, reasons: string[] ): string =>
	[
		`This ${ widgetTitle } cannot be converted to a saved atomic widget: ${ reasons.join( '; ' ) }.`,
		'Tell the user that in one or two sentences, in your own words, with the reason. Do not build, save or publish anything, do not offer a visual-only copy, and do not change the page. If an atomic element for this exists (an atomic form, a loop), you may name it as the way to rebuild it by hand, in one sentence. Then stop.',
	].join( '\n\n' );
