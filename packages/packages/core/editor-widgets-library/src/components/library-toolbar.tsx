import * as React from 'react';
import { Divider, Stack } from '@elementor/ui';

import { type SortOption } from '../types';
import { LibrarySearch } from './library-search';
import { LibrarySort } from './library-sort';

type LibraryToolbarProps = {
	query: string;
	onSearch: ( query: string ) => void;
	sort: SortOption;
	onSort: ( sort: SortOption ) => void;
};

export function LibraryToolbar( { query, onSearch, sort, onSort }: LibraryToolbarProps ) {
	return (
		<Stack
			direction="row"
			justifyContent="flex-end"
			alignItems="center"
			gap={ 2 }
			sx={ { minHeight: 28, pb: 1.5 } }
		>
			<LibrarySearch query={ query } onSearch={ onSearch } />
			<Divider orientation="vertical" flexItem />
			<LibrarySort sort={ sort } onSort={ onSort } />
		</Stack>
	);
}
