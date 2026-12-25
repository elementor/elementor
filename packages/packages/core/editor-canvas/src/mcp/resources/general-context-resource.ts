import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { __privateListenTo as listenTo, commandEndEvent } from '@elementor/editor-v1-adapters';

type DocumentLike = {
	id?: number;
	config?: {
		settings?: {
			post_title?: string;
		};
	};
};

type ExtendedWindow = Window & {
	angieConfig?: {
		plugins?: Record< string, unknown >;
	};
	elementor?: {
		documents?: {
			get?: ( id: number ) => DocumentLike | null | undefined;
			getCurrent?: () => DocumentLike | null | undefined;
			getInitialId?: () => number | null | undefined;
		};
	};
};

export const GENERAL_CONTEXT_URI = 'elementor://context/general';

export const initGeneralContextResource = ( reg: MCPRegistryEntry ) => {
	const { resource, sendResourceUpdated } = reg;

	let lastSerializedPayload: string | null = null;

	const getDocumentsManager = () => ( window as ExtendedWindow ).elementor?.documents;

	const getInitialDocument = (): DocumentLike | null | undefined => {
		const documents = getDocumentsManager();
		const initialId = documents?.getInitialId?.();
		const currentDocument = documents?.getCurrent?.();

		if ( initialId !== null && initialId !== undefined ) {
			return documents?.get?.( initialId ) ?? ( currentDocument?.id === initialId ? currentDocument : null );
		}

		return currentDocument;
	};

	const getPageTitle = (): string | null => {
		const title = getInitialDocument()?.config?.settings?.post_title;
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
	// Prefer the initial document id so opening Site Settings (kit) or editing a template in place keeps the page id.
	const getPostId = (): number | null => {
		const documents = getDocumentsManager();
		return documents?.getInitialId?.() ?? documents?.getCurrent?.()?.id ?? getPostIdFromUrl();
	};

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
