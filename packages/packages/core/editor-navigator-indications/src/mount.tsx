import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from '@elementor/editor-ui';

import { StructureFilterControl } from './components/structure-filter-control';
import { StructureFilterEmpty } from './components/structure-filter-empty';
import { connectStructure } from './controller';
import { type NavigatorLayout } from './legacy/types';

// Renders the filter UI into the layout's slots and keeps the layout in sync. Returns the cleanup.
export function mountNavigatorIndications( layout: NavigatorLayout ) {
	const roots = [
		{ host: layout.getHeaderActionsElement(), node: <StructureFilterControl /> },
		{ host: layout.getElementsFooterElement(), node: <StructureFilterEmpty /> },
	].map( ( { host, node } ) => {
		const root = createRoot( host );

		root.render( <ThemeProvider>{ node }</ThemeProvider> );

		return root;
	} );

	const disconnect = connectStructure( layout );

	return () => {
		disconnect();
		roots.forEach( ( root ) => root.unmount() );
	};
}
