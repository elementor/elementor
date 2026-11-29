import * as React from 'react';
import { type ReactNode } from 'react';
import { Box, Divider, Stack } from '@elementor/ui';

import ContentPanelActiveFilters from './content-panel-active-filters';
import { contentPanelFullBleedDividerSx, contentPanelSearchBoxSx } from './content-panel-chrome';
import ContentPanelSearch from './content-panel-search';
import ContentPanelSort from './content-panel-sort';
import ContentPanelStatusFilter from './content-panel-status-filter';

type Props = {
	addAction?: ReactNode;
	actionsInHeader?: boolean;
	searchAriaLabel?: string;
};

export default function ContentPanelSectionToolbar( { addAction, actionsInHeader, searchAriaLabel }: Props ) {
	if ( actionsInHeader ) {
		return (
			<Box sx={ { display: 'flex', flexDirection: 'column', flexShrink: 0, width: '100%' } }>
				<Stack
					alignItems="center"
					direction="row"
					spacing={ 0.5 }
					width="100%"
					sx={ { flexShrink: 0, px: 2, pb: 1 } }
				>
					<Box sx={ { flex: 1, minWidth: 0 } }>
						<ContentPanelSearch searchAriaLabel={ searchAriaLabel } />
					</Box>
					<ContentPanelStatusFilter />
					<ContentPanelSort />
					{ addAction ? (
						<Box sx={ { alignItems: 'center', display: 'flex', flexShrink: 0 } }>{ addAction }</Box>
					) : null }
				</Stack>
				<Box sx={ { px: 2, pb: 0.75 } }>
					<ContentPanelActiveFilters />
				</Box>
				<Divider sx={ { ...contentPanelFullBleedDividerSx, width: '100%' } } />
			</Box>
		);
	}

	return (
		<Box sx={ contentPanelSearchBoxSx }>
			<Stack gap={ 0.75 } width="100%">
				<Stack alignItems="center" direction="row" gap={ 0.5 } width="100%">
					<Box sx={ { flexGrow: 1, minWidth: 0 } }>
						<ContentPanelSearch searchAriaLabel={ searchAriaLabel } />
					</Box>
					<ContentPanelStatusFilter />
					<ContentPanelSort />
					{ addAction }
				</Stack>
				<ContentPanelActiveFilters />
			</Stack>
		</Box>
	);
}
