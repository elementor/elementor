import { type LibraryWidget, type SortOption } from '../types';

type Comparator = ( a: LibraryWidget, b: LibraryWidget ) => number;

const COMPARATORS: Record< SortOption, Comparator > = {
	newest: ( a, b ) => b.added_at.localeCompare( a.added_at ),
	name: ( a, b ) => a.title.localeCompare( b.title ),
};

export function sortWidgets( widgets: LibraryWidget[], sort: SortOption ): LibraryWidget[] {
	return [ ...widgets ].sort( COMPARATORS[ sort ] );
}
