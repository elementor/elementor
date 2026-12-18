import * as React from 'react';
import { useLayoutEffect } from 'react';
import { ThemeProvider } from '@elementor/editor-ui';
import { List, Stack } from '@elementor/ui';

import { ComponentSearch } from '../../../components/components-tab/component-search';
import { EmptySearchResult, useFilteredComponents } from '../../../components/components-tab/components-list';
import { LoadingComponents } from '../../../components/components-tab/loading-components';
import { SearchProvider } from '../../../components/components-tab/search-provider';
import { useComponents } from '../../../hooks/use-components';
import { ComponentItem } from './component-item';
import { ProEmptyState } from './pro-empty-state';

export const ExtendedComponents = () => {
	return (
		<ThemeProvider>
			<SearchProvider localStorageKey="elementor-components-search">
				<ExtendedComponentsContent />
			</SearchProvider>
		</ThemeProvider>
	);
};

const ExtendedComponentsContent = () => {
	const { components, isLoading } = useComponents();
	const hasComponents = ! isLoading && components.length > 0;

	return (
		<>
			{ hasComponents && <ComponentSearch /> }
			<ExtendedComponentsList />
		</>
	);
};

const EMPTY_STATE_STYLE_ID = 'components-empty-state-full-height';

const FULL_HEIGHT_CSS = `
#elementor-panel-page-elements {
	display: flex;
	flex-direction: column;
	height: 100%;
}

#elementor-panel-elements {
	display: flex;
	flex-direction: column;
	flex: 1;
	min-height: 0;
}

#elementor-panel-elements-wrapper {
	display: flex;
	flex-direction: column;
	flex: 1;
	min-height: 0;
}
`;

const useFullHeightPanel = () => {
	useLayoutEffect( () => {
		let style = document.getElementById( EMPTY_STATE_STYLE_ID );

		if ( ! style ) {
			style = document.createElement( 'style' );
			style.id = EMPTY_STATE_STYLE_ID;
			style.textContent = FULL_HEIGHT_CSS;
			document.head.appendChild( style );
		}

		return () => {
			document.getElementById( EMPTY_STATE_STYLE_ID )?.remove();
		};
	}, [] );
};

const ExtendedComponentsList = () => {
	const { isLoading: isAllLoading } = useComponents();
	const { components: filteredComponents, isLoading, searchValue } = useFilteredComponents();

	useFullHeightPanel();

	if ( isLoading || isAllLoading ) {
		return <LoadingComponents />;
	}

	const isEmpty = ! filteredComponents?.length;
	const isSearching = searchValue.length > 0;

	if ( isEmpty ) {
		if ( isSearching ) {
			return <EmptySearchResult />;
		}

		return <ProEmptyState />;
	}

	return (
		<Stack justifyContent="space-between" sx={ { flex: 1, minHeight: 0 } }>
			<List sx={ { display: 'flex', flexDirection: 'column', gap: 1, px: 2 } }>
				{ filteredComponents.map( ( component ) => (
					<ComponentItem key={ component.uid } component={ component } />
				) ) }
			</List>
		</Stack>
	);
};
