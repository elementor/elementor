import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { findModelInDocument, type V1Element } from '@elementor/editor-elements';
import { ThemeProvider } from '@elementor/editor-ui';

import { StructureLockToggle } from './structure-lock-toggle';
import { isStructureLockUiVisible, onStructureLockUiRegistered, shouldRenderStructureLockIcon } from './ui-gate';

export const NAVIGATOR_ELEMENT_RENDER_EVENT = 'elementor/navigator/element/render';
export const NAVIGATOR_ELEMENT_DESTROY_EVENT = 'elementor/navigator/element/destroy';

const MOUNT_CLASS = 'elementor-navigator__element__structure-lock';

type ElementModel = V1Element[ 'model' ];

type NavigatorElementDetail = {
	id: string;
	item: HTMLElement;
	model?: ElementModel;
};

const roots = new Map< string, { root: Root; item: HTMLElement; mountNode: HTMLElement } >();

export function initStructureLockRowToggle() {
	window.addEventListener( NAVIGATOR_ELEMENT_RENDER_EVENT, ( event ) => {
		mountRowToggle( ( event as CustomEvent< NavigatorElementDetail > ).detail );
	} );

	window.addEventListener( NAVIGATOR_ELEMENT_DESTROY_EVENT, ( event ) => {
		unmountRowToggle( ( event as CustomEvent< NavigatorElementDetail > ).detail );
	} );

	onStructureLockUiRegistered( mountExistingRowToggles );
	mountExistingRowToggles();
}

// The navigator can render rows before this package or the UI conditions are registered, so those render events are missed.
function mountExistingRowToggles() {
	document.querySelectorAll< HTMLElement >( '.elementor-navigator__element[data-id]' ).forEach( ( row ) => {
		const item = row.querySelector< HTMLElement >( ':scope > .elementor-navigator__item' );
		const id = row.dataset.id;

		if ( item && id ) {
			mountRowToggle( { id, item } );
		}
	} );
}

// A navigator row can render before its canvas view, and `getContainer` resolves through that view, so the row reads the model.
function resolveRowModel( { id, model }: NavigatorElementDetail ): ElementModel | null {
	return model ?? ( findModelInDocument( id ) as unknown as ElementModel | null );
}

export function mountRowToggle( detail: NavigatorElementDetail ) {
	const { id, item } = detail;

	unmountRowToggle( { id, item: roots.get( id )?.item ?? item } );

	const model = resolveRowModel( detail );

	if ( ! model || ! shouldRenderStructureLockIcon( { model } ) ) {
		return;
	}

	const mountNode = item.ownerDocument.createElement( 'div' );

	mountNode.className = MOUNT_CLASS;
	item.appendChild( mountNode );

	const root = createRoot( mountNode );

	root.render(
		<ThemeProvider>
			<StructureLockToggle
				elementId={ id }
				model={ model }
				source="structure"
				compact
				canToggle={ isStructureLockUiVisible( { model } ) }
			/>
		</ThemeProvider>
	);

	roots.set( id, { root, item, mountNode } );
}

// A row can be rebuilt before the old view is destroyed, so only the row that owns the root may unmount it.
export function unmountRowToggle( { id, item }: NavigatorElementDetail ) {
	const mounted = roots.get( id );

	if ( ! mounted || mounted.item !== item ) {
		return;
	}

	mounted.root.unmount();
	mounted.mountNode.remove();
	roots.delete( id );
}
