import * as React from 'react';
import { useEffect, useState } from 'react';
import {
	type MyWidgetsSectionStatus,
	MyWidgetsTabActionsSlot,
	useMyWidgetsSections,
} from '@elementor/editor-elements-panel';
import { Box } from '@elementor/ui';

import { trackSearch } from '../../utils/tracking';
import { ElementsSearch } from '../elements-search';
import { MyWidgetsEmptyState } from './my-widgets-empty-state';
import { MyWidgetsSectionGroup } from './my-widgets-section-group';

const MY_WIDGETS_SEARCH_INPUT_ID = 'elementor-panel-my-widgets-search-input';

export function MyWidgetsTab() {
	const sections = useMyWidgetsSections();
	const [ query, setQuery ] = useState( '' );
	const [ statuses, setStatuses ] = useState< Record< string, MyWidgetsSectionStatus > >( {} );
	const [ resultsCounts, setResultsCounts ] = useState< Record< string, number > >( {} );
	const totalResults = Object.values( resultsCounts ).reduce( ( total, count ) => total + count, 0 );

	useEffect( () => {
		if ( query.trim() ) {
			trackSearch( query, totalResults );
		}
	}, [ query, totalResults ] );

	if ( ! sections.length ) {
		return (
			<>
				<MyWidgetsEmptyState />
				<MyWidgetsTabActionsSlot />
			</>
		);
	}

	const isEmpty = sections.every( ( { id } ) => statuses[ id ] === 'empty' );
	const isSearchable = Object.values( statuses ).includes( 'listed' );

	return (
		<>
			{ isEmpty && <MyWidgetsEmptyState /> }
			{ isSearchable && (
				<ElementsSearch
					id={ MY_WIDGETS_SEARCH_INPUT_ID }
					value={ query }
					isSearching={ query.trim() !== '' }
					onChange={ setQuery }
					resultsCount={ totalResults }
				/>
			) }
			<MyWidgetsTabActionsSlot />
			<Box sx={ { px: 2, pt: 1, display: isEmpty ? 'none' : 'block' } }>
				{ sections.map( ( { id, title, component: SectionComponent } ) => (
					<MyWidgetsSectionGroup key={ id } id={ id } title={ title }>
						<SectionComponent
							searchQuery={ query }
							onClearSearch={ () => setQuery( '' ) }
							onStatusChange={ ( status, resultsCount ) => {
								setStatuses( ( current ) =>
									current[ id ] === status ? current : { ...current, [ id ]: status }
								);
								setResultsCounts( ( current ) =>
									current[ id ] === resultsCount ? current : { ...current, [ id ]: resultsCount }
								);
							} }
						/>
					</MyWidgetsSectionGroup>
				) ) }
			</Box>
		</>
	);
}
