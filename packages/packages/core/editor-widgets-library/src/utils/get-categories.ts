import { type LibraryWidget } from '../types';

export type Category = {
	name: string;
	count: number;
};

export function getCategories( widgets: LibraryWidget[] ): Category[] {
	const names = widgets.flatMap( ( { categories } ) => categories );

	return [ ...new Set( names ) ]
		.sort( ( a, b ) => a.localeCompare( b ) )
		.map( ( name ) => ( {
			name,
			count: widgets.filter( ( { categories } ) => categories.includes( name ) ).length,
		} ) );
}
