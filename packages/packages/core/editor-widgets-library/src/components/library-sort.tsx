import * as React from 'react';
import { MenuListItem } from '@elementor/editor-ui';
import { ChevronDownIcon } from '@elementor/icons';
import { bindMenu, bindTrigger, Button, Menu, usePopupState } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { type SortOption } from '../types';

type LibrarySortProps = {
	sort: SortOption;
	onSort: ( sort: SortOption ) => void;
};

export function LibrarySort( { sort, onSort }: LibrarySortProps ) {
	const popupState = usePopupState( { variant: 'popover', popupId: 'widgets-library-sort' } );

	const labels: Record< SortOption, string > = {
		newest: __( 'Newest', 'elementor' ),
		name: __( 'Name', 'elementor' ),
	};

	const handleSelect = ( option: SortOption ) => {
		onSort( option );
		popupState.close();
	};

	return (
		<>
			<Button
				size="small"
				color="secondary"
				endIcon={ <ChevronDownIcon fontSize="tiny" /> }
				aria-label={ sprintf(
					/* translators: %s: selected sort option. */
					__( 'Sort by: %s', 'elementor' ),
					labels[ sort ]
				) }
				{ ...bindTrigger( popupState ) }
			>
				{ labels[ sort ] }
			</Button>
			<Menu { ...bindMenu( popupState ) }>
				{ ( Object.keys( labels ) as SortOption[] ).map( ( option ) => (
					<MenuListItem key={ option } selected={ option === sort } onClick={ () => handleSelect( option ) }>
						{ labels[ option ] }
					</MenuListItem>
				) ) }
			</Menu>
		</>
	);
}
