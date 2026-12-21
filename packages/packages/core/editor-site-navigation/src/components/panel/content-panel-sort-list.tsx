import * as React from 'react';
import { CheckIcon } from '@elementor/icons';
import { MenuItem, MenuList, Stack, Typography } from '@elementor/ui';

import { useSiteContentSectionToolbar } from '../../contexts/site-content-section-toolbar';
import { getSiteContentSortLabel, SITE_CONTENT_SORT_OPTIONS } from '../../site-content-sort';

const renderSortMenuItemContent = ( label: string, selected: boolean ) => (
	<Stack alignItems="center" direction="row" gap={ 1 } width="100%">
		<Typography sx={ { color: 'text.secondary', flex: 1 } } variant="caption">
			{ label }
		</Typography>
		{ selected ? <CheckIcon aria-hidden fontSize="tiny" /> : null }
	</Stack>
);

type Props = {
	autoFocusItem?: boolean;
};

export default function ContentPanelSortList( { autoFocusItem = false }: Props ) {
	const { setSiteContentSort, siteContentSort } = useSiteContentSectionToolbar();

	return (
		<MenuList autoFocusItem={ autoFocusItem } dense>
			{ SITE_CONTENT_SORT_OPTIONS.map( ( option ) => {
				const isSelected = siteContentSort === option;

				return (
					<MenuItem
						key={ option }
						aria-checked={ isSelected }
						onClick={ () => setSiteContentSort( option ) }
						role="menuitemradio"
						selected={ isSelected }
					>
						{ renderSortMenuItemContent( getSiteContentSortLabel( option ), isSelected ) }
					</MenuItem>
				);
			} ) }
		</MenuList>
	);
}
