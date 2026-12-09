import * as React from 'react';
import { useState } from 'react';
import { type MyWidgetsSectionStatus, useMyWidgetsSections } from '@elementor/editor-elements-panel';
import { Box } from '@elementor/ui';

import { ElementsSearch } from '../elements-search';
import { MyWidgetsEmptyState } from './my-widgets-empty-state';
import { MyWidgetsSectionGroup } from './my-widgets-section-group';

export function MyWidgetsTab() {
	const sections = useMyWidgetsSections();
	const [ query, setQuery ] = useState( '' );
	const [ statuses, setStatuses ] = useState< Record< string, MyWidgetsSectionStatus > >( {} );

	if ( ! sections.length ) {
		return <MyWidgetsEmptyState />;
	}

	const isEmpty = sections.every( ( { id } ) => statuses[ id ] === 'empty' );
	const isSearchable = Object.values( statuses ).includes( 'listed' );

	return (
		<>
			{ isEmpty && <MyWidgetsEmptyState /> }
			{ isSearchable && <ElementsSearch value={ query } isSearching={ query.trim() !== '' } onChange={ setQuery } /> }
			<Box sx={ { px: 2, pt: 1, display: isEmpty ? 'none' : 'block' } }>
				{ sections.map( ( { id, title, component: SectionComponent } ) => (
					<MyWidgetsSectionGroup key={ id } id={ id } title={ title }>
						<SectionComponent
							searchQuery={ query }
							onClearSearch={ () => setQuery( '' ) }
							onStatusChange={ ( status ) =>
								setStatuses( ( current ) =>
									current[ id ] === status ? current : { ...current, [ id ]: status }
								)
							}
						/>
					</MyWidgetsSectionGroup>
				) ) }
			</Box>
		</>
	);
}
