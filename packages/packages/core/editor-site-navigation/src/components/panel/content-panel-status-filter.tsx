import * as React from 'react';
import { PopoverBody, PopoverHeader } from '@elementor/editor-ui';
import { FilterIcon } from '@elementor/icons';
import { Divider, Popover, ToggleButton, Tooltip } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { useSiteContentSectionToolbar } from '../../contexts/site-content-section-toolbar';
import { useToolbarMenuPopover } from '../../hooks/use-toolbar-menu-popover';
import {
	hasActiveSiteContentStatusFilters,
	SITE_CONTENT_FILTER_POPOVER_WIDTH_PX,
} from '../../site-content-status-filter';
import ContentPanelClearFiltersButton from './content-panel-clear-filters-button';
import ContentPanelStatusFilterList from './content-panel-status-filter-list';

export default function ContentPanelStatusFilter() {
	const { clearStatusFilters, statusFilters } = useSiteContentSectionToolbar();
	const { isOpenedWithKeyboard, popoverProps, popupState, toggleProps } = useToolbarMenuPopover();

	const hasActiveFilters = hasActiveSiteContentStatusFilters( statusFilters );

	return (
		<>
			<Tooltip placement="top" title={ __( 'Filters', 'elementor' ) }>
				<ToggleButton
					aria-label={ __( 'Filters', 'elementor' ) }
					selected={ popupState.isOpen || hasActiveFilters }
					size="tiny"
					value="filter"
					{ ...toggleProps }
				>
					<FilterIcon fontSize="tiny" />
				</ToggleButton>
			</Tooltip>
			<Popover
				anchorOrigin={ {
					horizontal: 'right',
					vertical: 'top',
				} }
				sx={ {
					maxWidth: `${ SITE_CONTENT_FILTER_POPOVER_WIDTH_PX }px`,
				} }
				transformOrigin={ {
					horizontal: -21,
					vertical: 'top',
				} }
				{ ...popoverProps }
			>
				<PopoverHeader
					actions={
						hasActiveFilters
							? [
									<ContentPanelClearFiltersButton
										ariaLabel={ __( 'Clear all', 'elementor' ) }
										key="clear-all-filters"
										onClear={ clearStatusFilters }
										tooltipText={ __( 'Clear all', 'elementor' ) }
									/>,
							  ]
							: []
					}
					icon={ <FilterIcon fontSize="tiny" /> }
					onClose={ popupState.close }
					title={ __( 'Filters', 'elementor' ) }
				/>
				<Divider sx={ { borderWidth: '1px 0 0 0' } } />
				<PopoverBody height="auto" width={ SITE_CONTENT_FILTER_POPOVER_WIDTH_PX }>
					<ContentPanelStatusFilterList
						autoFocusItem={ isOpenedWithKeyboard }
						loadCounts={ popupState.isOpen }
					/>
				</PopoverBody>
			</Popover>
		</>
	);
}
