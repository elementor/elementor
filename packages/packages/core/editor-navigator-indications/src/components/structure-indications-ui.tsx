import * as React from 'react';
import { useEffect, useMemo } from 'react';
import { Portal } from '@elementor/ui';

import { connectStructureFilter } from '../filter-sync';
import { useNavigatorLayout } from '../store/navigator-layout';
import { StructureFilterControl } from './structure-filter-control';
import { StructureFilterEmpty } from './structure-filter-empty';

// Renders the filter into the Structure panel that is showing, from the editor's own React root.
export function StructureIndicationsUI() {
	const layout = useNavigatorLayout();

	const slots = useMemo(
		() =>
			layout ? { header: layout.getHeaderActionsElement(), footer: layout.getElementsFooterElement() } : null,
		[ layout ]
	);

	useEffect( () => ( layout ? connectStructureFilter( layout ) : undefined ), [ layout ] );

	if ( ! slots ) {
		return null;
	}

	return (
		<>
			<Portal container={ slots.header }>
				<StructureFilterControl />
			</Portal>
			<Portal container={ slots.footer }>
				<StructureFilterEmpty />
			</Portal>
		</>
	);
}
