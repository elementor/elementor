import {
	findPhrasingAncestor,
	getTagSettingValue,
	INLINE_HTML_TAG,
	type PhrasingAncestor,
	type V1Element,
} from '@elementor/editor-elements';
import {
	__privateListenTo as listenTo,
	__privateRunCommandSync as runCommandSync,
	commandEndEvent,
} from '@elementor/editor-v1-adapters';

import { createTagValue, needsInlineTag } from './utils';

/*
 * Keeps the children of a heading, paragraph, inline or button container inline.
 *
 * When a container's tag (or its link, which can change the tag) is set, the descendants that can't stay
 * inside it (containers, e-heading, e-paragraph) get `span`, and their previous tag is kept for the session.
 * When the container stops being one, they get it back.
 *
 * It listens to the end of the internal `set-settings` command rather than registering a data hook: Elementor runs
 * no data hooks while it undoes or redoes, but the command still ends. So when undo or redo sets the parent's tag,
 * the children follow it, and they need no history entries of their own.
 */

type SetSettingsArgs = {
	container?: V1Element;
	containers?: V1Element[];
	settings?: Record< string, unknown >;
};

const SET_SETTINGS_COMMAND = 'document/elements/set-settings';

const WATCHED_SETTINGS = [ 'tag', 'link' ];

const PREVIOUS_TAG_STORAGE_PREFIX = 'elementor/phrasing-previous-tag/';

// Stored for a child that had no tag setting: restoring it clears the setting, so the default tag applies again.
const DEFAULT_TAG_MARKER = '';

let isSyncing = false;

export function initPhrasingChildrenSync() {
	listenTo( commandEndEvent( SET_SETTINGS_COMMAND ), ( event ) => {
		const args = ( 'args' in event ? event.args : {} ) as SetSettingsArgs;

		if ( isSyncing || ! changesWatchedSettings( args.settings ) ) {
			return;
		}

		const { containers = args.container ? [ args.container ] : [] } = args;

		isSyncing = true;

		try {
			containers.forEach( ( container ) => syncPhrasingChildren( container ) );
		} finally {
			isSyncing = false;
		}
	} );
}

export function syncPhrasingChildren( container: V1Element ) {
	const context = findPhrasingAncestor( container );

	if ( context ) {
		makeDescendantsInline( container.children ?? [], context );

		return;
	}

	restoreDescendants( container.children ?? [] );
}

function makeDescendantsInline( children: V1Element[], context: PhrasingAncestor ) {
	children.forEach( ( child ) => {
		if ( needsInlineTag( child, context ) ) {
			rememberPreviousTag( child );
			setTag( child, INLINE_HTML_TAG );
		}

		// The child is inline now, so its own children sit in the same phrasing context.
		makeDescendantsInline( child.children ?? [], findPhrasingAncestor( child ) ?? context );
	} );
}

function restoreDescendants( children: V1Element[] ) {
	children.forEach( ( child ) => {
		const previousTag = readPreviousTag( child );

		if ( null !== previousTag && ! findPhrasingAncestor( child.parent ) ) {
			forgetPreviousTag( child );
			setTag( child, previousTag );
		}

		const childContext = findPhrasingAncestor( child );

		// A child that is still a heading, paragraph or inline part keeps its own children inline.
		if ( childContext ) {
			makeDescendantsInline( child.children ?? [], childContext );

			return;
		}

		restoreDescendants( child.children ?? [] );
	} );
}

function setTag( element: V1Element, tag: string ) {
	runCommandSync(
		SET_SETTINGS_COMMAND,
		{
			container: element,
			settings: { tag: DEFAULT_TAG_MARKER === tag ? null : createTagValue( element, tag ) },
		},
		{ internal: true }
	);
}

function changesWatchedSettings( settings: SetSettingsArgs[ 'settings' ] ): boolean {
	return !! settings && WATCHED_SETTINGS.some( ( key ) => key in settings );
}

// Called right before the element becomes inline, so its current tag is the one to bring back.
function rememberPreviousTag( element: V1Element ) {
	getStorage()?.setItem(
		PREVIOUS_TAG_STORAGE_PREFIX + element.id,
		getTagSettingValue( element ) ?? DEFAULT_TAG_MARKER
	);
}

function readPreviousTag( element: V1Element ): string | null {
	return getStorage()?.getItem( PREVIOUS_TAG_STORAGE_PREFIX + element.id ) ?? null;
}

function forgetPreviousTag( element: V1Element ) {
	getStorage()?.removeItem( PREVIOUS_TAG_STORAGE_PREFIX + element.id );
}

function getStorage(): Storage | null {
	try {
		return window.sessionStorage;
	} catch {
		return null;
	}
}
