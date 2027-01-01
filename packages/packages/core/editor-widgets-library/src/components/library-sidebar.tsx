import * as React from 'react';
import { Box, Chip, List, ListItem, ListItemButton, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type LibraryWidget } from '../types';
import { getCategories } from '../utils/get-categories';

const LIST_WIDTH = 292;
const ITEM_HEIGHT = 48;

type LibrarySidebarProps = {
	widgets: LibraryWidget[];
	selectedCategory: string | null;
	onSelect: ( category: string | null ) => void;
};

export function LibrarySidebar( { widgets, selectedCategory, onSelect }: LibrarySidebarProps ) {
	return (
		<Box component="nav" aria-label={ __( 'Categories', 'elementor' ) }>
			<List disablePadding sx={ { display: 'grid', gap: 0.5, maxWidth: LIST_WIDTH } }>
				<SidebarItem
					label={ __( 'All', 'elementor' ) }
					count={ widgets.length }
					isSelected={ selectedCategory === null }
					onClick={ () => onSelect( null ) }
				/>
				{ getCategories( widgets ).map( ( { name, count } ) => (
					<SidebarItem
						key={ name }
						label={ name }
						count={ count }
						isSelected={ selectedCategory === name }
						onClick={ () => onSelect( name ) }
					/>
				) ) }
			</List>
		</Box>
	);
}

type SidebarItemProps = {
	label: string;
	count: number;
	isSelected: boolean;
	onClick: () => void;
};

function SidebarItem( { label, count, isSelected, onClick }: SidebarItemProps ) {
	return (
		<ListItem disablePadding>
			<ListItemButton
				aria-pressed={ isSelected }
				onClick={ onClick }
				sx={ { gap: 1, minHeight: ITEM_HEIGHT, px: 1, mx: -1, borderRadius: 1 } }
			>
				<Typography
					variant="body1"
					component="span"
					color="text.primary"
					noWrap
					sx={ { fontWeight: isSelected ? 'fontWeightBold' : 'fontWeightRegular' } }
				>
					{ label }
				</Typography>{ ' ' }
				<Chip size="tiny" variant="standard" label={ count } />
			</ListItemButton>
		</ListItem>
	);
}
