import * as React from 'react';
import { MenuListItem, SearchField } from '@elementor/editor-ui';
import { Select, type SelectChangeEvent, Stack } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type SortOption } from '../types';

const SEARCH_INPUT_ID = 'widgets-library-search-input';
const SEARCH_WIDTH = 320;
const SORT_WIDTH = 120;

type LibraryToolbarProps = {
	query: string;
	onSearch: ( query: string ) => void;
	sort: SortOption;
	onSort: ( sort: SortOption ) => void;
};

export function LibraryToolbar( { query, onSearch, sort, onSort }: LibraryToolbarProps ) {
	return (
		<Stack direction="row" justifyContent="flex-end" gap={ 1 } sx={ { pb: 3 } }>
			<label htmlFor={ SEARCH_INPUT_ID } className="screen-reader-text">
				{ __( 'Search widgets', 'elementor' ) }
			</label>
			<SearchField
				id={ SEARCH_INPUT_ID }
				value={ query }
				onSearch={ onSearch }
				placeholder={ __( 'Search widgets', 'elementor' ) }
				sx={ { p: 0, width: SEARCH_WIDTH } }
			/>
			<Select
				size="tiny"
				value={ sort }
				onChange={ ( event: SelectChangeEvent< SortOption > ) => onSort( event.target.value as SortOption ) }
				SelectDisplayProps={ { 'aria-label': __( 'Sort by', 'elementor' ) } }
				sx={ { width: SORT_WIDTH } }
			>
				<MenuListItem value="newest">{ __( 'Newest', 'elementor' ) }</MenuListItem>
				<MenuListItem value="name">{ __( 'Name', 'elementor' ) }</MenuListItem>
			</Select>
		</Stack>
	);
}
