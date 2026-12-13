import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { __privateListenTo as listenTo, commandEndEvent } from '@elementor/editor-v1-adapters';

type ExtendedWindow = Window & {
	angieConfig?: {
		plugins?: Record< string, unknown >;
	};
	elementor?: {
		documents?: {
			getCurrent?: () => {
				id?: number;
				config?: {
					settings?: {
						post_title?: string;
					};
				};
			};
		};
	};
};

export const GENERAL_CONTEXT_URI = 'elementor://context/general';

export const initGeneralContextResource = ( reg: MCPRegistryEntry ) => {
	const { resource, sendResourceUpdated } = reg;

	let lastSerializedPayload: string | null = null;

	const getCurrentDocument = () => ( window as ExtendedWindow ).elementor?.documents?.getCurrent?.();

	const getPageTitle = (): string | null => {
		const title = getCurrentDocument()?.config?.settings?.post_title;
		if ( ! title?.trim() ) {
			return null;
		}
		return title;
	};

	const getPostIdFromUrl = (): number | null => {
		const postParam = new URLSearchParams( location.search ).get( 'post' );
		const parsedPostId = postParam ? Number( postParam ) : null;
		return parsedPostId !== null && Number.isFinite( parsedPostId ) ? parsedPostId : null;
	};

	// The editor rewrites `?post=` only after `editor/documents/switch` ends, so the URL is stale here.
	const getPostId = (): number | null => getCurrentDocument()?.id ?? getPostIdFromUrl();

	const getPageUrl = ( postId: number | null ): string => {
		const urlObject = new URL( window.location.href );
		if ( postId !== null ) {
			urlObject.searchParams.set( 'post', postId.toString() );
		}
		return urlObject.pathname + urlObject.search;
	};

	const buildPayload = () => {
		const extendedWindow = window as ExtendedWindow;
		const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
		const postId = getPostId();
		const pageTitle = getPageTitle();
		const pageUrl = getPageUrl( postId );
		const pageName = pageTitle || 'Elementor Editor';
		const plugins = extendedWindow.angieConfig?.plugins;

		return {
			timezone,
			postId,
			currentPage: {
				pageName,
				pageTitle,
				pageUrl,
			},
			...( plugins && { plugins } ),
		};
	};

	const pushUpdateIfChanged = () => {
		const serialized = JSON.stringify( buildPayload() );
		if ( serialized === lastSerializedPayload ) {
			return;
		}
		lastSerializedPayload = serialized;
		sendResourceUpdated( { uri: GENERAL_CONTEXT_URI } );
	};

	resource(
		'general-context',
		GENERAL_CONTEXT_URI,
		{
			description: 'General context: timezone, post id, and current page.',
		},
		async () => {
			return {
				contents: [
					{
						uri: GENERAL_CONTEXT_URI,
						mimeType: 'application/json',
						text: JSON.stringify( buildPayload(), null, 2 ),
					},
				],
			};
		}
	);

	listenTo(
		[
			commandEndEvent( 'editor/documents/switch' ),
			commandEndEvent( 'editor/documents/attach-preview' ),
			commandEndEvent( 'document/elements/settings' ),
		],
		pushUpdateIfChanged
	);

	pushUpdateIfChanged();
};
