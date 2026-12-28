import {
	canElementTypeBeInline,
	findBlockOnlyElement,
	findPhrasingAncestor,
	getElementTypeOf,
	INLINE_HTML_TAG,
	type V1Element,
} from '@elementor/editor-elements';
import { type NotificationData, notify } from '@elementor/editor-notifications';
import { isPhrasingHtmlTag } from '@elementor/editor-props';
import { blockCommand } from '@elementor/editor-v1-adapters';
import { __, sprintf } from '@wordpress/i18n';

import { getLocalClipboardElements } from '../utils/get-local-clipboard-elements';
import {
	createTagValue,
	type ElementModel,
	findBlockOnlyModel,
	getDefaultTag,
	getElementTitle,
	getPhrasingContextOf,
	isTagAllowedInside,
} from './utils';

/*
 * A heading, paragraph, inline or button container may hold only inline content. These guards keep it that way:
 * block-only elements (lists, tabs, forms, media players…) can't be added, moved or pasted into one,
 * a container holding one can't become one, and an element inside one stays inline.
 */

type CreateArgs = {
	container?: V1Element;
	containers?: V1Element[];
	model?: ElementModel;
};

type MoveArgs = {
	containers?: V1Element[];
	container?: V1Element;
	target?: V1Element;
};

type PasteArgs = {
	container?: V1Element;
	containers?: V1Element[];
	storageType?: string;
};

type SetSettingsArgs = {
	container?: V1Element;
	containers?: V1Element[];
	settings?: Record< string, unknown >;
};

export function initBlockInPhrasingPrevention() {
	blockCommand( { command: 'document/elements/create', condition: blockCreate } );
	blockCommand( { command: 'document/elements/move', condition: blockMove } );
	blockCommand( { command: 'document/elements/paste', condition: blockPaste } );
	blockCommand( { command: 'document/elements/set-settings', condition: guardTagChange } );
}

function blockCreate( args: CreateArgs ): boolean {
	const { containers = [ args.container ] } = args;
	const blockOnly = args.model ? findBlockOnlyModel( [ args.model ] ) : null;

	if ( ! blockOnly || ! containers.some( ( target ) => getPhrasingContextOf( target ) ) ) {
		return false;
	}

	notifyBlockedElement( blockOnly.widgetType || blockOnly.elType );

	return true;
}

function blockMove( args: MoveArgs ): boolean {
	const { containers = [ args.container ], target } = args;

	if ( ! getPhrasingContextOf( target ) ) {
		return false;
	}

	const blockOnly = findBlockOnlyElement( containers.filter( Boolean ) as V1Element[] );

	if ( ! blockOnly ) {
		return false;
	}

	notifyBlockedElement( getElementTypeOf( blockOnly ) );

	return true;
}

function blockPaste( args: PasteArgs ): boolean {
	const { containers = [ args.container ] } = args;
	const clipboardElements = getLocalClipboardElements( args.storageType );

	if ( ! clipboardElements || ! containers.some( ( target ) => getPhrasingContextOf( target ) ) ) {
		return false;
	}

	const blockOnly = findBlockOnlyModel( clipboardElements );

	if ( ! blockOnly ) {
		return false;
	}

	notifyBlockedElement( blockOnly.widgetType || blockOnly.elType );

	return true;
}

/**
 * Inside a heading, paragraph, inline or button container a tag that isn't allowed there becomes `span`.
 * A container that holds a block-only element can't become one of them.
 * @param args
 */
function guardTagChange( args: SetSettingsArgs ): boolean {
	const settings = args.settings;

	if ( ! settings || ! ( 'tag' in settings ) ) {
		return false;
	}

	const { containers = args.container ? [ args.container ] : [] } = args;
	const tag = extractTag( settings.tag );

	for ( const container of containers ) {
		const context = findPhrasingAncestor( container.parent );

		if (
			context &&
			canElementTypeBeInline( getElementTypeOf( container ) ) &&
			! isTagAllowedInside( tag ?? getDefaultTag( container ), context )
		) {
			settings.tag = createTagValue( container, INLINE_HTML_TAG );

			notifyInlineTag( getElementTypeOf( container ) );

			continue;
		}

		if ( isPhrasingHtmlTag( tag ) ) {
			const blockOnly = findBlockOnlyElement( container.children ?? [] );

			if ( blockOnly ) {
				notifyBlockedTag( getElementTypeOf( blockOnly ) );

				return true;
			}
		}
	}

	return false;
}

function extractTag( value: unknown ): string | null {
	if ( typeof value === 'object' && null !== value && 'value' in value ) {
		const tag = ( value as { value?: unknown } ).value;

		return typeof tag === 'string' && tag ? tag : null;
	}

	return null;
}

function notifyBlockedElement( type: string | null | undefined ) {
	notify( {
		type: 'default',
		message: sprintf(
			/* translators: %s is the element name, for example Tabs. */
			__( "%s can't go inside a heading, paragraph, inline or button container.", 'elementor' ),
			getElementTitle( type )
		),
		id: 'block-in-phrasing-blocked',
	} satisfies NotificationData );
}

function notifyBlockedTag( type: string | null | undefined ) {
	notify( {
		type: 'default',
		message: sprintf(
			/* translators: %s is the element name, for example Tabs. */
			__(
				'To make this container a heading, paragraph, inline or button, first move the %s out of it.',
				'elementor'
			),
			getElementTitle( type )
		),
		id: 'phrasing-tag-blocked',
	} satisfies NotificationData );
}

function notifyInlineTag( type: string | null | undefined ) {
	notify( {
		type: 'default',
		message: sprintf(
			/* translators: %s is the element name, for example Heading. */
			__(
				'This %s sits inside a heading, paragraph, inline or button container, so it stays inline.',
				'elementor'
			),
			getElementTitle( type )
		),
		id: 'phrasing-inline-tag',
	} satisfies NotificationData );
}
