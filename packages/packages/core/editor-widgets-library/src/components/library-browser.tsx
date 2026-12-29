import * as React from 'react';
import { useCallback, useRef, useState } from 'react';
import { NoSearchResults } from '@elementor/editor-ui';

import { type LibraryWidget, type SortOption } from '../types';
import { filterWidgets } from '../utils/filter-widgets';
import { sortWidgets } from '../utils/sort-widgets';
import { LibraryLayout } from './library-layout';
import { LibraryToolbar } from './library-toolbar';
import { WidgetCard } from './widget-card';
import { WidgetPage } from './widget-page';
import { WidgetsGrid } from './widgets-grid';

type LibraryBrowserProps = {
	widgets: LibraryWidget[];
};

export function LibraryBrowser( { widgets }: LibraryBrowserProps ) {
	const [ query, setQuery ] = useState( '' );
	const [ sort, setSort ] = useState< SortOption >( 'newest' );
	const [ openWidgetId, setOpenWidgetId ] = useState< string | null >( null );
	const [ returnFocusId, setReturnFocusId ] = useState< string | null >( null );

	const scrollAreaRef = useRef< HTMLDivElement | null >( null );
	const savedScrollTop = useRef( 0 );

	const attachScrollArea = useCallback( ( scrollArea: HTMLDivElement | null ) => {
		scrollAreaRef.current = scrollArea;

		if ( scrollArea ) {
			scrollArea.scrollTop = savedScrollTop.current;
		}
	}, [] );

	const openWidget = widgets.find( ( { id } ) => id === openWidgetId );

	const handleOpen = ( id: string ) => {
		savedScrollTop.current = scrollAreaRef.current?.scrollTop ?? 0;
		setOpenWidgetId( id );
	};

	const handleBack = () => {
		setReturnFocusId( openWidgetId );
		setOpenWidgetId( null );
	};

	const handleSearch = ( value: string ) => {
		setReturnFocusId( null );
		setQuery( value );
	};

	if ( openWidget ) {
		return <WidgetPage widget={ openWidget } onBack={ handleBack } />;
	}

	const visibleWidgets = sortWidgets( filterWidgets( widgets, query ), sort );

	return (
		<LibraryLayout ref={ attachScrollArea }>
			<LibraryToolbar query={ query } onSearch={ handleSearch } sort={ sort } onSort={ setSort } />
			{ visibleWidgets.length ? (
				<WidgetsGrid>
					{ visibleWidgets.map( ( widget ) => (
						<WidgetCard
							key={ widget.id }
							widget={ widget }
							shouldFocus={ widget.id === returnFocusId }
							onClick={ () => handleOpen( widget.id ) }
						/>
					) ) }
				</WidgetsGrid>
			) : (
				<NoSearchResults searchValue={ query.trim() } onClear={ () => handleSearch( '' ) } />
			) }
		</LibraryLayout>
	);
}
