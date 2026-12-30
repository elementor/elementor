import * as React from 'react';
import { useCallback, useRef, useState } from 'react';
import { NoSearchResults } from '@elementor/editor-ui';

import { type LibraryWidget, type SortOption } from '../types';
import { filterWidgets } from '../utils/filter-widgets';
import { getRelatedWidgets } from '../utils/get-related-widgets';
import { sortWidgets } from '../utils/sort-widgets';
import { ImportWidgetDialog } from './import-widget-dialog';
import { LibraryLayout } from './library-layout';
import { LibrarySidebar } from './library-sidebar';
import { LibraryToolbar } from './library-toolbar';
import { WidgetCard } from './widget-card';
import { WidgetPage } from './widget-page';
import { WidgetsGrid } from './widgets-grid';

type LibraryBrowserProps = {
	widgets: LibraryWidget[];
};

export function LibraryBrowser( { widgets }: LibraryBrowserProps ) {
	const [ query, setQuery ] = useState( '' );
	const [ category, setCategory ] = useState< string | null >( null );
	const [ sort, setSort ] = useState< SortOption >( 'newest' );
	const [ openWidgetId, setOpenWidgetId ] = useState< string | null >( null );
	const [ importingWidget, setImportingWidget ] = useState< LibraryWidget | null >( null );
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
		setReturnFocusId( id );
		setOpenWidgetId( id );
	};

	const handleSearch = ( value: string ) => {
		setReturnFocusId( null );
		setQuery( value );
	};

	const handleCategory = ( value: string | null ) => {
		setReturnFocusId( null );
		setCategory( value );
	};

	const importDialog = importingWidget && (
		<ImportWidgetDialog widget={ importingWidget } onClose={ () => setImportingWidget( null ) } />
	);

	if ( openWidget ) {
		return (
			<>
				<WidgetPage
					key={ openWidget.id }
					widget={ openWidget }
					relatedWidgets={ getRelatedWidgets( widgets, openWidget ) }
					onBack={ () => setOpenWidgetId( null ) }
					onImport={ () => setImportingWidget( openWidget ) }
					onOpen={ setOpenWidgetId }
				/>
				{ importDialog }
			</>
		);
	}

	const widgetsInCategory = widgets.filter(
		( { categories } ) => category === null || categories.includes( category )
	);
	const visibleWidgets = sortWidgets( filterWidgets( widgetsInCategory, query ), sort );

	return (
		<>
			<LibraryLayout
				ref={ attachScrollArea }
				sidebar={
					<LibrarySidebar widgets={ widgets } selectedCategory={ category } onSelect={ handleCategory } />
				}
				toolbar={
					<LibraryToolbar query={ query } onSearch={ handleSearch } sort={ sort } onSort={ setSort } />
				}
			>
				{ visibleWidgets.length ? (
					<WidgetsGrid>
						{ visibleWidgets.map( ( widget ) => (
							<WidgetCard
								key={ widget.id }
								widget={ widget }
								shouldFocus={ widget.id === returnFocusId }
								onClick={ () => handleOpen( widget.id ) }
								onImport={ () => setImportingWidget( widget ) }
							/>
						) ) }
					</WidgetsGrid>
				) : (
					<NoSearchResults searchValue={ query.trim() } onClear={ () => handleSearch( '' ) } />
				) }
			</LibraryLayout>
			{ importDialog }
		</>
	);
}
