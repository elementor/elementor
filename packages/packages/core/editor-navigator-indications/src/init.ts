import { __privateListenTo as listenTo, v1ReadyEvent } from '@elementor/editor-v1-adapters';

import { createNavigatorAdapter } from './legacy/navigator-adapter';
import { injectStyles } from './legacy/styles';
import { getLegacyWindow, type LegacyLayout } from './legacy/types';
import { mountNavigatorIndications } from './mount';

const unmountByLayout = new WeakMap< LegacyLayout, () => void >();

function mount( layout: LegacyLayout ) {
	if ( unmountByLayout.has( layout ) || ! layout.elements?.currentView ) {
		return;
	}

	const { layout: navigatorLayout, dispose } = createNavigatorAdapter( layout );
	const unmount = mountNavigatorIndications( navigatorLayout );
	const cleanup = () => {
		unmount();
		dispose();
		unmountByLayout.delete( layout );
	};

	unmountByLayout.set( layout, cleanup );
	layout.once( 'destroy', cleanup );
}

export function init() {
	listenTo( v1ReadyEvent(), () => {
		const navigator = getLegacyWindow().elementor?.navigator;

		if ( ! navigator?.on ) {
			return;
		}

		injectStyles();

		// The Structure panel layout is created for every loaded document, and its rows once it is shown.
		navigator.on( 'show', mount );

		// The Structure panel may already be showing when this package loads.
		const layout = navigator.getLayout?.();

		if ( layout ) {
			mount( layout );
		}
	} );
}
