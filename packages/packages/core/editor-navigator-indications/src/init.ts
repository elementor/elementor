import { __privateListenTo as listenTo, v1ReadyEvent } from '@elementor/editor-v1-adapters';

import { addIndicationBadges } from './badges';
import { getLegacyWindow, type LegacyHooks, type NavigatorLayout } from './legacy/types';
import { mountNavigatorIndications } from './mount';

const unmountByLayout = new WeakMap< NavigatorLayout, () => void >();

function mount( layout: NavigatorLayout ) {
	if ( unmountByLayout.has( layout ) ) {
		return;
	}

	unmountByLayout.set( layout, mountNavigatorIndications( layout ) );
}

function unmount( layout: NavigatorLayout ) {
	unmountByLayout.get( layout )?.();
	unmountByLayout.delete( layout );
}

function register( hooks: LegacyHooks ) {
	hooks.addFilter( 'navigator/element/badges', addIndicationBadges );
	hooks.addAction( 'navigator/layout/show', mount );
	hooks.addAction( 'navigator/layout/destroy', unmount );

	// The Structure panel may already be showing when this package loads.
	const layout = getLegacyWindow().elementor?.navigator?.getLayout?.();

	if ( layout?.isRendered ) {
		mount( layout );
	}
}

export function init() {
	listenTo( v1ReadyEvent(), () => {
		const hooks = getLegacyWindow().elementor?.hooks;

		if ( hooks ) {
			register( hooks );
		}
	} );
}
