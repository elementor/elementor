import * as React from 'react';
import { MenuListItem } from '@elementor/editor-ui';
import { Divider, Select, type SelectChangeEvent, Stack } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type SortOption } from '../types';
import { LibrarySearch } from './library-search';

const SORT_SX = {
	typography: 'subtitle2',
	color: 'text.secondary',
	'&:not(.Mui-focused) .MuiOutlinedInput-notchedOutline': { border: 0 },
};

type LibraryToolbarProps = {
	query: string;
	onSearch: ( query: string ) => void;
	sort: SortOption;
	onSort: ( sort: SortOption ) => void;
};

export function LibraryToolbar( { query, onSearch, sort, onSort }: LibraryToolbarProps ) {
	return (
		<Stack direction="row" justifyContent="flex-end" alignItems="center" gap={ 2 } sx={ { pb: 1.5 } }>
			<LibrarySearch query={ query } onSearch={ onSearch } />
			<Divider orientation="vertical" flexItem />
			<Select
				size="small"
				value={ sort }
				onChange={ ( event: SelectChangeEvent< SortOption > ) => onSort( event.target.value as SortOption ) }
				SelectDisplayProps={ { 'aria-label': __( 'Sort by', 'elementor' ) } }
				sx={ SORT_SX }
			>
				<MenuListItem value="newest">{ __( 'Newest', 'elementor' ) }</MenuListItem>
				<MenuListItem value="name">{ __( 'Name', 'elementor' ) }</MenuListItem>
			</Select>
		</Stack>
	);
}
